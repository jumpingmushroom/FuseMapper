export interface SlotFuse {
  slotNumber: number | null;
  poles: number;
}

export interface FuseSlot<F extends SlotFuse> {
  kind: 'fuse';
  fuse: F;
  /** null when the fuse sits in the row but has no slot number yet. */
  startSlot: number | null;
  poles: number;
}

export interface EmptySlot {
  kind: 'empty';
  startSlot: number;
  poles: 1;
}

export type RenderedSlot<F extends SlotFuse> = FuseSlot<F> | EmptySlot;

export function usedSlots(fuses: Pick<SlotFuse, 'poles'>[]): number {
  return fuses.reduce((sum, f) => sum + f.poles, 0);
}

export function remainingSlots(fuses: SlotFuse[], capacity: number): number {
  return Math.max(0, capacity - usedSlots(fuses));
}

export function canFit(fuses: SlotFuse[], capacity: number, newPoles: number): boolean {
  return remainingSlots(fuses, capacity) >= newPoles;
}

/**
 * Slot numbers are unique across the whole panel (they double as circuit
 * numbers), so each row covers a range that continues from the row above:
 * row 1 is 1–10, row 2 is 11–20, and so on. Returns the row's first number.
 */
export function rowStartSlot(
  rows: { id: string; position: number; maxFuses: number }[],
  rowId: string,
): number {
  const row = rows.find(r => r.id === rowId);
  if (!row) return 1;
  return rows
    .filter(r => r.position < row.position)
    .reduce((start, r) => start + r.maxFuses, 1);
}

/** The fuse already occupying any of the slots a breaker would cover, if any. */
export function findSlotConflict<F extends SlotFuse & { id: string }>(
  panelFuses: F[],
  slotNumber: number,
  poles: number,
  excludeFuseId?: string,
): F | undefined {
  return panelFuses.find(f =>
    f.id !== excludeFuseId &&
    f.slotNumber != null &&
    slotNumber < f.slotNumber + f.poles &&
    f.slotNumber < slotNumber + poles);
}

/** First slot in the row's range with room for the breaker, or null if none. */
export function nextFreeSlot(
  panelFuses: (SlotFuse & { id: string })[],
  start: number,
  capacity: number,
  poles: number,
  excludeFuseId?: string,
): number | null {
  for (let slot = start; slot + poles <= start + capacity; slot++) {
    if (!findSlotConflict(panelFuses, slot, poles, excludeFuseId)) return slot;
  }
  return null;
}

/**
 * Lays out a row: fuses at their real position with gaps between them. Fuses
 * numbered outside the row's range, or not numbered, follow at the end and use
 * up trailing empty slots, so no fuse is ever hidden.
 */
export function renderableSlots<F extends SlotFuse>(
  fuses: F[],
  capacity: number,
  start = 1,
): RenderedSlot<F>[] {
  const end = start + capacity;
  const inRange = (f: F) => f.slotNumber != null && f.slotNumber >= start && f.slotNumber < end;
  const bySlot = (a: F, b: F) => (a.slotNumber ?? Infinity) - (b.slotNumber ?? Infinity) || 0;
  const placed = fuses.filter(inRange).sort(bySlot);
  const outside = fuses.filter(f => !inRange(f)).sort(bySlot);

  const out: RenderedSlot<F>[] = [];
  let cursor = start;
  const fillTo = (slot: number) => {
    for (; cursor < slot; cursor++) out.push({ kind: 'empty', startSlot: cursor, poles: 1 });
  };

  for (const fuse of placed) {
    fillTo(fuse.slotNumber!);
    out.push({ kind: 'fuse', fuse, startSlot: fuse.slotNumber, poles: fuse.poles });
    cursor = Math.max(cursor, fuse.slotNumber! + fuse.poles);
  }
  fillTo(end);

  for (let extra = usedSlots(outside); extra > 0 && out.at(-1)?.kind === 'empty'; extra--) out.pop();
  for (const fuse of outside) {
    out.push({ kind: 'fuse', fuse, startSlot: fuse.slotNumber, poles: fuse.poles });
  }
  return out;
}
