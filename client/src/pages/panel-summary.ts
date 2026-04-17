import type { BreadcrumbSegment } from '@/components/ui/Breadcrumb';
import type { PanelWithRows } from '@fusemapper/shared';
import { calculateLoad } from '@fusemapper/shared';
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
    return 'MAIN — set';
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
  overloadedCount: number;
  warningCount: number;
}

/** Aggregate load metrics across all rows / fuses of a panel. */
export function computePanelLoad(panel: PanelWithRows): PanelLoadSummary {
  const rows = panel.rows ?? [];

  let totalWattage = 0;
  let overloadedCount = 0;
  let warningCount = 0;

  for (const row of rows) {
    for (const fuse of row.fuses) {
      const result = calculateLoad({
        fuseId: fuse.id,
        amperage: fuse.amperage,
        sockets: fuse.sockets ?? [],
        junctionBoxes: fuse.junctionBoxes,
        hardwiredDevices: fuse.hardwiredDevices,
      });
      totalWattage += result.totalWattage;
      if (result.loadPercentage > 100) overloadedCount++;
      else if (result.loadPercentage >= 70) warningCount++;
    }
  }

  // Also include unassigned fuses (panel.fuses without a rowId)
  const unassigned = (panel as any).fuses?.filter((f: any) => !f.rowId) ?? [];
  for (const fuse of unassigned) {
    const result = calculateLoad({
      fuseId: fuse.id,
      amperage: fuse.amperage,
      sockets: fuse.sockets ?? [],
      junctionBoxes: fuse.junctionBoxes,
      hardwiredDevices: fuse.hardwiredDevices,
    });
    totalWattage += result.totalWattage;
    if (result.loadPercentage > 100) overloadedCount++;
    else if (result.loadPercentage >= 70) warningCount++;
  }

  const totalKw = totalWattage / 1000;
  const maxAmp = panel.mainBreakerAmperage ?? panel.feedAmperage ?? 0;
  const maxKw = (maxAmp * 230) / 1000;
  const loadPercent = maxKw > 0 ? (totalKw / maxKw) * 100 : undefined;

  let loadStatus: LoadStatus | undefined;
  if (loadPercent != null) {
    if (loadPercent < 70) loadStatus = 'safe';
    else if (loadPercent < 90) loadStatus = 'warning';
    else loadStatus = 'danger';
  }

  return { totalKw, maxKw, loadPercent, loadStatus, overloadedCount, warningCount };
}
