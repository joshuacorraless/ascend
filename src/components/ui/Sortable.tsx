import type { MouseEvent, ReactNode, TouchEvent } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/cn';
import { markDragEnd } from './sortableUtils';

// Arrastrar nunca empieza sobre un control: los campos y botones de la fila siguen funcionando.
const CONTROLS = 'input, textarea, select, button, a, label, summary, [data-no-drag]';
const onControl = (target: EventTarget | null) =>
  target instanceof Element && target.closest(CONTROLS) !== null;

class RowMouseSensor extends MouseSensor {
  static activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: ({ nativeEvent }: MouseEvent) =>
        nativeEvent.button === 0 && !onControl(nativeEvent.target),
    },
  ];
}

class RowTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: ({ nativeEvent }: TouchEvent) => !onControl(nativeEvent.target),
    },
  ];
}

// Teclado: espacio o Enter sobre la fila enfocada (no dentro de un campo) la levanta.
const keyboardActivator = KeyboardSensor.activators[0]!;
class RowKeyboardSensor extends KeyboardSensor {
  static activators = [
    {
      eventName: 'onKeyDown' as const,
      handler: ((event, ...rest) =>
        event.target === event.currentTarget &&
        keyboardActivator.handler(event, ...rest)) as typeof keyboardActivator.handler,
    },
  ];
}

/** Lista reordenable: mantener presionada una fila (o arrastrar con el mouse) y soltarla en su lugar. */
export function SortableList({
  ids,
  onMove,
  children,
}: {
  ids: string[];
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(RowMouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(RowTouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(RowKeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    markDragEnd();
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onMove(from, to);
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={() => navigator.vibrate?.(8)}
      onDragEnd={onDragEnd}
      onDragCancel={markDragEnd}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Para mover este elemento, mantenlo presionado o pulsa espacio y usa las flechas. Suelta o pulsa espacio para dejarlo.',
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

export function SortableItem({
  id,
  className,
  disabled,
  children,
}: {
  id: string;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        transform: `${CSS.Translate.toString(transform) ?? ''}${isDragging ? ' scale(1.02)' : ''}`,
        transition,
      }}
      className={cn(
        'relative outline-none [-webkit-touch-callout:none]',
        isDragging && 'z-20 rounded-2xl shadow-lift',
        className,
      )}
    >
      {children}
    </div>
  );
}
