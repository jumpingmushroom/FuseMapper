import { Link } from 'react-router-dom';
import { MapPin, Trash2 } from 'lucide-react';
import { calculateFuseLoad, rowStartSlot } from '@fusemapper/shared';
import type { PanelWithRows } from '@fusemapper/shared';
import { HealthStrip } from '@/components/ui/HealthStrip';
import type { HealthStripRow } from '@/components/ui/HealthStrip';
import { LoadIssues } from '@/components/ui/LoadIssues';
import { computePanelLoad } from '@/pages/panel-summary';

interface PanelCardProps {
  panel: PanelWithRows;
  onDelete: (panel: PanelWithRows) => void;
}

export function PanelCard({ panel, onDelete }: PanelCardProps) {
  const rows = panel.rows ?? [];

  const healthRows: HealthStripRow[] = rows.map((row) => ({
    slotCapacity: row.maxFuses,
    startSlot: rowStartSlot(rows, row.id),
    fuses: row.fuses.map((f) => ({
      slotNumber: f.slotNumber,
      poles: f.poles,
      loadStatus: f.isActive ? calculateFuseLoad(f).status : 'inactive',
    })),
  }));

  const { totalKw, loadPercent, overloadedCount, nearLimitCount, breakerCount } = computePanelLoad(panel);
  const supply = panel.mainBreakerAmperage != null
    ? `Main ${panel.mainBreakerAmperage}A`
    : panel.feedAmperage != null ? `Feed ${panel.feedAmperage}A` : null;

  return (
    <div className="relative card-surface flex flex-col overflow-hidden hover:shadow-md transition-shadow">
      {/* Delete button */}
      <button
        type="button"
        onClick={() => onDelete(panel)}
        className="absolute top-3 right-3 p-1.5 text-ink-muted hover:text-status-danger hover:bg-paper rounded btn-ghost"
        aria-label={`Delete ${panel.name}`}
      >
        <Trash2 size={16} />
      </button>

      <Link to={`/panels/${panel.id}`} className="flex flex-col gap-3 p-4 pr-10">
        {/* Sub-panel chip */}
        {panel.parentFuseId && (
          <span className="self-start text-xs bg-rail-rcbo/10 text-rail-rcbo px-2 py-0.5 rounded mono">
            Sub-panel
          </span>
        )}

        {/* Name */}
        <h2 className="text-lg font-medium text-ink leading-snug">{panel.name}</h2>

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
          {supply && (
            <span>
              {supply}
              {breakerCount > 0 && loadPercent != null && ` · ${totalKw.toFixed(1)} kW (${Math.round(loadPercent)}%)`}
            </span>
          )}
          <span>{breakerCount} breaker{breakerCount !== 1 ? 's' : ''}</span>
          <LoadIssues overloaded={overloadedCount} nearLimit={nearLimitCount} />
        </div>
      </Link>
    </div>
  );
}
