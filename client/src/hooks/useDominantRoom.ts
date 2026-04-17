import { useMemo } from 'react';
import type { FuseWithSockets } from '@fusemapper/shared';
import { dominantRoomId } from '@fusemapper/shared';

export function useDominantRoom(fuse: FuseWithSockets) {
  return useMemo(
    () =>
      dominantRoomId({
        sockets: (fuse.sockets ?? []).map(s => ({
          roomId: s.roomId,
          devices: s.devices ?? [],
        })),
        junctionBoxes: (fuse.junctionBoxes ?? []).map(jb => ({
          roomId: jb.roomId,
          sockets: (jb.sockets ?? []).map(s => ({ roomId: s.roomId, devices: s.devices ?? [] })),
          devices: jb.devices ?? [],
        })),
        hardwiredDevices: fuse.hardwiredDevices ?? [],
      }),
    [fuse],
  );
}
