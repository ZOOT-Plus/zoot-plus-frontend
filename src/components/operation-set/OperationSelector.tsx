import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { ArrowDown01, ArrowDownAZ, ArrowUpDown, CircleAlert, Clock, GripVertical, RotateCcw } from 'lucide-react'
import { DndContext, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import clsx from 'clsx'
import { useEffect, useMemo } from 'react'

import { useOperations } from 'apis/operation'
import { Sortable } from 'components/dnd'
import { Level } from 'models/operation'
import { formatError } from 'utils/error'

import { useLevels } from '../../apis/level'
import { useTranslation } from '../../i18n/i18n'
import { findLevelByStageName } from '../../models/level'
import s from './OperationSet.module.css'

interface OperationSelectorProps {
  members: number[]
  orderedIds: number[]
  onReorder: (ids: number[]) => void
  removed: Record<number, boolean>
  onToggle: (id: number) => void
}

export default function OperationSelector({
  members,
  orderedIds,
  onReorder,
  removed,
  onToggle,
}: OperationSelectorProps) {
  const t = useTranslation().components.operationSet.OperationSetEditor
  const { operations, error, isValidating, isReachingEnd, setSize } = useOperations({
    operationIds: members,
  })
  const { data: levels, isLoading: levelLoading, error: levelError } = useLevels()

  const operationsById = useMemo(() => new Map(operations.map((operation) => [operation.id, operation])), [operations])
  const detailsLoading = !error && (!isReachingEnd || isValidating)

  useEffect(() => {
    if (!error && !isValidating && !isReachingEnd) {
      // useOperations loads 50 jobs per page by default, including queries by id.
      void setSize((size) => size + 1).catch(() => undefined)
    }
  }, [error, isValidating, isReachingEnd, setSize])

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = orderedIds.indexOf(Number(active.id))
      const newIndex = orderedIds.indexOf(Number(over.id))
      if (oldIndex === -1 || newIndex === -1) return

      onReorder(arrayMove(orderedIds, oldIndex, newIndex))
    }
  }

  const sort = (type: 'title' | 'level' | 'id' | 'reverse') => {
    const levelCache: Record<string, Level | undefined> = {}
    if (type === 'reverse') {
      onReorder([...orderedIds].reverse())
      return
    }
    onReorder(
      [...orderedIds].sort((aId, bId) => {
        if (type === 'id') return aId - bId
        const a = operationsById.get(aId)
        const b = operationsById.get(bId)
        if (!a || !b) return a ? -1 : b ? 1 : 0
        if (type === 'title') {
          return a.parsedContent.doc.title.localeCompare(b.parsedContent.doc.title)
        } else if (type === 'level') {
          const aLevel = (levelCache[a.parsedContent.stageName] ??= findLevelByStageName(
            levels,
            a.parsedContent.stageName,
          ))
          const bLevel = (levelCache[b.parsedContent.stageName] ??= findLevelByStageName(
            levels,
            b.parsedContent.stageName,
          ))

          if (aLevel && bLevel) {
            return aLevel.catThree.localeCompare(bLevel.catThree)
          } else if (!aLevel && !bLevel) {
            // 如果两个都是未知关卡，可能是自定义关卡，或者关卡列表加载失败，直接按 stageName 排序
            return a.parsedContent.stageName.localeCompare(b.parsedContent.stageName)
          } else if (!aLevel) {
            // 未知关卡排最后面
            return 1
          } else if (!bLevel) {
            return -1
          }
        }
        return aId - bId
      }),
    )
  }

  return (
    <div>
      <div className={s.sortBar}>
        <Popover
          placement="bottom-start"
          content={
            <Menu>
              <MenuItem
                disabled={levelLoading || detailsLoading || !!error}
                icon={ArrowDownAZ}
                text={
                  t.sort_by_level +
                  (levelLoading ? ' (' + t.loading + ')' : levelError ? ' (' + t.level_load_failed + ')' : '')
                }
                onClick={() => sort('level')}
              />
              <MenuItem
                disabled={detailsLoading || !!error}
                icon={ArrowDownAZ}
                text={t.sort_by_title}
                onClick={() => sort('title')}
              />
              <MenuItem icon={ArrowDown01} text={t.sort_by_id} onClick={() => sort('id')} />
            </Menu>
          }
        >
          <Button small minimal icon={ArrowUpDown} text={t.quick_sort + '...'} />
        </Popover>
        <Button small minimal icon={RotateCcw} text={t.reverse_list} onClick={() => sort('reverse')} />
      </div>

      {error && (
        <Callout intent="danger" icon={CircleAlert} title={t.error}>
          {formatError(error)}
        </Callout>
      )}

      {detailsLoading && (
        <Callout intent="primary" icon={Clock} className={s.loading}>
          {t.loading}
        </Callout>
      )}

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          <ol>
            {orderedIds.map((id) => (
              <Sortable key={id} id={id} className={s.operation}>
                {({ listeners, attributes, setActivatorNodeRef }) => (
                  <>
                    <button
                      type="button"
                      ref={setActivatorNodeRef}
                      className={s.dragHandle}
                      aria-label={t.reorder_job({ id })}
                      {...listeners}
                      {...attributes}
                    >
                      <GripVertical size={16} aria-hidden />
                    </button>
                    <Checkbox
                      className={clsx(s.operationChoice, removed[id] && s.changed)}
                      checked={!removed[id]}
                      onChange={() => onToggle(id)}
                    >
                      <div className={s.operationId}>{id}:&nbsp;</div>
                      <div className={s.operationTitle}>
                        {operationsById.get(id)?.parsedContent.doc.title ??
                          (detailsLoading ? t.loading : t.operation_unavailable)}
                      </div>
                    </Checkbox>
                  </>
                )}
              </Sortable>
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  )
}
