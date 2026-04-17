import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateLoad, type PanelWithRows, type Room } from '@fusemapper/shared';
import { useExpandedRow } from '@/stores/expandedRow';
import { FuseNode } from '@/components/panel/FuseNode';

interface RoomExpandedProps {
  room: Room;
  panels: PanelWithRows[];
  rooms: Room[];
}

interface Feeding {
  panelId: string;
  panelName: string;
  rowId: string;
  rowLabel: string;
  fuse: PanelWithRows['rows'][number]['fuses'][number];
  loadPercent: number;
  deviceNames: string[];
}

export function RoomExpanded({ room, panels, rooms }: RoomExpandedProps) {
  const navigate = useNavigate();
  const expandRow = useExpandedRow(s => s.expand);

  const feeding = useMemo<Feeding[]>(() => {
    const out: Feeding[] = [];
    for (const panel of panels) {
      for (const row of panel.rows ?? []) {
        for (const fuse of row.fuses ?? []) {
          const deviceNames: string[] = [];
          const collect = (device: { roomId: string | null; name: string }, inheritedRoomId?: string | null) => {
            const effective = device.roomId ?? inheritedRoomId ?? null;
            if (effective === room.id) deviceNames.push(device.name);
          };
          for (const s of fuse.sockets ?? []) {
            for (const d of s.devices ?? []) collect(d, s.roomId);
          }
          for (const jb of fuse.junctionBoxes ?? []) {
            for (const d of jb.devices ?? []) collect(d, jb.roomId);
            for (const s of jb.sockets ?? []) {
              for (const d of s.devices ?? []) collect(d, s.roomId ?? jb.roomId);
            }
          }
          for (const d of fuse.hardwiredDevices ?? []) collect(d);
          if (deviceNames.length > 0) {
            const load = calculateLoad({
              fuseId: fuse.id, amperage: fuse.amperage,
              sockets: fuse.sockets ?? [], junctionBoxes: fuse.junctionBoxes ?? [],
              hardwiredDevices: fuse.hardwiredDevices ?? [],
            });
            out.push({
              panelId: panel.id, panelName: panel.name,
              rowId: row.id, rowLabel: row.label ?? `Row ${row.position}`,
              fuse, loadPercent: load.loadPercentage, deviceNames,
            });
          }
        }
      }
    }
    return out.sort((a, b) => b.loadPercent - a.loadPercent);
  }, [panels, room.id]);

  return (
    <section className="p-4 space-y-6">
      <h3 className="text-base font-medium text-ink">Feeding circuits ({feeding.length})</h3>
      {feeding.length > 0 ? (
        <div className="flex flex-wrap gap-4">
          {feeding.map(f => (
            <FuseNode
              key={f.fuse.id}
              fuse={f.fuse}
              rooms={rooms}
              onOpenSettings={() => {}}
              readOnly
              onJump={() => { navigate(`/panels/${f.panelId}`); expandRow(f.rowId); }}
            />
          ))}
        </div>
      ) : null}
      <h3 className="text-base font-medium text-ink">Devices in {room.name}</h3>
      <ul className="divide-y divide-hairline">
        {feeding.flatMap(f => f.deviceNames.map(name => (
          <li key={`${f.fuse.id}-${name}`} className="py-2 flex items-baseline justify-between">
            <span className="text-sm text-ink">{name}</span>
            <span className="mono text-xs text-ink-muted">
              {f.panelName} · {f.rowLabel} · #{f.fuse.slotNumber}
            </span>
          </li>
        )))}
        {feeding.length === 0 && (
          <li className="py-4 text-sm text-ink-muted">No circuits currently feed this room.</li>
        )}
      </ul>
    </section>
  );
}
