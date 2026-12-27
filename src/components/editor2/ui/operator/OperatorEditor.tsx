import { Button } from 'components/ui/Button'
import { NonIdealState } from 'components/ui/Display'
import { Helicopter, Plus } from 'lucide-react'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDndContext, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { FC, memo, useMemo } from 'react'

import { i18n, languageAtom, useTranslation } from '../../../../i18n/i18n'
import { getLocalizedOperatorName } from '../../../../models/operator'
import { Droppable, Sortable } from '../../../dnd'
import { EditorOperator, editorAtoms, traverseOperators, useEdit } from '../../core/editor-state'
import { createGroup } from '../../core/models/group'
import { globalOperatorContainerId, useOperatorControl, useOperatorDragEnd } from '../../core/models/operator'
import { EntityIssue } from '../../core/validation'
import { AtomRenderer } from '../AtomRenderer'
import { IssuesDisplay } from '../Validator'
import { GroupItem } from './GroupItem'
import { OperatorItem } from './OperatorItem'
import { OperatorSelect } from './OperatorSelect'
import s from './OperatorEditor.module.css'

const operatorIdsAtom = selectAtom(
  editorAtoms.operators,
  (operators) => operators.map((o) => o.id),
  (a, b) => a.join() === b.join(),
)

export const OperatorEditor: FC = memo(() => {
  const operatorIds = useAtomValue(operatorIdsAtom)
  const edit = useEdit()
  const t = useTranslation()
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  )
  const [operatorAtoms, dispatchOperators] = useAtom(editorAtoms.operatorAtoms)
  const [baseGroupAtoms] = useAtom(editorAtoms.baseGroupAtoms)
  const { toggleSelectorPanel } = useAtomValue(editorAtoms.config)
  const setSelectorMode = useSetAtom(editorAtoms.selectorPanelMode)

  const handleDragEnd = useOperatorDragEnd()

  return (
    <div className={s.editor} onMouseDownCapture={() => toggleSelectorPanel && setSelectorMode('operator')}>
      <div className={s.header}>
        <CreateGroupButton />
        <CreateOperatorButton />
      </div>
      <div className={s.content}>
        <OperatorIssues />
        {operatorAtoms.length === 0 && baseGroupAtoms.length === 0 ? (
          <NonIdealState icon={Helicopter} title={t.components.editor2.OperatorEditor.no_operators} />
        ) : (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <Droppable id={globalOperatorContainerId} data={{ type: 'group' }}>
              <SortableContext items={operatorIds}>
                <ul className={s.operators}>
                  {operatorAtoms.map((operatorAtom) => (
                    <AtomRenderer
                      atom={operatorAtom}
                      key={operatorAtom.toString()}
                      render={(operator, { onChange }) => (
                        <Sortable
                          id={operator.id}
                          data={{
                            type: 'operator',
                            container: globalOperatorContainerId,
                          }}
                        >
                          {(attrs) => (
                            <OperatorItem
                              operator={operator}
                              onChange={onChange}
                              onRemove={() =>
                                edit(() => {
                                  dispatchOperators({
                                    type: 'remove',
                                    atom: operatorAtom,
                                  })
                                  return {
                                    action: 'remove-operator',
                                    desc: i18n.actions.editor2.delete_operator,
                                  }
                                })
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
            </Droppable>
            <ul className={s.groups}>
              {baseGroupAtoms.map((baseGroupAtom) => (
                <GroupItem key={baseGroupAtom.toString()} baseGroupAtom={baseGroupAtom} />
              ))}
            </ul>
            <OperatorDragOverlay />
          </DndContext>
        )}
      </div>
    </div>
  )
})
OperatorEditor.displayName = 'OperatorPanel'

const CreateOperatorButton: FC<{}> = () => {
  const { addOperatorById, addOperatorByName } = useOperatorControl()
  const t = useTranslation()
  return (
    <OperatorSelect
      pickedOperatorsAtom={editorAtoms.operators}
      onSelect={(name, { operatorId }) => {
        if (operatorId) {
          addOperatorById(operatorId)
        } else {
          addOperatorByName(name)
        }
      }}
    >
      <Button minimal intent="primary" className={s.create} icon={Plus}>
        {t.components.editor2.OperatorEditor.add_operator}
      </Button>
    </OperatorSelect>
  )
}

const CreateGroupButton: FC<{}> = () => {
  const dispatchGroups = useSetAtom(editorAtoms.groupAtoms)
  const setNewlyAddedGroupId = useSetAtom(editorAtoms.newlyAddedGroupIdAtom as any)
  const edit = useEdit()
  const t = useTranslation()
  return (
    <Button
      minimal
      intent="primary"
      className={s.create}
      icon={Plus}
      onClick={() => {
        const newGroup = createGroup()
        edit(() => {
          dispatchGroups({
            type: 'insert',
            value: newGroup,
          })
          return {
            action: 'add-group',
            desc: t.actions.editor2.add_group,
          }
        })
        setNewlyAddedGroupId(newGroup.id)
      }}
    >
      {t.components.editor2.OperatorEditor.add_group}
    </Button>
  )
}

const OperatorDragOverlay = () => {
  const activeId = useDndContext().active?.id
  const activeOperatorAtom = useMemo(
    () =>
      atom((get) => {
        if (activeId === undefined) return undefined
        return traverseOperators({ opers: get(editorAtoms.operators), groups: get(editorAtoms.groups) }, (operator) =>
          operator.id === activeId ? operator : undefined,
        )
      }),
    [activeId],
  )
  const activeOperator = useAtomValue(activeOperatorAtom)
  return <DragOverlay>{activeOperator && <OperatorItem onOverlay operator={activeOperator} />}</DragOverlay>
}

const operatorIssuesAtom = atom((get) => {
  const entityErrors = get(editorAtoms.visibleEntityErrors)
  const entityWarnings = get(editorAtoms.visibleEntityWarnings)
  const ids = new Set([...Object.keys(entityErrors ?? {}), ...Object.keys(entityWarnings ?? {})])
  if (!ids.size) return undefined

  // Index once, but keep the validation order and ignore action/group issues.
  const byId = new Map<string, EditorOperator>()
  traverseOperators({ opers: get(editorAtoms.operators), groups: get(editorAtoms.groups) }, (operator) => {
    if (ids.has(operator.id)) byId.set(operator.id, operator)
  })
  const operatorIssues: { operator: EditorOperator; errors: EntityIssue[]; warnings: EntityIssue[] }[] = []
  for (const id of ids) {
    const operator = byId.get(id)
    if (operator)
      operatorIssues.push({ operator, errors: entityErrors?.[id] ?? [], warnings: entityWarnings?.[id] ?? [] })
  }
  return operatorIssues.length ? operatorIssues : undefined
})

const OperatorIssues: FC = () => {
  const issues = useAtomValue(operatorIssuesAtom)
  const language = useAtomValue(languageAtom)
  const t = useTranslation()
  if (!issues) return null

  const getIssueMessage = (operator: EditorOperator, { fieldLabel, message }: EntityIssue) =>
    fieldLabel
      ? t.components.editor2.OperatorEditor.operator_field_error({
          name: getLocalizedOperatorName(operator.name, language),
          field: fieldLabel,
          error: message,
        })
      : t.components.editor2.OperatorEditor.operator_error({
          name: getLocalizedOperatorName(operator.name, language),
          error: message,
        })

  const errors = issues.flatMap(({ operator, errors }) => errors.map((e) => getIssueMessage(operator, e)))
  const warnings = issues.flatMap(({ operator, warnings }) => warnings.map((w) => getIssueMessage(operator, w)))

  return <IssuesDisplay className={s.issues} errors={errors} warnings={warnings} />
}
