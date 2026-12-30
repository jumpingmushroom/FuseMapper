import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Fuse } from '@fusemapper/shared';
import { panelKeys } from '@/hooks';
import { FuseModal } from './FuseModal';

const heatPump = { id: 'f1', rowId: 'r2', label: 'Heat pump', slotNumber: 11, poles: 1, type: 'MCB', amperage: 16, isActive: true };
const oven = { ...heatPump, id: 'f2', label: 'Oven', slotNumber: 13 };
const legacy = { ...heatPump, id: 'f3', label: 'Legacy', slotNumber: 13 };

function renderModal(props: { fuse?: Fuse; initialRowId?: string; initialSlot?: number } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['rooms', 'list'], []);
  client.setQueryData(panelKeys.detail('p1'), {
    id: 'p1',
    rows: [
      { id: 'r1', label: 'Row A', position: 0, maxFuses: 10, fuses: [] },
      { id: 'r2', label: 'Row B', position: 1, maxFuses: 10, fuses: [heatPump, oven] },
    ],
    fuses: [heatPump, oven],
  });
  const onSubmit = vi.fn().mockRejectedValue(new Error('no'));
  render(
    <QueryClientProvider client={client}>
      <FuseModal open onClose={() => {}} onSubmit={onSubmit} panelId="p1" {...props} />
    </QueryClientProvider>
  );
  return onSubmit;
}

const slot = () => screen.getByLabelText('Slot Number') as HTMLInputElement;
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('FuseModal slots', () => {
  it('suggests a free slot for the row and poles until the slot is edited', () => {
    renderModal();
    change('Row', 'r2');
    expect(slot().value).toBe('12');
    expect(screen.getByText('This row holds slots 11–20.')).toBeInTheDocument();
    change('Poles', '2');
    expect(slot().value).toBe('14');
    change('Slot Number', '17');
    change('Poles', '3');
    expect(slot().value).toBe('17');
  });

  it('prefills the clicked slot', () => {
    renderModal({ initialRowId: 'r2', initialSlot: 18 });
    expect(slot().value).toBe('18');
  });

  it('names the overlapping breaker and blocks submit', () => {
    const onSubmit = renderModal({ initialRowId: 'r2' });
    change('Label', 'New');
    change('Slot Number', '13');
    expect(screen.getByText('Overlaps "Oven" in slot 13.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Breaker' }));
    expect(onSubmit).not.toHaveBeenCalled();
    change('Slot Number', '25');
    expect(screen.getByText(/Outside this row/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Breaker' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ slotNumber: 25, rowId: 'r2' }));
  });

  it('still saves a stored breaker whose slot already overlaps, keeping SPD poles', () => {
    const onSubmit = renderModal({ fuse: { ...legacy, type: 'SPD', poles: 3 } as unknown as Fuse });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ slotNumber: 13, poles: 3 }));
  });
});
