import { describe, it, expect } from 'vitest';
import { dominantRoomId, type DominantRoomFuse } from './dominant-room.js';

const mkFuse = (partial: Partial<DominantRoomFuse> = {}): DominantRoomFuse => ({
  sockets: [],
  junctionBoxes: [],
  hardwiredDevices: [],
  ...partial,
});

describe('dominantRoomId', () => {
  it('returns null when fuse has no devices', () => {
    expect(dominantRoomId(mkFuse())).toBeNull();
  });

  it('returns null when no room dominates (≤ 50 %)', () => {
    const fuse = mkFuse({
      sockets: [
        { roomId: 'A', devices: [{ roomId: null }] },
        { roomId: 'B', devices: [{ roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBeNull();
  });

  it('returns roomId when one room > 50 %', () => {
    const fuse = mkFuse({
      sockets: [
        { roomId: 'A', devices: [{ roomId: null }, { roomId: null }] },
        { roomId: 'B', devices: [{ roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('A');
  });

  it('inherits room from socket when device.roomId is null', () => {
    const fuse = mkFuse({
      sockets: [{ roomId: 'LR', devices: [{ roomId: null }, { roomId: null }] }],
    });
    expect(dominantRoomId(fuse)).toBe('LR');
  });

  it('device.roomId overrides socket.roomId', () => {
    const fuse = mkFuse({
      sockets: [{ roomId: 'A', devices: [{ roomId: 'B' }] }],
    });
    expect(dominantRoomId(fuse)).toBe('B');
  });

  it('traverses junction-box sockets', () => {
    const fuse = mkFuse({
      junctionBoxes: [
        { roomId: null, sockets: [{ roomId: 'KIT', devices: [{ roomId: null }, { roomId: null }] }], devices: [] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('KIT');
  });

  it('counts junction-box-direct devices', () => {
    const fuse = mkFuse({
      junctionBoxes: [
        { roomId: 'JB-room', sockets: [], devices: [{ roomId: null }, { roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('JB-room');
  });

  it('counts hardwired devices on the fuse', () => {
    const fuse = mkFuse({
      hardwiredDevices: [{ roomId: 'HW' }, { roomId: 'HW' }, { roomId: 'OTHER' }],
    });
    expect(dominantRoomId(fuse)).toBe('HW');
  });
});
