import { ChevronRight, Pencil } from 'lucide-react';
import { DinRailStrip, type StripFuse } from '../ui/DinRailStrip';

interface RowCollapsedProps {
  rowId: string;
  rowLabel: string;
  capacity: number;
  usedSlots: number;
  fuses: StripFuse[];
  totalKw: number;
  overloadedCount: number;
  onExpand: () => void;
  onEdit: () => void;
  onPillClick: (fuseId: string) => void;
  onEmptyClick: (slot: number) => void;
}

export function RowCollapsed({
  rowLabel, capacity, usedSlots, fuses, totalKw, overloadedCount,
  onExpand, onEdit, onPillClick, onEmptyClick,
}: RowCollapsedProps) {
  return (
    <div className="flex items-center gap-4 h-12 px-2 bg-surface border-b border-hairline last:border-b-0">
      <button type="button" onClick={onExpand} aria-label={`Expand ${rowLabel}`} className="btn-ghost btn-sm">
        <ChevronRight size={16} />
      </button>
      <div className="w-32 shrink-0 flex items-baseline gap-2">
        <span className="text-base font-medium text-ink">{rowLabel}</span>
        <span className="mono text-xs text-ink-muted">{usedSlots} / {capacity} slots</span>
      </div>
      <div className="flex-1 min-w-0">
        <DinRailStrip capacity={capacity} fuses={fuses} onPillClick={onPillClick} onEmptyClick={onEmptyClick} />
      </div>
      <div className="w-40 shrink-0 flex items-center justify-end gap-3">
        <span className="mono text-sm text-ink-muted">{totalKw.toFixed(1)} kW</span>
        {overloadedCount > 0 && (
          <span className="mono text-xs text-status-danger" aria-label={`${overloadedCount} overloaded`}>
            ⚠ {overloadedCount}
          </span>
        )}
        <button type="button" onClick={onEdit} aria-label={`Edit ${rowLabel}`} className="btn-ghost btn-sm">
          <Pencil size={14} />
        </button>
      </div>
    </div>
  );
}
