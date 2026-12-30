import { useState } from 'react';
import { Plus, Zap } from 'lucide-react';
import { usePanels, useDeletePanel } from '@/hooks';
import { Button, Card, CardBody, LoadError, Modal, ModalActions } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { PanelCard } from '@/components/dashboard/PanelCard';
import { NewPanelDialog } from '@/components/dashboard/NewPanelDialog';
import { computePanelLoad } from './panel-summary';
import type { PanelWithRows } from '@fusemapper/shared';

export function Dashboard() {
  const { data, isLoading, refetch } = usePanels();
  // Cast: server list API returns panels with rows at runtime despite PanelWithFuses type
  const panels = data as unknown as PanelWithRows[] | undefined;
  const deletePanel = useDeletePanel();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PanelWithRows | null>(null);
  const deleteCount = deleteTarget ? computePanelLoad(deleteTarget).breakerCount : 0;
  const feedsSubPanel = !!deleteTarget && !!panels?.some(
    p => deleteTarget.fuses.some(f => f.id === p.parentFuseId),
  );

  const handleDelete = () => {
    if (deleteTarget) deletePanel.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!panels) return <LoadError onRetry={() => refetch()} />;

  return (
    <>
      <PageHeader
        title="Panels"
        subtitle="Manage your electrical panels"
        action={
          <Button icon={<Plus size={18} />} onClick={() => setShowCreateModal(true)}>
            New Panel
          </Button>
        }
      />
      <div className="space-y-6 p-6">
        {panels.length === 0 ? (
          <Card>
            <CardBody className="text-center py-12">
              <div className="inline-flex p-4 bg-gray-100 rounded-full mb-4">
                <Zap size={32} className="text-gray-400" />
              </div>
              <h2 className="font-semibold text-gray-900 mb-2">No panels yet</h2>
              <p className="text-gray-500 mb-4">
                Create your first electrical panel to start mapping your breakers and devices.
              </p>
              <Button icon={<Plus size={18} />} onClick={() => setShowCreateModal(true)}>
                Create Panel
              </Button>
            </CardBody>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {panels.map((panel) => (
              <PanelCard
                key={panel.id}
                panel={panel}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        )}

        {/* 2-step New Panel dialog */}
        {showCreateModal && (
          <NewPanelDialog onClose={() => setShowCreateModal(false)} />
        )}

        {/* Delete Confirmation Modal */}
        <Modal
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          title={`Delete "${deleteTarget?.name}"?`}
          size="sm"
        >
          <p className="text-gray-600 mb-6">
            {deleteCount === 0
              ? 'It has no breakers.'
              : `Its ${deleteCount} breaker${deleteCount !== 1 ? 's' : ''}, with their sockets and devices, will be removed.`}
            {feedsSubPanel && ' Sub-panels it feeds are kept, but no longer linked to it.'}
            {" This can't be undone."}
          </p>
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deletePanel.isPending}>
              Delete
            </Button>
          </ModalActions>
        </Modal>
      </div>
    </>
  );
}
