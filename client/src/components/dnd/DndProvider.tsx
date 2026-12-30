import { useState, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type CollisionDetection,
  type Modifier,
  type Over,
} from '@dnd-kit/core';
import { useMoveDevice, useCreateDevice } from '@/hooks';
import { DeviceIcon } from '../device/DeviceIcon';
import type { DeviceWithRoom, DevicePreset } from '@fusemapper/shared';

interface DndProviderProps {
  children: ReactNode;
  panelId: string;
}

type DragItem =
  | { type: 'device'; device: DeviceWithRoom }
  | { type: 'preset'; preset: DevicePreset };

// Keeps the preview just below-right of the pointer, so it never hides the drop target.
const besidePointer: Modifier = ({ activatorEvent, active, transform }) => {
  const start = active?.rect.current.initial;
  if (!start || !(activatorEvent instanceof MouseEvent)) return transform;
  return {
    ...transform,
    x: transform.x + activatorEvent.clientX - start.left + 12,
    y: transform.y + activatorEvent.clientY - start.top + 12,
  };
};

// There is no pointer during a keyboard drag, so use the preview's position then.
const underPointerOrPreview: CollisionDetection = args =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

const screenReaderInstructions = {
  draggable:
    'Press Space to pick up the device, use the arrow keys to move it, and press Space again to drop it. Press Escape to cancel.',
};

function dropTarget(over: Over): { socketId: string } | { fuseId: string } | { junctionBoxId: string } | null {
  const data = over.data.current;
  if (data?.type === 'socket') return { socketId: data.socketId };
  if (data?.type === 'fuse') return { fuseId: data.fuseId };
  if (data?.type === 'junction-box') return { junctionBoxId: data.junctionBoxId };
  // DIN rail pill in a collapsed row
  if (String(over.id).startsWith('pill-')) return { fuseId: String(over.id).slice('pill-'.length) };
  return null;
}

export function DndProvider({ children, panelId }: DndProviderProps) {
  const moveDevice = useMoveDevice(panelId);
  const createDevice = useCreateDevice(panelId);
  const [activeItem, setActiveItem] = useState<DragItem | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const data = active.data.current;

    if (data?.type === 'device' && data.device) {
      setActiveItem({ type: 'device', device: data.device as DeviceWithRoom });
    } else if (data?.type === 'preset' && data.preset) {
      setActiveItem({ type: 'preset', preset: data.preset as DevicePreset });
    }
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveItem(null);
    if (!over) return;

    const target = dropTarget(over);
    if (!target) return;

    // A failed drop shows an error toast (see the mutation cache in main.tsx).
    const { type, device, preset } = active.data.current ?? {};
    if (type === 'device' && device) {
      const [key, id] = Object.entries(target)[0];
      if ((device as DeviceWithRoom)[key as keyof DeviceWithRoom] === id) return;
      moveDevice.mutate({
        id: device.id,
        data: {
          socketId: null,
          fuseId: null,
          junctionBoxId: null,
          ...target,
          ...('junctionBoxId' in target && { isHardwired: true }),
        },
      });
    } else if (type === 'preset' && preset) {
      createDevice.mutate({
        ...target,
        name: preset.name,
        icon: preset.icon,
        category: preset.category,
        estimatedWattage: preset.estimatedWattage,
        ...('junctionBoxId' in target && { isHardwired: true }),
      });
    }
  };

  const preview = activeItem?.type === 'device' ? activeItem.device : activeItem?.preset;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={underPointerOrPreview}
      accessibility={{ screenReaderInstructions }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {children}

      <DragOverlay modifiers={[besidePointer]} style={{ width: 'max-content', height: 'auto' }}>
        {preview && (
          <div className="flex items-center gap-1.5 bg-white shadow-lg rounded-md px-2 py-1 border-2 border-blue-500 text-xs font-medium">
            <DeviceIcon icon={preview.icon} size={14} />
            <span className="max-w-40 truncate">{preview.name}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
