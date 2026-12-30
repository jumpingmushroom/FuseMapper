import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Plus, Trash2, Edit2, Home, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useRooms, useCreateRoom, useUpdateRoom, useDeleteRoom, usePanels } from '@/hooks';
import { Button, Card, CardBody, LoadError, Modal, ModalActions, Input } from '@/components/ui';
import { SwatchPicker } from '@/components/ui/SwatchPicker';
import { PageHeader } from '@/components/layout/PageHeader';
import { RoomExpanded } from '@/components/rooms/RoomExpanded';
import { nextRoomColor } from '@/components/rooms/nextRoomColor';
import type { PanelWithRows, Room } from '@fusemapper/shared';

export function RoomsPage() {
  const roomsQuery = useRooms();
  const panelsQuery = usePanels();
  const rooms = roomsQuery.data;
  const createRoom = useCreateRoom();
  const updateRoom = useUpdateRoom();
  const deleteRoom = useDeleteRoom();

  // Cast: server list API returns panels with rows at runtime
  const panels = panelsQuery.data as unknown as PanelWithRows[] | undefined;

  const [showModal, setShowModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<{ id: string; name: string; color: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [formData, setFormData] = useState({ name: '', color: '' });
  const [expandedRoom, setExpandedRoom] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Coming from search: open the chosen room, also when already on this page.
  const location = useLocation();
  useEffect(() => {
    if (!location.state?.roomId) return;
    setSearchQuery('');
    setExpandedRoom(location.state.roomId);
  }, [location]);

  const name = formData.name.trim();
  const nameKey = (value: string) => value.trim().normalize('NFC').toLowerCase();
  const duplicate = rooms?.find(r => r.id !== editingRoom?.id && nameKey(r.name) === nameKey(name));

  const openCreateModal = () => {
    setEditingRoom(null);
    setFormData({ name: '', color: nextRoomColor(rooms ?? []) });
    setShowModal(true);
  };

  const openEditModal = (room: { id: string; name: string; color: string }) => {
    setEditingRoom(room);
    setFormData({ name: room.name, color: room.color });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { name, color: formData.color };
    const onSuccess = () => {
      setShowModal(false);
      setEditingRoom(null);
    };
    if (editingRoom) updateRoom.mutate({ id: editingRoom.id, data }, { onSuccess });
    else createRoom.mutate(data, { onSuccess });
  };

  const handleDelete = () => {
    if (deleteTarget) deleteRoom.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  };

  if (roomsQuery.isLoading || panelsQuery.isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!rooms || !panels) {
    return <LoadError onRetry={() => { roomsQuery.refetch(); panelsQuery.refetch(); }} />;
  }

  return (
    <>
      <PageHeader
        title="Rooms"
        subtitle="Organize devices by room with color coding"
        action={
          <Button icon={<Plus size={18} />} onClick={openCreateModal}>
            Add Room
          </Button>
        }
      />
      <div className="space-y-6 p-6">

        {rooms.length === 0 ? (
          <Card>
            <CardBody className="text-center py-12">
              <div className="inline-flex p-4 bg-gray-100 rounded-full mb-4">
                <Home size={32} className="text-gray-400" />
              </div>
              <h2 className="font-semibold text-gray-900 mb-2">No rooms yet</h2>
              <p className="text-gray-500 mb-4">
                Create rooms to organize your devices with color coding.
              </p>
              <Button icon={<Plus size={18} />} onClick={openCreateModal}>
                Add Room
              </Button>
            </CardBody>
          </Card>
        ) : (
          <>
            {/* Search */}
            {rooms.length > 6 && (
              <div className="relative">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <Input
                  aria-label="Search rooms"
                  placeholder="Search rooms..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            )}

            <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
              {rooms
                .filter((room) =>
                  !searchQuery || room.name.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((room) => {
                  const isExpanded = expandedRoom === room.id;
                  const deviceCount = (room as Room & { _count?: { devices: number } })._count?.devices || 0;

                  return (
                    <Card key={room.id} id={`room-${room.id}`}>
                      <div className="relative flex items-center gap-3 p-4">
                        <div
                          className="w-10 h-10 rounded-lg flex-shrink-0"
                          style={{ backgroundColor: room.color }}
                        />
                        <div className="flex-1 min-w-0">
                          <h2 className="font-semibold text-gray-900 truncate">{room.name}</h2>
                          <p className="text-sm text-gray-500">
                            {room.code && <span className="font-mono font-semibold">{room.code}</span>}
                            {room.code && ' · '}
                            {deviceCount} device{deviceCount !== 1 ? 's' : ''}
                          </p>
                          {/* The ::after overlay makes the whole header clickable. */}
                          <button
                            type="button"
                            onClick={() => setExpandedRoom(isExpanded ? null : room.id)}
                            aria-expanded={isExpanded}
                            aria-label={`Show breakers for ${room.name}`}
                            className="mt-1 inline-flex items-center gap-1 rounded text-sm font-medium text-blue-700 focus-ring after:absolute after:inset-0"
                          >
                            {isExpanded ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                            Show breakers
                          </button>
                        </div>
                        <div className="relative z-10 flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(room)}
                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded-lg"
                            aria-label={`Edit ${room.name}`}
                          >
                            <Edit2 size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(room)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-gray-100 rounded-lg"
                            aria-label={`Delete ${room.name}`}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>

                      {/* Inline expanded reverse-lens view */}
                      {isExpanded && (
                        <div className="border-t border-gray-100">
                          <RoomExpanded room={room} panels={panels} rooms={rooms} />
                        </div>
                      )}
                    </Card>
                  );
                })}
            </div>
          </>
        )}

        {/* Create/Edit Modal */}
        <Modal
          open={showModal}
          onClose={() => {
            setShowModal(false);
            setEditingRoom(null);
          }}
          title={editingRoom ? 'Edit Room' : 'Add Room'}
          size="sm"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Room Name"
              placeholder="Living Room, Kitchen, etc."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={duplicate && `A room named "${duplicate.name}" already exists.`}
              maxLength={100}
              required
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Color
              </label>
              <SwatchPicker
                value={formData.color}
                onChange={(newColor) => setFormData({ ...formData, color: newColor })}
              />
            </div>
            <ModalActions>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowModal(false);
                  setEditingRoom(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={createRoom.isPending || updateRoom.isPending}
              >
                {editingRoom ? 'Save' : 'Add Room'}
              </Button>
            </ModalActions>
          </form>
        </Modal>

        {/* Delete Confirmation */}
        <Modal
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          title={`Delete "${deleteTarget?.name}"?`}
          size="sm"
        >
          <p className="text-gray-600 mb-6">
            Its devices, sockets and junction boxes stay on their breakers, but will no longer
            have a room. This can't be undone.
          </p>
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleteRoom.isPending}>
              Delete
            </Button>
          </ModalActions>
        </Modal>
      </div>
    </>
  );
}
