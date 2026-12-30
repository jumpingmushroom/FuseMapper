import { renderableSlots, type SlotFuse } from '@fusemapper/shared';
import { DinPill, type RailColor } from './DinPill';
import type { LoadStatus } from './LoadBar';

export interface StripFuse extends SlotFuse {
  id: string;
  label: string;
  type: 'MCB' | 'RCBO' | 'RCD' | 'MAIN' | 'SPD' | 'DIN_DEVICE';
  loadPercent: number;
  loadStatus: LoadStatus;
}

interface DinRailStripProps {
  capacity: number;
  /** First slot number this row covers. */
  startSlot: number;
  fuses: StripFuse[];
  onPillClick?: (fuseId: string) => void;
  onEmptyClick?: (slot: number) => void;
}

const railByType: Record<StripFuse['type'], RailColor> = {
  MCB: 'rail-mcb',
  RCBO: 'rail-rcbo',
  RCD: 'rail-rcd',
  MAIN: 'rail-main',
  SPD: 'rail-spd',
  DIN_DEVICE: 'rail-mcb',
};

export function DinRailStrip({ capacity, startSlot, fuses, onPillClick, onEmptyClick }: DinRailStripProps) {
  const slots = renderableSlots(fuses, capacity, startSlot);
  return (
    <div className="flex items-stretch w-full" role="group" aria-label="DIN rail">
      {slots.map((slot, i) => (
        slot.kind === 'fuse' ? (
          <DinPill
            key={`f-${slot.fuse.id}`}
            kind="fuse"
            circuitNumber={slot.startSlot ?? '–'}
            slotWidth={slot.poles}
            railColor={railByType[slot.fuse.type]}
            status={slot.fuse.loadStatus}
            label={slot.fuse.label}
            loadPercent={slot.fuse.loadPercent}
            onClick={() => onPillClick?.(slot.fuse.id)}
            droppableId={`pill-${slot.fuse.id}`}
          />
        ) : (
          <DinPill
            key={`e-${slot.startSlot}-${i}`}
            kind="empty"
            circuitNumber={slot.startSlot}
            slotWidth={1}
            onClick={() => onEmptyClick?.(slot.startSlot)}
          />
        )
      ))}
    </div>
  );
}
