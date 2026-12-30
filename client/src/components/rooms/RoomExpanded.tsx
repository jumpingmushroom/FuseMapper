import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateFuseLoad, type PanelWithRows, type Room } from '@fusemapper/shared';
import { useExpandedRow } from '@/stores/expandedRow';
import { FuseNode } from '@/components/panel/FuseNode';
import { breakerDevices } from './breakerDevices';

interface RoomExpandedProps {
  room: Room;
  panels: PanelWithRows[];
  rooms: Room[];
}

interface Feeding {
  panelId: string;
  panelName: string;
  rowId: string | null;
  place: string;
  fuse: PanelWithRows['rows'][number]['fuses'][number];
  loadPercent: number;
  deviceNames: { id: string; name: string }[];
}

export function RoomExpanded({ room, panels, rooms }: RoomExpandedProps) {
  const navigate = useNavigate();
  const expandRow = useExpandedRow(s => s.expand);

  const feeding = useMemo<Feeding[]>(() => {
    const out: Feeding[] = [];
    for (const panel of panels) {
      // panel.fuses holds every breaker of the panel, in a row or not.
      for (const fuse of panel.fuses ?? []) {
        const deviceNames = breakerDevices(fuse)
          .filter(d => d.roomId === room.id)
          .map(({ device }) => ({ id: device.id, name: device.name }));
        if (deviceNames.length === 0) continue;
        const row = panel.rows?.find(r => r.id === fuse.rowId);
        out.push({
          panelId: panel.id, panelName: panel.name, rowId: fuse.rowId,
          place: row ? `${row.label || `Row ${row.position + 1}`} · #${fuse.slotNumber ?? '–'}` : 'Not in a row',
          fuse, loadPercent: calculateFuseLoad(fuse).loadPercentage, deviceNames,
        });
      }
    }
    return out.sort((a, b) => b.loadPercent - a.loadPercent);
  }, [panels, room.id]);

  return (
    <section className="p-4 space-y-6">
      <h3 className="text-base font-medium text-ink">Breakers feeding this room ({feeding.length})</h3>
      {feeding.length > 0 ? (
        <div className="flex flex-wrap gap-4">
          {feeding.map(f => (
            <FuseNode
              key={f.fuse.id}
              fuse={f.fuse}
              rooms={rooms}
              onOpenSettings={() => {}}
              readOnly
              onJump={() => { navigate(`/panels/${f.panelId}`); if (f.rowId) expandRow(f.rowId); }}
            />
          ))}
        </div>
      ) : null}
      <h3 className="text-base font-medium text-ink">Devices in {room.name}</h3>
      <ul className="divide-y divide-hairline">
        {feeding.flatMap(f => f.deviceNames.map(d => (
          <li key={`${f.fuse.id}-${d.id}`} className="py-2 flex items-baseline justify-between">
            <span className="text-sm text-ink">{d.name}</span>
            <span className="mono text-xs text-ink-muted">
              {f.panelName} · {f.place}
            </span>
          </li>
        )))}
        {feeding.length === 0 && (
          <li className="py-4 text-sm text-ink-muted">No breakers feed this room yet.</li>
        )}
      </ul>
    </section>
  );
}
