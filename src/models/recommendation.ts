import { groupBy, partition } from 'lodash-es'
import type { RecommendationsRequest, TrainingBranch } from 'zoot-plus-client'

export type RecommendationParams = ReturnType<typeof recommendationParams>

const recentDays = [90, 180, 365] as const
export const dayOptions = { RECENT: recentDays, HISTORY: [...recentDays, 0], PERMANENT: [180] } as const
export const defaultDays = { RECENT: 180, HISTORY: 0, PERMANENT: 180 } as const
export const coverageOptions = [
  { value: 0.6, label: 'basic' },
  { value: 0.8, label: 'practical' },
  { value: 0.9, label: 'extensive' },
] as const
export const defaultCoverage = 0.8
export const defaultMinOperationCount = 1

export function recommendationParams(search: URLSearchParams) {
  const rawScope = search.get('scope')
  const scope = rawScope === 'PERMANENT' || rawScope === 'HISTORY' ? rawScope : 'RECENT'
  const days = Number(search.get('days') ?? defaultDays[scope])
  const coverage = Number(search.get('coverage'))
  const minOperationCount = Number(search.get('minOperationCount'))
  return {
    scope,
    days: dayOptions[scope].find((option) => option === days) ?? defaultDays[scope],
    coverage: coverageOptions.find((option) => option.value === coverage)?.value ?? defaultCoverage,
    // Keep the narrower catalogs of previously shared links.
    minOperationCount:
      minOperationCount === 5 || minOperationCount === 10 ? minOperationCount : defaultMinOperationCount,
    stageId: search.get('stageId')?.trim().slice(0, 200) || undefined,
    category: search.get('category')?.trim().slice(0, 200) || undefined,
    activity: search.get('activity')?.trim().slice(0, 200) || undefined,
    includeClosed: scope !== 'PERMANENT' && search.get('closed') === '1',
    includeAlternatives: search.get('alternatives') !== '0',
    includeUncertain: search.get('uncertain') === '1',
  } satisfies RecommendationsRequest
}

export const roles = ['Pioneer', 'Warrior', 'Tank', 'Sniper', 'Caster', 'Medic', 'Support', 'Special'] as const
export const rarities = ['6', '5', '4', '3', '2', '1']

export function operatorFilters(search: URLSearchParams) {
  const selectedRoles = search.get('role')?.split(',') ?? []
  const rarity = search.get('rarity')
  const selectedRarities = rarity?.split(',') ?? []
  const stars = rarities.filter((star) => selectedRarities.includes(star))
  return {
    roles: roles.filter((role) => selectedRoles.includes(role)),
    rarities: rarity === 'all' || stars.length ? stars : ['6', '5', '4'],
  }
}

export function updateRecommendationSearch(search: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(search)
  if (value) next.set(key, value)
  else next.delete(key)
  if (key === 'scope' && value !== recommendationParams(search).scope) {
    for (const filter of ['days', 'category', 'activity', 'stageId', 'closed']) next.delete(filter)
  }
  if (key === 'category') {
    next.delete('activity')
    next.delete('stageId')
  }
  if (key === 'activity' && value !== (search.get('activity') ?? '')) next.delete('stageId')
  return next
}

export const minBranchUsageShare = 0.005

export function groupTrainingBranches(branches: TrainingBranch[]) {
  // Parallel targets share demand and completeness, but each has its own coverage.
  const groups = groupBy(branches, ({ target }) => `${target.skill}:${target.module ?? 'unknown'}`)
  const [common, rare] = partition(
    Object.entries(groups),
    ([, targets]) => targets[0].usageShare >= minBranchUsageShare,
  )
  return { common, rare }
}
