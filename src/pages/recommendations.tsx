import {
  Button,
  ButtonGroup,
  Callout,
  Card,
  Checkbox,
  Drawer,
  Icon,
  InputGroup,
  Menu,
  MenuItem,
  Spinner,
} from '@blueprintjs/core'
import { ReactNode, useDeferredValue, useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useRecommendations } from 'apis/recommendation'
import { RecommendationList } from 'components/RecommendationList'
import { Select } from 'components/Select'
import { OperationDrawer } from 'components/drawer/OperationDrawer'
import { useTranslation } from 'i18n/i18n'
import { findOperatorById } from 'models/operator'
import {
  recommendationParams,
  operatorFilters,
  roles,
  rarities,
  updateRecommendationSearch,
  coverageOptions,
  dayOptions,
  defaultDays,
  defaultCoverage,
  defaultMinOperationCount,
} from 'models/recommendation'
import { useCurrentSize } from 'utils/useCurrenSize'

const MAX_MATCHES = 50

export const RecommendationsPage = () => {
  const translations = useTranslation()
  const t = translations.pages.recommendations
  const [search, setSearch] = useSearchParams()
  const params = recommendationParams(search)
  const { data, activities, stages, error, invalidFilter, isLoading, isValidating, mutate } = useRecommendations(params)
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
  const { isLG: narrow, isSM } = useCurrentSize()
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
  const stageNames = useMemo(() => new Map(data?.stages.map((stage) => [stage.id, stage.name])), [data?.stages])
  const filterKey = JSON.stringify([params, query, filters])

  const catalogFilters = (
    <>
      <FilterSelect
        compact={!narrow}
        items={(['RECENT', 'PERMANENT', 'HISTORY'] as const).map((id) => ({ id, name: t.scopes[id] }))}
        value={params.scope}
        onChange={(value) => patch('scope', value)}
        label={t.scope}
      />
      {narrow && <p className="text-sm opacity-80 -mt-2">{t.scope_help[params.scope]}</p>}

      <FilterSelect
        items={activityItems}
        searchable
        compact={!narrow}
        disabled={activities === undefined}
        value={params.activity ?? ''}
        onChange={(value) => patch('activity', value)}
        placeholder={t.activity_search}
        label={t.activity}
      />
      <FilterSelect
        items={stages ?? []}
        searchable
        compact={!narrow}
        disabled={stages === undefined}
        value={params.stageId ?? ''}
        onChange={(value) => patch('stageId', value)}
        placeholder={t.stage_search}
        label={t.stage}
      />

      <div className="flex justify-between gap-1">
        <Button
          minimal
          rightIcon={moreVisible ? 'chevron-up' : 'chevron-down'}
          aria-expanded={moreVisible}
          aria-controls={moreOptionsId}
          onClick={() => setMoreVisible(!moreVisible)}
        >
          {t.more_options}
        </Button>
        <Button
          minimal
          icon="reset"
          aria-label={t.reset}
          title={t.reset}
          onClick={() => {
            setSearch({})
            setMoreVisible(false)
          }}
        >
          {narrow && t.reset}
        </Button>
      </div>
    </>
  )
  const advancedFilters = (
    <>
      {params.minOperationCount !== defaultMinOperationCount && (
        <Button minimal icon="plus" onClick={() => patch('minOperationCount', '')}>
          {t.full_catalog({ count: params.minOperationCount })}
        </Button>
      )}

      <div id={moreOptionsId} hidden={!moreVisible} className={moreVisible ? 'grid gap-4 mt-4' : 'hidden'}>
        {!narrow && <p className="text-sm opacity-80">{t.scope_help[params.scope]}</p>}
        <div className="grid gap-3 lg:grid-cols-3 items-end">
          <FilterSelect
            items={[{ id: '', name: t.all }, ...(data?.categories ?? []).map((id) => ({ id, name: id }))]}
            value={params.category ?? ''}
            onChange={(value) => patch('category', value)}
            label={t.category}
          />

          {params.scope !== 'PERMANENT' && (
            <FilterSelect
              items={dayOptions[params.scope].map((days) => ({
                id: String(days),
                name: days ? t.day_count({ count: days }) : t.all_time,
              }))}
              value={String(params.days)}
              onChange={(value) => patch('days', value)}
              label={t.days}
            />
          )}
          <FilterSelect
            items={coverageOptions.map(({ value, label }) => ({
              id: String(value),
              name: `${t[label]} (${Math.round(value * 100)}%)`,
            }))}
            value={String(params.coverage)}
            onChange={(value) => patch('coverage', value)}
            label={t.coverage}
          />
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:gap-x-6">
          <Checkbox
            className="!mb-0"
            checked={params.includeAlternatives}
            onChange={(event) => patch('alternatives', event.currentTarget.checked ? '' : '0')}
          >
            {t.alternatives}
          </Checkbox>
          {params.scope !== 'PERMANENT' && (
            <Checkbox
              className="!mb-0"
              checked={params.includeClosed}
              onChange={(event) => patch('closed', event.currentTarget.checked ? '1' : '')}
            >
              {t.closed}
            </Checkbox>
          )}
          <Checkbox
            className="!mb-0"
            checked={params.includeUncertain}
            onChange={(event) => patch('uncertain', event.currentTarget.checked ? '1' : '')}
          >
            {t.uncertain}
          </Checkbox>
        </div>
        <p className="text-xs opacity-80 leading-relaxed">{t.target_help}</p>
      </div>
    </>
  )
  return (
    <div id="recommendations" className="px-3 sm:px-4 md:px-8 mt-4 md:mt-6 pb-16 max-w-[96rem] mx-auto">
      <section aria-label={t.title} aria-busy={isValidating}>
        <Card className="mb-3 !px-3 sm:!px-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto] gap-2 items-center">
            <InputGroup
              large
              enterKeyHint="search"
              aria-label={t.search}
              value={search.get('q') ?? ''}
              onChange={(event) => patch('q', event.target.value)}
              leftIcon="search"
              rightElement={
                search.get('q') ? (
                  <Button minimal icon="cross" aria-label={t.clear_search} onClick={() => patch('q', '')} />
                ) : undefined
              }
              placeholder={isSM ? translations.models.operator.operator : t.search}
            />

            {narrow && (
              <Button
                className="shrink-0"
                icon="filter"
                aria-expanded={filtersVisible}
                onClick={() => setFiltersVisible(true)}
              >
                {t.open_filters}
              </Button>
            )}

            {!narrow && catalogFilters}
          </div>
          {!narrow && advancedFilters}
          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3 justify-between">
            <MultiFilter
              label={t.profession}
              items={roles.map((id) => ({
                id,
                name: translations.models.operator.role[id],
                content: (
                  <>
                    <img
                      className="w-5 h-5 invert dark:invert-0 group-aria-pressed:invert-0 md:hidden"
                      src={`/assets/prof-icons/${id.toUpperCase()}.png`}
                      alt=""
                    />
                    <span className="hidden md:inline">{translations.models.operator.role[id]}</span>
                  </>
                ),
              }))}
              selected={filters.roles}
              onChange={(value) => patch('role', value)}
            />
            <MultiFilter
              label={t.rarity}
              items={rarities.map((id) => ({ id, name: t.stars({ count: Number(id) }), content: id + '★' }))}
              selected={filters.rarities}
              onChange={(value) => patch('rarity', value || 'all')}
            />
          </div>
          {narrow && (
            <div className="mt-2 text-xs opacity-80 truncate">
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
        </Card>
        {error && (
          <Callout
            className="mb-4"
            intent={invalidFilter ? 'warning' : 'danger'}
            title={invalidFilter ? t.invalid_filter : t.error}
          >
            {data && <p className="mb-2">{t.previous_results}</p>}
            <Button
              intent="primary"
              icon={invalidFilter ? 'reset' : 'refresh'}
              onClick={() => (invalidFilter ? patch('category', '') : mutate())}
            >
              {invalidFilter ? t.clear_stage_filters : t.retry}
            </Button>
          </Callout>
        )}
        {!data && !error && (
          <output className="block py-16" aria-label={translations.common.loading}>
            <Spinner />
          </output>
        )}
        {data && (
          <>
            {(isLoading || isValidating) && (
              <output className="flex items-center gap-2 text-sm mb-4 opacity-80">
                <Spinner size={16} />
                {t.updating}
              </output>
            )}
            <div
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm mb-3"
              aria-live="polite"
            >
              <div className="flex items-center gap-3">
                <h1 className="flex items-center gap-2 text-base font-bold">
                  <Icon icon="trending-up" />
                  {t.title}
                </h1>
                <strong>{t.results({ count: recommendations.length })}</strong>
              </div>
              <span className="text-xs sm:text-sm opacity-80">
                {t.summary({
                  operations: t.operations({ count: data.operationCount }),
                  families: t.families({ count: data.familyCount }),
                })}
              </span>
            </div>

            {hiddenMatches && (
              <Callout className="mb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{t.hidden_matches}</span>
                  <Button icon="filter-remove" onClick={showAllMatches}>
                    {t.show_matches({ count: matches.length })}
                  </Button>
                </div>
              </Callout>
            )}
            {recommendations.length > 0 && (
              <RecommendationList items={recommendations} filterKey={filterKey} stageNames={stageNames} />
            )}
            {matches.length === 0 && (
              <Callout title={t.empty}>
                {data.recommendations.length > 0 && query ? t.no_matches : t.empty_help}
              </Callout>
            )}
            <p className="text-xs opacity-80 mt-5">
              {t.updated({ time: data.generatedAt.replace('T', ' ').slice(0, 19) })}
            </p>
            {data.invalidCount > 0 && (
              <p className="text-xs opacity-80 mt-2">{t.invalid({ count: data.invalidCount })}</p>
            )}
          </>
        )}
      </section>
      {narrow && (
        <Drawer
          icon="filter"
          title={t.filters}
          size="min(24rem, 100vw)"
          isOpen={filtersVisible}
          onClose={() => setFiltersVisible(false)}
        >
          <div className="flex-1 overflow-y-auto p-4">
            <div className="grid gap-4">{catalogFilters}</div>
            {advancedFilters}
          </div>
          <div className="p-4">
            <Button fill intent="primary" onClick={() => setFiltersVisible(false)}>
              {t.view_results}
            </Button>
          </div>
        </Drawer>
      )}
      <OperationDrawer />
    </div>
  )
}

const MultiFilter = ({
  label,
  items,
  selected,
  onChange,
}: {
  label: string
  items: { id: string; name: string; content: ReactNode }[]
  selected: string[]
  onChange: (value: string) => void
}) => {
  const t = useTranslation().pages.recommendations
  const toggle = (id: string) => {
    const next = selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]
    onChange(next.length === items.length ? '' : next.join(','))
  }
  return (
    <fieldset aria-label={label} className="flex items-center gap-2 w-full md:w-auto min-w-0">
      <span className="hidden md:inline text-sm font-medium opacity-80">{label}</span>
      <ButtonGroup fill className="md:!w-auto">
        {[{ id: '', name: t.all, content: t.all }, ...items].map(({ id, name, content }) => {
          const active = id ? selected.includes(id) : !selected.length
          return (
            <Button
              key={id}
              aria-label={name}
              title={name}
              aria-pressed={active}
              className="group !px-1 !min-w-0 md:!px-2 xl:!px-3 whitespace-nowrap"
              active={active}
              intent={active ? 'primary' : 'none'}
              onClick={() => (id ? toggle(id) : onChange(''))}
            >
              {content}
            </Button>
          )
        })}
      </ButtonGroup>
    </fieldset>
  )
}

const FilterSelect = ({
  items,
  value,
  onChange,
  searchable = false,
  placeholder,
  compact,
  label,
  disabled,
}: {
  items: { id: string; name: string }[]
  value: string
  onChange: (value: string) => void
  searchable?: boolean
  placeholder?: string
  compact?: boolean
  label: string
  disabled?: boolean
}) => {
  const t = useTranslation().pages.recommendations
  const id = useId()
  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    if (!searchable || !query.trim()) return items
    const words = query.trim().toLowerCase().split(/\s+/)
    return items.filter((item) => words.every((word) => `${item.name} ${item.id}`.toLowerCase().includes(word)))
  }, [items, query, searchable])
  const selected = items.find((item) => item.id === value) ?? (value ? { id: value, name: value } : undefined)
  const buttonText = selected?.name || value || (compact ? label : t.all)
  return (
    <div className="min-w-0">
      <label
        id={id + '-label'}
        htmlFor={id}
        className={compact ? 'sr-only' : 'block text-sm font-medium opacity-80 mb-1'}
      >
        {label}
      </label>
      <Select
        fill
        disabled={disabled}
        className="w-full min-w-0 [&>.bp6-popover-target]:flex-1 [&>.bp6-popover-target]:min-w-0"
        filterable={searchable}
        canReset={searchable && !!value}
        items={items}
        itemsEqual="id"
        query={query}
        onQueryChange={setQuery}
        itemListPredicate={() => (searchable ? matches.slice(0, MAX_MATCHES) : matches)}
        selectedItem={selected}
        onReset={() => onChange('')}
        resetButtonProps={{ 'aria-label': t.clear_filter({ filter: label }), className: 'shrink-0' }}
        resetOnClose
        resetOnSelect
        onItemSelect={(item) => onChange(item.id)}
        inputProps={{ placeholder, 'aria-label': placeholder, className: 'mb-2' }}
        popoverTargetProps={searchable ? undefined : { 'aria-labelledby': id + '-label' }}
        popoverProps={{
          minimal: true,
          matchTargetWidth: searchable,
          placement: 'bottom-start',
          popoverClassName: 'max-w-[calc(100vw-2rem)]',
        }}
        itemListRenderer={({ filteredItems, renderItem, itemsParentRef, menuProps }) => (
          <Menu
            {...menuProps}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Blueprint QueryList requires a Menu listbox for keyboard navigation.
            role="listbox"
            ulRef={itemsParentRef}
            className="!min-w-0 max-h-[min(16rem,45dvh)] overflow-y-auto overscroll-contain"
          >
            {(matches.length === 0 || (searchable && matches.length > MAX_MATCHES)) && (
              <li role="presentation" className="px-2 py-3 text-sm opacity-80">
                <output>{matches.length === 0 ? t.no_matches : t.refine_search({ count: MAX_MATCHES })}</output>
              </li>
            )}
            {filteredItems.map(renderItem)}
          </Menu>
        )}
        itemRenderer={(item, { handleClick, handleFocus, modifiers, id, ref }) => (
          <MenuItem
            key={item.id}
            id={id}
            ref={ref}
            roleStructure="listoption"
            className="min-h-10 !items-center [&>.bp6-menu-item-selected-icon]:scale-[1.4]"
            textClassName="min-w-0"
            multiline={!searchable}
            active={modifiers.active}
            selected={item.id === value}
            onClick={handleClick}
            onFocus={handleFocus}
            htmlTitle={`${item.name || item.id}${searchable && item.name && item.name !== item.id ? ` · ${item.id}` : ''}`}
            text={
              <>
                <div className={searchable ? 'truncate' : 'whitespace-nowrap'}>{item.name || item.id}</div>
                {searchable && item.name && item.name !== item.id && (
                  <div className="truncate text-xs opacity-80">{item.id}</div>
                )}
              </>
            }
          />
        )}
      >
        <Button
          id={id}
          aria-labelledby={id + '-label'}
          fill
          disabled={disabled}
          alignText="left"
          rightIcon="caret-down"
          title={buttonText}
          className="min-h-10 !px-2 [&>.bp6-button-text]:truncate [&>.bp6-icon]:shrink-0"
        >
          {buttonText}
        </Button>
      </Select>
    </div>
  )
}
