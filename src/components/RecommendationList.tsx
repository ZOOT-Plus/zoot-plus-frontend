import { Button, Card, Divider, Drawer, Elevation, H4, Icon, Tag } from '@blueprintjs/core'
import { isNil } from 'lodash-es'
import { memo, useState } from 'react'
import type { OperatorRecommendation, TrainingBranch } from 'zoot-plus-client'

import { OperatorAvatar } from 'components/OperatorAvatar'
import { ReLink } from 'components/ReLink'
import { useTranslation } from 'i18n/i18n'
import { CopilotDocV1 } from 'models/copilot.schema'
import { getModuleName, useLocalizedOperatorName } from 'models/operator'
import { groupTrainingBranches, minBranchUsageShare } from 'models/recommendation'

const percent = (value: number) => Math.round(value * 100)
const pageSize = 30

export const RecommendationList = ({
  items,
  filterKey,
  stageNames,
}: {
  items: OperatorRecommendation[]
  filterKey: string
  stageNames: Map<string, string>
}) => {
  const t = useTranslation().pages.recommendations
  const [selectedId, setSelectedId] = useState<string>()
  const selected = items.find((item) => item.operator.id === selectedId)
  const selectedName = useLocalizedOperatorName(selected?.operator.name ?? '')
  const showStatus = items.some((item) => item.status !== 'CURRENT')
  const [pagination, setPagination] = useState({ key: filterKey, visible: pageSize })
  const visible = pagination.key === filterKey ? pagination.visible : pageSize
  if (pagination.key !== filterKey) setPagination({ key: filterKey, visible: pageSize })
  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3">
        {items.slice(0, visible).map((item) => (
          <RecommendationCard key={item.operator.id} item={item} showStatus={showStatus} onSelect={setSelectedId} />
        ))}
      </div>
      {items.length > visible && (
        <Button
          className="mt-4"
          fill
          rightIcon="chevron-down"
          onClick={() => setPagination({ key: filterKey, visible: visible + pageSize })}
        >
          {t.show_more}
        </Button>
      )}
      <Drawer
        isOpen={!!selected}
        title={selectedName + ' · ' + t.details}
        size="min(35rem, 100vw)"
        onClose={() => setSelectedId(undefined)}
      >
        {selected && <RecommendationDetails item={selected} stageNames={stageNames} />}
      </Drawer>
    </div>
  )
}

const RecommendationCard = memo(
  ({
    item,
    showStatus,
    onSelect,
  }: {
    item: OperatorRecommendation
    showStatus: boolean
    onSelect: (id: string) => void
  }) => {
    const translations = useTranslation()
    const t = translations.pages.recommendations
    const { operator, branches } = item
    const name = useLocalizedOperatorName(operator.name)
    return (
      <article aria-label={name}>
        <Card interactive elevation={Elevation.TWO} className="relative h-full flex flex-col !px-4 !py-3 break-words">
          <div className="flex gap-3 items-center mb-2.5">
            <OperatorAvatar
              id={operator.id}
              rarity={operator.rarity}
              fallback={name}
              sourceSize={96}
              className="w-12 h-12 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <H4 className="!m-0">{name}</H4>
              <div className="flex flex-wrap items-center gap-1.5 text-xs mt-1">
                <span className="opacity-80">
                  {translations.models.operator.role[operator.role as keyof typeof translations.models.operator.role] ??
                    operator.role}
                  {' · '}
                  {t.stars({ count: operator.rarity })}
                </span>
                {showStatus && (
                  <Tag minimal intent={item.status === 'CURRENT' ? 'success' : undefined}>
                    {t.status[item.status as keyof typeof t.status] ?? item.status}
                  </Tag>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelect(operator.id)}
              aria-label={name + ' · ' + t.details}
              title={t.details}
              aria-haspopup="dialog"
              className="flex items-center gap-1 text-xs shrink-0 after:absolute after:inset-0 after:rounded-lg"
            >
              <span className="opacity-80">{t.target_count({ count: branches.length })}</span>
              <Icon icon="chevron-right" size={14} />
            </button>
          </div>
          {branches[0] && <Branch branch={branches[0]} />}
          <p className="text-xs opacity-80 mt-auto pt-1.5">
            {t.evidence({
              stages: t.stages({ count: item.stageCount }),
              families: t.families({ count: item.familyCount }),
            })}
          </p>
        </Card>
      </article>
    )
  },
)

const RecommendationDetails = ({
  item,
  stageNames,
}: {
  item: OperatorRecommendation
  stageNames: Map<string, string>
}) => {
  const t = useTranslation().pages.recommendations
  return (
    <div className="overflow-y-auto p-5 break-words">
      <p className="text-xs opacity-80">
        {t.recent_evidence({
          stages: t.stages({ count: item.recentStageCount }),
          families: t.families({ count: item.recentFamilyCount }),
        })}
      </p>
      <BranchDetails branches={item.branches} />
      <h4 className="text-sm font-semibold mt-5 mb-2">{t.sources}</h4>
      <ul className="space-y-3">
        {item.sources.map((source) => (
          <li key={source.id} className="text-sm min-w-0">
            <ReLink search={{ op: source.id }} className="font-medium break-words underline underline-offset-4">
              {source.title || `#${source.id}`}
            </ReLink>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs mt-1 opacity-80">
              <span title={source.stageId}>{stageNames.get(source.stageId) || source.stageId}</span>
              <time dateTime={source.firstPublishedAt}>{source.firstPublishedAt.slice(0, 10)}</time>
              <span>{t.votes({ likes: source.likes, dislikes: source.dislikes })}</span>
              <span>{t.views({ count: source.views })}</span>
              {source.alternative && <span>{t.alternative_source}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

const BranchDetails = ({ branches }: { branches: TrainingBranch[] }) => {
  const t = useTranslation().pages.recommendations
  const { common, rare } = groupTrainingBranches(branches)
  const renderGroup = ([key, targets]: [string, TrainingBranch[]]) => {
    const branch = targets[0]
    const share = branch.usageShare < minBranchUsageShare ? `<${minBranchUsageShare * 100}` : percent(branch.usageShare)
    return (
      <div key={key} className="min-w-0">
        <Divider className="!mx-0 !my-3" />
        <p className="text-xs font-medium mb-2">{t.branch_share({ share })}</p>
        <div className="grid gap-3">
          {targets.map((target, index) => (
            <Branch key={index} branch={target} detailed />
          ))}
        </div>
        <p className="text-xs mt-2 opacity-80">
          {t.completeness({
            level: percent(branch.levelDataRatio),
            skill: percent(branch.skillDataRatio),
            module: percent(branch.moduleDataRatio),
          })}
        </p>
      </div>
    )
  }
  return (
    <div className="grid gap-1">
      {common.map(renderGroup)}
      {rare.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm py-2">
            {t.rare_branches({ threshold: minBranchUsageShare * 100 })}
          </summary>
          <div className="grid gap-2">{rare.map(renderGroup)}</div>
        </details>
      )}
    </div>
  )
}

const Branch = ({ branch, detailed }: { branch: TrainingBranch; detailed?: boolean }) => {
  const t = useTranslation().pages.recommendations
  const { elite, level, skill, skillLevel, module } = branch.target
  let promotion = detailed ? t.level_unknown : null
  if (!isNil(elite) && !isNil(level)) promotion = t.elite_level({ elite, level })
  else if (!isNil(elite)) promotion = detailed ? t.elite_only({ elite }) : t.elite({ elite })
  else if (!isNil(level)) promotion = detailed ? t.level_only({ level }) : t.level({ level })

  const skillRank = isNil(skillLevel)
    ? null
    : skillLevel <= 7
      ? t.skill_level({ level: skillLevel })
      : t.mastery_level({ level: skillLevel - 7 })
  let skillText = t.no_skill
  if (skill > 0) {
    skillText =
      skillRank || detailed ? t.skill_target({ skill, level: skillRank ?? t.unspecified }) : t.skill({ skill })
  }

  let moduleText = detailed ? t.module_unknown : null
  if (module === 0) moduleText = t.module_none
  else if (!isNil(module)) moduleText = t.module_target({ name: getModuleName(module as CopilotDocV1.Module) })

  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-semibold">
        {promotion && <span>{promotion}</span>}
        <span>{skillText}</span>
        {moduleText && <span>{moduleText}</span>}
        {!promotion && !skillRank && !moduleText && (
          <span className="font-normal opacity-80">{t.training_unknown}</span>
        )}
      </div>
      {detailed && (
        <p className="text-xs mt-1 opacity-80">{t.branch_coverage({ coverage: percent(branch.coverage) })}</p>
      )}
    </div>
  )
}
