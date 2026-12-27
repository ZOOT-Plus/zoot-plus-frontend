import { Button } from 'components/ui/Button'
import { Plus } from 'lucide-react'
import { DndContext, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import clsx from 'clsx'
import { useAtomValue, useSetAtom } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { FC, useRef } from 'react'

import { useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { findActionType } from '../../../../models/types'
import { Sortable } from '../../../dnd'
import { editorAtoms } from '../../core/editor-state'
import { useActionDragEnd, useAddAction } from '../../core/models/action'
import { AtomRenderer } from '../AtomRenderer'
import { OperatorSelect } from '../operator/OperatorSelect'
import { ActionItem } from './ActionItem'
import { CreateActionMenu } from './CreateActionMenu'
import s from './ActionEditor.module.css'

interface ActionEditorProps {
  className?: string
}

const actionIdsAtom = selectAtom(
  editorAtoms.actions,
  (actions) => actions.map((action) => action.id),
  (a, b) => a.join() === b.join(),
)

export const ActionEditor: FC<ActionEditorProps> = ({ className }) => {
  const actionAtoms = useAtomValue(editorAtoms.actionAtoms)
  const actionIds = useAtomValue(actionIdsAtom)
  const t = useTranslation()
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  )
  const { toggleSelectorPanel } = useAtomValue(editorAtoms.config)
  const setSelectorMode = useSetAtom(editorAtoms.selectorPanelMode)

  const handleDragEnd = useActionDragEnd()
  const addAction = useAddAction()
  const listRef = useRef<HTMLUListElement>(null)
  const deployButton = useRef<HTMLButtonElement>(null)
  const focusDeployment = () => {
    listRef.current?.lastElementChild?.querySelector<HTMLInputElement>('input[data-coordinate="x"]')?.focus()
  }

  return (
    <div className={clsx(s.editor, className)} onMouseDownCapture={() => toggleSelectorPanel && setSelectorMode('map')}>
      <header className={s.header}>
        <h3 className={s.title}>
          {t.components.editor2.ActionEditor.action_sequence} ({actionAtoms.length})
        </h3>
        <div className={s.toolbar}>
          {[CopilotDocV1.Type.Deploy, CopilotDocV1.Type.Skill, CopilotDocV1.Type.Retreat].map((type) => {
            const info = findActionType(type)
            return (
              <OperatorSelect
                key={type}
                showCandidates
                onSelect={(name, { role }) => addAction(type, { name, role })}
                focusAfterKeyboardSelect={type === CopilotDocV1.Type.Deploy ? focusDeployment : undefined}
              >
                <Button
                  ref={type === CopilotDocV1.Type.Deploy ? deployButton : undefined}
                  outlined
                  aria-label={info.title()}
                  icon={info.icon}
                >
                  {info.shortTitle()}
                </Button>
              </OperatorSelect>
            )
          })}
          <CreateActionMenu>
            <Button outlined icon={Plus} intent="primary">
              {t.components.editor2.ActionEditor.add_action}
            </Button>
          </CreateActionMenu>
        </div>
      </header>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={actionIds}>
          <ul className={s.sequence} ref={listRef}>
            {actionAtoms.map((actionAtom, index) => (
              <AtomRenderer
                key={actionAtom.toString()}
                atom={actionAtom}
                render={(action) => (
                  <Sortable id={action.id} key={action.id}>
                    {(attrs) => (
                      <ActionItem
                        actionAtom={actionAtom}
                        onNextDeploy={
                          index === actionAtoms.length - 1 ? () => deployButton.current?.click() : undefined
                        }
                        {...attrs}
                      />
                    )}
                  </Sortable>
                )}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  )
}
