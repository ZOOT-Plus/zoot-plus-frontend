import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { ArrowDown01, ArrowDownAZ, ArrowUpDown, CircleAlert, Clock, GripVertical, RotateCcw } from 'lucide-react'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import clsx from 'clsx'
import { Ref, useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react'

import { useOperations } from 'apis/operation'
import { Sortable } from 'components/dnd'
import { Level } from 'models/operation'
import { OperationSet } from 'models/operation-set'
import { formatError } from 'utils/error'

import { useLevels } from '../../apis/level'
import { useTranslation } from '../../i18n/i18n'
import { findLevelByStageName } from '../../models/level'
import s from './OperationSet.module.css'

interface OperationSelectorProps {
  operationSet: OperationSet

  // 这个组件做成受控组件的话，输入输出比较难处理，所以做成非受控组件，用 ref 获取值
  selectorRef: Ref<OperationSelectorRef>
}

export interface OperationSelectorRef {
  getValues(): {
    copilotIds?: number[]
  }
}

export default function OperationSelector({ operationSet, selectorRef }: OperationSelectorProps) {
  const t = useTranslation()
  const { operations, error, isValidating, isReachingEnd, setSize } = useOperations({
    operationIds: operationSet.copilotIds,
    revalidateFirstPage: false,
  })
  const { data: levels, isLoading: levelLoading, error: levelError } = useLevels()

  // Membership and ordering must not depend on which detail pages have loaded.
  const [draftOrder, setDraftOrder] = useState(() => [...operationSet.copilotIds])
  const orderedIds = useMemo(() => {
    const currentIds = new Set(operationSet.copilotIds)
    const retainedIds = draftOrder.filter((id) => currentIds.has(id))
    const retained = new Set(retainedIds)
    // Keep local ordering, discard removed members, and append newly added members.
    return [...retainedIds, ...operationSet.copilotIds.filter((id) => !retained.has(id))]
  }, [draftOrder, operationSet.copilotIds])
  const operationsById = useMemo(() => new Map(operations.map((operation) => [operation.id, operation])), [operations])
  const detailsLoading = !error && (!isReachingEnd || isValidating)

  useEffect(() => {
    if (!error && !isValidating && !isReachingEnd) {
      // useOperations loads 50 jobs per page by default, including queries by id.
      void setSize((size) => size + 1).catch(() => undefined)
    }
  }, [error, isValidating, isReachingEnd, setSize])

  const [checkboxOverrides, setCheckboxOverrides] = useState({} as Record<number, boolean>)

  const alreadyAdded = useCallback(
    (operationId: number) => operationSet.copilotIds.includes(operationId),
    [operationSet.copilotIds],
  )

  useImperativeHandle(
    selectorRef,
    () => ({
      getValues() {
        return { copilotIds: orderedIds.filter((id) => checkboxOverrides[id] !== false) }
      },
    }),
    [checkboxOverrides, orderedIds],
  )

  const sensors = useSensors(useSensor(PointerSensor))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = orderedIds.indexOf(Number(active.id))
      const newIndex = orderedIds.indexOf(Number(over.id))
      if (oldIndex === -1 || newIndex === -1) return

      setDraftOrder(arrayMove(orderedIds, oldIndex, newIndex))
    }
  }

  const sort = (type: 'title' | 'level' | 'id' | 'reverse') => {
    const levelCache: Record<string, Level | undefined> = {}
    if (type === 'reverse') {
      setDraftOrder([...orderedIds].reverse())
      return
    }
    setDraftOrder(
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
                  t.components.operationSet.OperationSetEditor.sort_by_level +
                  (levelLoading
                    ? ' (' + t.components.operationSet.OperationSetEditor.loading + ')'
                    : levelError
                      ? ' (' + t.components.operationSet.OperationSetEditor.level_load_failed + ')'
                      : '')
                }
                onClick={() => sort('level')}
              />
              <MenuItem
                disabled={detailsLoading || !!error}
                icon={ArrowDownAZ}
                text={t.components.operationSet.OperationSetEditor.sort_by_title}
                onClick={() => sort('title')}
              />
              <MenuItem
                icon={ArrowDown01}
                text={t.components.operationSet.OperationSetEditor.sort_by_id}
                onClick={() => sort('id')}
              />
            </Menu>
          }
        >
          <Button
            small
            minimal
            icon={ArrowUpDown}
            text={t.components.operationSet.OperationSetEditor.quick_sort + '...'}
          />
        </Popover>
        <Button
          small
          minimal
          icon={RotateCcw}
          text={t.components.operationSet.OperationSetEditor.reverse_list}
          onClick={() => sort('reverse')}
        />
      </div>

      {error && (
        <Callout intent="danger" icon={CircleAlert} title={t.components.operationSet.OperationSetEditor.error}>
          {formatError(error)}
        </Callout>
      )}

      {detailsLoading && (
        <Callout intent="primary" icon={Clock} className={s.loading}>
          {t.components.operationSet.OperationSetEditor.loading}
        </Callout>
      )}

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          {orderedIds.map((id) => (
            <Sortable key={id} id={id}>
              {({ listeners, attributes }) => (
                <div key={id} className={s.operation}>
                  <Icon className={s.dragHandle} icon={GripVertical} {...listeners} {...attributes} />
                  <Checkbox
                    className={clsx(
                      s.operationChoice,
                      checkboxOverrides[id] !== undefined && checkboxOverrides[id] !== alreadyAdded(id) && s.changed,
                    )}
                    checked={checkboxOverrides[id] ?? alreadyAdded(id)}
                    onChange={(e) => {
                      const checked = (e.target as HTMLInputElement).checked
                      setCheckboxOverrides((prev) => ({
                        ...prev,
                        [id]: checked,
                      }))
                    }}
                  >
                    <div className={s.operationId}>{id}:&nbsp;</div>
                    <div className={s.operationTitle}>
                      {operationsById.get(id)?.parsedContent.doc.title ??
                        (detailsLoading
                          ? t.components.operationSet.OperationSetEditor.loading
                          : t.components.operationSet.OperationSetEditor.operation_unavailable)}
                    </div>
                  </Checkbox>
                </div>
              )}
            </Sortable>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  )
}
