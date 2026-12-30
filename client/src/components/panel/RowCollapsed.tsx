import { useEffect, useRef } from 'react';
import { ChevronRight, Pencil } from 'lucide-react';
import { useDroppable } from '@dnd-kit/core';
import { useExpandedRow } from '@/stores/expandedRow';
import { DinRailStrip, type StripFuse } from '../ui/DinRailStrip';
import { LoadIssues } from '../ui/LoadIssues';

interface RowCollapsedProps {
  rowId: string;
  rowLabel: string;
  capacity: number;
  startSlot: number;
  usedSlots: number;
  fuses: StripFuse[];
  totalKw: number;
  overloadedCount: number;
  nearLimitCount: number;
  /** Omit where rows cannot expand (tablet); hides the chevron. */
  onExpand?: () => void;
  onEdit: () => void;
  onPillClick: (fuseId: string) => void;
  onEmptyClick: (slot: number) => void;
}

export function RowCollapsed({
  rowId, rowLabel, capacity, startSlot, usedSlots, fuses, totalKw, overloadedCount, nearLimitCount,
  onExpand, onEdit, onPillClick, onEmptyClick,
}: RowCollapsedProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `row-body-${rowId}` });
  const expand = useExpandedRow(s => s.expand);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOver) {
      timerRef.current = window.setTimeout(() => expand(rowId), 400);
    } else {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isOver, rowId, expand]);

  return (
    <div
      id={`row-${rowId}`}
      ref={setNodeRef}
      className="flex items-center gap-3 min-h-12 py-1 px-2 bg-surface border-b border-hairline last:border-b-0"
    >
      {onExpand && (
        <button
          type="button"
          onClick={onExpand}
          onKeyDown={e => {
            if (e.key === 'ArrowRight') { e.preventDefault(); onExpand(); }
          }}
          aria-label={`Expand ${rowLabel}`}
          className="btn-ghost btn-sm focus-ring"
        >
          <ChevronRight size={16} />
        </button>
      )}
      <div className="w-36 shrink-0">
        <div className="text-base font-medium text-ink truncate" title={rowLabel}>{rowLabel}</div>
        <div className="mono text-xs text-ink-muted whitespace-nowrap">{usedSlots} / {capacity} slots</div>
      </div>
      <div className="flex-1 min-w-0">
        <DinRailStrip
          capacity={capacity}
          startSlot={startSlot}
          fuses={fuses}
          onPillClick={onPillClick}
          onEmptyClick={onEmptyClick}
        />
      </div>
      <div className="w-28 shrink-0 flex flex-col items-end">
        <span className="mono text-sm text-ink-muted">{totalKw.toFixed(1)} kW</span>
        <LoadIssues overloaded={overloadedCount} nearLimit={nearLimitCount} />
      </div>
      <button type="button" onClick={onEdit} aria-label={`Edit ${rowLabel}`} className="btn-ghost btn-sm">
        <Pencil size={14} />
      </button>
    </div>
  );
}
