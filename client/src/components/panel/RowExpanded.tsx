import type { RowWithFuses } from '@fusemapper/shared';
import { renderableSlots, usedSlots } from '@fusemapper/shared';
import { Edit2, ChevronDown, Plus } from 'lucide-react';
import { FuseNode } from './FuseNode';
import { Button } from '@/components/ui';
import { LoadIssues } from '../ui/LoadIssues';

interface RowExpandedProps {
  row: RowWithFuses;
  rowLabel: string;
  startSlot: number;
  totalKw: number;
  overloadedCount: number;
  nearLimitCount: number;
  panelId: string;
  onNavigateToSubPanel?: (subPanelId: string) => void;
  onCollapse: () => void;
  onEdit: () => void;
  onEmptyClick: (slot: number) => void;
}

export function RowExpanded({
  row, rowLabel, startSlot, totalKw, overloadedCount, nearLimitCount,
  panelId, onNavigateToSubPanel, onCollapse, onEdit, onEmptyClick,
}: RowExpandedProps) {
  return (
    <div id={`row-${row.id}`} className="mb-6">
      {/* Row Header */}
      <div className="flex items-center justify-between gap-3 mb-2 px-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCollapse}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft') { e.preventDefault(); onCollapse(); }
            }}
            className="text-ink-muted hover:text-ink transition-colors focus-ring"
            aria-label={`Collapse ${rowLabel}`}
          >
            <ChevronDown size={18} />
          </button>
          <h2 className="text-sm font-semibold text-ink truncate" title={rowLabel}>
            {rowLabel}
          </h2>
          <span className="mono text-xs text-ink-muted whitespace-nowrap">
            {usedSlots(row.fuses)} / {row.maxFuses} slots
          </span>
          <span className="mono text-xs text-ink-muted whitespace-nowrap">{totalKw.toFixed(1)} kW</span>
          <LoadIssues overloaded={overloadedCount} nearLimit={nearLimitCount} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onEdit}
          icon={<Edit2 size={14} />}
        >
          Edit
        </Button>
      </div>

      {/* Row Container */}
      <div className="card-surface border border-hairline rounded-lg p-4">
        <div className="flex gap-4 flex-wrap">
          {renderableSlots(row.fuses, row.maxFuses, startSlot).map((slot) => (
            slot.kind === 'fuse' ? (
              <div key={slot.fuse.id} className="flex-shrink-0">
                <FuseNode
                  fuse={slot.fuse}
                  panelId={panelId}
                  onNavigateToSubPanel={onNavigateToSubPanel}
                />
              </div>
            ) : (
              <button
                key={`empty-${slot.startSlot}`}
                type="button"
                onClick={() => onEmptyClick(slot.startSlot)}
                aria-label={`Add breaker in slot ${slot.startSlot}`}
                className="flex-shrink-0 mt-4 w-40 h-28 border-2 border-dashed border-hairline rounded-lg flex items-center justify-center gap-1 bg-surface text-xs text-ink-muted hover:border-ink-muted hover:text-ink transition-colors focus-ring"
              >
                <Plus size={14} aria-hidden />
                Slot {slot.startSlot}
              </button>
            )
          ))}
        </div>
      </div>
    </div>
  );
}
