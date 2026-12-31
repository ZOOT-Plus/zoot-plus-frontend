import { Icon } from 'components/ui/Icon'
import { BadgeCheck, Camera, Compass, MapPin, MousePointerClick, MoveHorizontal } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { CSSProperties, FC } from 'react'

import { CopilotDocV1 } from 'models/copilot.schema'
import { findActionType } from 'models/types'

import type { SetRequired } from 'type-fest'
import { languageAtom, useTranslation } from '../i18n/i18n'
import { findOperatorDirection, getLocalizedOperatorName, getSkillUsageTitle } from '../models/operator'
import { formatDuration } from '../utils/times'
import { OperatorAvatar } from './OperatorAvatar'
import accent from './ActionAccent.module.css'
import s from './ActionTimelineItem.module.css'

interface ActionTimelineItemProps {
  action: CopilotDocV1.Action
  isLast: boolean
  index: number
  groups?: CopilotDocV1.Group[]
  grid?: boolean
  style?: CSSProperties
  showArrow?: boolean
}

export const ActionTimelineItem: FC<ActionTimelineItemProps> = ({
  action,
  isLast,
  index,
  groups,
  grid,
  style,
  showArrow,
}) => {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const type = findActionType(action.type)

  const avatarNames: string[] = (() => {
    if ('name' in action && action.name) {
      const group = groups?.find((g) => g.name === action.name)
      if (group?.opers?.length) return group.opers.map((o) => o.name)
      return [action.name]
    }
    return []
  })()

  const conditions: { label: string; value: string }[] = []
  if (action.kills)
    conditions.push({
      label: t.components.ActionCard.kills,
      value: String(action.kills),
    })
  if (action.cooling)
    conditions.push({
      label: t.components.ActionCard.cooling,
      value: String(action.cooling),
    })
  if (action.costs)
    conditions.push({
      label: t.components.ActionCard.cost,
      value: String(action.costs),
    })
  if (action.costChanges)
    conditions.push({
      label: t.components.ActionCard.cost_changes,
      value: String(action.costChanges),
    })
  if (action.preDelay)
    conditions.push({
      label: t.components.ActionCard.pre_delay,
      value: formatDuration(action.preDelay),
    })
  if (action.rearDelay || action.postDelay)
    conditions.push({
      label: t.components.ActionCard.rear_delay,
      value: formatDuration(action.rearDelay || action.postDelay!),
    })

  const hasConditions = conditions.length > 0

  if (grid) {
    return (
      <div className={clsx(s.gridItem, accent[type.value])} style={style}>
        {/* Card */}
        <div className={s.card}>
          {/* Colored top accent bar */}
          <div className={s.accentBar} />

          {/* Step number — top right corner */}
          <div className={s.number}>{index + 1}</div>

          <div className={s.body}>
            {/* Left: main info */}
            <div className={s.details}>
              {/* Action type */}
              <div className={s.actionType}>
                {type.icon && <Icon icon={type.icon} size={12} />}
                <span className={s.typeName}>{type.title()}</span>
              </div>

              {/* Avatar + name */}
              {avatarNames.length > 0 && 'name' in action && action.name && (
                <div className={s.operator}>
                  <div className={s.avatars}>
                    {avatarNames.slice(0, 3).map((name) => (
                      <OperatorAvatar
                        key={name}
                        name={action.name}
                        identity={action as SetRequired<typeof action, 'name'>}
                        size="large"
                        sourceSize={32}
                        className={s.avatar}
                      />
                    ))}
                    {avatarNames.length > 3 && <div className={s.extraCount}>+{avatarNames.length - 3}</div>}
                  </div>
                  <span className={s.operatorName}>{getLocalizedOperatorName(action.name, language)}</span>
                </div>
              )}

              {/* Skill usage */}
              {'skillUsage' in action && (
                <div className={s.skill}>{getSkillUsageTitle(action.skillUsage, action.skillTimes)}</div>
              )}

              {/* Location + Direction */}
              {(('location' in action && action.location) ||
                'direction' in action ||
                ('distance' in action && action.distance) ||
                ('rect' in action && action.rect) ||
                ('begin' in action && action.begin) ||
                ('keepKills' in action && action.keepKills)) && (
                <div className={s.parameters}>
                  {'location' in action && action.location && (
                    <span className={s.parameter}>
                      <Icon icon={MapPin} size={10} />
                      <span>{t.components.ActionCard.coordinates}</span>
                      <span className={s.coordinates}>{action.location.join(', ')}</span>
                    </span>
                  )}
                  {'direction' in action && (
                    <span className={s.parameter}>
                      <Icon icon={Compass} size={10} />
                      <span>{t.components.ActionCard.direction}</span>
                      <span className={s.detailValue}>{findOperatorDirection(action.direction).title()}</span>
                    </span>
                  )}
                  {'distance' in action && action.distance && (
                    <span className={s.parameter}>
                      <Icon icon={Camera} size={10} />
                      <span>{t.components.ActionCard.distance}</span>
                      <span className={s.detailValue}>{action.distance.join(', ')}</span>
                    </span>
                  )}
                  {'rect' in action && action.rect && (
                    <span className={s.parameter}>
                      <Icon icon={MousePointerClick} size={10} />
                      <span>{t.components.ActionCard.rect}</span>
                      <span className={s.coordinates}>{action.rect.join(', ')}</span>
                    </span>
                  )}
                  {'begin' in action && action.begin && (
                    <span className={s.parameter}>
                      <Icon icon={MoveHorizontal} size={10} />
                      <span>{t.components.ActionCard.swipe_range}</span>
                      <span className={s.coordinates}>
                        {action.begin.join(', ')} → {action.end?.join(', ')}
                      </span>
                    </span>
                  )}
                  {'keepKills' in action && action.keepKills && (
                    <span className={s.parameter}>
                      <Icon icon={BadgeCheck} size={10} />
                      <span>{t.components.ActionCard.keep_kills}</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Right: condition grid */}
            <div className={s.conditions}>
              {[
                { label: t.components.ActionCard.kills, value: action.kills },
                {
                  label: t.components.ActionCard.cooling,
                  value: action.cooling,
                },
                { label: t.components.ActionCard.cost, value: action.costs },
                {
                  label: t.components.ActionCard.cost_changes,
                  value: action.costChanges,
                },
                {
                  label: t.components.ActionCard.pre_delay,
                  value: action.preDelay ? formatDuration(action.preDelay) : undefined,
                },
                {
                  label: t.components.ActionCard.rear_delay,
                  value:
                    action.rearDelay || action.postDelay
                      ? formatDuration(action.rearDelay || action.postDelay!)
                      : undefined,
                },
              ].map(({ label, value }) => (
                <div key={label} className={s.condition}>
                  <span className={clsx(s.value, !value && s.missing)}>{value ?? '-'}</span>
                  <span className={s.label}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Arrow connector */}
        {showArrow && (
          <div className={s.arrow}>
            <div className={s.connector}>
              <svg width="10" height="10" viewBox="0 0 10 10">
                <path
                  d="M1 5 L7 5 M5 2 L9 5 L5 8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Default vertical timeline
  return (
    <div className={clsx(s.verticalItem, accent[type.value])}>
      <div className={s.track}>
        <div className={s.dot} />
        {!isLast && <div className={s.line} />}
      </div>

      <div className={clsx(s.entry, !isLast && s.followed)}>
        <div className={s.entryDetails}>
          <span className={s.entryType}>
            {type.icon && <Icon icon={type.icon} size={11} />}
            <span>{type.title()}</span>
          </span>

          {'name' in action && action.name && (
            <span className={s.entryName}>{getLocalizedOperatorName(action.name, language)}</span>
          )}

          {'skillUsage' in action && (
            <span className={s.entrySkill}>{getSkillUsageTitle(action.skillUsage, action.skillTimes)}</span>
          )}

          {'location' in action && action.location && (
            <span className={s.entryCoordinates}>{action.location.join(', ')}</span>
          )}

          {'direction' in action && (
            <span className={s.entryParameter}>{findOperatorDirection(action.direction).title()}</span>
          )}

          {'distance' in action && action.distance && (
            <span className={s.entryDistance}>{action.distance.join(', ')}</span>
          )}

          {'rect' in action && action.rect && <span className={s.entryCoordinates}>{action.rect.join(', ')}</span>}

          {'begin' in action && action.begin && (
            <span className={s.entryCoordinates}>
              {action.begin.join(', ')} → {action.end?.join(', ')}
            </span>
          )}

          {'keepKills' in action && action.keepKills && (
            <span className={s.entryParameter}>{t.components.ActionCard.keep_kills}</span>
          )}
        </div>

        {hasConditions && (
          <div className={s.badges}>
            {conditions.map(({ label, value }) => (
              <span key={label} className={s.badge}>
                <span className={s.badgeLabel}>{label}</span>
                <span className={s.badgeValue}>{value}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
