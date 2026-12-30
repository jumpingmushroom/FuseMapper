import type { KeyboardEvent } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { DeviceWithRoom } from '@fusemapper/shared';

/** Drag handle props for a device card: Enter opens it, Space picks it up. */
export function useDraggableDevice(device: DeviceWithRoom, onOpen: () => void) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `device-${device.id}`,
    data: { type: 'device', device },
  });

  const onKeyDown = (e: KeyboardEvent) => {
    // While dragging, Enter drops the device.
    if (e.key === 'Enter' && !isDragging) {
      e.preventDefault();
      onOpen();
    } else {
      listeners?.onKeyDown?.(e);
    }
  };

  return { dragProps: { ref: setNodeRef, ...attributes, ...listeners, onKeyDown }, isDragging };
}
