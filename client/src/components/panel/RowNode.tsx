import { useState } from 'react';
import type { RowWithFuses, UpdateRowInput } from '@fusemapper/shared';
import { calculateLoad } from '@fusemapper/shared';
import { useExpandedRow } from '@/stores/expandedRow';
import { useUpdateRow, useDeleteRow } from '@/hooks';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import type { StripFuse } from '../ui/DinRailStrip';
import { RowCollapsed } from './RowCollapsed';
import { RowExpanded } from './RowExpanded';
import { RowModal } from './RowModal';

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
  const bp = useBreakpoint();
  // On tablet, always stay collapsed (force read-only collapsed mode)
  const isExpanded = bp !== 'tablet' && (expandAll || expandedRowId === row.id);
  const rowLabel = row.label || `Row ${row.position + 1}`;

  const [showEditModal, setShowEditModal] = useState(false);
  const updateRow = useUpdateRow(panelId);
  const deleteRow = useDeleteRow(panelId);

  const handleUpdate = async (data: UpdateRowInput) => {
    await updateRow.mutateAsync({ id: row.id, data });
    setShowEditModal(false);
  };

  const handleDelete = async () => {
    if (row.fuses.length > 0) {
      alert('Cannot delete row with fuses. Remove or reassign fuses first.');
      return;
    }
    await deleteRow.mutateAsync(row.id);
    setShowEditModal(false);
  };

  const openEditModal = () => setShowEditModal(true);

  if (isExpanded) {
    return (
      <>
        <RowExpanded
          row={row}
          panelId={panelId}
          onNavigateToSubPanel={onNavigateToSubPanel}
          onCollapse={() => toggle(row.id)}
          onEdit={openEditModal}
        />
        <RowModal
          open={showEditModal}
          onClose={() => setShowEditModal(false)}
          onSubmit={handleUpdate}
          onDelete={handleDelete}
          loading={updateRow.isPending}
          deleteLoading={deleteRow.isPending}
          row={row}
        />
      </>
    );
  }

  const stripFuses = buildStripFuses(row);
  const totalKw = calculateRowKw(row);
  const overloadedCount = countOverloaded(row);

  return (
    <>
      <RowCollapsed
        rowId={row.id}
        rowLabel={rowLabel}
        capacity={row.maxFuses}
        usedSlots={row.fuses.length}
        fuses={stripFuses}
        totalKw={totalKw}
        overloadedCount={overloadedCount}
        onExpand={() => toggle(row.id)}
        onEdit={openEditModal}
        onPillClick={() => toggle(row.id)}
        onEmptyClick={() => toggle(row.id)}
      />
      <RowModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
        loading={updateRow.isPending}
        deleteLoading={deleteRow.isPending}
        row={row}
      />
    </>
  );
}
