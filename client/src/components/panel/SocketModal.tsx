import { useState, useEffect } from 'react';
import type { Socket, UpdateSocketInput } from '@fusemapper/shared';
import { Modal, Input, Select } from '@/components/ui';
import { useRooms } from '@/hooks';
import { EntityActions } from './EntityActions';

interface SocketModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: UpdateSocketInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  deleteQuestion?: string;
  loading?: boolean;
  deleteLoading?: boolean;
  socket?: Socket;
}

export function SocketModal({
  open,
  onClose,
  onSubmit,
  onDelete,
  deleteQuestion,
  loading,
  deleteLoading,
  socket,
}: SocketModalProps) {
  const { data: rooms = [] } = useRooms();
  const [formData, setFormData] = useState({
    label: '',
    roomId: '' as string | null,
    notes: '',
  });

  useEffect(() => {
    if (socket) {
      setFormData({
        label: socket.label || '',
        roomId: socket.roomId || '',
        notes: socket.notes || '',
      });
    } else {
      setFormData({
        label: '',
        roomId: '',
        notes: '',
      });
    }
  }, [socket, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: UpdateSocketInput = {
      label: formData.label || null,
      roomId: formData.roomId || null,
      notes: formData.notes || null,
    };
    onSubmit(data).catch(() => {}); // Modal shows the error
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={socket ? 'Edit Socket' : 'Add Socket'}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Label (optional)"
          placeholder="Leave empty to auto-generate (e.g., KIT-S1)"
          value={formData.label}
          onChange={(e) => setFormData({ ...formData, label: e.target.value })}
          helperText="Auto-generates based on room if left empty"
        />

        <Select
          label="Room"
          value={formData.roomId || ''}
          onChange={(e) => setFormData({ ...formData, roomId: e.target.value || null })}
          options={[
            { value: '', label: 'No room assigned' },
            ...rooms.map((r) => ({
              value: r.id,
              label: r.code ? `${r.name} (${r.code})` : r.name
            })),
          ]}
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
          <textarea
            className="input min-h-[80px]"
            placeholder="Any additional notes..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        <EntityActions
          onClose={onClose}
          onDelete={socket && onDelete}
          deleteQuestion={deleteQuestion}
          deleteLoading={deleteLoading}
          loading={loading}
          submitLabel={socket ? 'Save' : 'Add Socket'}
        />
      </form>
    </Modal>
  );
}
