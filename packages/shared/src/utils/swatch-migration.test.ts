import { describe, it, expect } from 'vitest';
import { ROOM_SWATCHES, nearestSwatch, migrateRoomColors } from './swatch-migration.js';

describe('ROOM_SWATCHES', () => {
  it('has exactly 12 entries', () => {
    expect(ROOM_SWATCHES).toHaveLength(12);
  });

  it('uses uppercase #RRGGBB format', () => {
    for (const hex of ROOM_SWATCHES) {
      expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe('nearestSwatch', () => {
  it('maps identical hex to itself', () => {
    expect(nearestSwatch('#C83E3E')).toBe('#C83E3E');
  });

  it('maps close red to red swatch', () => {
    expect(nearestSwatch('#D22F2F')).toBe('#C83E3E');
  });

  it('maps gray to one of the gray swatches', () => {
    expect(['#525252', '#78716C', '#44403C']).toContain(nearestSwatch('#6B7280'));
  });

  it('handles lowercase input', () => {
    expect(nearestSwatch('#c83e3e')).toBe('#C83E3E');
  });

  it('returns first swatch for invalid hex', () => {
    expect(nearestSwatch('not-a-color')).toBe(ROOM_SWATCHES[0]);
  });
});

describe('migrateRoomColors', () => {
  it('maps rooms to their nearest swatch and returns a log', () => {
    const rooms = [
      { id: '1', name: 'Kitchen', color: '#FF00FF' },
      { id: '2', name: 'Bath', color: '#C83E3E' },
    ];
    const result = migrateRoomColors(rooms);

    expect(result.updates).toHaveLength(2);
    expect(result.updates[0]).toMatchObject({ id: '1', before: '#FF00FF', after: expect.stringMatching(/^#[0-9A-F]{6}$/) });
    expect(result.updates[1]).toMatchObject({ id: '2', before: '#C83E3E', after: '#C83E3E' });
    expect(result.migratedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
