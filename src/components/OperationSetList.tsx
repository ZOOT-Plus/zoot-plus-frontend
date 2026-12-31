import { useAppendFocus } from 'hooks/useAppendFocus'
import s from './OperationList.module.css'
import { Button } from 'components/ui/Button'
import { NonIdealState, Spinner } from 'components/ui/Display'
import { Ellipsis, RefreshCw, Slash } from 'lucide-react'
import { UseOperationSetsParams, useOperationSetSearch } from 'apis/operation-set'
import { useAtomValue } from 'jotai'
import { ComponentType, useEffect, useRef } from 'react'

import { neoLayoutAtom } from 'store/pref'

import { useTranslation } from '../i18n/i18n'
import { OperatorMatcherFilter } from '../models/operatorMatcher'
import { OperationSetCard } from './OperationSetCard'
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
    const { list, remember } = useAppendFocus<HTMLUListElement>(visibleOperationSets.length, isValidating || isMatching)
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

    return (
      <>
        {loaders}
        {operatorMatcher && operationSets.some((set) => set.copilotIds.length > MAX_MATCH_OPERATIONS) && (
          <p className={s.matchLimit}>{t.components.OperationSetList.match_limit({ limit: MAX_MATCH_OPERATIONS })}</p>
        )}
        <ul ref={list} className={neoLayout ? s.grid : undefined}>
          {visibleOperationSets.map((operationSet) => (
            <OperationSetCard grid={neoLayout} operationSet={operationSet} key={operationSet.id} />
          ))}
        </ul>
        {isMatching && (
          <div className={s.loading}>
            <Spinner size={20} />
          </div>
        )}
        {retries.length > 0 && (
          <div className={s.retry}>
            {t.components.OperationSetList.match_failed}
            <Button
              icon={RefreshCw}
              text={t.components.Suspensable.retry}
              onClick={() => retries.forEach((retry) => retry())}
            />
          </div>
        )}

        {isReachingEnd && !isMatching && !retries.length && visibleOperationSets.length === 0 && (
          <NonIdealState
            icon={Slash}
            title={t.components.OperationSetList.no_job_sets_found}
            description={t.components.OperationSetList.sad_face}
          />
        )}

        {isReachingEnd && !isMatching && !retries.length && visibleOperationSets.length !== 0 && (
          <div className={s.end}>{t.components.OperationSetList.reached_bottom}</div>
        )}

        {!isReachingEnd && (
          <Button
            disabled={isMatching}
            loading={isValidating || isMatching}
            text={t.components.OperationSetList.load_more}
            icon={Ellipsis}
            className={s.more}
            large
            fill
            onClick={(event) => {
              remember(event)
              void setSize((size) => size + 1)?.catch(() => undefined)
            }}
          />
        )}
      </>
    )
  },
  {
    retryOnChange: ['keyword', 'operatorMatcher', 'creatorId', 'onlyFollowing'],
  },
)
