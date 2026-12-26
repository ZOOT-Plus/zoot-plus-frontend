import camelcaseKeys from 'camelcase-keys'
import useSWR, { useSWRConfig } from 'swr'
import { BaseAPI, JSONApiResponse } from 'zoot-plus-client'

import { RecommendationParams, RecommendationResult } from 'models/recommendation'
import { ApiError } from 'utils/error'
import { createConfiguration } from 'utils/zoot-plus-client'

// Local adapter until the generated SDK includes this additive endpoint.
class RecommendationApi extends BaseAPI {
  constructor() {
    super(createConfiguration({ sendToken: 'never', requireData: true }))
  }

  async get(params: RecommendationParams): Promise<RecommendationResult> {
    const response = await this.request(
      {
        path: '/copilot/recommendations',
        method: 'GET',
        headers: {},
        query: { ...params },
      },
      { signal: AbortSignal.timeout(30_000) },
    )
    const result = await new JSONApiResponse(response, (raw) => camelcaseKeys(raw, { deep: true })).value()
    return (result as { data: RecommendationResult }).data
  }
}

function isInvalidFilter(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.businessCode === 400)
}

export function useRecommendations(params: RecommendationParams) {
  const { shouldRetryOnError } = useSWRConfig()
  const response = useSWR(
    ['recommendations', params],
    async ([, query]) => ({ params: query, result: await new RecommendationApi().get(query) }),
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
