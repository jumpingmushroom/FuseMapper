import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Zap } from 'lucide-react';
import type { DeviceWithRoom } from '@fusemapper/shared';
import { DeviceIcon } from './DeviceIcon';
import { DeviceModal } from './DeviceModal';

interface DeviceCardProps {
  device: DeviceWithRoom;
  panelId: string;
  compact?: boolean;
  isDragging?: boolean;
  hardwired?: boolean;
}

export function DeviceCard({ device, panelId, compact, isDragging: externalDragging, hardwired }: DeviceCardProps) {
  const [showModal, setShowModal] = useState(false);

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `device-${device.id}`,
    data: { type: 'device', device },
  });

  const dragging = isDragging || externalDragging;

  if (compact) {
    return (
      <>
        <div
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          className={`flex items-center gap-1 text-[10px] text-ink-muted cursor-grab
            ${dragging ? 'opacity-50' : ''}
          `}
          onClick={(e) => {
            e.stopPropagation();
            setShowModal(true);
          }}
        >
          <DeviceIcon icon={device.icon} size={12} />
          <span className="truncate">{device.name}</span>
          {device.room && (
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: device.room.color }}
            />
          )}
        </div>

        {/* Rendered as a sibling (not inside the click-to-open div) so React
            does not re-propagate the modal's click events back to onClick. */}
        <DeviceModal
          open={showModal}
          onClose={() => setShowModal(false)}
          device={device}
          panelId={panelId}
        />
      </>
    );
  }

  return (
    <>
      <div
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        className={`relative card-surface flex items-center gap-2 p-2
          cursor-grab transition-colors
          ${dragging ? 'opacity-50 shadow-lg' : ''}
        `}
        onClick={() => setShowModal(true)}
      >
        {/* Room color left-edge strip */}
        {device.room && (
          <span
            className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-md"
            style={{ backgroundColor: device.room.color }}
            aria-hidden
          />
        )}

        {hardwired && (
          <div className="absolute -top-1 -right-1 bg-status-warning text-white rounded-full p-0.5">
            <Zap size={10} />
          </div>
        )}
        <DeviceIcon icon={device.icon} size={18} className="text-ink-muted" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink truncate">{device.name}</div>
          {device.estimatedWattage && (
            <div className="text-xs text-ink-muted">{device.estimatedWattage}W</div>
          )}
        </div>
        {device.room && (
          <div
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: device.room.color }}
            title={device.room.name}
          />
        )}
      </div>

      <DeviceModal
        open={showModal}
        onClose={() => setShowModal(false)}
        device={device}
        panelId={panelId}
      />
    </>
  );
}
