import { useAppendFocus } from 'hooks/useAppendFocus'
import { Box, ChevronDown, ChevronRight, Layers, Star, Zap } from 'lucide-react'
import { isNil } from 'lodash-es'
import { memo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { OperatorRecommendation, TrainingBranch } from 'zoot-plus-client'

import { OperatorAvatar } from 'components/OperatorAvatar'
import { ReLink } from 'components/ReLink'
import { useTranslation } from 'i18n/i18n'
import { CopilotDocV1 } from 'models/copilot.schema'
import { getModuleName, useLocalizedOperatorName } from 'models/operator'
import { groupTrainingBranches, minBranchUsageShare } from 'models/recommendation'
import { SidePanel } from './Controls'
import styles from './Training.module.css'

const percent = (value: number) => Math.round(value * 100)
const pageSize = 30

export const TrainingGrid = ({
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

  const { list, remember } = useAppendFocus<HTMLDivElement>(visible)
  const [search] = useSearchParams()
  // Suspend the focus trap while the shared operation drawer is in front.
  const viewingOperation = !!(Number(search.get('op')) || Number(search.get('opset')))
  return (
    <>
      <div ref={list} className={styles.grid}>
        {items.slice(0, visible).map((item) => (
          <RecommendationCard
            key={item.operator.id}
            item={item}
            current={item === selected}
            showStatus={showStatus}
            onSelect={setSelectedId}
          />
        ))}
      </div>
      {items.length > visible && (
        <button
          className={styles.more}
          onClick={(event) => {
            remember(event)
            setPagination({ key: filterKey, visible: visible + pageSize })
          }}
        >
          {t.show_more}
          <ChevronDown />
        </button>
      )}
      <SidePanel
        title={selectedName + ' · ' + t.details}
        open={!!selected && !viewingOperation}
        keepMounted={!!selected}
        onClose={() => setSelectedId(undefined)}
      >
        {selected && <RecommendationDetails item={selected} stageNames={stageNames} />}
      </SidePanel>
    </>
  )
}

const RecommendationCard = memo(
  ({
    item,
    current,
    showStatus,
    onSelect,
  }: {
    item: OperatorRecommendation
    current: boolean
    showStatus: boolean
    onSelect: (id: string) => void
  }) => {
    const translations = useTranslation()
    const t = translations.pages.recommendations
    const { operator, branches } = item
    const name = useLocalizedOperatorName(operator.name)

    const branch = branches[0]
    const role =
      translations.models.operator.role[operator.role as keyof typeof translations.models.operator.role] ??
      operator.role
    return (
      <article aria-label={name} aria-current={current || undefined} className={styles.card}>
        <div className={styles.identity}>
          <OperatorAvatar
            id={operator.id}
            rarity={operator.rarity}
            fallback={name}
            sourceSize={96}
            className={styles.avatar}
          />
          <h2>{name}</h2>
          <div className={styles.profession}>
            <span>{role}</span>
            <span className={styles.stars}>
              {Array.from({ length: operator.rarity }, (_, i) => (
                <Star key={i} aria-label={i === 0 ? t.stars({ count: operator.rarity }) : undefined} />
              ))}
            </span>
          </div>
          <button
            type="button"
            aria-label={name + ' · ' + t.details}
            title={t.details}
            aria-haspopup="dialog"
            onClick={() => onSelect(operator.id)}
          >
            {t.target_count({ count: branches.length })}
            <ChevronRight />
          </button>
        </div>
        {showStatus && (
          <span className={styles.status}>{t.status[item.status as keyof typeof t.status] ?? item.status}</span>
        )}
        {branch && <Branch branch={branch} />}
        <footer>
          <span>
            {t.evidence({
              stages: t.stages({ count: item.stageCount }),
              families: t.families({ count: item.familyCount }),
            })}
          </span>
        </footer>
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
    <div className={styles.details}>
      <p className={styles.muted}>
        {t.recent_evidence({
          stages: t.stages({ count: item.recentStageCount }),
          families: t.families({ count: item.recentFamilyCount }),
        })}
      </p>
      <BranchDetails branches={item.branches} />
      <h3>{t.sources}</h3>
      <ul>
        {item.sources.map((source) => (
          <li key={source.id}>
            <ReLink search={{ op: source.id }}>{source.title || `#${source.id}`}</ReLink>
            <div className={styles.meta}>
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
      <section key={key} className={styles.branchGroup}>
        <p>{t.branch_share({ share })}</p>
        <div>
          {targets.map((target, index) => (
            <Branch key={index} branch={target} detailed />
          ))}
        </div>
        <p className={styles.muted}>
          {t.completeness({
            level: percent(branch.levelDataRatio),
            skill: percent(branch.skillDataRatio),
            module: percent(branch.moduleDataRatio),
          })}
        </p>
      </section>
    )
  }
  return (
    <div>
      {common.map(renderGroup)}
      {rare.length > 0 && (
        <details>
          <summary>{t.rare_branches({ threshold: minBranchUsageShare * 100 })}</summary>
          <div>{rare.map(renderGroup)}</div>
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
    <div className={styles.branch}>
      <div className={styles.targets}>
        {promotion && (
          <span>
            <Layers />
            {promotion}
          </span>
        )}
        <span>
          <Zap />
          {skillText}
        </span>
        {moduleText && (
          <span>
            <Box />
            {moduleText}
          </span>
        )}
        {!promotion && !skillRank && !moduleText && <small>{t.training_unknown}</small>}
      </div>
      {detailed && <p className={styles.muted}>{t.branch_coverage({ coverage: percent(branch.coverage) })}</p>}
    </div>
  )
}
