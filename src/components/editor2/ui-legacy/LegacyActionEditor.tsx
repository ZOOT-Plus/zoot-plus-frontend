import { Button, Callout, Card, Checkbox, FormGroup, Icon, NonIdealState, TextArea, Tooltip } from '@blueprintjs/core'
import { DndContext, DragOverlay, DragStartEvent, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { groupBy, uniqueId } from 'lodash-es'
import { useAtomValue, useSetAtom } from 'jotai'
import { FC, ReactNode, useEffect, useState } from 'react'

import { i18n, useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { actionDocColors, operatorDirections } from '../../../models/operator'
import { ACTION_TYPES, findActionType } from '../../../models/types'
import { useMessage } from '../../../utils/messenger'
import { Sortable } from '../../dnd'
import { DetailedSelect, DetailedSelectChoice, DetailedSelectItem } from '../../editor/DetailedSelect'
import { MAP_ORIGIN, TileClickMessage } from '../../editor/floatingMap/connection'
import { useFloatingMap } from '../../editor/floatingMap/FloatingMapContext'
import { NumericInput2, NumericInput2Props } from '../../editor/NumericInput2'
import { EditorAction, editorAtoms, useEdit } from '../core/editor-state'
import { createAction, updateCoordinate, useActionDragEnd } from '../core/models/action'
import { LegacyActionItem } from './LegacyActionItem'
import { LegacyFormGroup } from './LegacyFormGroup'
import { LegacyOperatorName } from './LegacyOperatorName'
import { LegacySkillUsageSelect } from './LegacySkillUsageSelect'

type ActionType = CopilotDocV1.Type
type TupleField = 'location' | 'distance' | 'rect' | 'begin' | 'end'

const delayInputProps = { intOnly: true, min: 0, stepSize: 100, minorStepSize: 10, majorStepSize: 1000 }

const createLegacyAction = (type: ActionType): EditorAction => {
  const action = createAction({ type })
  if (action.type === CopilotDocV1.Type.Deploy) action.direction = CopilotDocV1.Direction.None
  if (action.type === CopilotDocV1.Type.MoveCamera) action.distance = [4.5, 0]
  if (action.type === CopilotDocV1.Type.Swipe) {
    action.begin = [100, 100, 50, 50]
    action.end = [400, 400, 50, 50]
  }
  return action
}

const actionTypeItems: DetailedSelectItem[] = Object.values(
  groupBy(ACTION_TYPES, (item) => item.group.toString()),
).flatMap((items) => [{ type: 'header' as const, key: items[0].group(), header: items[0].group }, ...items])

const getActionValue = (action: EditorAction, key: string) => (action as unknown as Record<string, unknown>)[key]

const getStringActionValue = (action: EditorAction, key: string, fallback = '') => {
  const value = getActionValue(action, key)
  return typeof value === 'string' ? value : fallback
}

export const LegacyActionEditor: FC = () => {
  const t = useTranslation()
  const actions = useAtomValue(editorAtoms.actions)
  const operators = useAtomValue(editorAtoms.operators)
  const operatorGroups = useAtomValue(editorAtoms.groups)
  const setActiveActionId = useSetAtom(editorAtoms.activeActionIdAtom)
  const [editingAction, setEditingAction] = useState<EditorAction>()
  const [draft, setDraft] = useState<EditorAction>(() => createLegacyAction(CopilotDocV1.Type.Deploy))
  const [draggingAction, setDraggingAction] = useState<EditorAction>()
  const [rearDelay, setRearDelay] = useState<number>()
  const [pendingDelay, setPendingDelay] = useState<{ action: EditorAction; value?: number }>()
  const edit = useEdit()
  const { setActiveTiles } = useFloatingMap()
  const handleDragEnd = useActionDragEnd()
  const handleDragStart = ({ active }: DragStartEvent) => {
    setDraggingAction(actions.find((action) => action.id === active.id))
  }
  const finishDragging = () => setDraggingAction(undefined)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )
  const setField = (key: string, value: unknown) => {
    setDraft((previous) => ({ ...previous, [key]: value }) as EditorAction)
  }

  const startNew = (type: ActionType = CopilotDocV1.Type.Deploy) => {
    setEditingAction(undefined)
    setDraft(createLegacyAction(type))
    setRearDelay(undefined)
  }

  // 撤销可能恢复同 ID 的旧版本；排序则保留原动作引用，不应丢掉正在编辑的内容。
  if (editingAction && !actions.includes(editingAction)) startNew()

  useEffect(() => {
    setActiveActionId(editingAction?.id)
  }, [editingAction, setActiveActionId])

  const getRearDelay = (index: number) => {
    if (actions[index + 1]) return actions[index + 1].intermediatePreDelay
    return pendingDelay?.action === actions[index] ? pendingDelay.value : undefined
  }

  const editAction = (action: EditorAction, index: number) => {
    setEditingAction(action)
    setDraft(action)
    setRearDelay(getRearDelay(index))
  }

  const saveAction = () => {
    const action = { ...draft }
    if ('name' in action) {
      action.name = action.name?.trim() || undefined
      if (!action.name) delete action.role
    }
    if (action.doc) action.docColor ??= 'Gray'
    else delete action.docColor

    edit((get, set, skip) => {
      const current = get(editorAtoms.actions)
      const index = editingAction ? current.indexOf(editingAction) : current.length
      if (index === -1) return skip

      if (!editingAction && pendingDelay && pendingDelay.action === current.at(-1)) {
        action.intermediatePreDelay = pendingDelay.value
      }
      const next = [...current]
      next[index] = action
      const following = next[index + 1]
      if (!following) {
        setPendingDelay({ action, value: rearDelay })
      } else if (following.intermediatePreDelay !== rearDelay) {
        next[index + 1] = { ...following, intermediatePreDelay: rearDelay }
      }
      set(editorAtoms.actions, next)
      return {
        action: editingAction ? 'update-action' : 'add-action',
        desc: findActionType(action.type).title(),
      }
    })
    startNew(action.type)
  }

  const deleteAction = (action: EditorAction) => {
    edit((get, set, skip) => {
      const current = get(editorAtoms.actions)
      const index = current.indexOf(action)
      if (index === -1) return skip
      if (index === current.length - 1) {
        setPendingDelay(index ? { action: current[index - 1], value: action.intermediatePreDelay } : undefined)
      }
      set(
        editorAtoms.actions,
        current.filter((item) => item !== action),
      )
      return { action: 'remove-action', desc: i18n.actions.editor2.delete_action }
    })
  }

  const duplicateAction = (action: EditorAction) => {
    edit((get, set, skip) => {
      const current = get(editorAtoms.actions)
      const index = current.indexOf(action)
      if (index === -1) return skip
      const next = [...current]
      next.splice(index + 1, 0, { ...action, id: uniqueId() })
      set(editorAtoms.actions, next)
      return { action: 'duplicate-action', desc: i18n.actions.editor2.duplicate_action }
    })
  }

  const isType = (...types: ActionType[]) => types.includes(draft.type)
  const extraSwipeItems: DetailedSelectChoice[] = [
    {
      type: 'choice',
      value: 0,
      icon: 'disable',
      title: t.components.editor.action.EditorActionSwipeParams.extra_swipe_disabled,
    },
    { type: 'choice', value: 1, icon: 'arrow-up', title: t.models.operator.direction.up },
    { type: 'choice', value: 2, icon: 'arrow-down', title: t.models.operator.direction.down },
    { type: 'choice', value: 3, icon: 'arrow-left', title: t.models.operator.direction.left },
    { type: 'choice', value: 4, icon: 'arrow-right', title: t.models.operator.direction.right },
  ]
  const directionItems: DetailedSelectChoice[] = operatorDirections.flatMap((direction) =>
    direction.value === null
      ? []
      : [
          {
            type: 'choice' as const,
            value: direction.value,
            icon: direction.icon,
            title: direction.title,
            description: t.components.editor.action.EditorActionOperatorDirection.direction_description,
          },
        ],
  )
  const selectedDirection = directionItems.find((item) => item.value === getActionValue(draft, 'direction'))
  const docColorItems: DetailedSelectChoice[] = actionDocColors.map((color) => ({
    type: 'choice',
    value: color.value,
    title: () => (
      <span>
        <Icon icon="full-circle" color={color.value} className="mr-2" />
        <span style={{ color: color.value }}>{color.title()}</span>
      </span>
    ),
  }))
  const needsOperator = isType(
    CopilotDocV1.Type.Deploy,
    CopilotDocV1.Type.Skill,
    CopilotDocV1.Type.Retreat,
    CopilotDocV1.Type.SkillUsage,
    CopilotDocV1.Type.BulletTime,
    CopilotDocV1.Type.SetUnitLocation,
  )
  const needsLocation = isType(
    CopilotDocV1.Type.Deploy,
    CopilotDocV1.Type.Skill,
    CopilotDocV1.Type.Retreat,
    CopilotDocV1.Type.BulletTime,
    CopilotDocV1.Type.SetUnitLocation,
    CopilotDocV1.Type.Click,
  )

  useEffect(() => {
    const [x, y] = (getActionValue(draft, 'location') as [number | undefined, number | undefined] | undefined) ?? []
    if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
      setActiveTiles([{ x, y }])
    } else {
      setActiveTiles([])
    }
  }, [draft, setActiveTiles])

  useEffect(() => () => setActiveTiles([]), [setActiveTiles])

  useMessage<TileClickMessage>(MAP_ORIGIN, 'tileClick', ({ message }) => {
    if (!needsLocation) return
    const location = message.data.maaLocation
    setDraft(
      (previous) =>
        ({
          ...previous,
          location,
          ...(previous.type === CopilotDocV1.Type.Click ? { rect: undefined } : {}),
        }) as EditorAction,
    )
  })

  return (
    <section className="px-8 pb-8">
      <h3 className="mb-2 text-lg font-bold">
        {t.components.editor.OperationEditor.action_sequence} ({actions.length})
      </h3>
      <div className="flex flex-wrap md:flex-nowrap min-h-[calc(100vh-6rem)]">
        <div className="w-full md:w-1/2 md:mr-8">
          <Card className="mb-2 pb-8 pt-4 overflow-auto">
            <div className="flex items-center mb-4">
              <h4 className="font-bold">
                {editingAction
                  ? t.components.editor.action.EditorActionAdd.edit
                  : t.components.editor.action.EditorActionAdd.add}
                {t.components.editor.action.EditorActionAdd.action}
              </h4>
              <div className="flex-1" />
              <Button
                minimal
                icon="reset"
                title={t.components.editor.action.EditorActionAdd.current_action}
                onClick={() => startNew(draft.type)}
              />
            </div>
            <FormGroup label={t.components.editor.action.EditorActionAdd.action_type} labelInfo="*">
              <DetailedSelect
                items={actionTypeItems}
                value={draft.type}
                onItemSelect={(item) => {
                  if (item.value === draft.type) return
                  const next = createLegacyAction(item.value as ActionType)
                  setDraft((previous) => ({
                    ...next,
                    id: previous.id,
                    doc: previous.doc,
                    docColor: previous.docColor,
                    costs: previous.costs,
                    costChanges: previous.costChanges,
                    kills: previous.kills,
                    cooling: previous.cooling,
                    intermediatePreDelay: previous.intermediatePreDelay,
                    intermediatePostDelay: previous.intermediatePostDelay,
                  }))
                }}
              >
                <Button
                  large
                  icon={findActionType(draft.type).icon}
                  text={findActionType(draft.type).title()}
                  rightIcon="double-caret-vertical"
                />
              </DetailedSelect>
            </FormGroup>
            {needsOperator && (
              <LegacyFormGroup
                label={t.components.editor.action.EditorActionAdd.operator_group_name}
                description={t.components.editor.action.EditorActionAdd.select_operator_description}
                helperText={
                  <>
                    <p>{t.components.editor.action.EditorActionAdd.search_operator_hint}</p>
                    <p>{t.components.editor.action.EditorActionAdd.reference_group_hint}</p>
                  </>
                }
                labelInfo={
                  draft.type === CopilotDocV1.Type.Deploy || draft.type === CopilotDocV1.Type.SetUnitLocation
                    ? '*'
                    : undefined
                }
              >
                <LegacyOperatorName
                  value={'name' in draft && draft.name ? { name: draft.name, role: draft.role } : { name: '' }}
                  onChange={({ name, role }) =>
                    setDraft((previous) => ({ ...previous, name: name || undefined, role }))
                  }
                  groups={operatorGroups}
                  operators={operators}
                />
              </LegacyFormGroup>
            )}
            {draft.type === CopilotDocV1.Type.Click && (
              <Callout className="mb-2">{t.components.editor.action.EditorActionAdd.click_hint}</Callout>
            )}
            {draft.type === CopilotDocV1.Type.SetUnitLocation && (
              <Callout className="mb-2">{t.components.editor.action.EditorActionAdd.set_unit_location_hint}</Callout>
            )}
            {draft.type === CopilotDocV1.Type.Swipe && (
              <Callout className="mb-2">{t.components.editor.action.EditorActionAdd.swipe_hint}</Callout>
            )}
            {needsLocation && (
              <TupleFields
                action={draft}
                field="location"
                length={2}
                label={t.components.editor.action.EditorActionOperatorLocation.operator_location}
                description={t.components.editor.action.EditorActionOperatorLocation.map_location_description}
                helperText={t.components.editor.action.EditorActionOperatorLocation.click_on_map}
                onChange={setField}
              />
            )}
            {draft.type === CopilotDocV1.Type.Click && (
              <TupleFields
                action={draft}
                field="rect"
                length={4}
                label={t.components.editor.action.EditorActionAdd.pixel_rect}
                onChange={setField}
              />
            )}
            {draft.type === CopilotDocV1.Type.Swipe && (
              <>
                <TupleFields
                  action={draft}
                  field="begin"
                  length={4}
                  label={t.components.editor.action.EditorActionAdd.swipe_begin}
                  onChange={setField}
                />
                <TupleFields
                  action={draft}
                  field="end"
                  length={4}
                  label={t.components.editor.action.EditorActionAdd.swipe_end}
                  onChange={setField}
                />
                <div className="flex flex-wrap gap-2">
                  <NumberField
                    label={t.components.editor.action.EditorActionSwipeParams.duration}
                    value={getActionValue(draft, 'duration')}
                    onChange={(value) => setField('duration', value)}
                    {...delayInputProps}
                  />
                  <FormGroup label={t.components.editor.action.EditorActionSwipeParams.extra_swipe}>
                    <DetailedSelect
                      items={extraSwipeItems}
                      value={Number(getActionValue(draft, 'extraSwipe') ?? 0)}
                      onItemSelect={(item) => setField('extraSwipe', item.value === 0 ? undefined : item.value)}
                    >
                      <Button
                        text={
                          (extraSwipeItems.find(
                            (item) => item.value === Number(getActionValue(draft, 'extraSwipe') ?? 0),
                          )?.title as string) || t.components.editor.action.EditorActionSwipeParams.extra_swipe_disabled
                        }
                        rightIcon="double-caret-vertical"
                      />
                    </DetailedSelect>
                  </FormGroup>
                  <NumberField
                    label={t.components.editor.action.EditorActionSwipeParams.slope_in}
                    value={getActionValue(draft, 'slopeIn')}
                    onChange={(value) => setField('slopeIn', value)}
                    intOnly
                    min={0}
                    placeholder="10"
                  />
                  <NumberField
                    label={t.components.editor.action.EditorActionSwipeParams.slope_out}
                    value={getActionValue(draft, 'slopeOut')}
                    onChange={(value) => setField('slopeOut', value)}
                    intOnly
                    min={0}
                    placeholder="10"
                  />
                </div>
                <div className="flex flex-wrap gap-4">
                  <Checkbox
                    label={t.components.editor.action.EditorActionSwipeParams.with_pause}
                    checked={!!getActionValue(draft, 'withPause')}
                    onChange={(event) => setField('withPause', event.currentTarget.checked || undefined)}
                  />
                  <Checkbox
                    labelElement={
                      <span>
                        {t.components.editor.action.EditorActionSwipeParams.high_resolution_swipe_fix}
                        <Tooltip
                          className="!inline-block !mt-0"
                          interactionKind="hover"
                          content={t.components.editor.action.EditorActionSwipeParams.high_resolution_swipe_fix_tip}
                        >
                          <Icon className="ml-1 text-slate-600 dark:text-slate-100" icon="help" />
                        </Tooltip>
                      </span>
                    }
                    checked={!!getActionValue(draft, 'highResolutionSwipeFix')}
                    onChange={(event) => setField('highResolutionSwipeFix', event.currentTarget.checked || undefined)}
                  />
                </div>
              </>
            )}
            {draft.type === CopilotDocV1.Type.MoveCamera && (
              <>
                <Callout>{t.components.editor.action.EditorActionAdd.camera_movement_hint}</Callout>
                <TupleFields
                  action={draft}
                  field="distance"
                  length={2}
                  label={t.components.editor.action.EditorActionDistance.movement_distance}
                  onChange={setField}
                />
                <Checkbox
                  checked={!!getActionValue(draft, 'keepKills')}
                  label={t.components.editor.action.EditorActionAdd.keep_kills}
                  onChange={(event) => setField('keepKills', event.currentTarget.checked || undefined)}
                />
              </>
            )}
            {draft.type === CopilotDocV1.Type.Deploy && (
              <LegacyFormGroup
                label={t.components.editor.action.EditorActionOperatorDirection.operator_direction}
                description={t.components.editor.action.EditorActionOperatorDirection.direction_description}
              >
                <DetailedSelect
                  items={directionItems}
                  value={
                    (getActionValue(draft, 'direction') as CopilotDocV1.Direction | undefined) ??
                    CopilotDocV1.Direction.None
                  }
                  onItemSelect={(item) => setField('direction', item.value as CopilotDocV1.Direction)}
                >
                  <Button
                    icon={selectedDirection?.icon}
                    text={
                      selectedDirection
                        ? typeof selectedDirection.title === 'function'
                          ? selectedDirection.title()
                          : selectedDirection.title
                        : t.models.operator.direction.none
                    }
                    rightIcon="double-caret-vertical"
                  />
                </DetailedSelect>
              </LegacyFormGroup>
            )}
            {draft.type === CopilotDocV1.Type.SkillUsage && (
              <>
                <FormGroup label={t.components.editor.action.EditorActionAdd.skill_usage}>
                  <LegacySkillUsageSelect
                    value={Number(getActionValue(draft, 'skillUsage') ?? 0) as CopilotDocV1.SkillUsageType}
                    onChange={(value) => setField('skillUsage', value)}
                  />
                </FormGroup>
                {Number(getActionValue(draft, 'skillUsage')) === CopilotDocV1.SkillUsageType.ReadyToUseTimes && (
                  <NumberField
                    label={t.components.editor.action.EditorActionAdd.skill_usage_count}
                    value={getActionValue(draft, 'skillTimes')}
                    onChange={(value) => setField('skillTimes', value)}
                  />
                )}
              </>
            )}
            <div className="h-px w-full bg-gray-200 mt-4 mb-6" />
            <h5 className="mb-2 font-bold">{t.components.editor.action.EditorActionAdd.execution_conditions}</h5>
            <div className="flex flex-wrap gap-2">
              <NumberField
                label={t.components.editor.action.EditorActionExecPredicate.cost_condition}
                description={t.components.editor.action.EditorActionExecPredicate.cost_condition_description}
                value={getActionValue(draft, 'costs')}
                onChange={(value) => setField('costs', value)}
                intOnly
                min={0}
                placeholder={t.components.editor.action.EditorActionExecPredicate.dp_cost}
              />
              <NumberField
                label={t.components.editor.action.EditorActionExecPredicate.cost_change_condition}
                description={t.components.editor.action.EditorActionExecPredicate.cost_change_description}
                value={getActionValue(draft, 'costChanges')}
                onChange={(value) => setField('costChanges', value)}
                intOnly
                placeholder={t.components.editor.action.EditorActionExecPredicate.dp_change_amount}
              />
              <NumberField
                label={t.components.editor.action.EditorActionExecPredicate.kill_count_condition}
                description={t.components.editor.action.EditorActionExecPredicate.kill_count_description}
                value={getActionValue(draft, 'kills')}
                onChange={(value) => setField('kills', value)}
                intOnly
                min={0}
                placeholder={t.components.editor.action.EditorActionExecPredicate.kill_count}
              />
              <NumberField
                label={t.components.editor.action.EditorActionExecPredicate.cooldown_operator_condition}
                description={t.components.editor.action.EditorActionExecPredicate.cooldown_description}
                value={getActionValue(draft, 'cooling')}
                onChange={(value) => setField('cooling', value)}
                intOnly
                min={0}
                placeholder={t.components.editor.action.EditorActionExecPredicate.cooldown_count}
              />
              <NumberField
                label={t.components.editor.action.EditorActionDelay.pre_delay}
                description={t.components.editor.action.EditorActionDelay.delay_description}
                value={getActionValue(draft, 'intermediatePostDelay')}
                onChange={(value) => setField('intermediatePostDelay', value)}
                {...delayInputProps}
                placeholder={t.components.editor.action.EditorActionDelay.pre_delay}
              />
              <NumberField
                label={t.components.editor.action.EditorActionDelay.post_delay}
                description={t.components.editor.action.EditorActionDelay.delay_description}
                value={rearDelay}
                onChange={setRearDelay}
                {...delayInputProps}
                placeholder={t.components.editor.action.EditorActionDelay.post_delay}
              />
            </div>
            <div className="h-px w-full bg-gray-200 mt-4 mb-6" />
            <h5 className="mb-2 font-bold">{t.components.editor.action.EditorActionAdd.log}</h5>
            <FormGroup label={t.components.editor.action.EditorActionAdd.description}>
              <TextArea
                fill
                rows={2}
                autoResize
                large
                value={getStringActionValue(draft, 'doc')}
                placeholder={t.components.editor.action.EditorActionAdd.description_placeholder}
                onChange={(event) => setField('doc', event.target.value || undefined)}
              />
            </FormGroup>
            <LegacyFormGroup
              label={t.components.editor.action.EditorActionDocColor.description_color}
              description={t.components.editor.action.EditorActionDocColor.color_description}
            >
              <DetailedSelect
                items={docColorItems}
                value={getStringActionValue(draft, 'docColor', 'Gray')}
                onItemSelect={(item) => setField('docColor', item.value)}
              >
                <Button rightIcon="double-caret-vertical">
                  <Icon
                    icon="full-circle"
                    color={
                      actionDocColors.find((color) => color.value === getStringActionValue(draft, 'docColor', 'Gray'))
                        ?.value
                    }
                    className="mr-2"
                  />
                  <span
                    style={{
                      color: actionDocColors.find(
                        (color) => color.value === getStringActionValue(draft, 'docColor', 'Gray'),
                      )?.value,
                    }}
                  >
                    {actionDocColors
                      .find((color) => color.value === getStringActionValue(draft, 'docColor', 'Gray'))
                      ?.title()}
                  </span>
                </Button>
              </DetailedSelect>
            </LegacyFormGroup>
            <div className="mt-4 flex gap-2">
              <Button intent="primary" icon={editingAction ? 'edit' : 'add'} onClick={saveAction}>
                {editingAction
                  ? t.components.editor.action.EditorActionAdd.save
                  : t.components.editor.action.EditorActionAdd.add}
              </Button>
              {editingAction && (
                <Button icon="cross" onClick={() => startNew(draft.type)}>
                  {t.components.editor.action.EditorActionAdd.cancel_edit}
                </Button>
              )}
            </div>
          </Card>
        </div>
        <div className="w-full md:w-1/2 overflow-auto h-[calc(100vh-6rem)] p-2 pt-0 pb-8 -mx-2">
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={(event) => {
              handleDragEnd(event)
              finishDragging()
            }}
            onDragCancel={finishDragging}
          >
            <SortableContext items={actions.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
              <ul>
                {actions.map((action, index) => (
                  <Sortable id={action.id} key={action.id} className="mt-2">
                    {(attrs) => (
                      <LegacyActionItem
                        action={action}
                        rearDelay={getRearDelay(index)}
                        editing={editingAction === action}
                        onEdit={() => (editingAction === action ? startNew(action.type) : editAction(action, index))}
                        onDuplicate={() => duplicateAction(action)}
                        onRemove={() => deleteAction(action)}
                        {...attrs}
                      />
                    )}
                  </Sortable>
                ))}
              </ul>
            </SortableContext>
            <DragOverlay>
              {draggingAction && (
                <LegacyActionItem action={draggingAction} editing={editingAction === draggingAction} />
              )}
            </DragOverlay>
          </DndContext>
          {actions.length === 0 && (
            <NonIdealState title={t.components.editor.action.EditorActions.no_actions} icon="inbox" />
          )}
        </div>
      </div>
    </section>
  )
}

interface NumberFieldProps extends Pick<
  NumericInput2Props,
  'intOnly' | 'min' | 'stepSize' | 'minorStepSize' | 'majorStepSize' | 'placeholder'
> {
  label: string
  description?: ReactNode
  value: unknown
  onChange: (value: number | undefined) => void
}

const NumberField: FC<NumberFieldProps> = ({ label, description, value, onChange, placeholder, ...inputProps }) => (
  <LegacyFormGroup label={label} description={description}>
    <NumericInput2
      fill
      {...inputProps}
      placeholder={placeholder}
      value={typeof value === 'number' ? value : ''}
      onValueChange={(next) => onChange(Number.isFinite(next) ? next : undefined)}
    />
  </LegacyFormGroup>
)

interface TupleFieldsProps {
  action: EditorAction
  field: TupleField
  length: 2 | 4
  label: string
  onChange: (field: TupleField, value: (number | null | undefined)[] | undefined) => void
  description?: ReactNode
  helperText?: ReactNode
}

const TupleFields: FC<TupleFieldsProps> = ({ action, field, length, label, onChange, description, helperText }) => {
  const t = useTranslation()
  const tuple = getActionValue(action, field) as (number | null | undefined)[] | undefined
  const placeholders =
    field === 'location'
      ? [
          t.components.editor.action.EditorActionOperatorLocation.x_coordinate,
          t.components.editor.action.EditorActionOperatorLocation.y_coordinate,
        ]
      : field === 'distance'
        ? [
            t.components.editor.action.EditorActionDistance.x_distance,
            t.components.editor.action.EditorActionDistance.y_distance,
          ]
        : field === 'rect' || field === 'begin' || field === 'end'
          ? [
              t.components.editor.action.EditorActionRect.x,
              t.components.editor.action.EditorActionRect.y,
              t.components.editor.action.EditorActionRect.w,
              t.components.editor.action.EditorActionRect.h,
            ]
          : ['X', 'Y']
  return (
    <LegacyFormGroup label={label} description={description} helperText={helperText}>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length }, (_, index) => (
          <NumericInput2
            key={index}
            style={{ width: field === 'distance' ? 104 : 72 }}
            intOnly={field !== 'distance'}
            min={field === 'distance' ? undefined : 0}
            placeholder={placeholders[index]}
            value={tuple?.[index] ?? ''}
            onValueChange={(value) => onChange(field, updateCoordinate(tuple, index, value, length))}
          />
        ))}
      </div>
    </LegacyFormGroup>
  )
}
