export interface SlotFuse {
  slotNumber: number | null;
  poles: number;
}

export interface FuseSlot<F extends SlotFuse> {
  kind: 'fuse';
  fuse: F;
  startSlot: number;
  poles: number;
}

export interface EmptySlot {
  kind: 'empty';
  startSlot: number;
  poles: 1;
}

export type RenderedSlot<F extends SlotFuse> = FuseSlot<F> | EmptySlot;

export function usedSlots(fuses: SlotFuse[]): number {
  return fuses.reduce((sum, f) => (f.slotNumber == null ? sum : sum + f.poles), 0);
}

export function remainingSlots(fuses: SlotFuse[], capacity: number): number {
  return Math.max(0, capacity - usedSlots(fuses));
}

export function canFit(fuses: SlotFuse[], capacity: number, newPoles: number): boolean {
  return remainingSlots(fuses, capacity) >= newPoles;
}

export function renderableSlots<F extends SlotFuse>(
  fuses: F[],
  capacity: number,
): RenderedSlot<F>[] {
  const placed = fuses
    .filter((f): f is F & { slotNumber: number } => f.slotNumber != null)
    .sort((a, b) => a.slotNumber - b.slotNumber);

  const out: RenderedSlot<F>[] = [];
  let cursor = 1;

  for (const fuse of placed) {
    while (cursor < fuse.slotNumber && cursor <= capacity) {
      out.push({ kind: 'empty', startSlot: cursor, poles: 1 });
      cursor += 1;
    }
    out.push({ kind: 'fuse', fuse, startSlot: fuse.slotNumber, poles: fuse.poles });
    cursor = fuse.slotNumber + fuse.poles;
  }

  while (cursor <= capacity) {
    out.push({ kind: 'empty', startSlot: cursor, poles: 1 });
    cursor += 1;
  }

  return out;
}
