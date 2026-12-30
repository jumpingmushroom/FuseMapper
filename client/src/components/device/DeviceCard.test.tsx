import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DeviceWithRoom } from '@fusemapper/shared';
import { DeviceCard } from './DeviceCard';

const device: DeviceWithRoom = {
  id: 'dev-1',
  name: 'Toaster',
  icon: 'generic',
  category: 'appliance',
  socketId: 'sock-1',
  fuseId: null,
  junctionBoxId: null,
  roomId: null,
  estimatedWattage: 900,
  isHardwired: false,
  notes: null,
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  room: null,
} as unknown as DeviceWithRoom;

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DeviceCard device={device} panelId="panel-1" compact />
    </QueryClientProvider>
  );
}

describe('DeviceCard compact', () => {
  // Regression: the edit modal used to be a child of the click-to-open
  // container, so clicking Cancel bubbled back up and immediately re-opened it.
  it('closes its edit modal on Cancel without re-opening', () => {
    renderCard();

    // Open the modal by clicking the compact card.
    fireEvent.click(screen.getByText('Toaster'));
    expect(screen.getByText('Edit Device')).toBeInTheDocument();

    // Cancel must close it and keep it closed (no re-open from bubbling).
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Edit Device')).not.toBeInTheDocument();
  });

  it('opens the edit dialog with Enter but leaves Space to dragging', () => {
    renderCard();
    const card = screen.getByRole('button', { name: 'Toaster' });
    fireEvent.keyDown(card, { key: ' ', code: 'Space' });
    expect(screen.queryByText('Edit Device')).not.toBeInTheDocument();
    fireEvent.keyDown(card, { key: 'Enter', code: 'Enter' });
    expect(screen.getByText('Edit Device')).toBeInTheDocument();
  });
});
