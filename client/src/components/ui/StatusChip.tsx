import clsx from 'clsx';
import type { LoadStatus } from './LoadBar';

interface StatusChipProps {
  percent: number;
  status: LoadStatus;
  totalKw: number;
  className?: string;
}

const statusText: Record<LoadStatus, string> = {
  safe: 'text-status-safe',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
  inactive: 'text-status-inactive',
};

const statusGlyph: Record<LoadStatus, string | null> = {
  safe: null,
  warning: '◐',
  danger: '⚠',
  inactive: null,
};

export function StatusChip({ percent, status, totalKw, className }: StatusChipProps) {
  return (
    <span className={clsx('mono text-xs inline-flex items-center gap-1 whitespace-nowrap', statusText[status], className)}>
      {statusGlyph[status] ? <span aria-hidden>{statusGlyph[status]}</span> : null}
      <span>{totalKw.toFixed(1)} kW</span>
      <span>·</span>
      <span>{Math.round(percent)}%</span>
    </span>
  );
}
