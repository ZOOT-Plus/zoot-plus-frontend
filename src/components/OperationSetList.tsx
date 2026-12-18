import { Button, NonIdealState, Spinner } from '@blueprintjs/core'

import { UseOperationSetsParams, useOperationSetSearch } from 'apis/operation-set'
import { useAtomValue } from 'jotai'
import { ComponentType, ReactNode, useEffect, useRef } from 'react'

import { neoLayoutAtom } from 'store/pref'

import { useTranslation } from '../i18n/i18n'
import { OperatorMatcherFilter } from '../models/operatorMatcher'
import { NeoOperationSetCard, OperationSetCard } from './OperationSetCard'
import { withSuspensable } from './Suspensable'
import { MAX_MATCH_OPERATIONS, useOperationSetMatching } from './operation-set/useOperationSetMatching'

interface OperationSetListProps extends UseOperationSetsParams {
  onUpdate?: (params: { total: number }) => void
  operatorMatcher?: OperatorMatcherFilter
}

export const OperationSetList: ComponentType<OperationSetListProps> = withSuspensable(
  ({ onUpdate, operatorMatcher, ...params }) => {
    const t = useTranslation()
    const neoLayout = useAtomValue(neoLayoutAtom)

    const { operationSets, total, setSize, isValidating, isReachingEnd, error } = useOperationSetSearch({
      ...params,
      suspense: true,
    })

    // make TS happy: we got Suspense out there
    if (!operationSets) throw new Error('unreachable')

    const { loaders, visibleOperationSets, isMatching, retries } = useOperationSetMatching(
      operationSets,
      operatorMatcher,
    )
    const autoLoadCount = useRef(0)
    const { keyword, creatorId, onlyFollowing, descending } = params

    useEffect(() => {
      onUpdate?.({ total })
    }, [total, onUpdate])

    useEffect(() => {
      autoLoadCount.current = 0
    }, [operatorMatcher, keyword, creatorId, onlyFollowing, descending])

    useEffect(() => {
      if (
        !operatorMatcher ||
        error ||
        retries.length > 0 ||
        isMatching ||
        visibleOperationSets.length > 0 ||
        isReachingEnd ||
        isValidating ||
        autoLoadCount.current >= 2
      ) {
        return
      }

      autoLoadCount.current += 1
      void setSize((size) => size + 1)?.catch(() => undefined)
    }, [
      error,
      retries.length,
      isMatching,
      isReachingEnd,
      isValidating,
      operatorMatcher,
      setSize,
      visibleOperationSets.length,
    ])

    const items: ReactNode = neoLayout ? (
      <div
        className="grid gap-4"
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(20rem, 1fr)',
        }}
      >
        {visibleOperationSets.map((operationSet) => (
          <NeoOperationSetCard operationSet={operationSet} key={operationSet.id} />
        ))}
      </div>
    ) : (
      visibleOperationSets.map((operationSet) => <OperationSetCard operationSet={operationSet} key={operationSet.id} />)
    )

    return (
      <>
        {loaders}
        {operatorMatcher && operationSets.some((set) => set.copilotIds.length > MAX_MATCH_OPERATIONS) && (
          <p className="text-sm text-slate-500">
            {t.components.OperationSetList.match_limit({ limit: MAX_MATCH_OPERATIONS })}
          </p>
        )}
        {items}
        {isMatching && (
          <div className="flex justify-center py-6">
            <Spinner size={20} />
          </div>
        )}
        {retries.length > 0 && (
          <div className="flex items-center justify-center gap-2 py-4">
            {t.components.OperationSetList.match_failed}
            <Button
              icon="refresh"
              text={t.components.Suspensable.retry}
              onClick={() => retries.forEach((retry) => retry())}
            />
          </div>
        )}

        {isReachingEnd && !isMatching && !retries.length && visibleOperationSets.length === 0 && (
          <NonIdealState
            icon="slash"
            title={t.components.OperationSetList.no_job_sets_found}
            description={t.components.OperationSetList.sad_face}
          />
        )}

        {isReachingEnd && !isMatching && !retries.length && visibleOperationSets.length !== 0 && (
          <div className="mt-8 w-full tracking-wider text-center select-none text-slate-500">
            {t.components.OperationSetList.reached_bottom}
          </div>
        )}

        {!isReachingEnd && (
          <Button
            disabled={isMatching}
            loading={isValidating || isMatching}
            text={t.components.OperationSetList.load_more}
            icon="more"
            className="mt-2"
            large
            fill
            onClick={() => void setSize((size) => size + 1)?.catch(() => undefined)}
          />
        )}
      </>
    )
  },
  {
    retryOnChange: ['keyword', 'operatorMatcher'],
  },
)
