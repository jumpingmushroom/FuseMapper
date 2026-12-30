import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { usePanel } from '@/hooks/usePanels';
import { useCreateDevice } from '@/hooks/useDevices';
import { useLastMutation } from '@/stores/lastMutation';
import { InsertFlow, type InsertFlowResult } from './InsertFlow';
import type { PanelWithRows } from '@fusemapper/shared';

function BottomSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative card-surface rounded-t-2xl shadow-xl px-4 pt-4 pb-8 flex flex-col gap-3 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <span className="text-base font-medium text-ink">Add Device</span>
          <button type="button" aria-label="Close dialog" className="btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AddFabInner({ panelId }: { panelId: string }) {
  const [open, setOpen] = useState(false);
  const { data: panel } = usePanel(panelId);
  const createDevice = useCreateDevice(panelId);

  const handleComplete = (result: InsertFlowResult) => {
    if (createDevice.isPending) return;
    createDevice.mutate({
      fuseId: result.fuseId,
      name: result.preset.name,
      icon: result.preset.icon,
      category: result.preset.category,
      estimatedWattage: result.preset.estimatedWattage,
    }, {
      onSuccess: () => {
        useLastMutation.getState().record({
          kind: 'success',
          message: `Added ${result.preset.name} to "${result.breakerName}"`,
        });
        setOpen(false);
      },
    });
  };

  if (!panel) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Add device"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full shadow-lg flex items-center justify-center"
        style={{ backgroundColor: 'var(--accent-primary)', color: '#fff' }}
        onClick={() => setOpen(true)}
      >
        <Plus size={24} />
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)}>
        <InsertFlow
          panel={panel as PanelWithRows}
          onComplete={handleComplete}
          onCancel={() => setOpen(false)}
        />
      </BottomSheet>
    </>
  );
}

/** Tablet-only floating action button that opens an InsertFlow bottom sheet. */
export function AddFab() {
  const bp = useBreakpoint();
  const { id } = useParams<{ id: string }>();

  if (bp !== 'tablet' || !id) return null;

  return <AddFabInner panelId={id} />;
}
