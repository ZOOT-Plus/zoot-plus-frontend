import { Card } from 'components/ui/Display'
import {
  ArrowLeftRight,
  BadgeCheck,
  Camera,
  Compass,
  Contact,
  MapPin,
  MousePointerClick,
  MoveHorizontal,
} from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { FC, ReactNode } from 'react'
import { FCC } from 'types'

import { CardTitle } from 'components/CardTitle'
import { FactItem } from 'components/FactItem'
import { CopilotDocV1 } from 'models/copilot.schema'
import { findActionType } from 'models/types'

import { languageAtom, useTranslation } from '../i18n/i18n'
import { findOperatorDirection, getLocalizedOperatorName, getSkillUsageTitle } from '../models/operator'
import { formatDuration } from '../utils/times'
import accent from './ActionAccent.module.css'
import s from './ActionCard.module.css'

interface ActionCardProps {
  className?: string
  action: CopilotDocV1.Action
  title?: ReactNode
}

export const ActionCard: FC<ActionCardProps> = ({ className, action, title }) => {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const type = findActionType(action.type)

  title ??= (
    <div className={s.header}>
      <CardTitle className={s.title} icon={type.icon}>
        <span className={s.typeName}>{type.title()}</span>
      </CardTitle>
    </div>
  )

  return (
    <Card elevation={2} className={clsx(className, s.card, accent[type.value])}>
      <div className={s.content}>
        {title}

        <div className={s.facts}>
          {'name' in action && action.name && (
            <FactItem
              dense
              title={getLocalizedOperatorName(action.name, language)}
              icon={Contact}
              className={s.operator}
            />
          )}

          {'skillUsage' in action && (
            <FactItem dense title={getSkillUsageTitle(action.skillUsage, action.skillTimes)} icon={ArrowLeftRight} />
          )}

          {'location' in action && action.location && (
            <FactItem dense title={t.components.ActionCard.coordinates} icon={MapPin}>
              <span className={s.parameter}>{action.location.join(', ')}</span>
            </FactItem>
          )}

          {'direction' in action && (
            <FactItem dense title={t.components.ActionCard.direction} icon={Compass}>
              <span className={s.parameter}>{findOperatorDirection(action.direction).title()}</span>
            </FactItem>
          )}

          {'distance' in action && action.distance && (
            <FactItem dense title={t.components.ActionCard.distance} icon={Camera}>
              <span className={s.parameter}>{action.distance.join(', ')}</span>
            </FactItem>
          )}

          {'rect' in action && action.rect && (
            <FactItem dense title={t.components.ActionCard.rect} icon={MousePointerClick}>
              <span className={s.parameter}>{action.rect.join(', ')}</span>
            </FactItem>
          )}

          {'begin' in action && action.begin && (
            <FactItem dense title={t.components.ActionCard.swipe_range} icon={MoveHorizontal}>
              <span className={s.parameter}>
                {action.begin.join(', ')} → {action.end?.join(', ')}
              </span>
            </FactItem>
          )}

          {'keepKills' in action && action.keepKills && (
            <FactItem dense title={t.components.ActionCard.keep_kills} icon={BadgeCheck} />
          )}
        </div>
      </div>

      {/* direction:rtl is for the grid to place columns from right to left; need to set it back to ltr for the children */}
      <div className={s.conditions}>
        <InlineCondition title={t.components.ActionCard.kills}>{action.kills || '-'}</InlineCondition>
        <InlineCondition title={t.components.ActionCard.cooling}>{action.cooling || '-'}</InlineCondition>
        <InlineCondition title={t.components.ActionCard.cost}>{action.costs || '-'}</InlineCondition>
        <InlineCondition title={t.components.ActionCard.cost_changes}>{action.costChanges || '-'}</InlineCondition>
        <InlineCondition title={t.components.ActionCard.pre_delay}>
          {action.preDelay ? formatDuration(action.preDelay) : '-'}
        </InlineCondition>
        <InlineCondition title={t.components.ActionCard.rear_delay}>
          {action.rearDelay || action.postDelay ? formatDuration(action.rearDelay || action.postDelay!) : '-'}
        </InlineCondition>
      </div>
    </Card>
  )
}

const InlineCondition: FCC<{
  title?: string
}> = ({ title, children }) => (
  <div className={s.condition}>
    <span className={s.value}>{children}</span>
    <span className={s.label}>{title}</span>
  </div>
)
