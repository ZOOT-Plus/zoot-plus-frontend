import { NonIdealState } from 'components/ui/Display'
import { Inbox } from 'lucide-react'
import { DndContext, DragEndEvent, DragOverlay } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'

import { uniqueId, unset } from 'lodash-es'
import { useState } from 'react'
import { Control, useFieldArray } from 'react-hook-form'

import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { Sortable, useEditorDragSensors } from '../../dnd'
import { EditorActionAdd, EditorActionAddProps } from './EditorActionAdd'
import { EditorActionItem } from './EditorActionItem'
import { validateAction } from './validation'
import s from './EditorActions.module.css'

export interface EditorActionsProps {
  control: Control<CopilotDocV1.Operation>
}

const getId = (action: CopilotDocV1.Action) => {
  // normally the id will never be undefined, but we need to make TS happy as well as handing edge cases
  return (action._id ??= uniqueId())
}

export const EditorActions = ({ control }: EditorActionsProps) => {
  const t = useTranslation()
  const [draggingAction, setDraggingAction] = useState<CopilotDocV1.Action>()

  const { fields, append, insert, update, move, remove } = useFieldArray({
    name: 'actions',
    control,
  })

  // upcast to prevent misuse of `.id`
  const actions: CopilotDocV1.Action[] = fields

  const [editingAction, setEditingAction] = useState<CopilotDocV1.Action>()

  const isEditing = (action: CopilotDocV1.Action) => editingAction?._id === action._id

  const sensors = useEditorDragSensors('handle')

  const handleDragStart = ({ active }: DragEndEvent) => {
    setDraggingAction(actions.find((action) => getId(action) === active.id))
  }

  const handleDragOver = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      const oldIndex = actions.findIndex((el) => getId(el) === active.id)
      const newIndex = actions.findIndex((el) => getId(el) === over.id)
      if (oldIndex !== -1 && newIndex !== -1) move(oldIndex, newIndex)
    }
  }

  const handleDragEnd = () => {
    setDraggingAction(undefined)
  }

  const handleDuplicate = (index: number) => {
    const action = JSON.parse(JSON.stringify(actions[index]))
    action._id = uniqueId()
    unset(action, 'id')
    insert(index + 1, action)
  }

  const onSubmit: EditorActionAddProps['onSubmit'] = (action, setError) => {
    if (!validateAction(action, setError)) {
      return false
    }

    if (editingAction) {
      const index = actions.findIndex((field) => isEditing(field))
      if (index !== -1) {
        action._id = getId(editingAction)
        update(index, action)
        setEditingAction(undefined)
      } else {
        setError('global' as any, {
          message: t.components.editor.action.EditorActions.update_action_not_found,
        })
        return false
      }
    } else {
      action._id = uniqueId()
      append(action)
    }

    return true
  }

  return (
    <div className={s.sequence}>
      <div className={s.entry}>
        <EditorActionAdd
          control={control}
          editingAction={editingAction}
          onSubmit={onSubmit}
          onCancel={() => setEditingAction(undefined)}
        />
      </div>

      <div className={s.list}>
        <div className={s.scroll}>
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragOver={(event) => {
              if (!(event.activatorEvent instanceof KeyboardEvent)) handleDragOver(event)
            }}
            onDragEnd={(event) => {
              // Keep keyboard moves provisional until drop so Escape can cancel.
              if (event.activatorEvent instanceof KeyboardEvent) handleDragOver(event)
              handleDragEnd()
            }}
            onDragCancel={handleDragEnd}
          >
            <SortableContext items={actions.map(getId)} strategy={verticalListSortingStrategy}>
              <ul>
                {actions.map((action, i) => (
                  <Sortable id={getId(action)} key={getId(action)} className={s.action}>
                    {(attrs) => (
                      <EditorActionItem
                        action={action}
                        editing={isEditing(action)}
                        onEdit={() => setEditingAction(isEditing(action) ? undefined : action)}
                        onDuplicate={() => handleDuplicate(i)}
                        onRemove={() => remove(i)}
                        {...attrs}
                      />
                    )}
                  </Sortable>
                ))}
              </ul>
            </SortableContext>

            <DragOverlay>
              {draggingAction && <EditorActionItem editing={isEditing(draggingAction)} action={draggingAction} />}
            </DragOverlay>
          </DndContext>

          {actions.length === 0 && (
            <NonIdealState title={t.components.editor.action.EditorActions.no_actions} icon={Inbox} />
          )}
        </div>
      </div>
    </div>
  )
}
