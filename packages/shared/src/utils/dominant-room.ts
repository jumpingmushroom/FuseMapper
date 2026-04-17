interface DeviceLike {
  roomId: string | null;
}

interface SocketLike {
  roomId: string | null;
  devices: DeviceLike[];
}

interface JunctionBoxLike {
  roomId: string | null;
  sockets: SocketLike[];
  devices: DeviceLike[];
}

export interface DominantRoomFuse {
  sockets: SocketLike[];
  junctionBoxes: JunctionBoxLike[];
  hardwiredDevices: DeviceLike[];
}

export const DOMINANCE_THRESHOLD = 0.5;

export function dominantRoomId(fuse: DominantRoomFuse): string | null {
  const counts = new Map<string, number>();
  let total = 0;

  const bump = (roomId: string | null) => {
    if (!roomId) return;
    counts.set(roomId, (counts.get(roomId) ?? 0) + 1);
    total += 1;
  };

  for (const socket of fuse.sockets) {
    for (const device of socket.devices) {
      bump(device.roomId ?? socket.roomId);
    }
  }

  for (const jb of fuse.junctionBoxes) {
    for (const device of jb.devices) {
      bump(device.roomId ?? jb.roomId);
    }
    for (const socket of jb.sockets) {
      for (const device of socket.devices) {
        bump(device.roomId ?? socket.roomId ?? jb.roomId);
      }
    }
  }

  for (const device of fuse.hardwiredDevices) {
    bump(device.roomId);
  }

  if (total === 0) return null;

  let bestRoom: string | null = null;
  let bestCount = 0;
  for (const [roomId, count] of counts) {
    if (count > bestCount) {
      bestRoom = roomId;
      bestCount = count;
    }
  }

  return bestCount / total > DOMINANCE_THRESHOLD ? bestRoom : null;
}
