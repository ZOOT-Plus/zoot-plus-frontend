export type RecommendationScope = 'RECENT' | 'PERMANENT' | 'HISTORY'

export interface RecommendationParams {
  days: number
  scope: RecommendationScope
  coverage: number
  minOperationCount: number
  stageId?: string
  category?: string
  activity?: string
  includeClosed: boolean
  includeAlternatives: boolean
  includeUncertain: boolean
}

export interface TrainingTarget {
  elite?: number | null
  level?: number | null
  skill: number
  skillLevel?: number | null
  module?: number | null
  /** Reserved for future source data; no level recommendations are currently calculated. */
  moduleLevel?: number | null
}

export interface TrainingBranch {
  target: TrainingTarget
  usageShare: number
  coverage: number
  levelDataRatio: number
  skillDataRatio: number
  moduleDataRatio: number
}

export interface RecommendationSource {
  id: number
  title: string
  stageId: string
  firstPublishedAt: string
  likes: number
  dislikes: number
  views: number
  quality: number
  alternative: boolean
}

export interface OperatorRecommendation {
  operator: { id: string; name: string; role: string; rarity: number }
  score: number
  stageCount: number
  familyCount: number
  recentStageCount: number
  recentFamilyCount: number
  status: 'CURRENT' | 'LIMITED' | 'HISTORICAL' | 'INSUFFICIENT'
  branches: TrainingBranch[]
  sources: RecommendationSource[]
}

export interface RecommendationResult {
  generatedAt: string
  algorithmVersion: number
  operationCount: number
  familyCount: number
  invalidCount: number
  categories: string[]
  activities: string[]
  stages: { id: string; name: string; category?: string | null; activity?: string | null }[]
  recommendations: OperatorRecommendation[]
}

const recentDays = [90, 180, 365]
export const dayOptions = { RECENT: recentDays, HISTORY: [...recentDays, 0], PERMANENT: [180] }
export const defaultDays = { RECENT: 180, HISTORY: 0, PERMANENT: 180 }
export const coverageOptions = [
  { value: 0.6, label: 'basic' },
  { value: 0.8, label: 'practical' },
  { value: 0.9, label: 'extensive' },
] as const
export const minOperationCounts = [1, 5, 10]
export const defaultCoverage = 0.8
export const defaultMinOperationCount = 5

export function recommendationParams(search: URLSearchParams): RecommendationParams {
  const rawScope = search.get('scope')
  const scope = rawScope === 'PERMANENT' || rawScope === 'HISTORY' ? rawScope : 'RECENT'
  const days = Number(search.get('days') ?? defaultDays[scope])
  const coverage = Number(search.get('coverage'))
  const minOperationCount = Number(search.get('minOperationCount'))
  return {
    scope,
    days: dayOptions[scope].includes(days) ? days : defaultDays[scope],
    coverage: coverageOptions.some((option) => option.value === coverage) ? coverage : defaultCoverage,
    minOperationCount: minOperationCounts.includes(minOperationCount) ? minOperationCount : defaultMinOperationCount,
    stageId: search.get('stageId')?.trim().slice(0, 200) || undefined,
    category: search.get('category')?.trim().slice(0, 200) || undefined,
    activity: search.get('activity')?.trim().slice(0, 200) || undefined,
    includeClosed: scope !== 'PERMANENT' && search.get('closed') === '1',
    includeAlternatives: search.get('alternatives') !== '0',
    includeUncertain: search.get('uncertain') === '1',
  }
}
