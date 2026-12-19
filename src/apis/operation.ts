import { useCallback, useMemo, useRef } from 'react'
import { BanCommentsStatusEnum, CopilotSetStatus, QueriesCopilotRequest } from 'zoot-plus-client'
import useSWR, { SWRConfiguration } from 'swr'
import useSWRInfinite from 'swr/infinite'

import { toCopilotOperation } from 'models/converter'
import { CopilotType, OpRatingType, Operation } from 'models/operation'
import { ShortCodeContent, parseShortCode } from 'models/shortCode'
import { OperationApi } from 'utils/zoot-plus-client'
import { useSWRRefresh } from 'utils/swr'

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
  uploaderId?: string
  onlyFollowing?: boolean
  /** 仅查询指定类型的作业；不传则返回全部 */
  type?: CopilotType

  disabled?: boolean
  suspense?: boolean
  revalidateFirstPage?: boolean
}

interface OperationsPage {
  data: Operation[]
  hasNext: boolean
  total: number
}

// 多个列表、切换搜索和 SWR 重试可能同时请求子作业，共用并发额度。
export const MAX_CONCURRENT_OPERATION_BATCHES = 3
let availableSlots = MAX_CONCURRENT_OPERATION_BATCHES
const waiting: (() => void)[] = []

async function queryOperations(req: QueriesCopilotRequest) {
  const api = new OperationApi({ sendToken: 'optional', requireData: true })
  if (!req.copilotIds) return api.queriesCopilot(req)

  if (availableSlots > 0) availableSlots--
  else await new Promise<void>((resolve) => waiting.push(resolve))
  try {
    return await api.queriesCopilot(req, { signal: AbortSignal.timeout(30_000) })
  } finally {
    const next = waiting.shift()
    if (next) next()
    else availableSlots++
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
  uploaderId,
  onlyFollowing,
  type,
  disabled,
  suspense,
  revalidateFirstPage,
}: UseOperationsParams) {
  const automaticLoad = useRef(false)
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
          ]
        }
      }

      return [
        'operations',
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
      ]
    },
    async ([, req]: [string, QueriesCopilotRequest]): Promise<OperationsPage> => {
      if ((req.page ?? 1) === 1 && automaticLoad.current && pages?.[0]) {
        return pages[0]
      }
      // 如果指定了 id 列表，但是列表为空，就直接返回空数据。不然要是直接传空列表，就相当于没有这个参数，
      // 会导致后端返回所有数据
      if (req.copilotIds?.length === 0) {
        return { data: [], hasNext: false, total: 0 }
      }

      const res = await queryOperations(req)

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
      focusThrottleInterval: 1000 * 60 * 30,
      revalidateFirstPage,
    },
  )

  const loadMore = useCallback(() => {
    automaticLoad.current = true
    void setSize((size) => size + 1)
    automaticLoad.current = false
  }, [setSize])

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
    loadMore,
    isValidating,
    isReachingEnd,
  }
}

export function useRefreshOperations() {
  const refresh = useSWRRefresh()
  return () => refresh((key) => key.includes('operations'))
}

interface UseOperationParams extends SWRConfiguration {
  id?: number
}

export function useOperation({ id, ...config }: UseOperationParams) {
  return useSWR(id ? ['operation', id] : null, () => getOperation({ id: id! }), config)
}

export function useRefreshOperation() {
  const refresh = useSWRRefresh()
  return (id: number) => refresh((key) => key.includes('operation') && key.includes(String(id)))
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

export async function updateOperation(req: {
  id: number
  content: string
  status: CopilotSetStatus
  type: CopilotType
}) {
  await new OperationApi().updateCopilot({ uploadCopilotRequest: { ...req } })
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
