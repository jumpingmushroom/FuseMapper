import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RowWithFuses } from '@fusemapper/shared';
import { RowNode } from './RowNode';

const row = {
  id: 'r2', panelId: 'p1', label: 'Heating', position: 1, maxFuses: 5,
  fuses: [{ id: 'f1', rowId: 'r2', label: 'Heat pump', slotNumber: 13, poles: 2, amperage: 16, type: 'MCB', isActive: true, sockets: [] }],
} as unknown as RowWithFuses;

describe('RowNode', () => {
  it('keeps gaps in place, numbered from the row start, and offers each empty slot', () => {
    const onAddBreaker = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <RowNode row={row} startSlot={11} panelId="p1" onAddBreaker={onAddBreaker} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const emptySlots = () =>
      screen.getAllByRole('button', { name: /^Add breaker in slot/ }).map(b => b.getAttribute('aria-label')!.slice(-2));

    expect(screen.getByText('2 / 5 slots')).toBeInTheDocument();
    expect(emptySlots()).toEqual(['11', '12', '15']);
    fireEvent.click(screen.getByRole('button', { name: 'Add breaker in slot 12' }));
    expect(onAddBreaker).toHaveBeenLastCalledWith('r2', 12);

    fireEvent.click(screen.getByRole('button', { name: 'Expand Heating' }));
    expect(screen.getByRole('button', { name: 'Collapse Heating' })).toBeInTheDocument();
    expect(emptySlots()).toEqual(['11', '12', '15']);
    fireEvent.click(screen.getByRole('button', { name: 'Add breaker in slot 15' }));
    expect(onAddBreaker).toHaveBeenLastCalledWith('r2', 15);
  });
});
