import type { BreadcrumbSegment } from '@/components/ui/Breadcrumb';
import type { PanelWithRows } from '@fusemapper/shared';
import { calculateFuseLoad, countLoadIssues, maxWattageFor, statusOf } from '@fusemapper/shared';
import type { LoadStatus } from '@/components/ui/LoadBar';
import type { PanelHierarchyItem } from '@/api/panels';

export type ChipKind = 'main' | 'feed' | 'missing';

/** Determine the chip kind for the main-breaker button in StickyStatusBar. */
export function getChipKind(panel: PanelWithRows): ChipKind {
  if (panel.parentFuseId) return 'feed';
  if (!panel.mainBreakerAmperage && !panel.feedAmperage) return 'missing';
  return 'main';
}

/** Build the chip text label. */
export function getChipText(panel: PanelWithRows): string {
  const kind = getChipKind(panel);
  if (kind === 'feed') {
    const amp = panel.feedAmperage ?? '?';
    return `FEED ${amp}A`;
  }
  if (kind === 'missing') {
    return 'Set main breaker';
  }
  // kind === 'main'
  const amp = panel.mainBreakerAmperage ?? '?';
  const poles = panel.mainBreakerPoles ?? 1;
  return poles > 1 ? `MAIN ${amp}A · ${poles}P` : `MAIN ${amp}A`;
}

/** Build breadcrumb segments from the hierarchy items (root-first array). */
export function buildSegments(
  panel: PanelWithRows,
  hierarchy: PanelHierarchyItem[] | undefined,
): BreadcrumbSegment[] {
  // hierarchy = [root, ...ancestors, current] or [current] for root panels
  if (!hierarchy || hierarchy.length <= 1) {
    return [{ label: panel.name }];
  }
  // All but the last item (current) get a link
  const segments: BreadcrumbSegment[] = hierarchy.slice(0, -1).map(h => ({
    label: h.name,
    to: `/panels/${h.id}`,
  }));
  // Current panel — no link
  segments.push({ label: panel.name });
  return segments;
}

export interface PanelLoadSummary {
  totalKw: number;
  maxKw: number;
  loadPercent: number | undefined;
  loadStatus: LoadStatus | undefined;
  /** Breakers above 100% of rated capacity. */
  overloadedCount: number;
  /** Breakers at 90–100%. */
  nearLimitCount: number;
  /** Breakers at 70–90%. */
  warningCount: number;
  /** All breakers, including those not assigned to a row. */
  breakerCount: number;
}

/** Aggregate load metrics across all breakers of a panel, assigned to a row or not. */
export function computePanelLoad(panel: PanelWithRows): PanelLoadSummary {
  const fuses = [
    ...(panel.rows ?? []).flatMap(row => row.fuses),
    ...(panel.fuses ?? []).filter(f => !f.rowId),
  ];
  const issues = countLoadIssues(fuses);

  const totalKw = fuses.reduce((sum, f) => sum + calculateFuseLoad(f).totalWattage, 0) / 1000;
  const maxKw = (panel.mainBreakerAmperage != null
    ? maxWattageFor(panel.mainBreakerAmperage, panel.mainBreakerPoles)
    : maxWattageFor(panel.feedAmperage, panel.parentFuse?.poles ?? 1)) / 1000;
  const loadPercent = maxKw > 0 ? (totalKw / maxKw) * 100 : undefined;

  return {
    totalKw,
    maxKw,
    loadPercent,
    loadStatus: loadPercent != null ? statusOf(loadPercent) : undefined,
    overloadedCount: issues.overloaded,
    nearLimitCount: issues.nearLimit,
    warningCount: issues.warning,
    breakerCount: fuses.length,
  };
}
