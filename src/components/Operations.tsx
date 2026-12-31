import s from './Operations.module.css'
import { Button, ButtonGroup } from 'components/ui/Button'
import { Card, Divider, H6 } from 'components/ui/Display'
import { InputGroup } from 'components/ui/Forms'
import { Tab, TabList, Tabs } from 'components/ui/Tabs'
import { Clock, Eye, Flame, LayoutGrid, List, ListChecks, ListFilter, Search } from 'lucide-react'
import type { OrderBy } from 'apis/operation'
import { useAtom } from 'jotai'
import { debounce } from 'lodash-es'
import { ComponentType, useEffect, useRef, useState } from 'react'

import { CardTitle } from 'components/CardTitle'
import { OperationList } from 'components/OperationList'
import { OperationSetList } from 'components/OperationSetList'
import { neoLayoutAtom } from 'store/pref'

import { useTranslation } from '../i18n/i18n'
import { CopilotType } from '../models/operation'
import { LevelSelect } from './LevelSelect'
import { OperatorFilter, useOperatorFilter } from './OperatorFilter'
import { OperatorMatcher } from './OperatorMatcher'
import { withSuspensable } from './Suspensable'
import { type AuthorFilter, UserFilter } from './UserFilter'
import { OperatorMatcherFilter } from '../models/operatorMatcher'

export const Operations: ComponentType = withSuspensable(() => {
  const t = useTranslation().components.Operations
  const [tab, setTab] = useState<'operation' | 'operationSet'>('operation')
  const jobs = tab === 'operation'
  const [neoLayout, setNeoLayout] = useAtom(neoLayoutAtom)
  const [multiselect, setMultiselect] = useState(false)
  const [keyword, setKeyword] = useState<string>()
  const [level, setLevel] = useState('')
  const [author, setAuthor] = useState<AuthorFilter>()
  const [type, setType] = useState<CopilotType>()
  const [orderBy, setOrderBy] = useState<OrderBy>('hot')
  const { operatorFilter, setOperatorFilter } = useOperatorFilter()
  const [operatorMatcher, setOperatorMatcher] = useState<OperatorMatcherFilter>()

  const onlyFollowing = author === 'following'
  const authorId = author === 'me' ? 'me' : onlyFollowing ? undefined : author?.id
  const filters = { keyword, onlyFollowing: onlyFollowing || undefined, operatorMatcher }
  const [search] = useState(() => debounce((value: string) => setKeyword(value.trim() || undefined), 500))
  const composing = useRef(false)
  useEffect(() => () => search.cancel(), [search])

  const authorFilter = <UserFilter value={author} onChange={setAuthor} />

  return (
    <>
      <Card className={s.filters}>
        <CardTitle className={s.heading} icon={ListFilter}>
          <Tabs
            className={s.tabs}
            id="operation-tabs"
            large
            value={tab}
            onValueChange={(value) => setTab(value as typeof tab)}
          >
            <TabList>
              <Tab value="operation">{t.operations}</Tab>
              <Divider className={s.separator} />
              <Tab value="operationSet">{t.operation_sets}</Tab>
            </TabList>
          </Tabs>
          <Button
            minimal
            icon={ListChecks}
            title={t.enable_multi_select}
            className={s.multiSelect}
            disabled={!jobs}
            active={jobs && multiselect}
            aria-pressed={jobs && multiselect}
            onClick={() => setMultiselect((v) => !v)}
          />
          <ButtonGroup>
            <Button
              icon={LayoutGrid}
              aria-label={t.grid_view}
              aria-pressed={neoLayout}
              active={neoLayout}
              onClick={() => setNeoLayout(true)}
            />
            <Button
              icon={List}
              aria-label={t.list_view}
              aria-pressed={!neoLayout}
              active={!neoLayout}
              onClick={() => setNeoLayout(false)}
            />
          </ButtonGroup>
        </CardTitle>

        <div className={s.searchRow}>
          <InputGroup
            className={s.search}
            placeholder={t.search_placeholder}
            leftIcon={Search}
            large
            type="search"
            enterKeyHint="search"
            onCompositionStart={() => {
              composing.current = true
              search.cancel()
            }}
            onCompositionEnd={(event) => {
              composing.current = false
              search(event.currentTarget.value)
            }}
            onChange={({ currentTarget }) => {
              if (composing.current) return
              search(currentTarget.value)
              if (!currentTarget.value) search.flush()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229)
                search.flush()
            }}
            onBlur={() => search.flush()}
          />
          {jobs ? (
            <div className={s.facets}>
              <LevelSelect value={level} onChange={setLevel} />
              {authorFilter}
              <ButtonGroup className={s.options}>
                {(
                  [
                    [undefined, t.type_all],
                    [CopilotType.PRTS, t.type_prts],
                    [CopilotType.VIDEO, t.type_video],
                  ] as const
                ).map(([value, text]) => (
                  <Button
                    key={value ?? 'all'}
                    active={type === value}
                    aria-pressed={type === value}
                    intent={type === value ? 'primary' : 'none'}
                    onClick={() => setType(value)}
                  >
                    {text}
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          ) : (
            authorFilter
          )}
        </div>
        {jobs && (
          <div className={s.sortRow}>
            <OperatorFilter filter={operatorFilter} onChange={setOperatorFilter} />
            <div className={s.sort}>
              <H6 className={s.sortLabel}>{t.sort_by}</H6>
              <ButtonGroup minimal className={s.options}>
                {(
                  [
                    ['hot', Flame, t.popularity],
                    ['id', Clock, t.newest],
                    ['views', Eye, t.views],
                  ] as const
                ).map(([value, icon, text]) => (
                  <Button
                    key={value}
                    className={s.sortOption}
                    intent={orderBy === value ? 'primary' : 'none'}
                    aria-pressed={orderBy === value}
                    icon={icon}
                    onClick={() => setOrderBy(value)}
                  >
                    {text}
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          </div>
        )}
        <div className={s.matcherRow}>
          <OperatorMatcher onChange={setOperatorMatcher} />
        </div>
      </Card>

      <div className={s.results}>
        {jobs ? (
          <OperationList
            {...filters}
            uploaderId={authorId}
            limit={10}
            type={type}
            levelKeyword={level || undefined}
            orderBy={orderBy}
            multiselect={multiselect}
            operator={operatorFilter.enabled ? operatorFilter : undefined}
          />
        ) : (
          <OperationSetList {...filters} creatorId={authorId} />
        )}
      </div>
    </>
  )
})
Operations.displayName = 'Operations'
