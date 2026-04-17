import type { RowWithFuses } from '@fusemapper/shared';
import { calculateLoad } from '@fusemapper/shared';
import { useExpandedRow } from '@/stores/expandedRow';
import type { StripFuse } from '../ui/DinRailStrip';
import { RowCollapsed } from './RowCollapsed';
import { RowExpanded } from './RowExpanded';

interface RowNodeProps {
  row: RowWithFuses;
  panelId: string;
  onNavigateToSubPanel?: (subPanelId: string) => void;
  /** @deprecated Use the expandedRow store instead. Kept for backward compat. */
  isCollapsed?: boolean;
  /** @deprecated Use the expandedRow store instead. Kept for backward compat. */
  onToggleCollapse?: () => void;
}

function buildStripFuses(row: RowWithFuses): StripFuse[] {
  return row.fuses.map(fuse => {
    const load = calculateLoad({
      fuseId: fuse.id,
      amperage: fuse.amperage,
      sockets: fuse.sockets,
      junctionBoxes: fuse.junctionBoxes,
      hardwiredDevices: fuse.hardwiredDevices,
    });
    return {
      id: fuse.id,
      label: fuse.label ?? 'Unnamed',
      type: fuse.type,
      slotNumber: fuse.slotNumber,
      poles: fuse.poles,
      loadPercent: load.loadPercentage,
      loadStatus: fuse.isActive ? load.status : 'inactive',
    } satisfies StripFuse;
  });
}

function calculateRowKw(row: RowWithFuses): number {
  let totalWattage = 0;
  for (const fuse of row.fuses) {
    for (const socket of fuse.sockets || []) {
      for (const device of socket.devices || []) {
        totalWattage += device.estimatedWattage || 0;
      }
    }
    for (const device of fuse.hardwiredDevices || []) {
      totalWattage += device.estimatedWattage || 0;
    }
  }
  return totalWattage / 1000;
}

function countOverloaded(row: RowWithFuses): number {
  return row.fuses.filter(fuse => {
    if (fuse.type === 'SPD' || !fuse.amperage) return false;
    const load = calculateLoad({
      fuseId: fuse.id,
      amperage: fuse.amperage,
      sockets: fuse.sockets,
      junctionBoxes: fuse.junctionBoxes,
      hardwiredDevices: fuse.hardwiredDevices,
    });
    return load.loadPercentage > 100;
  }).length;
}

export function RowNode({ row, panelId, onNavigateToSubPanel }: RowNodeProps) {
  // Note: isCollapsed/onToggleCollapse props are intentionally unused —
  // expansion state is now driven by the expandedRow store.
  const { expandedRowId, expandAll, toggle } = useExpandedRow();
  const isExpanded = expandAll || expandedRowId === row.id;
  const rowLabel = row.label || `Row ${row.position + 1}`;

  if (isExpanded) {
    return (
      <RowExpanded
        row={row}
        panelId={panelId}
        onNavigateToSubPanel={onNavigateToSubPanel}
        onCollapse={() => toggle(row.id)}
      />
    );
  }

  const stripFuses = buildStripFuses(row);
  const totalKw = calculateRowKw(row);
  const overloadedCount = countOverloaded(row);

  return (
    <RowCollapsed
      rowId={row.id}
      rowLabel={rowLabel}
      capacity={row.maxFuses}
      usedSlots={row.fuses.length}
      fuses={stripFuses}
      totalKw={totalKw}
      overloadedCount={overloadedCount}
      onExpand={() => toggle(row.id)}
      onEdit={() => {
        // Expand the row so the edit modal in RowExpanded can be triggered
        toggle(row.id);
      }}
      onPillClick={() => toggle(row.id)}
      onEmptyClick={() => toggle(row.id)}
    />
  );
}
