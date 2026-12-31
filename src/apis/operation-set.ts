import { noop } from 'lodash-es'
import { useMemo } from 'react'
import { CopilotSetQuery, CopilotSetStatus, CopilotSetUpdateReq, PagedDTOCopilotSetListRes } from 'zoot-plus-client'
import useSWR, { useSWRConfig } from 'swr'
import useSWRInfinite from 'swr/infinite'

import { useClearLists } from 'utils/swr'
import { OperationSetApi } from 'utils/zoot-plus-client'

import { parseShortCode } from '../models/shortCode'
import { useViewerId } from '../store/auth'
import { ApiError } from 'utils/error'

export type OrderBy = 'views' | 'hot' | 'id'

export const OPERATION_SET_PAGE_SIZE = 50

export interface UseOperationSetsParams {
  keyword?: string
  creatorId?: string
  onlyFollowing?: boolean
  /** 是否降序（最新在前）。@default true，与作业列表保持一致 */
  descending?: boolean

  disabled?: boolean
  suspense?: boolean
}

export function useOperationSets({
  keyword,
  creatorId,
  onlyFollowing,
  descending = true,
  disabled,
  suspense,
}: UseOperationSetsParams) {
  const viewer = useViewerId()
  const {
    data: pages,
    error,
    setSize,
    isValidating,
  } = useSWRInfinite(
    (pageIndex, previousPage: PagedDTOCopilotSetListRes) => {
      if (disabled) {
        return null
      }
      if (previousPage && !previousPage.hasNext) {
        return null // reached the end
      }

      return [
        'operationSets',
        {
          limit: OPERATION_SET_PAGE_SIZE,
          page: pageIndex + 1,
          keyword,
          creatorId: creatorId === 'me' ? viewer : creatorId,
          onlyFollowing: onlyFollowing ?? false,
          desc: descending,
        } satisfies CopilotSetQuery,
        viewer,
      ]
    },
    async ([, req]) => {
      const res = await new OperationSetApi({
        sendToken: 'optional', // 如果有 token 即可获取到私有的作业集
        requireData: true,
      }).querySets({ copilotSetQuery: req })
      return res.data
    },
    {
      suspense,
      // App disables focus/reconnect revalidation. Refresh returning readers,
      // but don't mix a new first page into the middle of an append.
      revalidateFirstPage: false,
      revalidateOnMount: true,
    },
  )

  const isReachingEnd = !!pages?.some((page) => !page.hasNext)
  const total = pages?.[0]?.total ?? 0
  const operationSets = useMemo(() => pages?.flatMap((page) => page.data), [pages])

  return {
    operationSets,
    total,
    error,
    setSize,
    isValidating,
    isReachingEnd,
  }
}

export function useRefreshOperationSets() {
  const viewer = useViewerId()
  const { mutate } = useSWRConfig()
  const clear = useClearLists()
  return (ids: number[] = []) => {
    clear('operationSets')
    for (const id of new Set(ids)) {
      void mutate(['operationSet', id, viewer], undefined)
      void mutate(['operationSet', id, viewer, 'search'], undefined)
    }
  }
}

export function useOperationSetSearch({ keyword, suspense, disabled, ...params }: UseOperationSetsParams) {
  if (!suspense) {
    throw new Error('useOperationSetSearch must be used with suspense')
  }
  if (disabled) {
    throw new Error('useOperationSetSearch cannot be disabled')
  }

  const viewer = useViewerId()
  let id: number | undefined

  if (keyword) {
    const shortCodeContent = parseShortCode(keyword)

    // maa:// 旧代码无类型标记，作业集搜索按 id 直取（与旧行为一致）
    if (shortCodeContent && (shortCodeContent.type === 'operation-set' || shortCodeContent.type === 'legacy')) {
      id = shortCodeContent.id
    }
  }

  // 按短码查单个作业集时，后端在作业集不存在时返回 400 {"message":"作业集不存在"}。
  // getSet 的 id 始终来自 parseShortCode（必为数字），唯一可能的 400 就是 not-found，
  // 把它当空结果而不是加载失败，与作业列表体验一致。其它 ApiError（5xx 等）带
  // status，不属 400，原样抛给错误边界，不再被静默吞掉。
  const { data: operationSet } = useSWR(
    id ? ['operationSet', id, viewer, 'search'] : null,
    async () => {
      try {
        return await getOperationSet({ id: id! })
      } catch (e) {
        if (e instanceof ApiError && e.status === 400) return null
        throw e
      }
    },
    { suspense },
  )

  const listResponse = useOperationSets({
    keyword,
    suspense,
    ...params,

    // disable the list query if we are fetching a single operation set
    disabled: !!id,
  })

  const singleSet = useMemo(() => (operationSet ? [operationSet] : []), [operationSet])
  if (id) {
    return {
      operationSets: singleSet,
      total: operationSet ? 1 : 0,
      isReachingEnd: true,
      setSize: noop,

      // these are fixed values in suspense mode
      error: undefined,
      isValidating: false,
    }
  }

  return listResponse
}

interface UseOperationSetParams {
  id?: number
  suspense?: boolean
}

export function useOperationSet({ id, suspense }: UseOperationSetParams) {
  const viewer = useViewerId()
  return useSWR(id ? ['operationSet', id, viewer] : null, () => getOperationSet({ id: id! }), { suspense })
}

export async function getOperationSet(req: { id: number }) {
  const res = await new OperationSetApi({
    sendToken: 'optional', // 如果有 token 会用来获取用户是否点赞
    requireData: true,
  }).getSet(req)
  return res.data
}

export async function createOperationSet(req: {
  name: string
  description: string
  operationIds: number[]
  status: CopilotSetStatus
}) {
  await new OperationSetApi().createSet({
    copilotSetCreateReq: {
      name: req.name,
      description: req.description,
      copilotIds: req.operationIds,
      status: req.status,
    },
  })
}

export async function updateOperationSet(req: CopilotSetUpdateReq) {
  await new OperationSetApi().updateCopilotSet({ copilotSetUpdateReq: req })
}

export async function deleteOperationSet(req: { id: number }) {
  await new OperationSetApi().deleteCopilotSet({ commonIdReqLong: req })
}

export async function changeSetMembership(id: number, copilotIds: number[], add: boolean) {
  const api = new OperationSetApi()
  const request = { copilotSetModCopilotsReq: { id, copilotIds } }
  if (add) await api.addCopilotIds(request)
  else await api.removeCopilotIds(request)
}
