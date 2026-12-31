import { useAppendFocus } from 'hooks/useAppendFocus'
import s from './OperationList.module.css'
import { Button } from 'components/ui/Button'
import { Callout, NonIdealState } from 'components/ui/Display'
import { Tooltip } from 'components/ui/Popover'
import { Check, Ellipsis, FolderPlus, Slash, Trash2, X } from 'lucide-react'
import { UseOperationsParams, useOperations } from 'apis/operation'
import { useAtomValue } from 'jotai'
import { ComponentType, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useViewerId } from 'store/auth'
import { neoLayoutAtom } from 'store/pref'

import { useTranslation } from '../i18n/i18n'
import { OperatorMatcherFilter, getOperationMatchResult, matchesOperationModes } from '../models/operatorMatcher'
import { Operation } from '../models/operation'
import { OperationCard } from './OperationCard'
import { withSuspensable } from './Suspensable'
import { useLevels } from '../apis/level'
import { AddToOperationSetDialog } from './operation-set/AddToOperationSet'
import { OperationsData } from 'apis/operation'

const MAX_AUTO_LOAD_COUNT = 5

interface OperationListProps extends UseOperationsParams {
  multiselect?: boolean
  onUpdate?: (params: { total: number }) => void
  operatorMatcher?: OperatorMatcherFilter
}

export const OperationList: ComponentType<OperationListProps> = withSuspensable(
  ({ multiselect, onUpdate, operatorMatcher, ...params }) => {
    const viewer = useViewerId()
    const data = useOperations({
      ...params,
      suspense: true,
    })

    return (
      <OperationListView
        key={viewer}
        multiselect={multiselect}
        onUpdate={onUpdate}
        operatorMatcher={operatorMatcher}
        data={data}
        limit={params.limit}
        queryKey={JSON.stringify(params)}
      />
    )
  },
  {
    retryOnChange: [
      'orderBy',
      'keyword',
      'levelKeyword',
      'operator',
      'operatorMatcher',
      'type',
      'uploaderId',
      'onlyFollowing',
    ],
  },
)

export function OperationListView({
  multiselect,
  onUpdate,
  operatorMatcher,
  data,
  limit = 50,
  queryKey,
}: {
  multiselect?: boolean
  onUpdate?: (params: { total: number }) => void
  operatorMatcher?: OperatorMatcherFilter
  data: OperationsData
  limit?: number
  queryKey?: string
}) {
  const t = useTranslation()
  const neoLayout = useAtomValue(neoLayoutAtom)

  const { operations, total, setSize, isValidating, isReachingEnd, error } = data

  // make TS happy: we got Suspense out there
  if (!operations) throw new Error('unreachable')

  const visibleOperations = useMemo(() => {
    if (!operatorMatcher) return operations
    const { ownedOperators, modes } = operatorMatcher
    return operations.filter((operation) =>
      matchesOperationModes(getOperationMatchResult(operation, ownedOperators), modes),
    )
  }, [operations, operatorMatcher])
  const visibleTarget = useRef(limit)
  const autoLoadCount = useRef(0)
  const { list, remember } = useAppendFocus<HTMLUListElement>(visibleOperations.length, isValidating)

  useEffect(() => {
    onUpdate?.({ total })
  }, [total, onUpdate])

  useEffect(() => {
    visibleTarget.current = limit
    autoLoadCount.current = 0
  }, [operatorMatcher, queryKey, limit])

  useEffect(() => {
    if (
      !operatorMatcher ||
      visibleOperations.length >= visibleTarget.current ||
      isReachingEnd ||
      isValidating ||
      autoLoadCount.current >= MAX_AUTO_LOAD_COUNT ||
      error
    ) {
      return
    }

    void setSize((size) => size + 1)
    autoLoadCount.current += 1
  }, [error, isReachingEnd, isValidating, operatorMatcher, limit, setSize, visibleOperations])

  const { data: levels } = useLevels()
  const [adding, setAdding] = useState({ open: false, ids: [] as number[] })
  const addToSet = useCallback((ids: number[]) => setAdding({ open: true, ids }), [])
  const [selected, setSelected] = useState(() => new Map<number, Operation>())
  const onSelect = useCallback((operation: Operation, include: boolean) => {
    setSelected((previous) => {
      const next = new Map(previous)
      if (include) next.set(operation.id, operation)
      else next.delete(operation.id)
      return next
    })
  }, [])

  return (
    <>
      {multiselect && (
        <Callout className={s.selection}>
          <details>
            <summary className={s.summary}>
              {t.components.OperationList.selected_jobs({
                count: selected.size,
              })}
            </summary>
            <div className={s.selected}>
              {Array.from(selected.values()).map((operation) => (
                <Button
                  key={operation.id}
                  small
                  minimal
                  outlined
                  rightIcon={X}
                  onClick={() => onSelect(operation, false)}
                >
                  {operation.parsedContent.doc.title}
                </Button>
              ))}
            </div>
          </details>
          <div className={s.actions}>
            <Tooltip content={t.components.OperationList.only_loaded_items} placement="top">
              <Button
                minimal
                icon={Check}
                onClick={() =>
                  setSelected((previous) => {
                    const next = new Map(previous)
                    for (const operation of visibleOperations) next.set(operation.id, operation)
                    return next
                  })
                }
              >
                {t.components.OperationList.select_all}
              </Button>
            </Tooltip>
            <Button minimal intent="danger" icon={Trash2} onClick={() => setSelected(new Map())}>
              {t.components.OperationList.clear}
            </Button>
            <Button
              minimal
              outlined
              intent="primary"
              icon={FolderPlus}
              className={s.add}
              disabled={selected.size === 0}
              onClick={() => addToSet(Array.from(selected.keys()))}
            >
              {t.components.OperationList.add_to_job_set}
            </Button>
          </div>
        </Callout>
      )}

      <ul ref={list} className={neoLayout ? s.grid : undefined}>
        {visibleOperations.map((operation) => (
          <OperationCard
            levels={levels}
            onAdd={addToSet}
            grid={neoLayout}
            operation={operation}
            key={operation.id}
            selectable={multiselect}
            selected={selected.has(operation.id)}
            onSelect={onSelect}
          />
        ))}
      </ul>
      <AddToOperationSetDialog
        isOpen={adding.open}
        operationIds={adding.ids}
        onClose={() => setAdding({ ...adding, open: false })}
      />

      {isReachingEnd && visibleOperations.length === 0 && (
        <NonIdealState
          icon={Slash}
          title={t.components.OperationList.no_jobs_found}
          description={t.components.OperationList.sad_face}
        />
      )}

      {isReachingEnd && visibleOperations.length !== 0 && (
        <div className={s.end}>{t.components.OperationList.reached_bottom}</div>
      )}

      {!isReachingEnd && (
        <Button
          loading={isValidating}
          text={t.components.OperationList.load_more}
          icon={Ellipsis}
          className={s.more}
          large
          fill
          onClick={(event) => {
            remember(event)
            visibleTarget.current = visibleOperations.length + limit
            autoLoadCount.current = 0
            void setSize((size) => size + 1)
          }}
        />
      )}
    </>
  )
}
