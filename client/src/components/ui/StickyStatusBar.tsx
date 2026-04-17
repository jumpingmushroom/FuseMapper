import type { ReactNode } from 'react';
import { Breadcrumb, type BreadcrumbSegment } from './Breadcrumb';
import { StatusChip } from './StatusChip';
import type { LoadStatus } from './LoadBar';
import { Settings, Printer } from 'lucide-react';

interface StickyStatusBarProps {
  segments: BreadcrumbSegment[];
  onBack?: () => void;
  mainChipKind: 'main' | 'feed' | 'missing';
  mainChipText: string;
  onOpenPanelSettings: () => void;
  onPrint: () => void;
  totalKw?: number;
  maxKw?: number;
  loadPercent?: number;
  loadStatus?: LoadStatus;
  overloadedCount?: number;
  warningCount?: number;
  rightExtra?: ReactNode;
}

const railByKind: Record<StickyStatusBarProps['mainChipKind'], string> = {
  main: 'bg-rail-main',
  feed: 'bg-rail-rcbo',
  missing: 'bg-status-inactive',
};

export function StickyStatusBar(props: StickyStatusBarProps) {
  const {
    segments, onBack,
    mainChipKind, mainChipText, onOpenPanelSettings, onPrint,
    totalKw, maxKw, loadPercent, loadStatus,
    overloadedCount = 0, warningCount = 0,
    rightExtra,
  } = props;

  const showLoad = mainChipKind !== 'missing' && totalKw != null && maxKw != null && loadPercent != null && loadStatus;

  return (
    <div className="sticky top-0 z-20 bg-paper border-b border-hairline h-14 flex items-center gap-6 px-8">
      <Breadcrumb segments={segments} onBack={onBack} />
      <button
        type="button"
        onClick={onOpenPanelSettings}
        className="mono text-sm inline-flex items-center gap-2 hover:text-ink focus-ring rounded px-2 py-1"
      >
        <span className={`w-1 h-4 rounded-sm ${railByKind[mainChipKind]}`} aria-hidden />
        {mainChipText}
      </button>
      {showLoad ? (
        <div className="flex items-center gap-2">
          <StatusChip percent={loadPercent!} status={loadStatus!} totalKw={totalKw!} />
          <span className="mono text-xs text-ink-muted">/ {maxKw!.toFixed(1)} kW</span>
        </div>
      ) : null}
      <div className="flex items-center gap-3 text-xs">
        {overloadedCount > 0 && (
          <span className="text-status-danger mono" aria-label={`${overloadedCount} overloaded`}>
            ⚠ {overloadedCount} overloaded
          </span>
        )}
        {warningCount > 0 && (
          <span className="text-status-warning mono" aria-label={`${warningCount} warning`}>
            ◐ {warningCount} warning
          </span>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        {rightExtra}
        <button type="button" onClick={onPrint} aria-label="Print panel" className="btn-ghost btn-sm"><Printer size={16} /></button>
        <button type="button" onClick={onOpenPanelSettings} aria-label="Panel settings" className="btn-ghost btn-sm"><Settings size={16} /></button>
      </div>
    </div>
  );
}
