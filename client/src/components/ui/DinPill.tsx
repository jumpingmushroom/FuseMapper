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
      aria-label={`Breaker ${circuitNumber} ${label}`}
      style={{ flexGrow: slotWidth, flexBasis: 0 }}
      className={clsx(
        'relative h-10 rounded-sm mx-0.5 focus-ring text-white flex items-center justify-center overflow-hidden',
        railBg[railColor],
        isDropTarget && 'ring-2 ring-white ring-offset-1',
      )}
      data-drop-target="din-pill"
    >
      <span className={clsx('absolute inset-x-0 bottom-0 h-[40%] transition-colors duration-300', fillByStatus[status])} />
      <span className="relative w-full px-1 text-xs leading-4 font-medium flex flex-col items-center [container-type:inline-size]">
        <span className="mono whitespace-nowrap">
          {status === 'danger' && <span aria-hidden>⚠ </span>}
          {circuitNumber}{' '}
        </span>
        {/* Only where the pill is wide enough to show more than a letter or two */}
        <span className="hidden [@container(min-width:2.5rem)]:block max-w-full truncate">{label}</span>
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
      <button
        type="button"
        aria-label={`Add breaker in slot ${props.circuitNumber}`}
        title={`Add breaker in slot ${props.circuitNumber}`}
        onClick={props.onClick}
        style={{ flexGrow: 1, flexBasis: 0 }}
        className="h-10 border border-dashed border-slate-300 rounded-sm mx-0.5 flex items-center justify-center mono text-xs text-ink-muted hover:border-ink-muted hover:text-ink focus-ring"
      >
        {props.circuitNumber}
      </button>
    );
  }
  return <FusePillInner {...props} />;
}
