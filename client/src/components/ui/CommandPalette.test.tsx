import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PanelWithRows } from '@fusemapper/shared';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { useExpandedRow } from '@/stores/expandedRow';
import { useLastMutation } from '@/stores/lastMutation';
import { CommandPalette } from './CommandPalette';

const breaker = {
  id: 'f1', rowId: 'r1', label: 'Heat pump', slotNumber: 3, poles: 1, amperage: 16, type: 'MCB', isActive: true,
  sockets: [{ id: 's1', roomId: null, devices: [{ id: 'd1', name: 'Freezer', roomId: null }] }],
  junctionBoxes: [{ id: 'j1', roomId: null, sockets: [], devices: [{ id: 'd2', name: 'Fan', roomId: null }] }],
  hardwiredDevices: [{ id: 'd3', name: 'Boiler', roomId: null }],
};
const panel = {
  id: 'p1', name: 'Main', location: null, fuses: [breaker],
  rows: [{ id: 'r1', label: 'Top row', position: 0, maxFuses: 10, fuses: [breaker] }],
} as unknown as PanelWithRows;

const Path = () => <output data-testid="path">{useLocation().pathname}</output>;
const fetchMock = vi.fn();

function renderPalette(currentPanel: PanelWithRows | null = null) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <button>Opener</button>
        <CommandPalette currentPanel={currentPanel} />
        <Path />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  screen.getByText('Opener').focus();
  act(() => useCommandPalette.getState().setOpen(true));
}

beforeEach(() => {
  useCommandPalette.setState({ open: false });
  useExpandedRow.setState({ expandedRowId: null });
  useLastMutation.setState({ pending: null });
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) =>
    new Response(JSON.stringify({ data: url === '/api/panels' ? [panel] : [] })));
  vi.stubGlobal('fetch', fetchMock);
});

describe('CommandPalette', () => {
  it.each(['freezer', 'fan', 'boiler'])('finds the device "%s" and goes to its breaker', async (query) => {
    renderPalette();
    const field = await screen.findByRole('combobox');
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.keyboard(query);
    expect(screen.getByRole('option')).toHaveTextContent('Main · Heat pump');
    await userEvent.keyboard('{Enter}');
    expect(screen.getByTestId('path')).toHaveTextContent('/panels/p1');
    expect(useExpandedRow.getState().expandedRowId).toBe('r1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Opener')).toHaveFocus();
  });

  it('closes on Escape without asking to discard the search text', async () => {
    renderPalette();
    await userEvent.type(await screen.findByRole('combobox'), 'x');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a device from the keyboard alone and confirms it', async () => {
    renderPalette(panel);
    await userEvent.click(await screen.findByRole('button', { name: 'Add device' }));
    const field = async (name: string) => {
      const input = await screen.findByRole('combobox', { name });
      await waitFor(() => expect(input).toHaveFocus());
      return input;
    };

    const devices = await field('Search devices');
    await userEvent.keyboard('light{ArrowDown}');
    const second = screen.getAllByRole('option')[1];
    expect(devices).toHaveAttribute('aria-activedescendant', second.id);
    const name = second.firstElementChild!.textContent!;
    await userEvent.keyboard('{Enter}');
    await field('Search rows');
    await userEvent.keyboard('{Enter}');
    await field('Search breakers');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(useLastMutation.getState().pending?.message).toBe(`Added ${name} to "Heat pump"`));
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(post[1].body)).toMatchObject({ fuseId: 'f1', name });
    expect(useExpandedRow.getState().expandedRowId).toBe('r1');
  });
});
