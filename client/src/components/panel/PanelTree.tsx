import type { PanelWithRows } from '@fusemapper/shared';
import { rowStartSlot } from '@fusemapper/shared';
import { RowNode } from './RowNode';
import { FuseNode } from './FuseNode';
import { RowModal } from './RowModal';
import { FuseModal } from './FuseModal';
import { useState } from 'react';
import { useCreateRow, useCreateFuse } from '@/hooks';
import { useExpandedRow } from '@/stores/expandedRow';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Plus, Layers, ChevronsDown, ChevronsUp } from 'lucide-react';
import { Button } from '@/components/ui';

interface PanelTreeProps {
  panel: PanelWithRows;
  onNavigateToSubPanel?: (subPanelId: string) => void;
}

const LEGEND = [
  ['bg-rail-mcb', 'MCB / DIN device'],
  ['bg-rail-rcbo', 'RCBO'],
  ['bg-rail-rcd', 'RCD'],
  ['bg-rail-main', 'Main'],
  ['bg-rail-spd', 'SPD'],
];

export function PanelTree({ panel, onNavigateToSubPanel }: PanelTreeProps) {
  const bp = useBreakpoint();
  const createRow = useCreateRow(panel.id);
  const createFuse = useCreateFuse(panel.id);
  const [showCreateRowModal, setShowCreateRowModal] = useState(false);
  // null = closed; an empty object = opened without a chosen slot
  const [addTarget, setAddTarget] = useState<{ rowId?: string; slot?: number } | null>(null);

  const { setExpandAll, collapse } = useExpandedRow();

  const handleCollapseAll = () => {
    // collapse single-row mode and disable expandAll
    setExpandAll(false);
    collapse();
  };

  const handleExpandAll = () => {
    setExpandAll(true);
  };

  const handleCreateRow = async (data: Parameters<typeof createRow.mutateAsync>[0]) => {
    await createRow.mutateAsync(data);
    setShowCreateRowModal(false);
  };

  const handleCreateFuse = async (data: Parameters<typeof createFuse.mutateAsync>[0]) => {
    await createFuse.mutateAsync(data);
    setAddTarget(null);
  };

  // Filter fuses without a row (unassigned)
  const unassignedFuses = panel.fuses?.filter(f => !f.rowId) || [];

  return (
    <div className="space-y-4">
      {/* Collapse All / Expand All Buttons — hidden on tablet (forced collapsed) */}
      {panel.rows && panel.rows.length > 1 && bp !== 'tablet' && (
        <div className="flex justify-end gap-2 px-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCollapseAll}
            icon={<ChevronsUp size={14} />}
          >
            Collapse All
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExpandAll}
            icon={<ChevronsDown size={14} />}
          >
            Expand All
          </Button>
        </div>
      )}

      {/* Empty-state hint */}
      {(panel.rows ?? []).length === 0 && (
        <button
          type="button"
          onClick={() => setShowCreateRowModal(true)}
          className="w-full border-2 border-dashed border-hairline rounded-md p-8 text-center hover:border-ink-muted focus-ring"
        >
          <p className="text-sm text-ink-muted">Add your first row</p>
        </button>
      )}

      {/* Rows */}
      {panel.rows && panel.rows.length > 0 && (
        <div className="space-y-4">
          {panel.rows.map((row) => (
            <RowNode
              key={row.id}
              row={row}
              startSlot={rowStartSlot(panel.rows, row.id)}
              onAddBreaker={(rowId, slot) => setAddTarget({ rowId, slot })}
              panelId={panel.id}
              onNavigateToSubPanel={onNavigateToSubPanel}
            />
          ))}
        </div>
      )}

      {/* Unassigned breakers */}
      {unassignedFuses.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 mb-3 px-2">
            <h2 className="text-sm font-semibold text-gray-600">
              Unassigned breakers ({unassignedFuses.length})
            </h2>
            <span className="text-xs text-gray-500">
              Open a breaker's settings to choose a row
            </span>
          </div>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 bg-gray-50">
            <div className="flex flex-wrap gap-4">
              {unassignedFuses.map((fuse) => (
                <div key={fuse.id} className="flex-shrink-0">
                  <FuseNode
                    fuse={fuse}
                    panelId={panel.id}
                    onNavigateToSubPanel={onNavigateToSubPanel}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center gap-3 mt-6">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowCreateRowModal(true)}
          icon={<Layers size={16} />}
        >
          Add Row
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setAddTarget({})}
          icon={<Plus size={16} />}
        >
          Add Breaker
        </Button>
      </div>

      {/* Legend */}
      <div className="mt-8 pt-4 border-t border-gray-200">
        <div className="flex flex-wrap gap-4 text-xs justify-center">
          {LEGEND.map(([color, label]) => (
            <div key={label} className="flex items-center gap-1">
              <div className={`w-3 h-3 rounded-sm ${color}`} />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Create Row Modal */}
      <RowModal
        open={showCreateRowModal}
        onClose={() => setShowCreateRowModal(false)}
        onSubmit={handleCreateRow}
        loading={createRow.isPending}
      />

      {/* Create Fuse Modal */}
      <FuseModal
        open={addTarget !== null}
        onClose={() => setAddTarget(null)}
        onSubmit={handleCreateFuse}
        loading={createFuse.isPending}
        panelId={panel.id}
        initialRowId={addTarget?.rowId}
        initialSlot={addTarget?.slot}
      />
    </div>
  );
}
