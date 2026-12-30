import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Link } from 'react-router-dom';
import { Settings as SettingsIcon } from 'lucide-react';
import clsx from 'clsx';
import type { FuseWithSockets, Room } from '@fusemapper/shared';
import { calculateFuseLoad } from '@fusemapper/shared';
import { FuseModal, type FuseFormData } from './FuseModal';
import { SocketChain } from './SocketChain';
import { HardwiredDeviceList } from '../device/HardwiredDeviceList';
import { useUpdateFuse, useDeleteFuse, useRooms, useDominantRoom } from '@/hooks';
import { LoadBar } from '@/components/ui/LoadBar';
import { StatusChip } from '@/components/ui/StatusChip';

interface FuseNodeProps {
  fuse: FuseWithSockets;
  /** Required in normal mode; omit only when readOnly=true */
  panelId?: string;
  onNavigateToSubPanel?: (subPanelId: string) => void;
  /** When true: hides Settings gear, makes card clickable for jump */
  readOnly?: boolean;
  /** Called when clicking in readOnly mode */
  onJump?: () => void;
  /** Override the settings button action (used in readOnly contexts to suppress) */
  onOpenSettings?: () => void;
  /** Pass rooms externally to avoid an extra fetch in read-only contexts */
  rooms?: Room[];
}

const railByType: Record<string, string> = {
  MCB: 'bg-rail-mcb',
  RCBO: 'bg-rail-rcbo',
  RCD: 'bg-rail-rcd',
  MAIN: 'bg-rail-main',
  SPD: 'bg-rail-spd',
  DIN_DEVICE: 'bg-rail-mcb',
};

export function FuseNode({ fuse, panelId = '', onNavigateToSubPanel, readOnly = false, onJump, onOpenSettings, rooms: roomsProp }: FuseNodeProps) {
  const updateFuse = useUpdateFuse(panelId);
  const deleteFuse = useDeleteFuse(panelId);
  const { data: roomsFromHook } = useRooms();
  const rooms = roomsProp ?? roomsFromHook;
  const [showEditModal, setShowEditModal] = useState(false);

  const isSPD = fuse.type === 'SPD';

  const { setNodeRef, isOver } = useDroppable({
    id: `fuse-${fuse.id}`,
    data: { type: 'fuse', fuseId: fuse.id },
    disabled: isSPD,
  });

  const load = calculateFuseLoad(fuse);

  const subPanel = (fuse as any).subPanel;
  const hasSubPanel = !!subPanel;

  const totalDevices =
    fuse.sockets.reduce((sum, socket) => sum + socket.devices.length, 0) +
    (fuse.junctionBoxes || []).reduce(
      (sum, jb) =>
        sum + jb.devices.length + jb.sockets.reduce((s, socket) => s + socket.devices.length, 0),
      0,
    ) +
    (fuse.hardwiredDevices?.length || 0);

  const hasDevices = totalDevices > 0;

  const handleUpdate = async (data: FuseFormData) => {
    await updateFuse.mutateAsync({
      id: fuse.id,
      data: {
        ...data,
        // JSON drops undefined, so a cleared value must be sent as null.
        rowId: data.rowId ?? null,
        slotNumber: data.slotNumber ?? null,
        circuitLength: data.circuitLength ?? null,
        spdVoltageRating: data.spdVoltageRating ?? null,
        spdSurgeCurrentRating: data.spdSurgeCurrentRating ?? null,
      },
    });
    setShowEditModal(false);
  };

  const handleDelete = async () => {
    await deleteFuse.mutateAsync(fuse.id);
    setShowEditModal(false);
  };

  const handleFuseClick = () => {
    if (readOnly) {
      onJump?.();
    } else if (hasSubPanel && onNavigateToSubPanel) {
      onNavigateToSubPanel(subPanel.id);
    } else {
      setShowEditModal(true);
    }
  };

  // Dominant room for room-dot
  const dominantId = useDominantRoom(fuse);
  const dominantRoom = dominantId ? rooms?.find(r => r.id === dominantId) : null;

  const loadStatus = fuse.isActive ? load.status : 'inactive';

  return (
    <div className="flex flex-col items-center pt-4">
      {/* Fuse Card */}
      <article
        id={`fuse-${fuse.id}`}
        ref={setNodeRef}
        className={clsx(
          'relative w-48 card-surface flex flex-col overflow-hidden',
          'cursor-pointer',
          !fuse.isActive && 'opacity-40',
          isOver && 'ring-2 ring-status-warning',
        )}
        onClick={handleFuseClick}
      >
        {/* Rail color stripe at top */}
        <div
          className={clsx('h-0.5 w-full', railByType[fuse.type] ?? 'bg-rail-mcb')}
          aria-hidden
        />

        <div className="p-3 pb-4 flex flex-col gap-1.5">
          {/* Circuit number (hero) + settings button */}
          <div className="flex items-start justify-between">
            <span className="mono text-lg font-medium text-ink leading-none">
              {fuse.slotNumber ?? '—'}
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onOpenSettings) {
                    onOpenSettings();
                  } else {
                    setShowEditModal(true);
                  }
                }}
                aria-label="Breaker settings"
                className="btn-ghost btn-sm -m-1"
              >
                <SettingsIcon size={14} />
              </button>
            )}
          </div>

          {/* Type + amperage spec */}
          <span className="mono text-xs text-ink-muted">
            {fuse.type}
            {fuse.type === 'SPD' ? (
              <>
                {fuse.spdVoltageRating ? ` ${fuse.spdVoltageRating}V` : ''}
                {fuse.spdSurgeCurrentRating ? ` · ${fuse.spdSurgeCurrentRating}kA` : ''}
                {fuse.spdClass ? ` · ${fuse.spdClass}` : ''}
              </>
            ) : (
              <>
                {fuse.amperage != null ? ` ${fuse.amperage}A` : ''}
                {fuse.curveType ? `·${fuse.curveType}` : ''}
                {fuse.poles > 1 ? ` · ${fuse.poles}P` : ''}
              </>
            )}
          </span>

          <h3 className="text-sm font-medium text-ink line-clamp-2">
            {readOnly ? (
              // Keyboard access; its click bubbles to the card, which jumps.
              <button type="button" className="rounded text-left hover:underline focus-ring">
                {fuse.label ?? 'Unnamed'}
              </button>
            ) : (
              fuse.label ?? 'Unnamed'
            )}
          </h3>
          {hasDevices && (
            <StatusChip
              percent={load.loadPercentage}
              status={loadStatus}
              totalKw={load.totalWattage / 1000}
            />
          )}

          {/* Dominant room dot */}
          {dominantRoom && (
            <div className="flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: dominantRoom.color }}
                aria-hidden
              />
              <span className="text-xs text-ink-muted">{dominantRoom.name}</span>
            </div>
          )}

          {/* Sub-panel link */}
          {hasSubPanel && (
            <Link
              to={`/panels/${subPanel.id}`}
              className="mono text-xs text-rail-rcbo hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              → {subPanel.name}
            </Link>
          )}
        </div>

        {/* Load bar at bottom */}
        <LoadBar
          percent={load.loadPercentage}
          status={loadStatus}
          aria-label={`${fuse.label ?? 'Breaker'} load`}
        />
      </article>

      {/* Socket Chain */}
      <SocketChain fuse={fuse} panelId={panelId} />

      {/* Hardwired Devices */}
      {fuse.hardwiredDevices && fuse.hardwiredDevices.length > 0 && (
        <HardwiredDeviceList devices={fuse.hardwiredDevices} panelId={panelId} />
      )}

      {/* Edit Modal */}
      <FuseModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
        loading={updateFuse.isPending}
        deleteLoading={deleteFuse.isPending}
        fuse={fuse}
        panelId={panelId}
      />
    </div>
  );
}
