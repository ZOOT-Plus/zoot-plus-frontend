import '../styles/theme.css'
import {
  ChevronDown,
  ListFilter,
  LoaderCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react'
import { lazy, Suspense } from 'react'

import { OperationDrawer } from 'components/drawer/OperationDrawer'
import { roles, rarities, coverageOptions, dayOptions, defaultMinOperationCount } from 'models/recommendation'
import { type RecommendationView, useRecommendationView } from './useRecommendationView'
import { CatalogSearch, FilterGroup, Options, SidePanel } from './recommendations/Controls'
import { TrainingGrid } from './recommendations/TrainingGrid'
import styles from './recommendations/Training.module.css'

// PoC /recommendations: A = original, B = gallery, C = compact workbench.
const Original = import.meta.env.DEV ? lazy(() => import('./recommendations.blueprint')) : null
const Switcher = import.meta.env.DEV ? lazy(() => import('./recommendations/PrototypeSwitcher')) : null

export function RecommendationsPage() {
  const view = useRecommendationView()
  const variant = import.meta.env.DEV ? view.search.get('variant') : null
  return (
    <>
      {Original && variant === 'A' ? (
        <Suspense>
          <Original {...view} />
        </Suspense>
      ) : (
        <TrainingPage {...view} sidebar={variant === 'C'} />
      )}
      {Switcher && (
        <Suspense>
          <Switcher />
        </Suspense>
      )}
      <OperationDrawer />
    </>
  )
}

function TrainingPage({
  sidebar,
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
  stageNames,
  filterKey,
}: RecommendationView & { sidebar: boolean }) {
  const { data, activities, stages, error, invalidFilter, isLoading, isValidating, mutate } = response
  const catalog = (
    <>
      <Options
        label={t.scope}
        value={params.scope}
        onChange={(value) => patch('scope', value)}
        items={(['RECENT', 'PERMANENT', 'HISTORY'] as const).map((id) => ({ id, name: t.scopes[id] }))}
      />
      <CatalogSearch
        label={t.activity}
        placeholder={t.activity_search}
        items={activityItems}
        disabled={!activities}
        value={params.activity ?? ''}
        onChange={(value) => patch('activity', value)}
      />
      <CatalogSearch
        label={t.stage}
        placeholder={t.stage_search}
        items={stages ?? []}
        disabled={!stages}
        value={params.stageId ?? ''}
        onChange={(value) => patch('stageId', value)}
      />
      <div className={styles.actions}>
        <button
          className={styles.button}
          aria-expanded={moreVisible}
          aria-controls={moreOptionsId}
          onClick={() => setMoreVisible(!moreVisible)}
        >
          <SlidersHorizontal />
          {t.more_options}
          <ChevronDown />
        </button>
        <button className={styles.button} aria-label={t.reset} title={t.reset} onClick={reset}>
          <RotateCcw />
          {narrow && t.reset}
        </button>
      </div>
    </>
  )
  const advanced = (
    <>
      {params.minOperationCount !== defaultMinOperationCount && (
        <button className={styles.button} onClick={() => patch('minOperationCount', '')}>
          {t.full_catalog({ count: params.minOperationCount })}
        </button>
      )}
      <div id={moreOptionsId} hidden={!moreVisible} className={styles.advanced}>
        <p>{t.scope_help[params.scope]}</p>
        <div className={styles.settings}>
          <Options
            label={t.category}
            value={params.category ?? ''}
            onChange={(value) => patch('category', value)}
            items={[{ id: '', name: t.all }, ...(data?.categories ?? []).map((id) => ({ id, name: id }))]}
          />
          {params.scope !== 'PERMANENT' && (
            <Options
              label={t.days}
              value={String(params.days)}
              onChange={(value) => patch('days', value)}
              items={dayOptions[params.scope].map((days) => ({
                id: String(days),
                name: days ? t.day_count({ count: days }) : t.all_time,
              }))}
            />
          )}
          <Options
            label={t.coverage}
            value={String(params.coverage)}
            onChange={(value) => patch('coverage', value)}
            items={coverageOptions.map(({ value, label }) => ({
              id: String(value),
              name: t[label] + ' (' + Math.round(value * 100) + '%)',
            }))}
          />
        </div>
        <div className={styles.checks}>
          <label>
            <input
              type="checkbox"
              checked={params.includeAlternatives}
              onChange={(e) => patch('alternatives', e.target.checked ? '' : '0')}
            />
            {t.alternatives}
          </label>
          {params.scope !== 'PERMANENT' && (
            <label>
              <input
                type="checkbox"
                checked={params.includeClosed}
                onChange={(e) => patch('closed', e.target.checked ? '1' : '')}
              />
              {t.closed}
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={params.includeUncertain}
              onChange={(e) => patch('uncertain', e.target.checked ? '1' : '')}
            />
            {t.uncertain}
          </label>
        </div>
        <p>{t.target_help}</p>
      </div>
    </>
  )
  return (
    <div id="recommendations" className={styles.page} data-sidebar={sidebar && !narrow}>
      <div className={styles.layout}>
        <header className={styles.heading}>
          <h1>
            <TrendingUp />
            {t.title}
          </h1>
          {data && (
            <>
              <strong aria-live="polite">{t.results({ count: recommendations.length })}</strong>
              <span>
                {t.summary({
                  operations: t.operations({ count: data.operationCount }),
                  families: t.families({ count: data.familyCount }),
                })}
              </span>
            </>
          )}
        </header>
        <section className={styles.filters} aria-label={t.filters}>
          <div className={styles.toolbar}>
            <div className={styles.search}>
              <Search />
              <input
                aria-label={t.search}
                placeholder={t.search}
                enterKeyHint="search"
                value={search.get('q') ?? ''}
                onChange={(e) => patch('q', e.target.value)}
              />
              {search.get('q') && (
                <button aria-label={t.clear_search} onClick={() => patch('q', '')}>
                  <X />
                </button>
              )}
            </div>
            {narrow ? (
              <button className={styles.button} aria-expanded={filtersVisible} onClick={() => setFiltersVisible(true)}>
                <ListFilter />
                {t.open_filters}
              </button>
            ) : (
              catalog
            )}
          </div>
          {!narrow && advanced}
          <div className={styles.groups}>
            <FilterGroup
              label={t.profession}
              items={roles.map((id) => ({ id, name: translations.models.operator.role[id] }))}
              selected={filters.roles}
              onChange={(value) => patch('role', value)}
              professions
            />
            <FilterGroup
              label={t.rarity}
              items={rarities.map((id) => ({ id, name: t.stars({ count: Number(id) }) }))}
              selected={filters.rarities}
              onChange={(value) => patch('rarity', value || 'all')}
            />
          </div>
          {narrow && (
            <div className={styles.summary}>
              {[
                t.scopes[params.scope],
                params.category,
                params.activity,
                stageNames.get(params.stageId ?? '') || params.stageId,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
        </section>
        <section className={styles.results} aria-label={t.title} aria-busy={isValidating}>
          {error && (
            <div className={styles.notice} role="alert">
              <strong>{invalidFilter ? t.invalid_filter : t.error}</strong>
              {data && <p>{t.previous_results}</p>}
              <button className={styles.button} onClick={() => (invalidFilter ? patch('category', '') : mutate())}>
                {invalidFilter ? t.clear_stage_filters : t.retry}
              </button>
            </div>
          )}
          {!data && !error && (
            <output className={styles.loading} aria-label={translations.common.loading}>
              <LoaderCircle />
              {translations.common.loading}
            </output>
          )}
          {data && (
            <>
              {(isLoading || isValidating) && (
                <output className={styles.loading}>
                  <LoaderCircle />
                  {t.updating}
                </output>
              )}
              {hiddenMatches && (
                <div className={styles.notice}>
                  {t.hidden_matches}
                  <button className={styles.button} onClick={showAllMatches}>
                    {t.show_matches({ count: matches.length })}
                  </button>
                </div>
              )}
              {recommendations.length > 0 && (
                <TrainingGrid items={recommendations} stageNames={stageNames} filterKey={filterKey} />
              )}
              {matches.length === 0 && (
                <div className={styles.notice}>
                  <strong>{t.empty}</strong>
                  <p>{data.recommendations.length > 0 && query ? t.no_matches : t.empty_help}</p>
                </div>
              )}
              <footer className={styles.footer}>
                <p>{t.updated({ time: data.generatedAt.replace('T', ' ').slice(0, 19) })}</p>
                {data.invalidCount > 0 && <p>{t.invalid({ count: data.invalidCount })}</p>}
              </footer>
            </>
          )}
        </section>
      </div>
      {narrow && (
        <SidePanel open={filtersVisible} title={t.filters} onClose={() => setFiltersVisible(false)}>
          <div className={styles.mobileFilters}>
            {catalog}
            {advanced}
            <button className={styles.primary} onClick={() => setFiltersVisible(false)}>
              {t.view_results}
            </button>
          </div>
        </SidePanel>
      )}
    </div>
  )
}
