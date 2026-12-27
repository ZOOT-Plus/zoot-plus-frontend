import { Button } from 'components/ui/Button'
import { Card, Divider } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { InputGroup, Switch } from 'components/ui/Forms'
import { MenuItem } from 'components/ui/Menu'
import { Tooltip } from 'components/ui/Popover'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  Circle,
  CircleHelp,
  Copy,
  MessageSquare,
  Users,
  X as XIcon,
} from 'lucide-react'
import clsx from 'clsx'
import { Draft } from 'immer'
import { PrimitiveAtom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useImmerAtom } from 'jotai-immer'
import { selectAtom } from 'jotai/utils'
import { FC, Fragment, memo, ReactNode, useEffect, useRef, useState } from 'react'

import { i18n, languageAtom, useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import {
  actionDocColors,
  alternativeOperatorSkillUsages,
  findOperatorDirection,
  findOperatorsByIdentity,
  getLocalizedOperatorName,
  getSkillUsageAltTitle,
} from '../../../../models/operator'
import { findActionType } from '../../../../models/types'
import accent from '../../../ActionAccent.module.css'
import { SortableItemProps } from '../../../dnd'
import { DetailedSelect } from '../../../editor/DetailedSelect'
import { NumericInput2, NumericInput2Props } from '../../../editor/NumericInput2'
import { OperatorAvatar } from '../../../OperatorAvatar'
import { Select } from '../../../Select'
import { EditorAction, EditorActionByType, editorAtoms, useActiveState, useEdit } from '../../core/editor-state'
import { createAction, updateCoordinate } from '../../core/models/action'
import { useEntityErrors, useEntityWarnings } from '../../core/validation'
import { OperatorSelect } from '../operator/OperatorSelect'
import { SkillTimesInput } from '../operator/SkillTimesInput'
import { IssuesDisplay } from '../Validator'
import { ActionLinker } from './ActionLinker'
import s from './ActionItem.module.css'

interface ActionItemProps extends Partial<SortableItemProps> {
  className?: string
  actionAtom: PrimitiveAtom<EditorAction>
  onNextDeploy?: () => void
}

// extra_swipe 的取值：0 不启用，1/2/3/4 分别为上/下/左/右（与 MAA 协议一致）
const EXTRA_SWIPE_DIRECTIONS = [
  { value: 0, direction: undefined, icon: Ban },
  { value: 1, direction: CopilotDocV1.Direction.Up, icon: ArrowUp },
  { value: 2, direction: CopilotDocV1.Direction.Down, icon: ArrowDown },
  { value: 3, direction: CopilotDocV1.Direction.Left, icon: ArrowLeft },
  { value: 4, direction: CopilotDocV1.Direction.Right, icon: ArrowRight },
] as const

const deploymentKeys: Record<string, CopilotDocV1.Direction> = {
  w: CopilotDocV1.Direction.Up,
  a: CopilotDocV1.Direction.Left,
  s: CopilotDocV1.Direction.Down,
  d: CopilotDocV1.Direction.Right,
  x: CopilotDocV1.Direction.None,
}

export const ActionItem: FC<ActionItemProps> = memo(
  ({ className, actionAtom, onNextDeploy, isDragging, isSorting, attributes, listeners }) => {
    const t = useTranslation()
    const language = useAtomValue(languageAtom)
    const edit = useEdit()
    const dispatchActions = useSetAtom(editorAtoms.actionAtoms as any)
    const [action, setAction] = useImmerAtom(actionAtom)
    const [active, setActive] = useActiveState(editorAtoms.activeActionIdAtom as any, action.id)
    const [docDraft, setDocDraft] = useState<string | undefined>()
    const [docInput, setDocInput] = useState<HTMLInputElement | null>(null)
    const shouldFocusDocInput = useRef(false)
    const typeInfo = findActionType(action.type)
    const doc = action.doc ?? docDraft
    const nextDeploy =
      action.type === CopilotDocV1.Type.Deploy &&
      action.name &&
      Number.isFinite(action.location?.[0]) &&
      Number.isFinite(action.location?.[1])
        ? onNextDeploy
        : undefined

    const setDirection = (direction: CopilotDocV1.Direction) => {
      if (action.type !== CopilotDocV1.Type.Deploy || action.direction === direction) return
      edit(() => {
        setAction((draft) => {
          if (draft.type === CopilotDocV1.Type.Deploy) draft.direction = direction
        })
        return { action: 'set-action-direction', desc: i18n.actions.editor2.set_action_direction }
      })
    }

    const locationInputProps: NumericInput2Props = {
      title: action.type === CopilotDocV1.Type.Deploy ? t.components.editor2.ActionItem.direction_keys : undefined,
      selectAllOnFocus: true,
      intOnly: true,
      wheelStepSize: 1,
      buttonPosition: 'none',
      inputClassName: s.coordinate,
      onFocus: () => setActive(true),
      onKeyDown: (e) => {
        if (action.type !== CopilotDocV1.Type.Deploy || e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey)
          return
        if (e.key === 'Enter' && !e.repeat && nextDeploy) {
          e.preventDefault()
          nextDeploy()
          return
        }
        const direction = deploymentKeys[e.key.toLowerCase()]
        if (direction) {
          e.preventDefault()
          setDirection(direction)
        }
      },
    }

    useEffect(() => {
      if (docInput && shouldFocusDocInput.current) {
        shouldFocusDocInput.current = false
        docInput.focus()
      }
    }, [docInput])

    // 类型断言不能用在多个参数上，所以只能组装成一个对象然后再解构了
    // https://github.com/microsoft/TypeScript/issues/26916
    type RenderArgs<A> = {
      actionAtom: PrimitiveAtom<A>
      action: A
      setAction: (fn: (draft: Draft<A>) => void) => void
    }
    const renderForTypes = <T extends CopilotDocV1.Type>(
      types: T[],
      render: (args: RenderArgs<EditorActionByType<T>>) => ReactNode,
    ) => {
      if (types.includes(action.type as T)) {
        return render({ actionAtom, action, setAction } as unknown as RenderArgs<EditorActionByType<T>>)
      }
      return null
    }

    return (
      <div onMouseDownCapture={() => setActive(true)}>
        <ActionLinker actionAtom={actionAtom} isDragging={isDragging} isSorting={isSorting} />
        <Card className={clsx(className, 'card-shadow-subtle', s.card, accent[typeInfo.value])}>
          <div className={s.row}>
            <h4
              className={clsx(s.handle, language === 'cn' && s.chinese, active && s.active)}
              {...attributes}
              {...listeners}
            >
              <div className={s.title}>{typeInfo.shortTitle()}</div>
              <div className={s.overlay}>{typeInfo.shortTitle()}</div>
            </h4>
            <div className={s.typeGap} />
            {renderForTypes(
              [
                CopilotDocV1.Type.Deploy,
                CopilotDocV1.Type.Retreat,
                CopilotDocV1.Type.Skill,
                CopilotDocV1.Type.SkillUsage,
                CopilotDocV1.Type.BulletTime,
                CopilotDocV1.Type.SetUnitLocation,
              ],
              ({ actionAtom }) => (
                <ActionTarget actionAtom={actionAtom} />
              ),
            )}
            {renderForTypes(
              [
                CopilotDocV1.Type.Deploy,
                CopilotDocV1.Type.Retreat,
                CopilotDocV1.Type.Skill,
                CopilotDocV1.Type.BulletTime,
                CopilotDocV1.Type.SetUnitLocation,
              ],
              ({ action, setAction }) => (
                <>
                  <div className={s.separator}>
                    {action.type === CopilotDocV1.Type.Skill ||
                    action.type === CopilotDocV1.Type.Retreat ||
                    action.type === CopilotDocV1.Type.BulletTime ? (
                      <>
                        <Divider className={s.beforeOr} />
                        <Tooltip placement="top" content={t.components.editor2.ActionItem.target_or_location}>
                          {t.components.editor2.ActionItem.or}
                        </Tooltip>
                        <Divider className={s.afterOr} />
                      </>
                    ) : (
                      <Divider className={s.rule} />
                    )}
                  </div>
                  <div className={s.field}>
                    <div className={s.point}>
                      <span className={s.bracket}>{'('}</span>
                      <NumericInput2
                        {...locationInputProps}
                        data-coordinate="x"
                        aria-label={t.components.editor.action.EditorActionOperatorLocation.x_coordinate}
                        style={{
                          width: String(action.location?.[0] ?? 0).length + 'ch',
                        }}
                        value={action.location?.[0] ?? ''}
                        onValueChange={(v) => {
                          edit(() => {
                            setAction((draft) => {
                              draft.location = updateCoordinate(draft.location, 0, v, 2)
                            })
                            return {
                              action: 'set-action-location-x',
                              desc: i18n.actions.editor2.set_action_location,
                              squashBy: action.id,
                            }
                          })
                        }}
                      />
                      <span className={s.comma}>,</span>
                      <NumericInput2
                        {...locationInputProps}
                        aria-label={t.components.editor.action.EditorActionOperatorLocation.y_coordinate}
                        style={{
                          width: String(action.location?.[1] ?? 0).length + 'ch',
                        }}
                        value={action.location?.[1] ?? ''}
                        onValueChange={(v) => {
                          edit(() => {
                            setAction((draft) => {
                              draft.location = updateCoordinate(draft.location, 1, v, 2)
                            })
                            return {
                              action: 'set-action-location-y',
                              desc: i18n.actions.editor2.set_action_location,
                              squashBy: action.id,
                            }
                          })
                        }}
                      />
                      <span className={s.bracket}>{')'}</span>
                    </div>
                    <div className={s.caption}>{t.components.editor2.label.operation.actions.location}</div>
                  </div>
                </>
              ),
            )}
            {renderForTypes([CopilotDocV1.Type.Click], ({ action, setAction }) => (
              <>
                <div className={s.field}>
                  <div className={s.point}>
                    <span className={s.bracket}>{'('}</span>
                    <NumericInput2
                      intOnly
                      buttonPosition="none"
                      inputClassName={s.coordinate}
                      style={{
                        width: String(action.location?.[0] ?? 0).length + 'ch',
                      }}
                      value={action.location?.[0] ?? ''}
                      wheelStepSize={1}
                      onValueChange={(v) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.location = updateCoordinate(draft.location, 0, v, 2)
                          })
                          return {
                            action: 'set-action-location-x',
                            desc: i18n.actions.editor2.set_action_location,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                    <span className={s.comma}>,</span>
                    <NumericInput2
                      intOnly
                      buttonPosition="none"
                      inputClassName={s.coordinate}
                      style={{
                        width: String(action.location?.[1] ?? 0).length + 'ch',
                      }}
                      value={action.location?.[1] ?? ''}
                      wheelStepSize={1}
                      onValueChange={(v) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.location = updateCoordinate(draft.location, 1, v, 2)
                          })
                          return {
                            action: 'set-action-location-y',
                            desc: i18n.actions.editor2.set_action_location,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                    <span className={s.bracket}>{')'}</span>
                  </div>
                  <div className={s.caption}>{t.components.editor2.label.operation.actions.location}</div>
                </div>
                <div className={s.separator}>
                  <Divider className={s.beforeOr} />
                  <Tooltip placement="top" content={t.components.editor2.ActionItem.rect_or_location}>
                    {t.components.editor2.ActionItem.or}
                  </Tooltip>
                  <Divider className={s.afterOr} />
                </div>
                <div className={s.field}>
                  <div className={s.rectangle}>
                    <span className={s.bracket}>{'['}</span>
                    <RectInput
                      value={action.rect}
                      onChange={(value) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.rect = value
                          })
                          return {
                            action: 'set-action-rect',
                            desc: i18n.actions.editor2.set_action_rect,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                    <span className={s.bracket}>{']'}</span>
                  </div>
                  <div className={s.caption}>{t.components.editor2.label.operation.actions.rect}</div>
                </div>
              </>
            ))}
            {renderForTypes([CopilotDocV1.Type.MoveCamera], ({ action, setAction }) => (
              <>
                <div className={s.separator}>
                  <Divider className={s.rule} />
                </div>
                <div className={s.field}>
                  <div className={s.point}>
                    <span className={s.bracket}>{'('}</span>
                    <NumericInput2
                      buttonPosition="none"
                      inputClassName={s.coordinate}
                      value={action.distance?.[0] ?? ''}
                      style={{
                        width: String(action.distance?.[0] ?? 0).length + 'ch',
                      }}
                      wheelStepSize={1}
                      onValueChange={(v) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.distance = updateCoordinate(draft.distance, 0, v, 2)
                          })
                          return {
                            action: 'set-action-distance-x',
                            desc: i18n.actions.editor2.set_action_distance,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                    <span className={s.comma}>,</span>
                    <NumericInput2
                      buttonPosition="none"
                      inputClassName={s.coordinate}
                      value={action.distance?.[1] ?? ''}
                      style={{
                        width: String(action.distance?.[1] ?? 0).length + 'ch',
                      }}
                      wheelStepSize={1}
                      onValueChange={(v) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.distance = updateCoordinate(draft.distance, 1, v, 2)
                          })
                          return {
                            action: 'set-action-distance-y',
                            desc: i18n.actions.editor2.set_action_distance,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                    <span className={s.bracket}>{')'}</span>
                  </div>
                  <div className={s.caption}>{t.components.editor2.label.operation.actions.distance}</div>
                </div>
                <div className={s.separator}>
                  <Divider className={s.rule} />
                </div>
                <Switch
                  className={s.keepKills}
                  labelElement={
                    <span className={s.switchLabel}>{t.components.editor2.label.operation.actions.keep_kills}</span>
                  }
                  checked={action.keepKills ?? false}
                  onChange={(e) => {
                    edit(() => {
                      setAction((draft) => {
                        // false 是默认值，只在开启时写出，避免序列化出多余的 keep_kills: false
                        if (e.target.checked) {
                          draft.keepKills = true
                        } else {
                          delete draft.keepKills
                        }
                      })
                      return {
                        action: 'set-action-keepKills',
                        desc: i18n.actions.editor2.set_action_keep_kills,
                        squashBy: action.id,
                      }
                    })
                  }}
                />
              </>
            ))}
            {renderForTypes([CopilotDocV1.Type.Swipe], ({ action, setAction }) => (
              <>
                <div className={s.separator}>
                  <Divider className={s.rule} />
                </div>
                <div className={s.field}>
                  <div className={s.swipePoint}>
                    <RectInput
                      value={action.begin}
                      onChange={(value) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.begin = value
                          })
                          return {
                            action: 'set-action-begin',
                            desc: i18n.actions.editor2.set_action_begin,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                  </div>
                  <div className={s.caption}>{t.components.editor2.label.operation.actions.begin}</div>
                </div>
                <Icon className={s.swipeArrow} icon={ArrowRight} size={20} />
                <div className={s.field}>
                  <div className={s.swipePoint}>
                    <RectInput
                      value={action.end}
                      onChange={(value) => {
                        edit(() => {
                          setAction((draft) => {
                            draft.end = value
                          })
                          return {
                            action: 'set-action-end',
                            desc: i18n.actions.editor2.set_action_end,
                            squashBy: action.id,
                          }
                        })
                      }}
                    />
                  </div>
                  <div className={s.caption}>{t.components.editor2.label.operation.actions.end}</div>
                </div>
              </>
            ))}
            {renderForTypes([CopilotDocV1.Type.Deploy], ({ action }) => (
              <>
                <div className={s.sectionBreak}>
                  <Divider className={s.slant} />
                </div>
                <div className={s.direction}>
                  <div className={s.directions}>
                    {Object.values(CopilotDocV1.Direction).map((dir) => (
                      <Button
                        small
                        minimal
                        className={s.arrow}
                        key={dir}
                        active={action.direction === dir}
                        title={findOperatorDirection(dir).title()}
                        onClick={() => setDirection(dir)}
                        icon={
                          <Icon
                            size={24}
                            icon={
                              dir === CopilotDocV1.Direction.Left
                                ? ArrowLeft
                                : dir === CopilotDocV1.Direction.Right
                                  ? ArrowRight
                                  : dir === CopilotDocV1.Direction.Up
                                    ? ArrowUp
                                    : dir === CopilotDocV1.Direction.Down
                                      ? ArrowDown
                                      : Ban
                            }
                          />
                        }
                      />
                    ))}
                  </div>
                  <div className={s.directionHint} title={t.components.editor2.ActionItem.direction_keys}>
                    {t.components.editor2.label.operation.actions.direction} · WASD / X
                    {nextDeploy && <span className={s.nextDeploy}>{t.components.editor2.ActionItem.next_deploy}</span>}
                  </div>
                </div>
              </>
            ))}
            {renderForTypes([CopilotDocV1.Type.SkillUsage], ({ action, setAction }) => {
              return (
                <>
                  <div className={s.sectionBreak}>
                    <Divider className={s.slant} />
                  </div>
                  <div>
                    <div className={s.usage}>
                      <DetailedSelect
                        items={alternativeOperatorSkillUsages.map((item) =>
                          item.value === CopilotDocV1.SkillUsageType.ReadyToUseTimes
                            ? {
                                ...item,
                                menuItemProps: {
                                  shouldDismissPopover: false,
                                },
                                description: (
                                  <>
                                    <div>{item.description()}</div>
                                    <span className={s.multiplier}>x</span>
                                    <SkillTimesInput
                                      value={action.skillTimes}
                                      onChange={(skillTimes) => {
                                        edit(() => {
                                          setAction((draft) => {
                                            draft.skillTimes = skillTimes
                                          })
                                          return {
                                            action: 'set-action-skillTimes',
                                            desc: i18n.actions.editor2.set_action_skill_times,
                                            squashBy: action.id,
                                          }
                                        })
                                      }}
                                    />
                                  </>
                                ),
                              }
                            : item,
                        )}
                        value={action.skillUsage}
                        onItemSelect={(item) => {
                          if (item.value === action.skillUsage) return
                          edit(() => {
                            setAction((draft) => {
                              draft.skillUsage = item.value as number
                            })
                            return {
                              action: 'set-action-skillUsage',
                              desc: i18n.actions.editor2.set_action_skill_usage,
                            }
                          })
                        }}
                      >
                        <Button
                          minimal
                          className={s.chooseUsage}
                          text={
                            action.skillUsage
                              ? getSkillUsageAltTitle(action.skillUsage, action.skillTimes)
                              : t.components.editor2.ActionItem.select_usage
                          }
                        />
                      </DetailedSelect>
                    </div>
                    <div className={s.caption}>{t.components.editor2.label.operation.actions.skill_usage}</div>
                  </div>
                </>
              )
            })}
            <div className={s.options}>
              <Button
                minimal
                large
                icon={MessageSquare}
                title={t.components.editor2.ActionItem.add_doc}
                disabled={doc !== undefined}
                onClick={() => {
                  setDocDraft('')
                  shouldFocusDocInput.current = true
                }}
              />
              <Button
                minimal
                large
                icon={Copy}
                title={t.components.editor2.ActionItem.duplicate}
                onClick={() => {
                  edit(() => {
                    dispatchActions({
                      type: 'insert',
                      value: createAction(action),
                      before: actionAtom,
                    })
                    return {
                      action: 'duplicate-action',
                      desc: i18n.actions.editor2.duplicate_action,
                    }
                  })
                }}
              />
              <Button
                minimal
                large
                icon={XIcon}
                title={t.components.editor2.ActionItem.delete}
                intent="danger"
                onClick={() => {
                  edit(() => {
                    dispatchActions({
                      type: 'remove',
                      atom: actionAtom,
                    })
                    return {
                      action: 'delete-action',
                      desc: i18n.actions.editor2.delete_action,
                    }
                  })
                }}
              />
            </div>
          </div>
          {renderForTypes([CopilotDocV1.Type.Swipe], ({ action, setAction }) => (
            <div className={s.swipe}>
              <div className={s.parameter}>
                <span className={s.caption}>{t.components.editor2.label.operation.actions.duration}</span>
                <NumericInput2
                  intOnly
                  min={0}
                  buttonPosition="none"
                  inputClassName={s.duration}
                  placeholder="0"
                  value={action.duration ?? ''}
                  wheelStepSize={10}
                  onValueChange={(v) => {
                    edit(() => {
                      setAction((draft) => {
                        if (Number.isNaN(v)) {
                          delete draft.duration
                        } else {
                          draft.duration = v
                        }
                      })
                      return {
                        action: 'set-action-duration',
                        desc: i18n.actions.editor2.set_action_duration,
                        squashBy: action.id,
                      }
                    })
                  }}
                />
              </div>
              <div className={s.parameter}>
                <span className={s.caption}>{t.components.editor2.label.operation.actions.extra_swipe}</span>
                {EXTRA_SWIPE_DIRECTIONS.map(({ value, direction, icon }) => {
                  const active = (action.extraSwipe ?? 0) === value
                  return (
                    <Button
                      key={value}
                      small
                      minimal
                      className={s.extraArrow}
                      active={active}
                      title={
                        direction ? findOperatorDirection(direction).title() : t.components.editor2.ActionItem.disabled
                      }
                      onClick={() => {
                        edit(() => {
                          setAction((draft) => {
                            // 0 是默认值（不启用），只在选择方向时写出
                            if (value === 0) {
                              delete draft.extraSwipe
                            } else {
                              draft.extraSwipe = value
                            }
                          })
                          return {
                            action: 'set-action-extraSwipe',
                            desc: i18n.actions.editor2.set_action_extra_swipe,
                            squashBy: action.id,
                          }
                        })
                      }}
                      icon={<Icon size={14} icon={icon} />}
                    />
                  )
                })}
              </div>
              {(['slopeIn', 'slopeOut'] as const).map((key) => (
                <div className={s.parameter} key={key}>
                  <span className={s.caption}>
                    {t.components.editor2.label.operation.actions[key === 'slopeIn' ? 'slope_in' : 'slope_out']}
                  </span>
                  <NumericInput2
                    intOnly
                    min={0}
                    buttonPosition="none"
                    inputClassName={s.slope}
                    placeholder="10"
                    value={action[key] ?? ''}
                    wheelStepSize={1}
                    onValueChange={(v) => {
                      edit(() => {
                        setAction((draft) => {
                          if (Number.isNaN(v)) {
                            delete draft[key]
                          } else {
                            draft[key] = v
                          }
                        })
                        return {
                          action: `set-action-${key}`,
                          desc: i18n.actions.editor2[
                            key === 'slopeIn' ? 'set_action_slope_in' : 'set_action_slope_out'
                          ],
                          squashBy: action.id,
                        }
                      })
                    }}
                  />
                </div>
              ))}
              <Switch
                className={s.toggle}
                labelElement={
                  <span className={s.switchLabel}>{t.components.editor2.label.operation.actions.with_pause}</span>
                }
                checked={action.withPause ?? false}
                onChange={(e) => {
                  edit(() => {
                    setAction((draft) => {
                      if (e.target.checked) {
                        draft.withPause = true
                      } else {
                        delete draft.withPause
                      }
                    })
                    return {
                      action: 'set-action-withPause',
                      desc: i18n.actions.editor2.set_action_with_pause,
                      squashBy: action.id,
                    }
                  })
                }}
              />
              <Switch
                className={s.toggle}
                labelElement={
                  <span className={s.switchLabel}>
                    {t.components.editor2.label.operation.actions.high_resolution_swipe_fix}
                    <Tooltip
                      className={s.help}

                      content={t.components.editor2.label.operation.actions.high_resolution_swipe_fix_tip}
                    >
                      <Icon className={s.helpIcon} icon={CircleHelp} />
                    </Tooltip>
                  </span>
                }
                checked={action.highResolutionSwipeFix ?? false}
                onChange={(e) => {
                  edit(() => {
                    setAction((draft) => {
                      if (e.target.checked) {
                        draft.highResolutionSwipeFix = true
                      } else {
                        delete draft.highResolutionSwipeFix
                      }
                    })
                    return {
                      action: 'set-action-highResolutionSwipeFix',
                      desc: i18n.actions.editor2.set_action_high_resolution_swipe_fix,
                      squashBy: action.id,
                    }
                  })
                }}
              />
            </div>
          ))}
          {(doc !== undefined || action.docColor !== undefined) && (
            <div data-doc-section className={s.doc}>
              <Select
                filterable={false}
                items={actionDocColors}
                itemRenderer={(color, { index, handleClick, handleFocus, modifiers }) => (
                  <MenuItem
                    key={color.value}
                    active={modifiers.active}
                    style={{ color: color.value }}
                    onClick={handleClick}
                    onFocus={handleFocus}
                    text={
                      <div className={s.colorOption}>
                        <Icon icon={Circle} filled />
                        {color.title()}
                      </div>
                    }
                    selected={action.docColor !== undefined ? action.docColor === color.value : index === 0}
                  />
                )}
                onItemSelect={(item) => {
                  edit(() => {
                    setAction((draft) => {
                      draft.docColor = item.value
                    })
                    return {
                      action: 'set-action-docColor',
                      desc: i18n.actions.editor2.set_action_doc_color,
                    }
                  })
                }}
              >
                <Button minimal className={s.colorButton}>
                  <Icon icon={MessageSquare} className={s.docIcon} />
                  <span
                    className={s.colorDot}
                    style={{
                      backgroundColor: action.docColor ?? actionDocColors[0].value,
                    }}
                  />
                </Button>
              </Select>
              <InputGroup
                className={s.docField}
                inputClassName={s.note}
                style={{
                  color: action.docColor ?? actionDocColors[0].value,
                }}
                inputRef={setDocInput}
                placeholder={t.components.editor2.ActionItem.doc_placeholder}
                value={doc ?? ''}
                onChange={(e) => {
                  edit(() => {
                    setAction((draft) => {
                      draft.doc = e.target.value
                    })
                    return {
                      action: 'set-action-doc',
                      desc: i18n.actions.editor2.set_action_doc,
                      squashBy: action.id,
                    }
                  })
                }}
                onBlur={(e) => {
                  if (e.target.value === '') {
                    // 如果点击了 data-doc-section 以外的地方，且输入框为空，则删除 doc 和 docColor
                    if (!e.relatedTarget?.closest('[data-doc-section]')) {
                      setDocDraft(undefined)

                      edit(() => {
                        setAction((draft) => {
                          delete draft.doc
                          delete draft.docColor
                        })
                        return {
                          // 这里的 action 要和正常修改时的 action 一致，因为如果用户手动清空输入框的话已经有了一条记录，
                          // 这里不一致的话还会多出一条额外的记录
                          action: 'set-action-doc',
                          desc: i18n.actions.editor2.delete_action_doc,
                          squashBy: action.id,
                        }
                      })
                    }
                  } else {
                    edit()
                  }
                }}
              />
            </div>
          )}
          <ActionIssues id={action.id} />
        </Card>
      </div>
    )
  },
)
ActionItem.displayName = 'ActionItem'

const groupNamesAtom = selectAtom(
  editorAtoms.baseGroups,
  (groups) => groups.map((g) => g.name),
  (a, b) => a.join() === b.join(),
)

const ActionTarget: FC<{
  actionAtom: PrimitiveAtom<
    Extract<
      EditorAction,
      {
        type:
          | CopilotDocV1.Type.Deploy
          | CopilotDocV1.Type.Retreat
          | CopilotDocV1.Type.Skill
          | CopilotDocV1.Type.SkillUsage
          | CopilotDocV1.Type.BulletTime
          | CopilotDocV1.Type.SetUnitLocation
      }
    >
  >
}> = ({ actionAtom }) => {
  const language = useAtomValue(languageAtom)
  const t = useTranslation()
  const edit = useEdit()
  const [action, setAction] = useAtom(actionAtom)
  const name = action.name
  const groupNames = useAtomValue(groupNamesAtom)
  const isGroup = name !== undefined && groupNames.includes(name)

  let displayName: string | undefined
  let subtitle = '<<<'
  let operatorId: string | undefined

  if (name !== undefined) {
    if (isGroup) {
      displayName = name || t.components.editor2.ActionItem.unnamed_group
      subtitle = t.components.editor2.label.operation.groups._item
    } else {
      displayName = getLocalizedOperatorName(name, language)
      const operatorInfo = findOperatorsByIdentity({
        name,
        role: 'role' in action ? action.role : undefined,
      })[0]
      operatorId = operatorInfo?.id
      subtitle = operatorInfo
        ? operatorInfo.prof === 'TOKEN'
          ? t.components.editor2.ActionItem.token
          : t.components.editor2.label.opers._item
        : // 自定义干员、关卡里的道具之类
          t.components.editor2.ActionItem.unknown_target
    }
  }

  return (
    <OperatorSelect
      showCandidates
      className={s.field}
      operatorId={operatorId}
      value={name}
      onSelect={(name, { role }) => {
        edit(() => {
          setAction((prev) => ({ ...prev, name, role }))
          return {
            action: 'set-action-name',
            desc: i18n.actions.editor2.set_action_target,
          }
        })
      }}
    >
      <Button minimal className={s.targetButton}>
        <div className={s.target}>
          <OperatorAvatar
            className={s.avatar}
            id={operatorId}
            name={isGroup ? undefined : name}
            fallback={isGroup ? <Icon icon={Users} size={32} /> : name}
            sourceSize={96}
          />
          <div className={s.identity}>
            <div
              className={clsx(s.targetName, displayName && displayName.length > 6 && s.longName)}
              title={displayName}
            >
              {displayName === undefined ? (
                <span className={s.placeholder}>{t.components.editor2.ActionItem.select_target}</span>
              ) : (
                displayName
              )}
            </div>
            <Divider className={s.divider} />
            <div className={s.subtitle}>{subtitle}</div>
          </div>
        </div>
      </Button>
    </OperatorSelect>
  )
}

type Rect = NonNullable<EditorActionByType<CopilotDocV1.Type.Click>['rect']>

// 720p 基准像素矩形 [x, y, w, h] 的逐位输入，字号继承父容器。
// 清空输入时 NumericInput2 回调 NaN，转成 undefined；全部清空时把整个字段置空以便 ｢未填｣ 与 ｢已填｣ 可区分
const RectInput: FC<{
  value: Rect | undefined
  onChange: (value: Rect | undefined) => void
}> = ({ value, onChange }) => (
  <>
    {[0, 1, 2, 3].map((index, i) => (
      <Fragment key={index}>
        {i > 0 && <span className={s.rectangleComma}>,</span>}
        <NumericInput2
          intOnly
          buttonPosition="none"
          inputClassName={s.edge}
          style={{ width: String(value?.[index] ?? 0).length + 'ch' }}
          value={value?.[index] ?? ''}
          wheelStepSize={1}
          onValueChange={(v) => onChange(updateCoordinate(value, index, v, 4))}
        />
      </Fragment>
    ))}
  </>
)
const ActionIssues: FC<{ id: string }> = ({ id }) => {
  const errors = useEntityErrors(id)
  const warnings = useEntityWarnings(id)

  return (
    <IssuesDisplay
      className={s.issues}
      errors={errors?.map(({ message, fieldLabel }) => (fieldLabel ? fieldLabel + ': ' : '') + message)}
      warnings={warnings?.map(({ message, fieldLabel }) => (fieldLabel ? fieldLabel + ': ' : '') + message)}
    />
  )
}
