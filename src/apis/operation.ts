import { useLayoutEffect, useMemo, useRef } from 'react'
import { BanCommentsStatusEnum, CopilotSetStatus, QueriesCopilotRequest } from 'zoot-plus-client'
import useSWR, { type Cache, SWRConfiguration, useSWRConfig } from 'swr'
import useSWRInfinite from 'swr/infinite'

import { toCopilotOperation } from 'models/converter'
import { CopilotType, OpRatingType, Operation, type PublicationSettings } from 'models/operation'
import { ShortCodeContent, parseShortCode } from 'models/shortCode'
import { OperationApi } from 'utils/zoot-plus-client'
import { useViewerId } from 'store/auth'
import { useClearLists } from 'utils/swr'

export type OrderBy = 'views' | 'hot' | 'id'

export interface OperatorFilterParams {
  included: string[]
  excluded: string[]
}

export interface UseOperationsParams {
  limit?: number
  orderBy?: OrderBy
  descending?: boolean
  keyword?: string
  levelKeyword?: string
  operator?: OperatorFilterParams
  operationIds?: number[]
  /** 作业集匹配批次，最后一个订阅者卸载时取消排队。 */
  matchBatchKey?: string
  uploaderId?: string
  onlyFollowing?: boolean
  /** 仅查询指定类型的作业；不传则返回全部 */
  type?: CopilotType

  disabled?: boolean
  suspense?: boolean
}

interface OperationsPage {
  data: Operation[]
  hasNext: boolean
  total: number
}

// 多个列表、切换搜索和 SWR 重试可能同时请求子作业，共用并发额度。
export const MAX_CONCURRENT_OPERATION_BATCHES = 3
let availableSlots = MAX_CONCURRENT_OPERATION_BATCHES
const waiting = new Set<{ isStale: () => boolean; start: () => void; cancel: (error: Error) => void }>()
const subscribers = new WeakMap<Cache, Map<string, number>>()

function cancelStaleBatches() {
  for (const task of waiting) {
    if (!task.isStale()) continue
    waiting.delete(task)
    task.cancel(new DOMException('Batch unmounted', 'AbortError'))
  }
}

function useBatchSubscription(cache: Cache, key?: string) {
  const unmounted = useRef(false)
  useLayoutEffect(() => {
    if (!key) return
    unmounted.current = false
    // SWR 只在同一个 cache 内去重，同批次的多个列表共享一次请求。
    const counts = subscribers.get(cache) ?? new Map<string, number>()
    subscribers.set(cache, counts)
    counts.set(key, (counts.get(key) ?? 0) + 1)
    return () => {
      unmounted.current = true
      const remaining = counts.get(key)! - 1
      if (remaining) {
        counts.set(key, remaining)
        return
      }
      counts.delete(key)
      // 同一轮提交可能重新挂载同批次，等所有订阅更新后再取消。
      if (waiting.size) queueMicrotask(cancelStaleBatches)
    }
  }, [cache, key])
  return () => !!key && unmounted.current && !subscribers.get(cache)?.has(key)
}

async function queryOperations(req: QueriesCopilotRequest, isStale: () => boolean) {
  const api = new OperationApi({ sendToken: 'optional', requireData: true })
  // SWR dedupes reads for a minute. When it actually refetches after a write,
  // revalidate the server's 3-second HTTP cache rather than caching its stale result.
  if (!req.copilotIds) return api.queriesCopilot(req, { cache: 'no-cache' })

  if (availableSlots > 0) availableSlots--
  else await new Promise<void>((start, cancel) => waiting.add({ isStale, start, cancel }))
  try {
    if (isStale()) throw new DOMException('Batch unmounted', 'AbortError')
    return await api.queriesCopilot(req, { signal: AbortSignal.timeout(30_000), cache: 'no-cache' })
  } finally {
    const next = waiting.values().next().value
    if (next) {
      waiting.delete(next)
      next.start()
    } else availableSlots++
  }
}

export function useOperations({
  limit = 50,
  orderBy,
  descending = true,
  keyword,
  levelKeyword,
  operator,
  operationIds,
  matchBatchKey,
  uploaderId,
  onlyFollowing,
  type,
  disabled,
  suspense,
}: UseOperationsParams) {
  const viewer = useViewerId()
  const { cache, isPaused } = useSWRConfig()
  const isStale = useBatchSubscription(cache, matchBatchKey)
  const {
    error,
    data: pages,
    mutate,
    isLoading,
    setSize,
    isValidating,
  } = useSWRInfinite(
    (pageIndex, previousPage: { hasNext: boolean }) => {
      if (disabled) {
        return null
      }
      if (previousPage && !previousPage.hasNext) {
        return null // reached the end
      }

      // 用户输入神秘代码时，只传这个 id，其他参数都不传
      if (keyword) {
        let content: ShortCodeContent | null = null

        try {
          content = parseShortCode(keyword)
        } catch (e) {
          console.warn(e)
        }

        if (content && (content.type === 'operation' || content.type === 'legacy')) {
          return [
            'operations',
            {
              copilotIds: [content.id],
            } satisfies QueriesCopilotRequest,
            viewer,
          ]
        }
      }

      return [
        matchBatchKey ? 'operations/match' : 'operations',
        {
          limit,
          page: pageIndex + 1,
          document: keyword,
          levelKeyword,
          operator: operator
            ? [...operator.included, ...operator.excluded.map((o) => `~${o}`)].join(',') || undefined
            : undefined,
          orderBy,
          desc: descending,
          copilotIds: operationIds,
          uploaderId,
          onlyFollowing,
          type,
        } satisfies QueriesCopilotRequest,
        viewer,
      ]
    },
    async ([, req]: [string, QueriesCopilotRequest, string | undefined]): Promise<OperationsPage> => {
      // 如果指定了 id 列表，但是列表为空，就直接返回空数据。不然要是直接传空列表，就相当于没有这个参数，
      // 会导致后端返回所有数据
      if (req.copilotIds?.length === 0) {
        return { data: [], hasNext: false, total: 0 }
      }

      const res = await queryOperations(req, isStale)

      const parsedOperations: Operation[] = res.data.data.map((operation) => ({
        ...operation,
        parsedContent: toCopilotOperation(operation),
      }))

      return {
        ...res.data,
        data: parsedOperations,
      }
    },
    {
      suspense,
      // 不让 SWR 缓存取消错误或为已卸载的批次重试。
      isPaused: () => isPaused() || isStale(),
      // App disables focus/reconnect revalidation. Refresh returning readers,
      // but don't mix a new first page into the middle of an append.
      revalidateFirstPage: false,
      revalidateOnMount: !operationIds && orderBy !== 'hot' ? true : undefined,
    },
  )

  const isReachingEnd = !!pages?.some((page) => !page.hasNext)
  const total = pages?.[0]?.total ?? 0

  const operations = useMemo(() => {
    const byId = new Map<number, Operation>()
    for (const page of pages ?? []) {
      for (const operation of page.data) {
        if (!byId.has(operation.id)) byId.set(operation.id, operation)
      }
    }
    // 保留首次出现的作业；按 ID 查询时还原传入顺序。
    return operationIds?.length
      ? operationIds.map((id) => byId.get(id)).filter((operation) => !!operation)
      : Array.from(byId.values())
  }, [pages, operationIds])

  return {
    error,
    operations,
    mutate,
    isLoading,
    total,
    setSize,
    isValidating,
    // A full page can advertise hasNext even after every requested ID was returned.
    isReachingEnd: isReachingEnd || operationIds?.length === operations.length,
  }
}

export function useRefreshOperations() {
  const clear = useClearLists()
  return (scope: 'mine' | 'all' = 'all') => {
    if (scope === 'mine') {
      clear('operations', { match: (key) => key.includes('uploaderId:"me"') })
      return
    }
    clear('operations')
    clear('operations/match')
  }
}

interface UseOperationParams extends SWRConfiguration {
  id?: number
}

export function useOperation({ id, ...config }: UseOperationParams) {
  const viewer = useViewerId()
  return useSWR(id ? ['operation', id, viewer] : null, () => getOperation({ id: id! }), config)
}

export function useEditableOperation(id?: number) {
  const { data, mutate } = useOperation({
    id,
    suspense: true,
    revalidateOnFocus: false,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
  })
  const refresh: (scope?: 'mine' | 'all') => void = useRefreshOperations()
  async function save(operation: object, { type, status, videoUrl }: PublicationSettings) {
    const content = JSON.stringify(
      type === CopilotType.VIDEO ? { ...operation, video_url: videoUrl.trim() } : operation,
    )
    const request = { content, status, type }
    if (!id) {
      const created = await createOperation(request)
      refresh(status === CopilotSetStatus.Private ? 'mine' : 'all')
      return created
    }
    await new OperationApi().updateCopilot({ uploadCopilotRequest: { ...request, id } })
    // A visibility change can remove the job from public results, too.
    refresh()
    await mutate()
    return id
  }
  return { data, save }
}

export async function getOperation(req: { id: number }): Promise<Operation> {
  const res = await new OperationApi({
    sendToken: 'optional', // 如果有 token 会用来获取用户是否点赞
    requireData: true,
  }).getCopilotById(req)

  return {
    ...res.data,
    parsedContent: toCopilotOperation(res.data),
  }
}

export async function createOperation(req: { content: string; status: CopilotSetStatus; type: CopilotType }) {
  return (await new OperationApi().uploadCopilot({ uploadCopilotRequest: { ...req } })).data
}

export async function deleteOperation(req: { id: number }) {
  await new OperationApi().deleteCopilot({
    copilotDeleteRequest: { id: req.id },
  })
}

export async function rateOperation(req: { id: number; rating: OpRatingType }) {
  const ratingTypeMapping: Record<OpRatingType, string> = {
    0: 'None',
    1: 'Like',
    2: 'Dislike',
  }

  await new OperationApi().ratesCopilotOperation({
    copilotRatingReq: {
      ...req,
      rating: ratingTypeMapping[req.rating],
    },
  })
}

export async function banComments(req: { operationId: number; status: BanCommentsStatusEnum }) {
  await new OperationApi().banComments({
    copilotId: req.operationId,
    ...req,
  })
}

export type OperationsData = ReturnType<typeof useOperations>
