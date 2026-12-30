import type { DeviceWithRoom, FuseWithSockets } from '@fusemapper/shared';

/** Every device on a breaker, with the room it is in (its own, else its socket's or junction box's). */
export function breakerDevices(fuse: FuseWithSockets): { device: DeviceWithRoom; roomId: string | null }[] {
  const within = (devices: DeviceWithRoom[] | undefined, inherited: string | null) =>
    (devices ?? []).map(device => ({ device, roomId: device.roomId ?? inherited }));

  return [
    ...(fuse.sockets ?? []).flatMap(s => within(s.devices, s.roomId)),
    ...(fuse.junctionBoxes ?? []).flatMap(jb => [
      ...within(jb.devices, jb.roomId),
      ...(jb.sockets ?? []).flatMap(s => within(s.devices, s.roomId ?? jb.roomId)),
    ]),
    ...within(fuse.hardwiredDevices, null),
  ];
}
