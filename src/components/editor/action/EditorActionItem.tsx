import { Icon } from 'components/ui/Icon'
import { GripVertical } from 'lucide-react'
import clsx from 'clsx'
import { FC } from 'react'

import { CardTitle } from 'components/CardTitle'
import type { CopilotDocV1 } from 'models/copilot.schema'
import { findActionType } from 'models/types'

import { ActionCard } from '../../ActionCard'
import { SortableItemProps } from '../../dnd'
import { CardDeleteOption, CardDuplicateOption, CardEditOption } from '../CardOptions'
import s from './EditorActions.module.css'
import card from '../EditorCard.module.css'

interface EditorActionItemProps extends Partial<SortableItemProps> {
  editing?: boolean
  action: CopilotDocV1.Action
  onEdit?: () => void
  onDuplicate?: () => void
  onRemove?: () => void
}

export const EditorActionItem: FC<EditorActionItemProps> = ({
  editing,
  action,
  onEdit,
  onDuplicate,
  onRemove,
  isDragging,
  attributes,
  listeners,
  setActivatorNodeRef,
}) => {
  const type = findActionType(action.type)

  return (
    <ActionCard
      className={clsx(editing && card.editing, isDragging && card.dragging)}
      action={action}
      title={
        <div className={s.itemHeader}>
          <Icon
            className={clsx(card.handle, s.itemHandle)}
            icon={GripVertical}
            ref={setActivatorNodeRef}
            aria-hidden={!attributes}
            aria-label={type.title()}
            {...attributes}
            {...listeners}
          />
          <CardTitle className={s.itemTitle} icon={type.icon}>
            <span className={s.itemName}>{type.title()}</span>
            <CardEditOption active={editing} onClick={onEdit} />
            <CardDuplicateOption onClick={onDuplicate} />
            <CardDeleteOption onClick={onRemove} />
          </CardTitle>
        </div>
      }
    />
  )
}
