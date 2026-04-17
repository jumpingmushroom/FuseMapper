import clsx from 'clsx';

export type LoadStatus = 'safe' | 'warning' | 'danger' | 'inactive';

interface LoadBarProps {
  percent: number;
  status: LoadStatus;
  'aria-label'?: string;
  className?: string;
}

const statusBg: Record<LoadStatus, string> = {
  safe: 'bg-status-safe',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  inactive: 'bg-status-inactive',
};

export function LoadBar({ percent, status, className, ...rest }: LoadBarProps) {
  const fillWidth = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="meter"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={clsx('relative w-full h-1.5 bg-hairline/60 overflow-hidden', className)}
      {...rest}
    >
      <div
        data-role="fill"
        style={{ width: `${fillWidth}%` }}
        className={clsx('absolute inset-y-0 left-0 transition-[width] duration-300 ease-out', statusBg[status])}
      />
    </div>
  );
}
