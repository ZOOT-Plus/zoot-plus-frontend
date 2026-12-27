import { Button, ButtonGroup } from 'components/ui/Button'
import { Callout, Card, NonIdealState } from 'components/ui/Display'
import { FormGroup, InputGroup } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { MenuItem } from 'components/ui/Menu'
import { ChevronsUpDown, Highlighter, Info, Pencil, Plus, RotateCcw, Settings, X } from 'lucide-react'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { produce } from 'immer'
import { useImmerAtom } from 'jotai-immer'
import { FC, useState } from 'react'

import { i18n, useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { Suggest } from '../../Suggest'
import { Droppable, Sortable } from '../../dnd'
import { DetailedSelect, DetailedSelectChoice } from '../../editor/DetailedSelect'
import { NumericInput2 } from '../../editor/NumericInput2'
import {
  EditorGroup,
  EditorOperator,
  editorAtoms,
  findExistingOperator,
  traverseOperators,
  useEdit,
} from '../core/editor-state'
import { createGroup, isGroupNameTaken } from '../core/models/group'
import { createOperator, globalOperatorContainerId, useOperatorDragEnd } from '../core/models/operator'
import { LegacyFormGroup } from './LegacyFormGroup'
import { LegacyOperatorName } from './LegacyOperatorName'
import { LegacyGroupCard, LegacyOperatorCard } from './LegacyPerformerCards'
import { LegacyQuickEditDrawer } from './LegacyQuickEditDrawer'
import { LegacySkillUsageSelect } from './LegacySkillUsageSelect'
import s from './LegacyEditor.module.css'

type PerformerMode = 'operator' | 'group'
type GroupMembership = { id?: string; name: string }

export const LegacyPerformerEditor: FC = () => {
  const t = useTranslation()
  const [operation, setOperation] = useImmerAtom(editorAtoms.operation)
  const edit = useEdit()
  const [mode, setMode] = useState<PerformerMode>('operator')
  const [editingOperatorId, setEditingOperatorId] = useState<string>()
  const [editingGroupId, setEditingGroupId] = useState<string>()
  const [identity, setIdentity] = useState<CopilotDocV1.OperatorIdentity>({ name: '' })
  const [groupName, setGroupName] = useState('')
  const [groupMembership, setGroupMembership] = useState<GroupMembership | null>(null)
  const [skill, setSkill] = useState(0)
  const [skillUsage, setSkillUsage] = useState<CopilotDocV1.SkillUsageType>(CopilotDocV1.SkillUsageType.None)
  const [skillTimes, setSkillTimes] = useState<number | undefined>(1)
  const [error, setError] = useState('')
  const [draggingOperator, setDraggingOperator] = useState<EditorOperator>()
  const [draggingGroup, setDraggingGroup] = useState<EditorGroup>()
  const { groups, actions } = operation
  const operatorIds = operation.opers.map(({ id }) => id)
  const groupIds = groups.map(({ id }) => id)
  const membershipLabel = ({ id, name }: GroupMembership) => {
    const index = groupIds.indexOf(id ?? '')
    return index !== -1 && groups.some((group) => group.id !== id && group.name === name)
      ? `#${index + 1}: ${name}`
      : name
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )
  const moveOperator = useOperatorDragEnd()
  const knownOperatorNames = new Set([
    ...operation.opers.map(({ name }) => name),
    ...groups.map(({ name }) => name),
    ...groups.flatMap((group) => group.opers.map(({ name }) => name)),
  ])
  const additionalOperatorNames = [
    ...new Set(actions.flatMap((action) => ('name' in action && action.name ? [action.name] : []))),
  ].filter((name) => !knownOperatorNames.has(name))
  const skillItems: DetailedSelectChoice[] = [0, 1, 2, 3].map((value) => ({
    type: 'choice',
    icon: Settings,
    title: t.components.editor.operator.EditorOperatorSkill.skill_number({ count: value }),
    value,
  }))

  const resetForm = () => {
    setEditingOperatorId(undefined)
    setEditingGroupId(undefined)
    setIdentity({ name: '' })
    setGroupName('')
    setGroupMembership(null)
    setSkill(0)
    setSkillUsage(CopilotDocV1.SkillUsageType.None)
    setSkillTimes(1)
    setError('')
  }

  const editOperator = (operator: EditorOperator, group: EditorGroup | null = null) => {
    setMode('operator')
    setEditingOperatorId(operator.id)
    setEditingGroupId(undefined)
    setIdentity({ name: operator.name, role: operator.role })
    setGroupMembership(group)
    setSkill(operator.skill ?? 0)
    setSkillUsage(operator.skillUsage ?? CopilotDocV1.SkillUsageType.None)
    setSkillTimes(operator.skillTimes ?? 1)
    setError('')
  }

  const editGroup = (group: EditorGroup) => {
    setMode('group')
    setEditingGroupId(group.id)
    setEditingOperatorId(undefined)
    setGroupName(group.name)
    setError('')
  }

  const submitOperator = () => {
    const values = {
      name: identity.name.trim(),
      role: identity.role,
      skill,
      skillUsage,
      skillTimes: skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes ? skillTimes : undefined,
    }
    if (!values.name) {
      setError(t.components.editor.operator.EditorPerformerOperator.operator_name)
      return
    }

    edit((get, set, skip) => {
      const current = get(editorAtoms.operation)
      const type = get(editorAtoms.metadata).type
      const next = produce(current, (draft) => {
        const isEditing = (operator: EditorOperator) => operator.id === editingOperatorId
        const source = editingOperatorId
          ? [draft, ...draft.groups].find(({ opers }) => opers.some(isEditing))
          : undefined
        if (editingOperatorId && !source)
          return setError(t.components.editor.operator.EditorPerformer.update_operator_not_found)

        let target = draft.opers
        if (groupMembership?.id) {
          const group = draft.groups.find(({ id }) => id === groupMembership.id)
          if (!group) return setError(t.components.editor.operator.EditorPerformer.update_group_not_found)
          target = group.opers
        } else if (groupMembership) {
          const name = groupMembership.name.trim()
          if (!name) return setError(t.components.editor.operator.EditorPerformerGroup.name_required)
          const opers = draft.opers.filter((operator) => !isEditing(operator))
          if (isGroupNameTaken({ groups: draft.groups, opers }, type, name)) {
            return setError(t.components.editor2.validation.formation_name_taken({ name }))
          }
          const group = createGroup({ name })
          draft.groups.push(group)
          target = group.opers
        }

        if (findExistingOperator({ opers: target.filter((operator) => !isEditing(operator)) }, values)) {
          return setError(t.components.editor.operator.EditorPerformer.operator_already_exists)
        }
        if (!source) {
          target.push(createOperator(values))
          return
        }
        const index = source.opers.findIndex(isEditing)
        const updated = { ...source.opers[index], ...values }
        if (source.opers === target) {
          target[index] = updated
        } else {
          source.opers.splice(index, 1)
          target.push(updated)
        }
      })
      if (next === current) return skip
      set(editorAtoms.operation, next)
      resetForm()
      return {
        action: editingOperatorId ? 'update-operator' : 'add-operator',
        desc: editingOperatorId ? i18n.actions.editor2.update_operator : i18n.actions.editor2.add_operator,
      }
    })
  }

  const submitGroup = () => {
    const name = groupName.trim()
    if (!name) {
      setError(t.components.editor.operator.EditorPerformerGroup.name_required)
      return
    }
    edit((get, _, skip) => {
      const current = get(editorAtoms.operation)
      const index = current.groups.findIndex((group) => group.id === editingGroupId)
      if (editingGroupId && index === -1) {
        setError(t.components.editor.operator.EditorPerformer.update_group_not_found)
        return skip
      }
      if (isGroupNameTaken(current, get(editorAtoms.metadata).type, name, editingGroupId)) {
        setError(t.components.editor2.validation.formation_name_taken({ name }))
        return skip
      }
      setOperation((draft) => {
        if (editingGroupId) draft.groups[index].name = name
        else draft.groups.push(createGroup({ name }))
      })
      resetForm()
      return {
        action: editingGroupId ? 'update-group' : 'add-group',
        desc: editingGroupId ? i18n.actions.editor2.update_group : i18n.actions.editor2.add_group,
      }
    })
  }

  const clearDragPreview = () => {
    setDraggingOperator(undefined)
    setDraggingGroup(undefined)
  }

  const handleDragStart = ({ active }: DragStartEvent) => {
    if (active.data.current?.type === 'group') {
      setDraggingGroup(groups.find((group) => group.id === active.id))
      setDraggingOperator(undefined)
      return
    }
    setDraggingOperator(traverseOperators(operation, (operator) => (operator.id === active.id ? operator : undefined)))
    setDraggingGroup(undefined)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    if (event.active.data.current?.type === 'group' && event.over?.data.current?.type === 'group') {
      const from = groups.findIndex((group) => group.id === event.active.id)
      const to = groups.findIndex((group) => group.id === event.over?.id)
      if (from !== -1 && to !== -1 && from !== to) {
        edit(() => {
          setOperation((draft) => {
            draft.groups = arrayMove(draft.groups, from, to)
          })
          return { action: 'move-group', desc: i18n.actions.editor2.move_group }
        })
      }
      clearDragPreview()
      return
    }
    moveOperator(event)
    clearDragPreview()
  }

  const removeOperator = (id: string) => {
    edit(() => {
      setOperation((draft) => {
        draft.opers = draft.opers.filter((operator) => operator.id !== id)
        for (const group of draft.groups) group.opers = group.opers.filter((operator) => operator.id !== id)
      })
      return { action: 'remove-operator', desc: i18n.actions.editor2.delete_operator }
    })
    if (editingOperatorId === id) resetForm()
  }

  const removeGroup = (id: string) => {
    edit(() => {
      setOperation((draft) => {
        draft.groups = draft.groups.filter((group) => group.id !== id)
      })
      return { action: 'remove-group', desc: i18n.actions.editor2.delete_group }
    })
    if (editingGroupId === id) resetForm()
  }

  return (
    <>
      <section className={s.performers}>
        <h3 className={s.heading}>{t.components.editor.OperationEditor.operators_and_groups}</h3>
      </section>
      <div className={s.performerColumns}>
        <div className={s.performerForm}>
          <LegacyQuickEditDrawer />
          <Card className={s.performerCard}>
            <div className={s.formHeader}>
              <ButtonGroup>
                <Button
                  active={mode === 'operator'}
                  onClick={() => {
                    setMode('operator')
                    resetForm()
                  }}
                >
                  {t.components.editor.operator.EditorPerformerAdd.operator}
                </Button>
                <Button
                  active={mode === 'group'}
                  onClick={() => {
                    setMode('group')
                    resetForm()
                  }}
                >
                  {t.components.editor.operator.EditorPerformerAdd.operator_group}
                </Button>
              </ButtonGroup>
              <div className={s.spacer} />
              {(editingOperatorId || editingGroupId) && (
                <Button minimal icon={RotateCcw} intent="danger" onClick={resetForm}>
                  {t.components.editor.EditorResetButton.reset}
                </Button>
              )}
            </div>
            {mode === 'operator' ? (
              <>
                <LegacyFormGroup
                  label={t.components.editor.operator.EditorPerformerOperator.operator_name}
                  description={t.components.editor.operator.EditorPerformerOperator.operator_description}
                  helperText={t.components.editor.operator.EditorPerformerOperator.search_hint}
                >
                  <LegacyOperatorName value={identity} onChange={setIdentity} />
                </LegacyFormGroup>
                <LegacyFormGroup
                  label={t.components.editor.operator.EditorPerformerOperator.group_membership}
                  description={t.components.editor.operator.EditorPerformerOperator.group_membership_description}
                >
                  <Suggest<GroupMembership>
                    items={groups}
                    itemListPredicate={(query) =>
                      query ? groups.filter((group) => group.name.includes(query)) : groups
                    }
                    onReset={() => setGroupMembership(null)}
                    itemRenderer={(group, { handleClick, handleFocus, modifiers }) => (
                      <MenuItem
                        key={group.id}
                        text={membershipLabel(group)}
                        onClick={handleClick}
                        onFocus={handleFocus}
                        active={modifiers.active}
                        disabled={modifiers.disabled}
                      />
                    )}
                    onItemSelect={setGroupMembership}
                    selectedItem={groups.find((group) => group.id === groupMembership?.id) ?? groupMembership}
                    inputValueRenderer={membershipLabel}
                    createNewItemFromQuery={(query) => ({ name: query })}
                    createNewItemRenderer={(query, active, handleClick) => (
                      <MenuItem
                        key="create-new-group"
                        text={t.components.editor.operator.EditorOperatorGroupSelect.create_new_group({ query })}
                        icon={Highlighter}
                        onClick={handleClick}
                        active={active}
                      />
                    )}
                    noResults={
                      <MenuItem
                        disabled
                        text={t.components.editor.operator.EditorOperatorGroupSelect.no_matching_groups}
                      />
                    }
                    inputProps={{
                      large: true,
                      placeholder: t.components.editor.operator.EditorOperatorGroupSelect.group_name,
                    }}
                  />
                </LegacyFormGroup>
                <div className={s.fields}>
                  <FormGroup label={t.components.editor.operator.EditorPerformerOperator.skill}>
                    <DetailedSelect
                      items={skillItems}
                      value={skill}
                      onItemSelect={(item) => setSkill(Number(item.value))}
                    >
                      <Button
                        icon={Settings}
                        text={t.components.editor.operator.EditorOperatorSkill.skill_number({ count: skill })}
                        rightIcon={ChevronsUpDown}
                      />
                    </DetailedSelect>
                  </FormGroup>
                  <FormGroup label={t.components.editor.operator.EditorPerformerOperator.skill_usage}>
                    <LegacySkillUsageSelect value={skillUsage} onChange={setSkillUsage} />
                  </FormGroup>
                  {skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes && (
                    <FormGroup label={t.components.editor.operator.EditorPerformerOperator.skill_usage_count}>
                      <NumericInput2
                        intOnly
                        min={1}
                        placeholder="1"
                        value={skillTimes ?? ''}
                        onValueChange={(value) => setSkillTimes(Number.isFinite(value) ? value : undefined)}
                      />
                    </FormGroup>
                  )}
                </div>
                <div className={s.performerButtons}>
                  <Button intent="primary" icon={editingOperatorId ? Pencil : Plus} onClick={submitOperator}>
                    {editingOperatorId
                      ? t.components.editor.operator.EditorPerformerOperator.save
                      : t.components.editor.operator.EditorPerformerOperator.add}
                  </Button>
                  {editingOperatorId && (
                    <Button icon={X} onClick={resetForm}>
                      {t.components.editor.operator.EditorPerformerOperator.cancel_edit}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <Callout className={s.notice}>
                  <div className={s.noticeTitle}>{t.components.editor.operator.EditorPerformerGroup.what_is_group}</div>
                  <div>{t.components.editor.operator.EditorPerformerGroup.group_explanation}</div>
                </Callout>
                <LegacyFormGroup
                  label={t.components.editor.operator.EditorPerformerGroup.group_name}
                  description={t.components.editor.operator.EditorPerformerGroup.name_description}
                >
                  <InputGroup
                    large
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder={t.components.editor.operator.EditorPerformerGroup.name_placeholder}
                  />
                </LegacyFormGroup>
                <div className={s.performerButtons}>
                  <Button intent="primary" icon={editingGroupId ? Pencil : Plus} onClick={submitGroup}>
                    {editingGroupId
                      ? t.components.editor.operator.EditorPerformerGroup.save
                      : t.components.editor.operator.EditorPerformerGroup.add}
                  </Button>
                  {editingGroupId && (
                    <Button icon={X} onClick={resetForm}>
                      {t.components.editor.operator.EditorPerformerGroup.cancel_edit}
                    </Button>
                  )}
                </div>
              </>
            )}
            {error && (
              <Callout intent="danger" className={s.notice}>
                {error}
              </Callout>
            )}
          </Card>
        </div>
        <div className={s.roster}>
          {additionalOperatorNames.length > 0 && (
            <Callout className={s.ungrouped} icon={null} intent="primary">
              <Icon icon={Info} className={s.infoIcon} />
              {t.components.editor.operator.EditorPerformer.ungrouped_operators}: {additionalOperatorNames.join(', ')}
            </Callout>
          )}
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={clearDragPreview}
          >
            <Droppable id={globalOperatorContainerId} data={{ type: 'group' }}>
              <SectionTitle title={t.components.editor.operator.EditorPerformer.operators} />
              {operation.opers.length === 0 ? (
                <NonIdealState title={t.components.editor.operator.EditorPerformer.no_operators} />
              ) : (
                <SortableContext items={operatorIds} strategy={verticalListSortingStrategy}>
                  <ul className={s.cards}>
                    {operation.opers.map((operator) => (
                      <Sortable className={s.operator} key={operator.id} id={operator.id} data={{ type: 'operator' }}>
                        {(attrs) => (
                          <LegacyOperatorCard
                            operator={operator}
                            editing={editingOperatorId === operator.id}
                            onEdit={() => editOperator(operator)}
                            onRemove={() => removeOperator(operator.id)}
                            {...attrs}
                          />
                        )}
                      </Sortable>
                    ))}
                  </ul>
                </SortableContext>
              )}
            </Droppable>
            <SectionTitle
              className={s.groupsHeading}
              title={t.components.editor.operator.EditorPerformer.operator_groups}
            />
            {groups.length === 0 ? (
              <div className={s.emptyGroups}>
                <NonIdealState title={t.components.editor.operator.EditorPerformer.no_operator_groups} />
              </div>
            ) : (
              <SortableContext items={groupIds} strategy={verticalListSortingStrategy}>
                <ul className={s.cards}>
                  {groups.map((group) => (
                    <Sortable className={s.group} key={group.id} id={group.id} data={{ type: 'group' }}>
                      {(attrs) => (
                        <LegacyGroupCard
                          group={group}
                          editing={editingGroupId === group.id}
                          editingOperatorId={editingOperatorId}
                          onEdit={() => editGroup(group)}
                          onRemove={() => removeGroup(group.id)}
                          onOperatorEdit={(operator) => editOperator(operator, group)}
                          onOperatorRemove={(operator) => removeOperator(operator.id)}
                          {...attrs}
                        />
                      )}
                    </Sortable>
                  ))}
                </ul>
              </SortableContext>
            )}
            <DragOverlay>
              {draggingOperator && <LegacyOperatorCard operator={draggingOperator} />}
              {draggingGroup && <LegacyGroupCard group={draggingGroup} />}
            </DragOverlay>
          </DndContext>
        </div>
      </div>
    </>
  )
}

const SectionTitle: FC<{ title: string; className?: string }> = ({ title, className }) => (
  <h3 className={`${className || ''} ${s.sectionTitle}`}>{title}</h3>
)
