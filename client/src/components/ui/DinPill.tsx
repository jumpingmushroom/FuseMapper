import clsx from 'clsx';
import { useDroppable } from '@dnd-kit/core';
import type { LoadStatus } from './LoadBar';

export type RailColor = 'rail-mcb' | 'rail-rcbo' | 'rail-rcd' | 'rail-main' | 'rail-spd';

interface FusePillProps {
  kind: 'fuse';
  circuitNumber: number | string;
  slotWidth: number;
  railColor: RailColor;
  status: LoadStatus;
  label: string;
  loadPercent?: number;
  onClick?: () => void;
  isDropTarget?: boolean;
  /** Provide to register this pill as a DnD drop target. Format: "pill-<fuseId>" */
  droppableId?: string;
}

interface EmptyPillProps {
  kind: 'empty';
  circuitNumber: number;
  slotWidth: 1;
  onClick?: () => void;
}

type DinPillProps = FusePillProps | EmptyPillProps;

const railBg: Record<RailColor, string> = {
  'rail-mcb': 'bg-rail-mcb',
  'rail-rcbo': 'bg-rail-rcbo',
  'rail-rcd': 'bg-rail-rcd',
  'rail-main': 'bg-rail-main',
  'rail-spd': 'bg-rail-spd',
};

const fillByStatus: Record<LoadStatus, string> = {
  safe: 'bg-status-safe/40',
  warning: 'bg-status-warning/40',
  danger: 'bg-status-danger/60',
  inactive: 'bg-status-inactive/30',
};

function FusePillInner(props: FusePillProps) {
  const { circuitNumber, slotWidth, railColor, status, label, onClick, droppableId } = props;

  const { setNodeRef, isOver } = useDroppable({
    id: droppableId ?? `pill-noop-${circuitNumber}`,
    disabled: !droppableId,
  });

  const isDropTarget = props.isDropTarget || (!!droppableId && isOver);

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      title={label}
      aria-label={`Circuit ${circuitNumber}: ${label}`}
      style={{ flexGrow: slotWidth, flexBasis: 0 }}
      className={clsx(
        'relative h-7 rounded-sm mx-0.5 focus-ring text-white flex items-center justify-center overflow-hidden',
        railBg[railColor],
        isDropTarget && 'ring-2 ring-white ring-offset-1',
      )}
      data-drop-target="din-pill"
    >
      <span className={clsx('absolute inset-x-0 bottom-0 h-[40%] transition-colors duration-300', fillByStatus[status])} />
      <span className="relative mono text-xs font-medium flex items-center gap-1">
        {status === 'danger' && <span aria-hidden>⚠</span>}
        {circuitNumber}
      </span>
      {slotWidth > 1 && (
        <span className="absolute inset-y-1 left-0 w-px bg-white/20" aria-hidden />
      )}
    </button>
  );
}

export function DinPill(props: DinPillProps) {
  if (props.kind === 'empty') {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`Empty slot ${props.circuitNumber}`}
        onClick={props.onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            props.onClick?.();
          }
        }}
        style={{ flexGrow: 1, flexBasis: 0 }}
        className="h-7 border border-dashed border-slate-300 rounded-sm mx-0.5 flex items-center justify-center mono text-xs text-slate-400 focus-ring"
      >
        {props.circuitNumber}
      </div>
    );
  }
  return <FusePillInner {...props} />;
}
