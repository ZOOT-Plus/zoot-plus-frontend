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
import { CreateActionMenu, CreateActionMenuRef } from './CreateActionMenu'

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
  const createActionMenuRef = useRef<CreateActionMenuRef>(null)

  const handleDragEnd = useActionDragEnd()
  const addAction = useAddAction()
  const listRef = useRef<HTMLUListElement>(null)
  const deployButton = useRef<HTMLButtonElement>(null)
  const focusDeployment = () => {
    listRef.current?.lastElementChild?.querySelector<HTMLInputElement>('input[data-coordinate="x"]')?.focus()
  }

  return (
    <div
      className={clsx('px-4 grow min-h-0 pb-96', className)}
      onMouseDownCapture={() => toggleSelectorPanel && setSelectorMode('map')}
    >
      <h3 className="text-lg font-bold">
        {t.components.editor2.ActionEditor.action_sequence} ({actionAtoms.length})
      </h3>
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
      <div className="mt-6 flex flex-wrap gap-2">
        {[CopilotDocV1.Type.Deploy, CopilotDocV1.Type.Skill, CopilotDocV1.Type.Retreat].map((type) => {
          const info = findActionType(type)
          return (
            <OperatorSelect
              key={type}
              showCandidates
              className="grow [&>.bp6-popover-target]:w-full"
              onSelect={(name, { role }) => addAction(type, { name, role })}
              focusAfterKeyboardSelect={type === CopilotDocV1.Type.Deploy ? focusDeployment : undefined}
            >
              <Button
                ref={type === CopilotDocV1.Type.Deploy ? deployButton : undefined}
                outlined
                fill
                className="h-11"
                aria-label={info.title()}
                icon={info.icon}
              >
                {info.shortTitle()}
              </Button>
            </OperatorSelect>
          )
        })}
        <Button
          outlined
          icon="plus"
          intent="primary"
          className="grow h-11"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            createActionMenuRef.current?.open(e.detail ? e.clientX : rect.left, e.detail ? e.clientY : rect.bottom)
          }}
        >
          {t.components.editor2.ActionEditor.add_action}
        </Button>
      </div>
      <CreateActionMenu
        ref={createActionMenuRef}
        renderTarget={({ ref, locatorRef, onClick }) => (
          <div className="fixed top-0 right-0 bottom-0 left-0 pointer-events-none" ref={ref}>
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
            <span className="absolute" ref={locatorRef} onClick={onClick} />
          </div>
        )}
      />
    </div>
  )
}
