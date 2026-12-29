import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { panelsApi } from '@/api';
import { PhoneList } from './PhoneList';

const kitchen = { id: 'r1', name: 'Kitchen' };
const fuse = {
  id: 'f1', rowId: 'row1', label: 'Cooking', slotNumber: 4, poles: 3, amperage: 16, type: 'MCB',
  curveType: 'C', isActive: true, junctionBoxes: [], hardwiredDevices: [],
  sockets: [{
    id: 's1', label: 'Stove outlet', sortOrder: 0, room: kitchen,
    devices: [{ id: 'd1', name: 'Oven', estimatedWattage: 2400, room: null }],
  }],
};
const loose = {
  ...fuse, id: 'f2', rowId: null, label: 'Spare', slotNumber: null, poles: 1, sockets: [],
};
const panel = {
  id: 'p1', name: 'Main', location: 'Hallway', parentFuseId: null, mainBreakerAmperage: 63,
  mainBreakerPoles: 3, rows: [{ id: 'row1', label: null, position: 0, maxFuses: 10, fuses: [fuse] }],
  fuses: [fuse, loose],
};

function Url() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{pathname + search}</output>;
}

function open(url: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <PhoneList />
        <Url />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PhoneList', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    vi.spyOn(panelsApi, 'list').mockResolvedValue([panel] as never);
    vi.spyOn(panelsApi, 'get').mockResolvedValue(panel as never);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens a panel from its URL, then a breaker, and steps back up', async () => {
    open('/panels/p1');
    const breaker = await screen.findByRole('link', { name: /4–6.*Cooking/ });
    expect(screen.getByRole('heading', { level: 1, name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Not placed in a row' })).toBeInTheDocument();
    expect(screen.getAllByText('Spare')).toHaveLength(1);

    await userEvent.click(breaker);
    expect(screen.getByTestId('url')).toHaveTextContent('/panels/p1?breaker=f1');
    expect(screen.getByRole('heading', { level: 1, name: 'Cooking' })).toBeInTheDocument();
    expect(screen.getByText('Oven')).toBeInTheDocument();
    expect(screen.getAllByText('2.4kW').length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('link', { name: 'Back to Main' }));
    expect(screen.getByTestId('url').textContent).toBe('/panels/p1');
    await userEvent.click(screen.getByRole('link', { name: 'Back to panels' }));
    expect(screen.getByTestId('url').textContent).toBe('/');
  });

  it.each([
    ['oven', 'Device: Oven'],
    ['5', 'Slot 4–6'],
    ['kitchen', 'Room: Kitchen'],
    ['cook', 'Breaker name'],
  ])('finds the breaker by "%s"', async (query, matched) => {
    open('/');
    await userEvent.type(await screen.findByRole('searchbox'), query);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(matched)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cooking/ })).toHaveAttribute('href', '/panels/p1?breaker=f1');
  });

  it('only calls a panel missing on a 404', async () => {
    vi.spyOn(panelsApi, 'get').mockRejectedValueOnce(new ApiError(500, 'boom'));
    open('/panels/p1');
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Cooking')).toBeInTheDocument();
  });

  it('says so when the panel does not exist', async () => {
    vi.spyOn(panelsApi, 'get').mockRejectedValue(new ApiError(404, 'Panel not found'));
    open('/panels/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Panel not found' })).toBeInTheDocument();
  });

  it('shows an error, not an empty list, when loading fails', async () => {
    vi.spyOn(panelsApi, 'list').mockRejectedValue(new Error('offline'));
    open('/');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('No panels yet.')).not.toBeInTheDocument();
  });

  it.each([['/rooms', 'Rooms'], ['/settings', 'Settings'], ['/nope', '404']])(
    'gives %s its own page', (url, title) => {
      open(url);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: 'Back to panels' })[0]).toHaveAttribute('href', '/');
    },
  );
});
