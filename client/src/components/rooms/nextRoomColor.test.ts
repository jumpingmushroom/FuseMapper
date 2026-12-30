import { describe, expect, it } from 'vitest';
import { ROOM_SWATCHES } from '@fusemapper/shared';
import { nextRoomColor } from './nextRoomColor';

describe('nextRoomColor', () => {
  it('picks the first unused swatch, then the least used', () => {
    expect(nextRoomColor([])).toBe(ROOM_SWATCHES[0]);
    expect(nextRoomColor([{ color: ROOM_SWATCHES[0].toLowerCase() }])).toBe(ROOM_SWATCHES[1]);
    const all = ROOM_SWATCHES.map(color => ({ color }));
    expect(nextRoomColor([...all, all[0]])).toBe(ROOM_SWATCHES[1]);
  });
});
