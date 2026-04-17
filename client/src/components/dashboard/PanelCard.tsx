import { Link } from 'react-router-dom';
import { MapPin, Trash2 } from 'lucide-react';
import { calculateLoad } from '@fusemapper/shared';
import type { PanelWithRows, RowWithFuses, FuseWithSockets } from '@fusemapper/shared';
import { HealthStrip } from '@/components/ui/HealthStrip';
import type { HealthStripRow } from '@/components/ui/HealthStrip';
import type { LoadStatus } from '@/components/ui/LoadBar';

interface PanelCardProps {
  panel: PanelWithRows;
  onDelete: (id: string) => void;
}

function fuseLoadStatus(fuse: FuseWithSockets): LoadStatus {
  if (!fuse.isActive) return 'inactive';
  const load = calculateLoad({
    fuseId: fuse.id,
    amperage: fuse.amperage,
    sockets: fuse.sockets,
    junctionBoxes: fuse.junctionBoxes,
    hardwiredDevices: fuse.hardwiredDevices,
  });
  if (load.loadPercentage >= 90) return 'danger';
  if (load.loadPercentage >= 70) return 'warning';
  return 'safe';
}

export function PanelCard({ panel, onDelete }: PanelCardProps) {
  const rows = panel.rows ?? [];

  const healthRows: HealthStripRow[] = rows.map((row: RowWithFuses) => ({
    slotCapacity: row.maxFuses,
    fuses: row.fuses.map((f: FuseWithSockets) => ({
      slotNumber: f.slotNumber,
      poles: f.poles,
      loadStatus: fuseLoadStatus(f),
    })),
  }));

  // Panel-level metrics
  const allFuses = rows.flatMap((r: RowWithFuses) => r.fuses);
  const totalFuses = allFuses.length;

  const totalWattage = allFuses.reduce((sum, fuse) => {
    const load = calculateLoad({
      fuseId: fuse.id,
      amperage: fuse.amperage,
      sockets: fuse.sockets,
      junctionBoxes: fuse.junctionBoxes,
      hardwiredDevices: fuse.hardwiredDevices,
    });
    return sum + load.totalWattage;
  }, 0);
  const totalKw = totalWattage / 1000;

  const maxWattage = panel.mainBreakerAmperage ? panel.mainBreakerAmperage * 230 : 0;
  const loadPercent = maxWattage > 0 ? Math.round((totalWattage / maxWattage) * 100) : 0;

  const overloadedCount = allFuses.filter(f => {
    const load = calculateLoad({
      fuseId: f.id,
      amperage: f.amperage,
      sockets: f.sockets,
      junctionBoxes: f.junctionBoxes,
      hardwiredDevices: f.hardwiredDevices,
    });
    return load.loadPercentage > 100;
  }).length;

  const isSubPanel = !!panel.parentFuseId;

  return (
    <div className="relative card-surface flex flex-col overflow-hidden hover:shadow-md transition-shadow">
      {/* Delete button */}
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); onDelete(panel.id); }}
        className="absolute top-3 right-3 p-1.5 text-ink-muted hover:text-status-danger hover:bg-paper rounded btn-ghost"
        aria-label="Delete panel"
      >
        <Trash2 size={16} />
      </button>

      <Link to={`/panels/${panel.id}`} className="flex flex-col gap-3 p-4 pr-10">
        {/* Sub-panel chip */}
        {isSubPanel && (
          <span className="self-start text-xs bg-rail-rcbo/10 text-rail-rcbo px-2 py-0.5 rounded mono">
            Sub-panel
          </span>
        )}

        {/* Name */}
        <h3 className="text-lg font-medium text-ink leading-snug">{panel.name}</h3>

        {/* Location */}
        {panel.location && (
          <div className="flex items-center gap-1 text-xs text-ink-muted">
            <MapPin size={11} aria-hidden />
            <span>{panel.location}</span>
          </div>
        )}

        {/* Health strip */}
        {healthRows.length > 0 && (
          <HealthStrip rows={healthRows} className="mt-1" />
        )}

        {/* Metrics */}
        <div className="flex flex-wrap gap-3 mono text-xs text-ink-muted pt-1 border-t border-hairline">
          {panel.mainBreakerAmperage != null && (
            <span>
              Main {panel.mainBreakerAmperage}A
              {totalFuses > 0 && ` · ${totalKw.toFixed(1)} kW (${loadPercent}%)`}
            </span>
          )}
          <span>{totalFuses} fuse{totalFuses !== 1 ? 's' : ''}</span>
          {overloadedCount > 0 && (
            <span className="text-status-danger">⚠ {overloadedCount} overloaded</span>
          )}
        </div>
      </Link>
    </div>
  );
}
