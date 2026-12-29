import clsx from 'clsx';
import { renderableSlots } from '@fusemapper/shared';
import type { LoadStatus } from './LoadBar';

export interface HealthStripRow {
  slotCapacity: number;
  /** First slot number of the row in the panel-wide numbering. */
  startSlot?: number;
  fuses: { slotNumber: number | null; poles: number; loadStatus: LoadStatus }[];
}

interface HealthStripProps { rows: HealthStripRow[]; className?: string; }

const bgByStatus: Record<LoadStatus, string> = {
  safe: 'bg-status-safe',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  inactive: 'bg-status-inactive',
};

export function HealthStrip({ rows, className }: HealthStripProps) {
  return (
    <div className={clsx('flex flex-col gap-0.5', className)} aria-hidden>
      {rows.map((row, rIdx) => {
        const slots = renderableSlots(row.fuses, row.slotCapacity, row.startSlot);
        return (
          <div key={rIdx} className="flex items-stretch h-3 gap-0.5">
            {slots.map((slot, i) => (
              <div
                key={i}
                style={{ flexGrow: slot.poles, flexBasis: 0 }}
                className={clsx(
                  'h-full rounded-sm',
                  slot.kind === 'empty'
                    ? 'border border-dashed border-slate-300'
                    : bgByStatus[slot.fuse.loadStatus],
                )}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
