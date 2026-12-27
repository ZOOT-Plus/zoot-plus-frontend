import useSWR, { useSWRConfig } from 'swr'

import type { RecommendationParams } from 'models/recommendation'
import { ApiError } from 'utils/error'
import { OperationApi } from 'utils/zoot-plus-client'

function isInvalidFilter(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.businessCode === 400)
}

export function useRecommendations(params: RecommendationParams) {
  const { shouldRetryOnError } = useSWRConfig()
  const response = useSWR(
    ['recommendations', params],
    async ([, query]) => {
      const api = new OperationApi({ sendToken: 'never', requireData: true })
      const { data } = await api.recommendations(query, { signal: AbortSignal.timeout(30_000) })
      return { params: query, result: data }
    },
    {
      keepPreviousData: true,
      shouldRetryOnError: (error) =>
        !isInvalidFilter(error) &&
        (typeof shouldRetryOnError === 'function' ? shouldRetryOnError(error) : shouldRetryOnError),
    },
  )
  // Previous results can stay visible, but only reuse options with the same parent filters.
  const previous = response.data?.params
  const catalog =
    previous &&
    previous.scope === params.scope &&
    previous.days === params.days &&
    previous.includeClosed === params.includeClosed &&
    previous.minOperationCount === params.minOperationCount &&
    previous.category === params.category
      ? response.data?.result
      : undefined
  return {
    ...response,
    invalidFilter: isInvalidFilter(response.error),
    data: response.data?.result,
    activities: catalog?.activities,
    stages: previous?.activity === params.activity ? catalog?.stages : undefined,
  }
}
