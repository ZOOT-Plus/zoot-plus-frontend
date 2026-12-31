import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { GripVertical } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'

import type { CopilotDocV1 } from 'models/copilot.schema'

import { languageAtom, useTranslation } from '../../../i18n/i18n'
import { findOperatorByName, getLocalizedOperatorName, getSkillUsageTitle } from '../../../models/operator'
import { OperatorAvatar } from '../../OperatorAvatar'
import { SortableItemProps } from '../../dnd'
import { CardDeleteOption, CardEditOption } from '../CardOptions'
import s from './EditorPerformer.module.css'
import card from '../EditorCard.module.css'

interface EditorOperatorItemProps extends Partial<SortableItemProps> {
  operator: CopilotDocV1.Operator
  editing?: boolean
  onEdit?: () => void
  onRemove?: () => void
}

export const EditorOperatorItem = ({
  operator,
  editing,
  onEdit,
  onRemove,
  isDragging,
  attributes,
  listeners,
  setActivatorNodeRef,
}: EditorOperatorItemProps) => {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const id = findOperatorByName(operator.name)?.id
  const skillUsage = getSkillUsageTitle(operator.skillUsage as CopilotDocV1.SkillUsageType, operator.skillTimes)

  return (
    <Card elevation={2} className={clsx(s.operator, editing && card.editing, isDragging && s.draggingOperator)}>
      <Icon
        className={clsx(card.handle, s.operatorHandle)}
        icon={GripVertical}
        ref={setActivatorNodeRef}
        aria-hidden={!attributes}
        aria-label={getLocalizedOperatorName(operator.name, language)}
        {...attributes}
        {...listeners}
      />
      <OperatorAvatar id={id} size="large" />
      <div className={s.details}>
        <h3 className={s.operatorName}>{getLocalizedOperatorName(operator.name, language)}</h3>
        <div className={s.skill}>
          {t.components.editor.operator.EditorOperatorItem.skill_number({
            count: operator.skill ?? 0,
          })}
          : {skillUsage}
        </div>
      </div>

      <CardEditOption active={editing} onClick={onEdit} />
      <CardDeleteOption className={s.remove} onClick={onRemove} />
    </Card>
  )
}
