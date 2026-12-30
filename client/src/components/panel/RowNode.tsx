import { useState } from 'react';
import type { RowWithFuses, UpdateFuseInput, UpdateRowInput } from '@fusemapper/shared';
import { calculateFuseLoad, countLoadIssues, usedSlots } from '@fusemapper/shared';
import { isRowExpanded, useExpandedRow } from '@/stores/expandedRow';
import { useUpdateRow, useDeleteRow, useUpdateFuse, useDeleteFuse } from '@/hooks';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import type { StripFuse } from '../ui/DinRailStrip';
import { FuseModal } from './FuseModal';
import { RowCollapsed } from './RowCollapsed';
import { RowExpanded } from './RowExpanded';
import { RowModal } from './RowModal';

interface RowNodeProps {
  row: RowWithFuses;
  /** First slot number this row covers; numbering continues from the row above. */
  startSlot: number;
  panelId: string;
  onNavigateToSubPanel?: (subPanelId: string) => void;
  onAddBreaker: (rowId: string, slot: number) => void;
}

function buildStripFuses(row: RowWithFuses): StripFuse[] {
  return row.fuses.map(fuse => {
    const load = calculateFuseLoad(fuse);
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

export function RowNode({ row, startSlot, panelId, onNavigateToSubPanel, onAddBreaker }: RowNodeProps) {
  const toggle = useExpandedRow(s => s.toggle);
  const expanded = useExpandedRow(s => isRowExpanded(s, row.id));
  // Tablets always show the collapsed rail; a pill opens its breaker's settings instead.
  const canExpand = useBreakpoint() !== 'tablet';
  const isExpanded = canExpand && expanded;
  const rowLabel = row.label || `Row ${row.position + 1}`;

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFuseId, setEditFuseId] = useState<string | null>(null);
  const editFuse = row.fuses.find(f => f.id === editFuseId);
  const updateRow = useUpdateRow(panelId);
  const deleteRow = useDeleteRow(panelId);
  const updateFuse = useUpdateFuse(panelId);
  const deleteFuse = useDeleteFuse(panelId);

  const handleUpdate = async (data: UpdateRowInput) => {
    await updateRow.mutateAsync({ id: row.id, data });
    setShowEditModal(false);
  };

  const handleDelete = async () => {
    await deleteRow.mutateAsync(row.id);
    setShowEditModal(false);
  };

  const handleUpdateFuse = async (data: UpdateFuseInput) => {
    await updateFuse.mutateAsync({ id: editFuseId!, data });
    setEditFuseId(null);
  };

  const handleDeleteFuse = async () => {
    await deleteFuse.mutateAsync(editFuseId!);
    setEditFuseId(null);
  };

  const issues = countLoadIssues(row.fuses);
  const shared = {
    rowLabel,
    startSlot,
    totalKw: row.fuses.reduce((sum, f) => sum + calculateFuseLoad(f).totalWattage, 0) / 1000,
    overloadedCount: issues.overloaded,
    nearLimitCount: issues.nearLimit,
    onEdit: () => setShowEditModal(true),
    onEmptyClick: (slot: number) => onAddBreaker(row.id, slot),
  };

  return (
    <>
      {isExpanded ? (
        <RowExpanded
          {...shared}
          row={row}
          panelId={panelId}
          onNavigateToSubPanel={onNavigateToSubPanel}
          onCollapse={() => toggle(row.id)}
        />
      ) : (
        <RowCollapsed
          {...shared}
          rowId={row.id}
          capacity={row.maxFuses}
          usedSlots={usedSlots(row.fuses)}
          fuses={buildStripFuses(row)}
          onExpand={canExpand ? () => toggle(row.id) : undefined}
          onPillClick={canExpand ? () => toggle(row.id) : setEditFuseId}
        />
      )}
      <RowModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
        loading={updateRow.isPending}
        deleteLoading={deleteRow.isPending}
        row={row}
      />
      {editFuse && (
        <FuseModal
          open
          onClose={() => setEditFuseId(null)}
          onSubmit={handleUpdateFuse}
          onDelete={handleDeleteFuse}
          loading={updateFuse.isPending}
          deleteLoading={deleteFuse.isPending}
          fuse={editFuse}
          panelId={panelId}
        />
      )}
    </>
  );
}
