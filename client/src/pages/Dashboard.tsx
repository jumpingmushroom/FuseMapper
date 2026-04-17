import { useState } from 'react';
import { Plus, Zap } from 'lucide-react';
import { usePanels, useDeletePanel } from '@/hooks';
import { Button, Card, CardBody, Modal } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { PanelCard } from '@/components/dashboard/PanelCard';
import { NewPanelDialog } from '@/components/dashboard/NewPanelDialog';
import type { PanelWithRows } from '@fusemapper/shared';

export function Dashboard() {
  const { data: panels, isLoading } = usePanels();
  const deletePanel = useDeletePanel();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const handleDelete = async () => {
    if (deleteTarget) {
      await deletePanel.mutateAsync(deleteTarget);
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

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
        {panels?.length === 0 ? (
          <Card>
            <CardBody className="text-center py-12">
              <div className="inline-flex p-4 bg-gray-100 rounded-full mb-4">
                <Zap size={32} className="text-gray-400" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">No panels yet</h3>
              <p className="text-gray-500 mb-4">
                Create your first electrical panel to start mapping your fuses and devices.
              </p>
              <Button icon={<Plus size={18} />} onClick={() => setShowCreateModal(true)}>
                Create Panel
              </Button>
            </CardBody>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Cast: server list API returns panels with rows at runtime despite PanelWithFuses type */}
            {(panels as unknown as PanelWithRows[])?.map((panel) => (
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
          title="Delete Panel"
          size="sm"
        >
          <p className="text-gray-600 mb-6">
            Are you sure you want to delete this panel? This will also delete all fuses,
            sockets, and unassign all devices. This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deletePanel.isPending}>
              Delete
            </Button>
          </div>
        </Modal>
      </div>
    </>
  );
}
