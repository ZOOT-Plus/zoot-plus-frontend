import { chunk } from 'lodash-es'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { MAX_CONCURRENT_OPERATION_BATCHES, useOperations } from 'apis/operation'
import { OPERATION_SET_PAGE_SIZE } from 'apis/operation-set'
import { OperationSetListItem } from 'models/operation-set'
import {
  getOperationMatchResult,
  matchesOperationSetModes,
  OperatorMatcherFilter,
  OperationMatchResult,
} from 'models/operatorMatcher'

export const MAX_MATCH_OPERATIONS = 100

function getBatches(sets: OperationSetListItem[]) {
  const seen = new Set<number>()
  const batches: number[][] = []
  // 每页独立组批，追加下一页不会改变已有批次的 SWR key。
  for (const page of chunk(sets, OPERATION_SET_PAGE_SIZE)) {
    let batch: number[] = []
    for (const { copilotIds } of page) {
      if (copilotIds.length > MAX_MATCH_OPERATIONS) continue
      const ids = copilotIds.filter((id) => !seen.has(id))
      if (!ids.length) continue
      if (batch.length + ids.length > MAX_MATCH_OPERATIONS) batch = []
      if (!batch.length) batches.push(batch)
      batch.push(...ids)
      for (const id of ids) seen.add(id)
    }
  }
  return batches.map((ids) => ({ ids, key: ids.join(',') }))
}

type BatchResult = Map<number, OperationMatchResult> | (() => void)

// 每批独立订阅 useOperations，让 SWR 负责去重、刷新和重试。
function OperationBatch({
  ids,
  batchKey,
  ownedOperators,
  report,
}: {
  ids: number[]
  batchKey: string
  ownedOperators: OperatorMatcherFilter['ownedOperators']
  report: (key: string, result?: BatchResult) => void
}) {
  const { operations, error, isLoading, mutate } = useOperations({
    operationIds: ids,
    limit: ids.length,
    matchBatchKey: batchKey,
  })
  useEffect(() => {
    if (isLoading) return
    if (error) {
      report(batchKey, () => void mutate().catch(() => undefined))
    } else {
      const matches = new Map<number, OperationMatchResult>()
      for (const operation of operations) {
        // 解析失败时 converter 返回空关卡，不能当作零干员作业。
        if (operation.parsedContent.stageName === '') continue
        matches.set(operation.id, getOperationMatchResult(operation, ownedOperators))
      }
      report(batchKey, matches)
    }
    return () => report(batchKey)
  }, [batchKey, error, isLoading, mutate, operations, ownedOperators, report])
  return null
}

export function useOperationSetMatching(sets: OperationSetListItem[], matcher?: OperatorMatcherFilter) {
  const enabled = !!matcher
  const batches = useMemo(() => (enabled ? getBatches(sets) : []), [enabled, sets])
  const [results, setResults] = useState(() => new Map<string, BatchResult>())
  const report = useCallback((key: string, result?: BatchResult) => {
    setResults((current) => {
      const next = new Map(current)
      if (result) next.set(key, result)
      else next.delete(key)
      return next
    })
  }, [])

  const pending = batches.filter(({ key }) => !results.has(key))
  // 仅挂载即将请求的批次，切换搜索后不再为旧列表排队。
  const active = pending.slice(0, MAX_CONCURRENT_OPERATION_BATCHES)
  const loaders =
    matcher &&
    batches.map(
      (batch) =>
        (results.has(batch.key) || active.includes(batch)) && (
          <OperationBatch
            key={batch.key}
            batchKey={batch.key}
            ids={batch.ids}
            ownedOperators={matcher.ownedOperators}
            report={report}
          />
        ),
    )

  const modes = matcher?.modes
  const { visibleOperationSets, retries } = useMemo(() => {
    const retries: (() => void)[] = []
    if (!modes) return { visibleOperationSets: sets, retries }

    const matches = new Map<number, OperationMatchResult>()
    const loaded = new Set<number>()
    for (const { key, ids } of batches) {
      const result = results.get(key)
      if (!result) continue
      if (typeof result === 'function') {
        retries.push(result)
        continue
      }
      // 只有请求成功但未返回的 ID 才视为不可访问。
      for (const id of ids) loaded.add(id)
      for (const [id, match] of result) matches.set(id, match)
    }
    const visibleOperationSets = sets.filter(
      ({ copilotIds }) =>
        copilotIds.length <= MAX_MATCH_OPERATIONS &&
        copilotIds.every((id) => loaded.has(id)) &&
        matchesOperationSetModes(copilotIds, matches, modes),
    )
    return { visibleOperationSets, retries }
  }, [sets, modes, batches, results])

  return { loaders, visibleOperationSets, isMatching: pending.length > 0, retries }
}
