import { describe, it, expect } from 'vitest';
import { usedSlots, remainingSlots, canFit, renderableSlots, type SlotFuse } from './slot-capacity.js';

const f = (slotNumber: number | null, poles = 1): SlotFuse => ({ slotNumber, poles });

describe('slot-capacity', () => {
  it('sums poles for used-slots', () => {
    expect(usedSlots([f(1, 1), f(2, 2), f(4, 3)])).toBe(6);
  });

  it('ignores fuses without a slot number', () => {
    expect(usedSlots([f(1, 1), f(null, 2)])).toBe(1);
  });

  it('computes remaining against capacity', () => {
    expect(remainingSlots([f(1, 1), f(2, 2)], 10)).toBe(7);
  });

  it('returns 0 remaining when at or over capacity', () => {
    expect(remainingSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 1)], 10)).toBe(0);
    expect(remainingSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 2)], 10)).toBe(0);
  });

  it('canFit respects poles', () => {
    expect(canFit([f(1, 5)], 10, 3)).toBe(true);
    expect(canFit([f(1, 8)], 10, 3)).toBe(false);
  });

  it('renders slots as an ordered fuse-or-empty array', () => {
    const fuses: SlotFuse[] = [f(1, 1), f(2, 3), f(5, 1)];
    const slots = renderableSlots(fuses, 6);
    expect(slots).toEqual([
      { kind: 'fuse', fuse: fuses[0], startSlot: 1, poles: 1 },
      { kind: 'fuse', fuse: fuses[1], startSlot: 2, poles: 3 },
      { kind: 'fuse', fuse: fuses[2], startSlot: 5, poles: 1 },
      { kind: 'empty', startSlot: 6, poles: 1 },
    ]);
  });

  it('marks legacy rows over capacity without throwing', () => {
    const slots = renderableSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 3)], 10);
    expect(slots.at(-1)).toEqual({ kind: 'fuse', fuse: { slotNumber: 10, poles: 3 }, startSlot: 10, poles: 3 });
    expect(slots.filter(s => s.kind === 'empty').length).toBe(0);
  });
});
