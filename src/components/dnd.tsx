import {
  KeyboardSensor,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  UniqueIdentifier,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  AnimateLayoutChanges,
  defaultAnimateLayoutChanges,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import clsx from 'clsx'
import { isEqual } from 'lodash-es'
import { FC, ReactNode, useRef } from 'react'

import s from './dnd.module.css'

// dnd-kit keys activator listeners by options identity. A new options object
// would invalidate every memoized card after a reorder.
const mouseOptions = { activationConstraint: { distance: 5 } }
const touchOptions = { activationConstraint: { delay: 250, tolerance: 5 } }

const keyboardOptions = { coordinateGetter: sortableKeyboardCoordinates }

export function useEditorDragSensors(mode: 'card' | 'handle' = 'card') {
  const mouse = useSensor(MouseSensor, mouseOptions)
  const touch = useSensor(TouchSensor, touchOptions)
  const pointer = useSensor(PointerSensor)
  const keyboard = useSensor(KeyboardSensor, keyboardOptions)
  // Handles already own their pointer gestures. Keep long-press activation on scrollable cards.
  return useSensors(...(mode === 'handle' ? [pointer, keyboard] : [mouse, touch, keyboard]))
}

export type SortableItemProps = ReturnType<typeof useSortable>

export interface SortableProps {
  id: UniqueIdentifier
  data?: Record<string, any>
  noSortAnimation?: boolean
  className?: string
  children: ReactNode | ((childProps: SortableItemProps) => ReactNode)
}

const animateLayoutChanges: AnimateLayoutChanges = (args) => {
  if (args.isSorting) {
    return defaultAnimateLayoutChanges(args)
  }
  // 启用 noSortAnimation 时，这里要返回 true 才能在排序结束时触发动画
  return true
}

export const Sortable: FC<SortableProps> = ({ id, data, noSortAnimation, className, children }) => {
  const sortable = useSortable({
    id,
    data,
    animateLayoutChanges: noSortAnimation ? animateLayoutChanges : undefined,
  })

  const { isSorting, attributes, listeners, setNodeRef, transform, transition } = sortable

  const style = {
    transform:
      isSorting && noSortAnimation
        ? undefined
        : CSS.Transform.toString(transform && { ...transform, scaleY: 1, scaleX: 1 }),
    transition,
  }

  className = clsx(s.sortable, className)

  if (typeof children === 'function') {
    return (
      <li ref={setNodeRef} style={style} className={className} data-sorting={isSorting || undefined}>
        {children(sortable)}
      </li>
    )
  }

  return (
    <li ref={setNodeRef} {...listeners} {...attributes} style={style} className={className}>
      {children}
    </li>
  )
}

export type DroppableItemProps = ReturnType<typeof useDroppable>

export interface DroppableProps {
  id: UniqueIdentifier
  data?: Record<string, any>
  className?: string
  children: ReactNode | ((childProps: DroppableItemProps) => ReactNode)
}

export const Droppable: FC<DroppableProps> = ({ id, data, className, children }) => {
  const droppable = useDroppable({ id, data })
  const { active, over, isOver, setNodeRef } = droppable
  const isOverAsContainer = isOver || over?.data.current?.container === id

  className = clsx(s.dropZone, active && s.dragging, isOverAsContainer && s.over, className)

  if (typeof children === 'function') {
    return (
      <div className={className} ref={setNodeRef}>
        {children(droppable)}
      </div>
    )
  }

  return (
    <div className={className} ref={setNodeRef}>
      {children}
    </div>
  )
}

// 启用 noSortAnimation 时，要尽可能把静态的 items 数组传给 SortableContext，不然无法触发排序动画
export function useStableArray<T>(array: T[]): T[] {
  const previousArray = useRef<T[]>(array)
  if (!isEqual(previousArray.current, array)) {
    previousArray.current = array
  }
  return previousArray.current
}
