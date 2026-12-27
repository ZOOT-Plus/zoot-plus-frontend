import { Alert, Collapse } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { Callout, Card, H3, H4, H5, H6, NonIdealState, Spinner } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import {
  ChevronDown,
  CircleAlert,
  Clipboard,
  Clock,
  FileText,
  LogOut,
  Pencil,
  Slash,
  Trash2,
  UserRound,
  Wrench,
} from 'lucide-react'
import { ErrorBoundary } from '@sentry/react'

import { useOperations, type OperationsData } from 'apis/operation'
import { deleteOperationSet, useOperationSet, useRefreshOperationSets } from 'apis/operation-set'
import clsx from 'clsx'
import { useAtom } from 'jotai'
import { ComponentType, FC, Suspense, useEffect, useState, useId } from 'react'
import { copyShortCode } from 'services/operation'

import { FactItem } from 'components/FactItem'
import { OperationListView } from 'components/OperationList'
import { OperatorCard, type OperatorCardSkill } from 'components/OperatorCard'
import { Paragraphs } from 'components/Paragraphs'
import { RelativeTime } from 'components/RelativeTime'
import { withSuspensable } from 'components/Suspensable'
import { AppToaster } from 'components/Toaster'
import { DrawerLayout } from 'components/drawer/DrawerLayout'
import { OperationSetEditorDialog } from 'components/operation-set/OperationSetEditor'
import { OperatorsAndGroupsHelpNote } from 'components/viewer/OperatorsAndGroupsHelpNote'
import { CopilotDocV1 } from 'models/copilot.schema'
import { Operation } from 'models/operation'
import { OPERATORS } from 'models/operator'
import { OperationSet } from 'models/operation-set'
import { authAtom } from 'store/auth'
import { wrapErrorMessage } from 'utils/wrapErrorMessage'

import { i18nDefer, useTranslation } from '../../i18n/i18n'
import { formatError } from '../../utils/error'
import { UserName } from '../UserName'
import s from './Viewer.module.css'

const ManageMenu: FC<{
  operationSet: OperationSet
  onUpdate: () => void
}> = ({ operationSet, onUpdate }) => {
  const t = useTranslation()
  const refreshOperationSets = useRefreshOperationSets()

  const [loading, setLoading] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const handleDelete = async () => {
    setLoading(true)
    try {
      await wrapErrorMessage(
        (e) =>
          t.components.viewer.OperationSetViewer.delete_failed({
            error: formatError(e),
          }),
        deleteOperationSet({ id: operationSet.id }),
      )

      refreshOperationSets()

      AppToaster.show({
        intent: 'success',
        message: t.components.viewer.OperationSetViewer.delete_success,
      })
      setDeleteDialogOpen(false)
      onUpdate()
    } catch (e) {
      console.warn(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Alert
        isOpen={deleteDialogOpen}
        cancelButtonText={t.components.viewer.OperationSetViewer.cancel}
        confirmButtonText={t.components.viewer.OperationSetViewer.delete}
        icon={LogOut}
        intent="danger"
        canOutsideClickCancel
        loading={loading}
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
      >
        <H4>{t.components.viewer.OperationSetViewer.delete_task_set}</H4>
        <p>{t.components.viewer.OperationSetViewer.confirm_delete_task_set}</p>
      </Alert>

      <OperationSetEditorDialog operationSet={operationSet} isOpen={editorOpen} onClose={() => setEditorOpen(false)} />

      <Menu>
        <MenuItem
          icon={Pencil}
          text={t.components.viewer.OperationSetViewer.edit_task_set}
          shouldDismissPopover={false}
          onClick={() => setEditorOpen(true)}
        />
        <MenuItem
          icon={Trash2}
          intent="danger"
          text={t.components.viewer.OperationSetViewer.delete_task_set}
          shouldDismissPopover={false}
          onClick={() => setDeleteDialogOpen(true)}
        />
      </Menu>
    </>
  )
}

export const OperationSetViewer: ComponentType<{
  operationSetId: OperationSet['id']
  onCloseDrawer: () => void
}> = withSuspensable(
  function OperationSetViewer({ operationSetId, onCloseDrawer }) {
    const t = useTranslation()
    const { data: operationSet, error } = useOperationSet({
      id: operationSetId,
      suspense: true,
    })

    useEffect(() => {
      // on finished loading, scroll to #fragment if any
      if (operationSet) {
        const fragment = window.location.hash
        if (fragment) {
          const el = document.querySelector(fragment)
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' })
          }
        }
      }
    }, [operationSet])

    const [auth] = useAtom(authAtom)

    // make eslint happy: we got Suspense out there
    if (!operationSet) throw new Error('unreachable')

    useEffect(() => {
      if (error) {
        AppToaster.show({
          intent: 'danger',
          message: t.components.viewer.OperationSetViewer.refresh_failed({
            error: formatError(error),
          }),
        })
      }
    }, [error, t])

    return (
      <DrawerLayout
        title={
          <>
            <Icon icon={FileText} />
            <span className={s.title}>{t.components.viewer.OperationSetViewer.task_set}</span>

            <div className={s.spacer} />

            <div className={s.toolbar}>
              {operationSet.creatorId === auth.userId && (
                <Popover content={<ManageMenu operationSet={operationSet} onUpdate={() => onCloseDrawer()} />}>
                  <Button icon={Wrench} text={t.components.viewer.OperationSetViewer.manage} rightIcon={ChevronDown} />
                </Popover>
              )}

              <Button
                icon={Clipboard}
                text={t.components.viewer.OperationSetViewer.copy_secret_code}
                intent="primary"
                onClick={() => copyShortCode({ id: operationSet.id, type: 'operation-set' })}
              />
            </div>
          </>
        }
      >
        <ErrorBoundary
          fallback={
            <NonIdealState
              icon={CircleAlert}
              title={t.components.viewer.OperationSetViewer.render_error}
              description={t.components.viewer.OperationSetViewer.render_problem}
            />
          }
        >
          <OperationSetViewerInner operationSet={operationSet} />
        </ErrorBoundary>
      </DrawerLayout>
    )
  },
  {
    pendingTitle: i18nDefer.components.viewer.OperationSetViewer.loading_task_set,
  },
)

function OperationSetViewerInner({ operationSet }: { operationSet: OperationSet }) {
  return (
    <div className={s.body}>
      <H3>{operationSet.name}</H3>

      <OperationSetViewerBody operationSet={operationSet} />
    </div>
  )
}

function OperationSetViewerBody({ operationSet }: { operationSet: OperationSet }) {
  const hasDescription = Boolean(operationSet.description?.trim())

  return (
    <>
      <div className={s.setSummary}>
        <div className={clsx(s.setMetadata, hasDescription && s.withDescription)}>
          <OperationSetMetadata operationSet={operationSet} />
        </div>

        {hasDescription && (
          <div className={s.setDescription}>
            <Paragraphs content={operationSet.description} linkify />
          </div>
        )}
      </div>

      <div className={s.divider} />

      <OperationSetViewerOperatorsSection operationSet={operationSet} />

      <OperationSetViewerDetails operationSet={operationSet} />
    </>
  )
}

function OperationSetMetadata({ operationSet }: { operationSet: OperationSet }) {
  const t = useTranslation()

  return (
    <>
      <FactItem title={t.components.viewer.OperationSetViewer.published_at} icon={Clock}>
        <span className={s.factValue}>
          <RelativeTime moment={operationSet.createTime} />
        </span>
      </FactItem>

      <FactItem title={t.components.viewer.OperationSetViewer.author} icon={UserRound}>
        <UserName className={s.factValue} userId={operationSet.creatorId}>
          {operationSet.creator}
        </UserName>
      </FactItem>
    </>
  )
}

function useOperationSetOperations(operationSet: OperationSet) {
  return useOperations({
    operationIds: operationSet.copilotIds,
    suspense: true,
  })
}

function OperationSetViewerOperatorsSection({ operationSet }: { operationSet: OperationSet }) {
  const t = useTranslation()
  const [showOperators, setShowOperators] = useState(true)
  const operatorsContentId = useId()
  const exceedsAggregationLimit = operationSet.copilotIds.length > 50

  return (
    <div className={s.section}>
      <H4 className={s.operatorsTitle}>
        <button
          type="button"
          className={s.operatorsToggle}
          aria-expanded={showOperators}
          aria-controls={operatorsContentId}
          onClick={() => setShowOperators((visible) => !visible)}
        >
          {t.components.viewer.OperationSetViewer.operators_and_groups}
          <Icon icon={ChevronDown} className={clsx(s.chevron, showOperators && s.expanded)} />
        </button>
      </H4>
      <OperatorsAndGroupsHelpNote />

      <div id={operatorsContentId}>
        <Collapse isOpen={showOperators}>
          {exceedsAggregationLimit ? (
            <Callout intent="warning" className={s.limitNotice}>
              {t.components.viewer.OperationSetViewer.operations_over_limit}
            </Callout>
          ) : (
            <ErrorBoundary
              key={operationSet.id}
              fallback={({ error }) => (
                <NonIdealState
                  icon={CircleAlert}
                  title={t.components.Suspensable.loadFailed}
                  description={formatError(error)}
                  className={s.loadError}
                />
              )}
            >
              <Suspense
                fallback={
                  <div className={s.loading}>
                    <Spinner size={20} />
                    <span>{t.components.viewer.OperationSetViewer.loading_task_set}</span>
                  </div>
                }
              >
                <OperationSetViewerOperatorsLoader operationSet={operationSet} />
              </Suspense>
            </ErrorBoundary>
          )}
        </Collapse>
      </div>
    </div>
  )
}

function OperationSetViewerOperatorsLoader({ operationSet }: { operationSet: OperationSet }) {
  const data = useOperationSetOperations(operationSet)
  return <OperationSetViewerOperators operationSet={operationSet} operations={data.operations} />
}

interface AggregatedOperator {
  operator: CopilotDocV1.Operator
  skills: OperatorCardSkill[]
  modules: CopilotDocV1.Module[]
}

interface MutableAggregatedOperator {
  name: string
  skills: Map<number, number | undefined>
  modules: Set<CopilotDocV1.Module>
  requirements?: Pick<CopilotDocV1.Requirements, 'elite' | 'level'>
}

/** 干员组卡片的标题段：一个来源组的组名与其所属作业的标题 */
export interface AggregatedOperatorGroupTitleSegment {
  groupName: string
  operationTitle: string
}

export interface AggregatedOperatorGroup {
  /** 干员清单指纹，全局唯一，作为组卡片的稳定 React key */
  key: string
  titleSegments: AggregatedOperatorGroupTitleSegment[]
  operators: AggregatedOperator[]
}

interface MutableAggregatedOperatorGroup {
  titleSegments: AggregatedOperatorGroupTitleSegment[]
  operatorsByName: Map<string, MutableAggregatedOperator>
}

const OPERATOR_ORDER = new Map(
  OPERATORS.map((operator, index) => [operator.name, { rarity: operator.rarity, index }] as const),
)

/** 技能等级、精英/等级取最高，模组取并集；普通干员与干员组内干员共用 */
function mergeOperatorIntoAggregated(aggregated: MutableAggregatedOperator, operator: CopilotDocV1.Operator): void {
  const { elite, level, skillLevel, module } = operator.requirements ?? {}

  if (operator.skill !== undefined) {
    const currentSkillLevel = aggregated.skills.get(operator.skill)
    if (
      !aggregated.skills.has(operator.skill) ||
      (skillLevel !== undefined && (currentSkillLevel === undefined || skillLevel > currentSkillLevel))
    ) {
      aggregated.skills.set(operator.skill, skillLevel)
    }
  }

  if (
    elite !== undefined &&
    level !== undefined &&
    (!aggregated.requirements ||
      elite > aggregated.requirements.elite! ||
      (elite === aggregated.requirements.elite && level > aggregated.requirements.level!))
  ) {
    aggregated.requirements = { elite, level }
  }

  if (module !== undefined && module !== CopilotDocV1.Module.Default) {
    aggregated.modules.add(module)
  }
}

function getOrCreateAggregatedOperator(
  operatorsByName: Map<string, MutableAggregatedOperator>,
  name: string,
): MutableAggregatedOperator {
  let aggregated = operatorsByName.get(name)
  if (!aggregated) {
    aggregated = {
      name,
      skills: new Map(),
      modules: new Set(),
    }
    operatorsByName.set(name, aggregated)
  }
  return aggregated
}

function compareAggregatedOperators(a: MutableAggregatedOperator, b: MutableAggregatedOperator) {
  const aOrder = OPERATOR_ORDER.get(a.name)
  const bOrder = OPERATOR_ORDER.get(b.name)

  if (aOrder && bOrder) {
    return bOrder.rarity - aOrder.rarity || aOrder.index - bOrder.index
  }
  if (aOrder) return -1
  if (bOrder) return 1
  if (a.name === b.name) return 0
  return a.name < b.name ? -1 : 1
}

function finalizeAggregatedOperators(operatorsByName: Map<string, MutableAggregatedOperator>): AggregatedOperator[] {
  return Array.from(operatorsByName.values())
    .sort(compareAggregatedOperators)
    .map(({ name, requirements, skills, modules }) => ({
      operator: {
        name,
        ...(requirements && { requirements }),
      },
      skills: Array.from(skills, ([skill, skillLevel]) => ({ skill, skillLevel })).sort((a, b) => a.skill - b.skill),
      modules: Array.from(modules).sort((a, b) => a - b),
    }))
}

export function aggregateOperationSetOperators(operations: readonly Operation[]): {
  operators: AggregatedOperator[]
  groups: AggregatedOperatorGroup[]
  /**
   * 组名 → 使用该组名的不同干员组数量（按清单指纹区分，同一卡片内同名只计一次）。
   * 大于 1 表示不同作业中存在重名干员组，需要作业标题辅助区分
   */
  groupNameFingerprintCounts: Map<string, number>
} {
  const operatorsByName = new Map<string, MutableAggregatedOperator>()
  // 以排序后的干员名清单为指纹：仅清单完全一致的干员组（跨作业、组名可不同）才允许合并，
  // 清单有任何差异的组各自独立成卡片
  const groupsByFingerprint = new Map<string, MutableAggregatedOperatorGroup>()

  for (const operation of operations) {
    // opers 不含干员组内干员
    for (const operator of operation.parsedContent.opers ?? []) {
      mergeOperatorIntoAggregated(getOrCreateAggregatedOperator(operatorsByName, operator.name), operator)
    }

    for (const group of operation.parsedContent.groups ?? []) {
      // 老数据中组内 opers 可能混入空元素；空组无信息量，直接跳过
      const groupOpers = (group.opers ?? []).filter((oper) => !!oper)
      if (groupOpers.length === 0) continue

      const fingerprint = groupOpers
        .map((oper) => oper.name)
        .sort()
        .join('\n')

      let aggregatedGroup = groupsByFingerprint.get(fingerprint)
      if (!aggregatedGroup) {
        aggregatedGroup = {
          titleSegments: [],
          operatorsByName: new Map(),
        }
        groupsByFingerprint.set(fingerprint, aggregatedGroup)
      }

      aggregatedGroup.titleSegments.push({
        groupName: group.name,
        operationTitle: operation.parsedContent.doc.title,
      })

      for (const operator of groupOpers) {
        mergeOperatorIntoAggregated(
          getOrCreateAggregatedOperator(aggregatedGroup.operatorsByName, operator.name),
          operator,
        )
      }
    }
  }

  const groups: AggregatedOperatorGroup[] = Array.from(
    groupsByFingerprint,
    ([key, { titleSegments, operatorsByName }]) => ({
      key,
      titleSegments,
      operators: finalizeAggregatedOperators(operatorsByName),
    }),
  )

  const groupNameFingerprintCounts = new Map<string, number>()
  for (const { titleSegments } of groups) {
    // 一张卡片对应一个清单指纹；同一卡片内的同名标题段来自同一个干员组，只计一次
    for (const groupName of new Set(titleSegments.map(({ groupName }) => groupName))) {
      groupNameFingerprintCounts.set(groupName, (groupNameFingerprintCounts.get(groupName) ?? 0) + 1)
    }
  }

  return {
    operators: finalizeAggregatedOperators(operatorsByName),
    groups,
    groupNameFingerprintCounts,
  }
}

/** 组名后追加的【作业标题】只用于区分不同作业中的重名干员组（清单不同、各自成卡片）：
 * 组名只被一个干员组使用时省略标题；同名干员组跨作业复用同一清单时组名只写一次；
 * 一张卡片聚合多个不同组名时以管道符分隔，如「奶 | 治疗【SR-6】」 */
export function formatAggregatedOperatorGroupTitle(
  titleSegments: readonly AggregatedOperatorGroupTitleSegment[],
  groupNameFingerprintCounts: ReadonlyMap<string, number>,
): string {
  // 先按组名归并，同名跨作业的多个标题集中到一处，并保持组名首次出现的顺序
  const operationTitlesByGroupName = new Map<string, string[]>()
  for (const { groupName, operationTitle } of titleSegments) {
    const operationTitles = operationTitlesByGroupName.get(groupName) ?? []
    if (!operationTitles.includes(operationTitle)) {
      operationTitles.push(operationTitle)
    }
    operationTitlesByGroupName.set(groupName, operationTitles)
  }

  return Array.from(operationTitlesByGroupName, ([groupName, operationTitles]) => {
    if (groupNameFingerprintCounts.get(groupName) === 1) {
      return groupName
    }
    return `${groupName}${operationTitles.map((operationTitle) => `【${operationTitle}】`).join('')}`
  }).join(' | ')
}

function OperationSetViewerOperators({
  operationSet,
  operations,
}: {
  operationSet: OperationSet
  operations: Operation[]
}) {
  const t = useTranslation()
  const { operators, groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)
  const expectedOperationIds = new Set(operationSet.copilotIds)
  const loadedOperationIds = new Set(operations.map((operation) => operation.id))
  const missingOperationCount = Array.from(expectedOperationIds).filter((id) => !loadedOperationIds.has(id)).length

  return (
    <div className={s.setOperators}>
      {missingOperationCount > 0 && (
        <Callout intent="warning" className={s.incompleteNotice}>
          {t.components.viewer.OperationSetViewer.operations_incomplete({ count: missingOperationCount })}
        </Callout>
      )}

      <div className={s.operators}>
        {operators.length === 0 && groups.length === 0 ? (
          <NonIdealState
            className={s.empty}
            title={t.components.viewer.OperationSetViewer.no_explicit_operators}
            icon={Slash}
            layout="horizontal"
          />
        ) : (
          operators.map(({ operator, skills, modules }) => (
            <OperatorCard key={operator.name} operator={operator} skills={skills} modules={modules} />
          ))
        )}
      </div>

      {groups.length > 0 && (
        <div className={s.groups}>
          {groups.map((group) => (
            <Card elevation={1} className={s.group} key={group.key}>
              <H6 className={s.groupTitle}>
                {formatAggregatedOperatorGroupTitle(group.titleSegments, groupNameFingerprintCounts)}
              </H6>
              <div className={s.groupMembers}>
                {group.operators.map(({ operator, skills, modules }) => (
                  <OperatorCard key={operator.name} operator={operator} skills={skills} modules={modules} />
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

const OperationSetViewerDetails = withSuspensable(
  function OperationSetViewerDetails({ operationSet }: { operationSet: OperationSet }) {
    const t = useTranslation()
    const data = useOperationSetOperations(operationSet)

    return (
      <ErrorBoundary
        key={operationSet.id}
        fallback={
          <NonIdealState
            icon={CircleAlert}
            title={t.components.viewer.OperationSetViewer.render_error}
            description={t.components.viewer.OperationSetViewer.render_preview_problem}
            className={s.previewError}
          />
        }
      >
        <OperationSetViewerInnerDetails operationSet={operationSet} data={data} />
      </ErrorBoundary>
    )
  },
  {
    pendingTitle: i18nDefer.components.viewer.OperationSetViewer.loading_task_set,
    retryOnChange: ['operationSet'],
  },
)

function OperationSetViewerInnerDetails({ operationSet, data }: { operationSet: OperationSet; data: OperationsData }) {
  const t = useTranslation()

  return (
    <div className={s.column}>
      <H5 className={s.listHeading}>
        {t.components.viewer.OperationSetViewer.task_list}({operationSet.copilotIds.length})
      </H5>
      <div className={s.operationList}>
        <OperationListView data={data} />
      </div>
    </div>
  )
}
