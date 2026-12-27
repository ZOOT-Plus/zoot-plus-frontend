import { Icon as ActionIcon } from 'components/ui/Icon'
import { Button } from '@blueprintjs/core'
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
    <div
      className={clsx('px-4 grow min-h-0 pb-4', className)}
      onMouseDownCapture={() => toggleSelectorPanel && setSelectorMode('map')}
    >
      <header className="sticky top-14 z-10 flex flex-wrap items-center gap-2 bg-zinc-50 py-2 md:top-0 dark:bg-[#2f343c] [.high-contrast-theme_&]:!bg-[#18181c]">
        <h3 className="text-lg font-bold">
          {t.components.editor2.ActionEditor.action_sequence} ({actionAtoms.length})
        </h3>
        <div className="ml-auto flex flex-wrap justify-end gap-1 [&_.bp6-button]:!px-2 max-lg:[&_.bp6-icon]:hidden">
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
                  icon={<ActionIcon icon={info.icon} />}
                >
                  {info.shortTitle()}
                </Button>
              </OperatorSelect>
            )
          })}
          <CreateActionMenu>
            <Button outlined icon="plus" intent="primary">
              {t.components.editor2.ActionEditor.add_action}
            </Button>
          </CreateActionMenu>
        </div>
      </header>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={actionIds}>
          <ul className="flex flex-col" ref={listRef}>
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
