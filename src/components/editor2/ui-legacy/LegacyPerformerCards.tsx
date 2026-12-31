import { Button } from 'components/ui/Button'
import { Card, NonIdealState } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { GripVertical, Pencil, Trash2 } from 'lucide-react'
import { SortableContext } from '@dnd-kit/sortable'
import clsx from 'clsx'
import { FC } from 'react'

import { useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { getSkillUsageTitle, useLocalizedOperatorName } from '../../../models/operator'
import { OperatorAvatar } from '../../OperatorAvatar'
import { Sortable, SortableItemProps } from '../../dnd'
import { EditorGroup, EditorOperator } from '../core/editor-state'
import s from './LegacyPerformerCards.module.css'

interface LegacyOperatorCardProps extends Partial<SortableItemProps> {
  operator: EditorOperator
  editing?: boolean
  onEdit?: () => void
  onRemove?: () => void
}

export const LegacyOperatorCard: FC<LegacyOperatorCardProps> = ({
  operator,
  editing,
  onEdit,
  onRemove,
  isDragging,
  attributes,
  listeners,
  setActivatorNodeRef,
}) => {
  const t = useTranslation()
  const name = useLocalizedOperatorName(operator.name)
  const skillUsage = getSkillUsageTitle(operator.skillUsage ?? CopilotDocV1.SkillUsageType.None, operator.skillTimes)

  return (
    <Card elevation={2} className={clsx(s.operator, editing && s.editing, isDragging && s.draggingOperator)}>
      <Icon
        className={s.operatorHandle}
        icon={GripVertical}
        ref={setActivatorNodeRef}
        aria-hidden={!attributes}
        aria-label={name}
        {...attributes}
        {...listeners}
      />
      <OperatorAvatar identity={operator} size="large" />
      <div className={s.details}>
        <h3 className={s.name}>
          {name}
          {operator.role && ` (${t.models.operator.role[operator.role] || operator.role})`}
        </h3>
        <div className={s.skill}>
          {t.components.editor.operator.EditorOperatorItem.skill_number({ count: operator.skill ?? 0 })}: {skillUsage}
        </div>
      </div>
      <Button
        minimal
        icon={Pencil}
        title={t.components.editor.CardOptions.edit}
        className={s.cardAction}
        onClick={onEdit}
      />
      <DeleteOption onClick={onRemove} />
    </Card>
  )
}

interface LegacyGroupCardProps extends Partial<SortableItemProps> {
  group: EditorGroup
  editing?: boolean
  editingOperatorId?: string
  onEdit?: () => void
  onRemove?: () => void
  onOperatorEdit?: (operator: EditorOperator) => void
  onOperatorRemove?: (operator: EditorOperator) => void
}

export const LegacyGroupCard: FC<LegacyGroupCardProps> = ({
  group,
  editing,
  editingOperatorId,
  onEdit,
  onRemove,
  onOperatorEdit,
  onOperatorRemove,
  isDragging,
  attributes,
  listeners,
  setActivatorNodeRef,
}) => {
  const t = useTranslation()

  return (
    <Card elevation={2} className={clsx(s.group, editing && s.editing, isDragging && s.draggingGroup)}>
      <div className={s.groupHeader}>
        <Icon
          className={s.groupHandle}
          icon={GripVertical}
          ref={setActivatorNodeRef}
          aria-hidden={!attributes}
          aria-label={group.name}
          {...attributes}
          {...listeners}
        />
        <h3 className={s.groupName}>{group.name}</h3>
        <Button minimal icon={Pencil} title={t.components.editor.CardOptions.edit} onClick={onEdit} />
        <DeleteOption onClick={onRemove} />
      </div>
      <SortableContext items={group.opers.map(({ id }) => id)}>
        <ul>
          {group.opers.map((operator) => (
            <Sortable
              className={s.member}
              key={operator.id}
              id={operator.id}
              data={{ type: 'operator', container: group.id }}
            >
              {(attrs) => (
                <LegacyOperatorCard
                  operator={operator}
                  editing={editingOperatorId === operator.id}
                  onEdit={() => onOperatorEdit?.(operator)}
                  onRemove={() => onOperatorRemove?.(operator)}
                  {...attrs}
                />
              )}
            </Sortable>
          ))}
        </ul>
      </SortableContext>
      {!group.opers.length && (
        <NonIdealState>{t.components.editor.operator.EditorGroupItem.drag_operators_here}</NonIdealState>
      )}
    </Card>
  )
}

const DeleteOption: FC<{ onClick?: () => void }> = ({ onClick }) => {
  const t = useTranslation()
  return (
    <Popover
      placement="right"
      content={
        <Menu className={s.menu}>
          <MenuItem intent="danger" text={t.components.editor.CardOptions.delete} icon={Trash2} onClick={onClick} />
        </Menu>
      }
    >
      <Button minimal icon={Trash2} title={t.components.editor.CardOptions.delete} className={s.cardAction} />
    </Popover>
  )
}
