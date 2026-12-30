import s from './Operations.module.css'
import { Button, ButtonGroup } from 'components/ui/Button'
import { Card, Divider, H6 } from 'components/ui/Display'
import { InputGroup } from 'components/ui/Forms'
import { Tab, TabList, Tabs } from 'components/ui/Tabs'
import { Clock, Eye, Flame, LayoutGrid, List, ListChecks, ListFilter, Search } from 'lucide-react'
import { UseOperationsParams } from 'apis/operation'
import { useAtom } from 'jotai'
import { debounce } from 'lodash-es'
import { MaaUserInfo } from 'zoot-plus-client'
import { ComponentType, useMemo, useState } from 'react'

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
import { UserFilter } from './UserFilter'
import { OperatorMatcherFilter } from '../models/operatorMatcher'

export const Operations: ComponentType = withSuspensable(() => {
  const t = useTranslation()
  const [queryParams, setQueryParams] = useState<Omit<UseOperationsParams, 'operator'>>({
    limit: 10,
    orderBy: 'hot',
  })
  const debouncedSetQueryParams = useMemo(() => debounce(setQueryParams, 500), [])

  const { operatorFilter, setOperatorFilter } = useOperatorFilter()
  const [selectedUser, setSelectedUser] = useState<MaaUserInfo>()
  const [neoLayout, setNeoLayout] = useAtom(neoLayoutAtom)
  const [tab, setTab] = useState<'operation' | 'operationSet'>('operation')
  const [multiselect, setMultiselect] = useState(false)
  const [operatorMatcher, setOperatorMatcher] = useState<OperatorMatcherFilter>()

  return (
    <>
      <Card className={s.filters}>
        <CardTitle className={s.heading} icon={ListFilter}>
          <Tabs
            className={s.tabs}
            id="operation-tabs"
            large
            value={tab}
            onValueChange={(newTab) => setTab(newTab as 'operation' | 'operationSet')}
          >
            <TabList>
              <Tab value="operation">{t.components.Operations.operations}</Tab>
              <Divider className={s.separator} />
              <Tab value="operationSet">{t.components.Operations.operation_sets}</Tab>
            </TabList>
          </Tabs>
          <Button
            minimal
            icon={ListChecks}
            title={t.components.Operations.enable_multi_select}
            className={s.multiSelect}
            disabled={tab !== 'operation'}
            active={tab === 'operation' && multiselect}
            aria-pressed={tab === 'operation' && multiselect}
            onClick={() => setMultiselect((v) => !v)}
          />
          <ButtonGroup>
            <Button
              icon={LayoutGrid}
              aria-label={t.components.Operations.grid_view}
              aria-pressed={neoLayout}
              active={neoLayout}
              onClick={() => setNeoLayout(true)}
            />
            <Button
              icon={List}
              aria-label={t.components.Operations.list_view}
              aria-pressed={!neoLayout}
              active={!neoLayout}
              onClick={() => setNeoLayout(false)}
            />
          </ButtonGroup>
        </CardTitle>
        {tab === 'operation' && (
          <>
            <div className={s.searchRow}>
              <InputGroup
                className={s.search}
                placeholder={t.components.Operations.search_placeholder}
                leftIcon={Search}
                large
                type="search"
                enterKeyHint="search"
                defaultValue={queryParams.keyword}
                onChange={(e) =>
                  debouncedSetQueryParams((old) => ({
                    ...old,
                    keyword: e.target.value.trim(),
                  }))
                }
                onBlur={() => debouncedSetQueryParams.flush()}
              />
              <div className={s.facets}>
                <LevelSelect
                  value={queryParams.levelKeyword ?? ''}
                  onChange={(level) =>
                    setQueryParams((old) => ({
                      ...old,
                      levelKeyword: level,
                    }))
                  }
                />
                <UserFilter
                  user={selectedUser}
                  onlyFollowing={queryParams.onlyFollowing}
                  onChange={(user) => {
                    setSelectedUser(user)
                    setQueryParams((old) => ({
                      ...old,
                      uploaderId: user?.id,
                      onlyFollowing: undefined,
                    }))
                  }}
                  onOnlyFollowingChange={(following) => {
                    setQueryParams((old) => ({
                      ...old,
                      onlyFollowing: following || undefined,
                      uploaderId: undefined,
                    }))
                  }}
                />
                <ButtonGroup className={s.options}>
                  {(
                    [
                      { type: undefined, text: t.components.Operations.type_all },
                      { type: CopilotType.PRTS, text: t.components.Operations.type_prts },
                      { type: CopilotType.VIDEO, text: t.components.Operations.type_video },
                    ] as const
                  ).map(({ type, text }) => (
                    <Button
                      key={type ?? 'all'}
                      active={queryParams.type === type}
                      intent={queryParams.type === type ? 'primary' : 'none'}
                      onClick={() => setQueryParams((old) => ({ ...old, type }))}
                    >
                      {text}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </div>
            <div className={s.sortRow}>
              <OperatorFilter filter={operatorFilter} onChange={setOperatorFilter} />
              <div className={s.sort}>
                <H6 className={s.sortLabel}>{t.components.Operations.sort_by}</H6>
                <ButtonGroup minimal className={s.options}>
                  {(
                    [
                      {
                        icon: Flame,
                        text: t.components.Operations.popularity,
                        orderBy: 'hot',
                        active: queryParams.orderBy === 'hot',
                      },
                      {
                        icon: Clock,
                        text: t.components.Operations.newest,
                        orderBy: 'id',
                        active: queryParams.orderBy === 'id',
                      },
                      {
                        icon: Eye,
                        text: t.components.Operations.views,
                        orderBy: 'views',
                        active: queryParams.orderBy === 'views',
                      },
                    ] as const
                  ).map(({ icon, text, orderBy, active }) => (
                    <Button
                      key={orderBy}
                      className={s.sortOption}
                      data-current={active || undefined}
                      icon={icon}
                      intent={active ? 'primary' : 'none'}
                      onClick={() => {
                        setQueryParams((old) => ({ ...old, orderBy }))
                      }}
                    >
                      {text}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </div>
          </>
        )}

        {tab === 'operationSet' && (
          <div className={s.searchRow}>
            <InputGroup
              className={s.search}
              placeholder={t.components.Operations.search_placeholder}
              leftIcon={Search}
              large
              type="search"
              enterKeyHint="search"
              defaultValue={queryParams.keyword}
              onChange={(e) =>
                debouncedSetQueryParams((old) => ({
                  ...old,
                  keyword: e.target.value.trim(),
                }))
              }
              onBlur={() => debouncedSetQueryParams.flush()}
            />
            <UserFilter
              user={selectedUser}
              onlyFollowing={queryParams.onlyFollowing}
              onChange={(user) => {
                setSelectedUser(user)
                setQueryParams((old) => ({
                  ...old,
                  uploaderId: user?.id,
                  onlyFollowing: undefined,
                }))
              }}
              onOnlyFollowingChange={(following) => {
                setQueryParams((old) => ({
                  ...old,
                  onlyFollowing: following || undefined,
                  uploaderId: undefined,
                }))
              }}
            />
          </div>
        )}
        <div className={s.matcherRow}>
          <OperatorMatcher onChange={setOperatorMatcher} />
        </div>
      </Card>

      <div className={s.results}>
        {tab === 'operation' && (
          <OperationList
            {...queryParams}
            multiselect={multiselect}
            operator={operatorFilter.enabled ? operatorFilter : undefined}
            operatorMatcher={operatorMatcher}
            // 按热度排序时列表前几页的变化不会太频繁，可以不刷新第一页，节省点流量
            revalidateFirstPage={queryParams.orderBy !== 'hot'}
          />
        )}
        {tab === 'operationSet' && (
          <OperationSetList {...queryParams} creatorId={queryParams.uploaderId} operatorMatcher={operatorMatcher} />
        )}
      </div>
    </>
  )
})
Operations.displayName = 'Operations'
