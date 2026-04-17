import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { SocketWithDevices, UpdateSocketInput } from '@fusemapper/shared';
import { DeviceList } from '../device/DeviceList';
import { HardwiredDeviceBranch } from '../device/HardwiredDeviceBranch';
import { useUpdateSocket, useDeleteSocket } from '@/hooks';
import { SocketModal } from './SocketModal';
import { Plug, Settings } from 'lucide-react';

interface SocketNodeProps {
  socket: SocketWithDevices;
  panelId: string;
}

export function SocketNode({ socket, panelId }: SocketNodeProps) {
  const updateSocket = useUpdateSocket(panelId);
  const deleteSocket = useDeleteSocket(panelId);
  const [showEditModal, setShowEditModal] = useState(false);

  const { setNodeRef, isOver } = useDroppable({
    id: `socket-${socket.id}`,
    data: { type: 'socket', socketId: socket.id },
  });

  const handleUpdate = async (data: UpdateSocketInput) => {
    await updateSocket.mutateAsync({ id: socket.id, data });
    setShowEditModal(false);
  };

  const handleDelete = async () => {
    await deleteSocket.mutateAsync(socket.id);
  };

  // Separate hardwired and regular devices
  const regularDevices = socket.devices.filter(d => !d.isHardwired);
  const hardwiredDevices = socket.devices.filter(d => d.isHardwired);

  return (
    <>
      <div className="flex items-center">
        {/* Socket Node */}
        <div
          ref={setNodeRef}
          className={`relative card-surface transition-all cursor-pointer
            ${isOver ? 'ring-2 ring-status-warning border-status-warning' : 'hover:border-ink-muted'}
          `}
          style={{ width: '150px', minHeight: '60px' }}
          onClick={() => setShowEditModal(true)}
        >
          {/* Room color left-edge strip */}
          {socket.room && (
            <span
              className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-md"
              style={{ backgroundColor: socket.room.color }}
              aria-hidden
            />
          )}

          <div className="p-2">
            {/* Header */}
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1">
                <Plug size={12} className="text-ink-muted" />
                <span className="text-[10px] font-medium text-ink-muted">
                  {socket.label || `Socket ${socket.sortOrder + 1}`}
                </span>
              </div>
              <Settings size={10} className="text-ink-muted/50" />
            </div>

            {/* Room badge — dot + name */}
            {socket.room && (
              <div className="flex items-center gap-1 mb-1">
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: socket.room.color }}
                  aria-hidden
                />
                <span className="text-[9px] text-ink-muted font-medium">
                  {socket.room.name}
                </span>
              </div>
            )}

            {/* Regular devices (inside socket) */}
            {regularDevices.length > 0 ? (
              <DeviceList
                devices={regularDevices}
                panelId={panelId}
                compact
              />
            ) : (
              <div className="text-[10px] text-ink-muted text-center py-2">
                Drop devices here
              </div>
            )}
          </div>
        </div>

        {/* Hardwired devices branching to the right */}
        {hardwiredDevices.length > 0 && (
          <HardwiredDeviceBranch devices={hardwiredDevices} panelId={panelId} />
        )}
      </div>

      {/* Edit Modal */}
      <SocketModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
        loading={updateSocket.isPending}
        deleteLoading={deleteSocket.isPending}
        socket={socket}
      />
    </>
  );
}
