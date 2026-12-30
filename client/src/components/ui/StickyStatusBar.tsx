import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Breadcrumb, type BreadcrumbSegment } from './Breadcrumb';
import { StatusChip } from './StatusChip';
import { LoadIssues } from './LoadIssues';
import type { LoadStatus } from './LoadBar';
import type { PrintLanguage } from '../panel/PrintableCircuitList';
import { Settings, Printer } from 'lucide-react';

interface StickyStatusBarProps {
  segments: BreadcrumbSegment[];
  onBack?: () => void;
  mainChipKind: 'main' | 'feed' | 'missing';
  mainChipText: string;
  onOpenPanelSettings: () => void;
  onPrint: (language: PrintLanguage) => void;
  totalKw?: number;
  maxKw?: number;
  loadPercent?: number;
  loadStatus?: LoadStatus;
  overloadedCount?: number;
  nearLimitCount?: number;
  warningCount?: number;
}

const railByKind: Record<StickyStatusBarProps['mainChipKind'], string> = {
  main: 'bg-rail-main',
  feed: 'bg-rail-rcbo',
  missing: 'bg-status-inactive',
};

const printItemClass = 'px-4 py-2 text-sm hover:bg-hairline/60 data-[highlighted]:bg-hairline/60 cursor-pointer outline-none';

export function StickyStatusBar(props: StickyStatusBarProps) {
  const {
    segments, onBack,
    mainChipKind, mainChipText, onOpenPanelSettings, onPrint,
    totalKw, maxKw, loadPercent, loadStatus,
    overloadedCount = 0, nearLimitCount = 0, warningCount = 0,
  } = props;

  const showLoad = mainChipKind !== 'missing' && totalKw != null && maxKw != null && loadPercent != null && loadStatus;

  return (
    <div className="sticky top-0 z-20 bg-paper border-b border-hairline min-h-14 py-2 flex items-center gap-6 px-8">
      <Breadcrumb segments={segments} onBack={onBack} />
      <button
        type="button"
        onClick={onOpenPanelSettings}
        className="mono text-sm whitespace-nowrap inline-flex items-center gap-2 hover:text-ink focus-ring rounded px-2 py-1"
      >
        <span className={`w-1 h-4 rounded-sm ${railByKind[mainChipKind]}`} aria-hidden />
        {mainChipText}
      </button>
      {showLoad ? (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <StatusChip percent={loadPercent!} status={loadStatus!} totalKw={totalKw!} />
          <span className="mono text-xs text-ink-muted">/ {maxKw!.toFixed(1)} kW</span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 text-xs">
        <LoadIssues overloaded={overloadedCount} nearLimit={nearLimitCount} />
        {warningCount > 0 && (
          <span className="text-ink-muted mono whitespace-nowrap">
            {warningCount} above 70%
          </span>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" aria-label="Print panel" className="btn-ghost btn-sm"><Printer size={16} /></button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="bg-surface card-surface py-1 z-50 whitespace-nowrap" sideOffset={8} align="end">
              <DropdownMenu.Label className="px-4 py-1 text-xs text-ink-muted">Print circuit list in</DropdownMenu.Label>
              <DropdownMenu.Item onClick={() => onPrint('no')} className={printItemClass}>Norwegian</DropdownMenu.Item>
              <DropdownMenu.Item onClick={() => onPrint('en')} className={printItemClass}>English</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <button type="button" onClick={onOpenPanelSettings} aria-label="Panel settings" className="btn-ghost btn-sm"><Settings size={16} /></button>
      </div>
    </div>
  );
}
