import { useState } from 'react';
import type { RowWithFuses, UpdateRowInput } from '@fusemapper/shared';
import { Edit2, ChevronDown } from 'lucide-react';
import { FuseNode } from './FuseNode';
import { RowModal } from './RowModal';
import { useUpdateRow, useDeleteRow } from '@/hooks';
import { Button } from '@/components/ui';

interface RowExpandedProps {
  row: RowWithFuses;
  panelId: string;
  onNavigateToSubPanel?: (subPanelId: string) => void;
  onCollapse: () => void;
}

export function RowExpanded({ row, panelId, onNavigateToSubPanel, onCollapse }: RowExpandedProps) {
  const updateRow = useUpdateRow(panelId);
  const deleteRow = useDeleteRow(panelId);
  const [showEditModal, setShowEditModal] = useState(false);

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

  const totalCount = row.fuses.length;
  const spdCount = row.fuses.filter(f => f.type === 'SPD').length;
  const fuseCount = totalCount - spdCount;
  const emptySlots = Math.max(0, row.maxFuses - totalCount);

  const countDisplay = () => {
    const parts: string[] = [];
    if (fuseCount > 0) {
      parts.push(`${fuseCount} fuse${fuseCount !== 1 ? 's' : ''}`);
    }
    if (spdCount > 0) {
      parts.push(`${spdCount} SPD${spdCount !== 1 ? 's' : ''}`);
    }
    if (parts.length === 0) {
      return `0/${row.maxFuses} devices`;
    }
    return `${parts.join(', ')} (${totalCount}/${row.maxFuses})`;
  };

  return (
    <div className="mb-6">
      {/* Row Header */}
      <div className="flex items-center justify-between mb-2 px-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onCollapse}
            className="text-ink-muted hover:text-ink transition-colors"
            aria-label="Collapse row"
          >
            <ChevronDown size={18} />
          </button>
          <h3 className="text-sm font-semibold text-ink">
            {row.label || `Row ${row.position + 1}`}
          </h3>
          <span className="text-xs text-ink-muted">
            {countDisplay()}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowEditModal(true)}
          icon={<Edit2 size={14} />}
        >
          Edit
        </Button>
      </div>

      {/* Row Container */}
      <div className="card-surface border border-hairline rounded-lg p-4">
        <div className="flex gap-4 flex-wrap">
          {/* Fuses */}
          {row.fuses.map((fuse) => (
            <div key={fuse.id} className="flex-shrink-0">
              <FuseNode
                fuse={fuse}
                panelId={panelId}
                onNavigateToSubPanel={onNavigateToSubPanel}
              />
            </div>
          ))}

          {/* Empty Slots */}
          {Array.from({ length: emptySlots }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              className="flex-shrink-0 w-40 h-32 border-2 border-dashed border-hairline rounded-lg flex items-center justify-center bg-surface"
            >
              <span className="text-xs text-ink-muted">Empty slot</span>
            </div>
          ))}

          {/* No fuses message */}
          {totalCount === 0 && emptySlots === 0 && (
            <div className="w-full py-8 text-center text-ink-muted text-sm">
              No capacity set. Edit row to set maximum fuses.
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <RowModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
        loading={updateRow.isPending}
        deleteLoading={deleteRow.isPending}
        row={row}
      />
    </div>
  );
}
