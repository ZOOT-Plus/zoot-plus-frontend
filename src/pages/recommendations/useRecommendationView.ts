import { useDeferredValue, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useRecommendations } from 'apis/recommendation'
import { useTranslation } from 'i18n/i18n'
import { findOperatorById } from 'models/operator'
import { toNormalMode } from 'models/level'
import {
  recommendationParams,
  operatorFilters,
  updateRecommendationSearch,
  defaultDays,
  defaultCoverage,
} from 'models/recommendation'
import { useCurrentSize } from 'utils/useCurrenSize'

// The API can use either a game stage ID (#f#, bossrush) or a catalog -hard suffix.
const normalId = (id: string) => toNormalMode(id.replace(/-hard$/, ''))

export function useRecommendationView() {
  const translations = useTranslation()
  const t = translations.pages.recommendations
  const [search, setSearch] = useSearchParams()
  const params = recommendationParams(search)
  const response = useRecommendations(params)
  const { data, activities } = response
  const [filtersVisible, setFiltersVisible] = useState(false)
  const [moreVisible, setMoreVisible] = useState(
    () =>
      !!params.category ||
      params.days !== defaultDays[params.scope] ||
      params.coverage !== defaultCoverage ||
      params.includeClosed ||
      !params.includeAlternatives ||
      params.includeUncertain,
  )
  const { isLG: narrow } = useCurrentSize()
  const moreOptionsId = useId()
  const patch = (key: string, value: string) =>
    setSearch((previous) => updateRecommendationSearch(previous, key, value), { replace: true })
  const showAllMatches = () => {
    const next = new URLSearchParams(search)
    next.delete('role')
    next.set('rarity', 'all')
    setSearch(next, { replace: true })
  }

  const query = useDeferredValue(search.get('q')?.trim().toLowerCase() ?? '')
  const filters = operatorFilters(search)
  const searchable = useMemo(
    () =>
      data?.recommendations.map((item) => {
        const info = findOperatorById(item.operator.id)
        return {
          item,
          text: [item.operator.name, info?.name_en, info?.alias, info?.alt_name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase(),
        }
      }) ?? [],
    [data?.recommendations],
  )
  const matches = useMemo(
    () => searchable.filter(({ text }) => !query || text.includes(query)).map(({ item }) => item),
    [searchable, query],
  )
  const recommendations = matches.filter(
    ({ operator }) =>
      (!filters.roles.length || filters.roles.some((role) => operator.role === role)) &&
      (!filters.rarities.length || filters.rarities.includes(String(operator.rarity))),
  )
  const hiddenMatches = matches.length > recommendations.length && (!!query || recommendations.length === 0)
  const activityItems = useMemo(() => (activities ?? []).map((name) => ({ id: name, name })), [activities])
  const catalog = response.stages ?? data?.stages
  // Disambiguate against the entire catalog, not just the current search results.
  const difficulty = translations.components.editor.OperationEditor
  const stageNames = useMemo(() => {
    const stages = catalog ?? []
    const byName = new Map<string, string[]>()
    for (const { name, id } of stages) {
      const ids = byName.get(name)
      if (ids) ids.push(id)
      else byName.set(name, [id])
    }
    const names = new Map<string, string>()
    for (const [name, ids] of byName) {
      const normal = normalId(ids[0])
      const pair = ids.length === 2 && ids.includes(normal) && normalId(ids[1]) === normal
      for (const id of ids) {
        const prefix = pair ? (id === normal ? difficulty.normal : difficulty.challenge) : id
        names.set(id, name && ids.length > 1 ? prefix + ' · ' + name : name)
      }
    }
    return names
  }, [catalog, difficulty])
  const stageItems = useMemo(
    () => (response.stages ?? []).map(({ id, name }) => ({ id, name: stageNames.get(id) ?? name })),
    [response.stages, stageNames],
  )
  const filterKey = JSON.stringify([params, query, filters])
  const previousFilterKey = useRef(filterKey)
  useLayoutEffect(() => {
    if (!narrow && filterKey !== previousFilterKey.current && window.scrollY > 0) window.scrollTo(0, 0)
    previousFilterKey.current = filterKey
  }, [filterKey, narrow])

  function reset() {
    setSearch({})
    setMoreVisible(false)
  }
  return {
    response,
    translations,
    t,
    search,
    reset,
    params,
    filtersVisible,
    setFiltersVisible,
    moreVisible,
    setMoreVisible,
    narrow,
    moreOptionsId,
    patch,
    showAllMatches,
    query,
    filters,
    matches,
    recommendations,
    hiddenMatches,
    activityItems,
    stageItems,
    stageNames,
    filterKey,
  }
}
