import { Card, NonIdealState } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { GripVertical } from 'lucide-react'
import { UniqueIdentifier } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'

import { clsx } from 'clsx'

import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { Sortable, SortableItemProps, useStableArray } from '../../dnd'
import { CardDeleteOption, CardEditOption } from '../CardOptions'
import { EditorOperatorItem } from './EditorOperatorItem'
import s from './EditorPerformer.module.css'
import card from '../EditorCard.module.css'

interface EditorGroupItemProps extends Partial<SortableItemProps> {
  group: CopilotDocV1.Group
  editing?: boolean
  onEdit?: () => void
  onRemove?: () => void
  getOperatorId: (operator: CopilotDocV1.Operator) => UniqueIdentifier
  isOperatorEditing?: (operator: CopilotDocV1.Operator) => boolean
  onOperatorEdit?: (operator: CopilotDocV1.Operator) => void
  onOperatorRemove?: (index: number, operator: CopilotDocV1.Operator) => void
}

export const EditorGroupItem = ({
  group,
  editing,
  getOperatorId,
  isOperatorEditing,
  onEdit,
  onRemove,
  onOperatorEdit,
  onOperatorRemove,
  isDragging,
  attributes,
  listeners,
  setActivatorNodeRef,
}: EditorGroupItemProps) => {
  const t = useTranslation()
  const operatorIds = useStableArray(group.opers?.map(getOperatorId) || [])

  return (
    <Card elevation={2} className={clsx(s.group, editing && card.editing, isDragging && card.dragging)}>
      <SortableContext items={operatorIds} strategy={verticalListSortingStrategy}>
        <div className={s.groupHeader}>
          <Icon
            className={card.handle}
            icon={GripVertical}
            ref={setActivatorNodeRef}
            aria-hidden={!attributes}
            aria-label={group.name}
            {...attributes}
            {...listeners}
          />

          <h3 className={s.groupName}>{group.name}</h3>

          <CardEditOption active={editing} onClick={onEdit} />
          <CardDeleteOption className={s.remove} onClick={onRemove} />
        </div>

        <ul>
          {group.opers?.map((operator, i) => (
            <Sortable
              className={s.member}
              key={getOperatorId(operator)}
              id={getOperatorId(operator)}
              data={{ type: 'operator' }}
            >
              {(attrs) => (
                <EditorOperatorItem
                  operator={operator}
                  editing={isOperatorEditing?.(operator)}
                  onEdit={() => onOperatorEdit?.(operator)}
                  onRemove={() => onOperatorRemove?.(i, operator)}
                  {...attrs}
                />
              )}
            </Sortable>
          ))}
        </ul>

        {!group.opers?.length && (
          <NonIdealState>{t.components.editor.operator.EditorGroupItem.drag_operators_here}</NonIdealState>
        )}
      </SortableContext>
    </Card>
  )
}
