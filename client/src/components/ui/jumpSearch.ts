import type { FuseWithSockets, PanelWithRows, Room } from '@fusemapper/shared';
import { breakerDevices } from '../rooms/breakerDevices';
import type { PickItem } from './PickList';

export interface JumpHit extends PickItem {
  panelId?: string;
  rowId?: string | null;
  fuseId?: string;
  roomId?: string;
}

export function breakerName(fuse: Pick<FuseWithSockets, 'label' | 'slotNumber'>): string {
  return fuse.label || (fuse.slotNumber != null ? `Breaker ${fuse.slotNumber}` : 'Unnamed breaker');
}

/** Finds panels, rooms, breakers (by name or slot number) and the devices on them. */
export function searchJump(panels: PanelWithRows[], rooms: Room[], query: string): JumpHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches = (text: string | null) => !!text?.toLowerCase().includes(q);

  const breakers: JumpHit[] = [];
  const devices: JumpHit[] = [];
  for (const panel of panels) {
    // The API lists every breaker in panel.fuses, assigned to a row or not.
    for (const fuse of panel.fuses ?? []) {
      const name = breakerName(fuse);
      const target = { panelId: panel.id, rowId: fuse.rowId, fuseId: fuse.id };
      if (matches(name) || String(fuse.slotNumber) === q) {
        const slot = fuse.slotNumber != null ? ` · slot ${fuse.slotNumber}` : '';
        breakers.push({ ...target, id: fuse.id, group: 'Breakers', label: name, detail: panel.name + slot });
      }
      for (const { device } of breakerDevices(fuse)) {
        if (matches(device.name)) {
          devices.push({ ...target, id: device.id, group: 'Devices', label: device.name, detail: `${panel.name} · ${name}` });
        }
      }
    }
  }

  return [
    ...panels
      .filter(p => matches(p.name) || matches(p.location))
      .map(p => ({ id: p.id, group: 'Panels', label: p.name, detail: p.location ?? undefined, panelId: p.id })),
    ...rooms
      .filter(r => matches(r.name) || matches(r.code))
      .map(r => ({ id: r.id, group: 'Rooms', label: r.name, detail: r.code ?? undefined, roomId: r.id })),
    ...breakers,
    ...devices,
  ];
}
