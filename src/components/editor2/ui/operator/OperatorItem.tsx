import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { Ban, Square, Star, Trash2, UsersRound } from 'lucide-react'
import clsx from 'clsx'
import { PrimitiveAtom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { clamp, uniq } from 'lodash-es'
import { FC, memo } from 'react'

import { i18n, useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import {
  OperatorInfo,
  adjustOperatorLevel,
  alternativeOperatorSkillUsages,
  findOperatorsByIdentity,
  getEliteIconUrl,
  getMaxSkillLevel,
  getModuleName,
  getRolesByName,
  getSkillCount,
  getSkillUsageAltTitle,
  isSameOperatorConfig,
  matchOperatorIdentity,
  useLocalizedOperatorName,
} from '../../../../models/operator'
import { MasteryIcon } from '../../../MasteryIcon'
import { OperatorAvatar } from '../../../OperatorAvatar'
import { Select } from '../../../Select'
import { Sortable, SortableItemProps } from '../../../dnd'
import { DetailedSelect } from '../../../editor-shared/DetailedSelect'
import { NumericInput2 } from '../../../editor-shared/NumericInput2'
import { EditorOperator, editorAtoms, useEdit } from '../../core/editor-state'
import { editorFavOperatorsAtom, useFavoriteOperatorControls } from '../../core/models/favorite'
import { recallSkillLevel, switchSkillLevel, warnDuplicateOperator } from '../../core/models/operator'
import { SkillTimesInput } from './SkillTimesInput'
import s from './OperatorItem.module.css'

// Subscribe to one member, not its siblings. dnd-kit updates the wrapper's
// transform on every drag step; only drag state and handle props affect the card.
export const SortableOperator = memo(function SortableOperator({
  operatorAtom,
  collection,
  containerId,
}: {
  operatorAtom: PrimitiveAtom<EditorOperator>
  collection: typeof editorAtoms.operatorAtoms
  containerId: string
}) {
  const [operator, onChange] = useAtom(operatorAtom)
  const dispatch = useSetAtom(collection)
  const edit = useEdit()
  const remove = () =>
    edit(() => {
      dispatch({ type: 'remove', atom: operatorAtom })
      return { action: 'remove-operator', desc: i18n.actions.editor2.delete_operator }
    })

  return (
    <Sortable id={operator.id} data={{ type: 'operator', container: containerId }}>
      {({ attributes, listeners, isDragging, isSorting }) => (
        <OperatorItem
          operator={operator}
          onChange={onChange}
          onRemove={remove}
          attributes={attributes}
          listeners={listeners}
          isDragging={isDragging}
          isSorting={isSorting}
        />
      )}
    </Sortable>
  )
})

interface OperatorItemProps extends Partial<
  Pick<SortableItemProps, 'attributes' | 'listeners' | 'isDragging' | 'isSorting'>
> {
  operator: EditorOperator
  onOverlay?: boolean
  onChange?: (operator: EditorOperator) => void
  onRemove?: () => void
}

const skillUsageClasses: Record<CopilotDocV1.SkillUsageType, string> = {
  0: s.manual,
  1: s.ready,
  2: s.limited,
  3: s.automatic,
}

export const OperatorItem: FC<OperatorItemProps> = memo(
  ({ operator, onChange, onRemove, onOverlay, isDragging, isSorting, attributes, listeners }) => {
    const displayName = useLocalizedOperatorName(operator.name)
    const info = findOperatorsByIdentity(operator)[0]
    const controlsEnabled = !onOverlay && !isDragging && !isSorting

    return (
      <div className={clsx(s.item, isDragging && s.dragging)}>
        <div className={s.portrait}>
          <Popover
            placement="top"
            content={<OperatorMenu operator={operator} onChange={onChange} onRemove={onRemove} />}
          >
            <Card
              interactive
              className={clsx('card-shadow-subtle', s.card)}
              {...attributes}
              {...listeners}
              onKeyDown={(event) => {
                // Enter opens the operator menu. Space starts and ends a keyboard drag.
                if (event.key === 'Enter') {
                  if (isSorting) event.preventDefault()
                  return
                }
                listeners?.onKeyDown?.(event)
              }}
              onKeyUp={(event) => {
                if (event.key === ' ') event.preventDefault()
              }}
            >
              <OperatorAvatar
                id={info?.id}
                rarity={info?.rarity}
                className={s.avatar}
                fallback={displayName}
                sourceSize={96}
              />
              <h4 className={clsx(s.name, displayName.length >= 12 && s.longName)}>{displayName}</h4>
              {info && info.prof !== 'TOKEN' && (
                <img className={s.profession} src={'/assets/prof-icons/' + info.prof + '.png'} alt={info.prof} />
              )}
            </Card>
          </Popover>

          {info?.prof !== 'TOKEN' && <OperatorLevel operator={operator} onChange={onChange} />}
          <div className={s.usageRow}>
            {controlsEnabled && <OperatorSkillUsage operator={operator} onChange={onChange} />}
          </div>
        </div>

        <ul className={s.skills}>
          {controlsEnabled && <OperatorSkill operator={operator} onChange={onChange} />}
          {controlsEnabled && info?.modules && <OperatorModule operator={operator} info={info} onChange={onChange} />}
        </ul>
      </div>
    )
  },
)
OperatorItem.displayName = 'OperatorItem'

const OperatorMenu: FC<{
  operator: EditorOperator
  onChange?: (operator: EditorOperator) => void
  onRemove?: () => void
}> = memo(({ operator, onChange, onRemove }) => {
  const t = useTranslation()
  const edit = useEdit()
  const { addFavoriteOperator, removeFavoriteOperator } = useFavoriteOperatorControls()
  const favorites = useAtomValue(editorFavOperatorsAtom)
  const favorite = favorites.find((fav) => isSameOperatorConfig(fav, operator))
  const roles = uniq([operator.role, ...getRolesByName(operator.name)]).filter((r): r is string => r !== undefined)
  const setRole = (role?: string) => {
    edit((get, _, skip) => {
      const next = { ...operator, role }
      const list =
        get(editorAtoms.groups).find((group) => group.opers.some((op) => op.id === operator.id))?.opers ??
        get(editorAtoms.operators)
      if (list.some((op) => op.id !== operator.id && matchOperatorIdentity(op, next))) {
        warnDuplicateOperator(next)
        return skip
      }
      onChange?.(next)
      return { action: 'set-operator-role', desc: i18n.actions.editor2.set_operator_role }
    })
  }
  return (
    <Menu>
      <MenuItem
        icon={favorite ? Star : <Icon icon={Star} filled />}
        text={
          favorite
            ? t.components.editor2.OperatorItem.remove_from_favorites
            : t.components.editor2.OperatorItem.add_to_favorites
        }
        onClick={() => (favorite ? removeFavoriteOperator(favorite.id) : addFavoriteOperator(operator))}
      />
      {(roles.length > 1 || operator.role !== undefined) && (
        <MenuItem icon={UsersRound} text={t.components.editor2.OperatorItem.select_role}>
          {roles.map((role) => (
            <MenuItem
              key={role}
              text={t.models.operator.role[role] || role}
              roleStructure="listoption"
              selected={operator.role === role}
              onClick={() => setRole(role)}
            />
          ))}
          <MenuItem
            key="unset"
            text={t.components.editor2.OperatorItem.unset_role}
            roleStructure="listoption"
            selected={operator.role === undefined}
            onClick={() => setRole()}
          />
        </MenuItem>
      )}
      <MenuItem icon={Trash2} text={t.common.delete} intent="danger" onClick={onRemove} />
    </Menu>
  )
})
OperatorMenu.displayName = 'OperatorMenu'

const OperatorLevel: FC<{
  operator: EditorOperator
  onChange?: (operator: EditorOperator) => void
}> = memo(({ operator, onChange }) => {
  const edit = useEdit()
  const info = findOperatorsByIdentity(operator)[0]
  const requirements = operator.requirements

  return (
    <div className={s.badge}>
      <OperatorLevelEdit
        rarity={info?.rarity}
        level={requirements?.level}
        elite={requirements?.elite}
        onChange={({ level, elite }) => {
          edit(() => {
            const next =
              requirements?.skillLevel !== undefined && elite !== (requirements.elite ?? 2)
                ? switchSkillLevel(operator, { elite })
                : operator
            onChange?.({
              ...next,
              requirements: {
                ...next.requirements,
                level,
                elite,
              },
            })
            return {
              action: 'set-operator-level',
              desc: i18n.actions.editor2.set_operator_level,
              squashBy: operator.id,
            }
          })
        }}
      />
    </div>
  )
})
OperatorLevel.displayName = 'OperatorLevel'

const DEFAULT_ELITE = 0
const DEFAULT_LEVEL = 1
const LEVEL_PLACEHOLDER = '?'

export const OperatorLevelEdit: FC<{
  horizontal?: boolean
  rarity?: number
  level?: number
  elite?: number
  onChange?: (data: { level: number; elite: number }) => void
}> = memo(({ horizontal, rarity, level, elite, onChange }) => {
  const t = useTranslation()
  // 只有当 elite 和 level 都存在时才是合法的等级
  const validLevel = elite !== undefined && level !== undefined ? { level, elite } : undefined

  return (
    <div className={horizontal ? s.preset : s.levelEdit}>
      <div className={s.elite}>
        {validLevel && (
          <Button
            small
            minimal
            className={s.eliteButton}
            title={t.components.editor2.OperatorItem.elite({
              level: validLevel.elite,
            })}
            onClick={() => {
              onChange?.({
                level: validLevel.level,
                elite: (validLevel.elite - 1 + 3) % 3,
              })
            }}
          >
            <img
              className={s.eliteIcon}
              src={getEliteIconUrl(validLevel.elite)}
              alt={t.components.editor2.OperatorItem.elite({
                level: validLevel.elite,
              })}
            />
          </Button>
        )}
      </div>
      <NumericInput2
        intOnly
        emitNaNString
        allowNumericCharactersOnly={false}
        buttonPosition="none"
        className={s.levelControl}
        title={validLevel ? t.components.editor2.OperatorItem.level : t.components.editor2.OperatorItem.level_unset}
        value={validLevel ? validLevel.level : LEVEL_PLACEHOLDER}
        inputClassName={s.level}
        onValueChange={(value, valueStr) => {
          if (Number.isNaN(value)) {
            // 我们在等级缺失的时候使用 ? 作为占位符，所以这里尝试把 ? 替换掉以处理用户在这种情况下的输入
            value = parseInt(valueStr.replaceAll(LEVEL_PLACEHOLDER, ''))
            if (Number.isNaN(value)) {
              return
            }
          }
          onChange?.({
            level: value,
            elite: validLevel ? validLevel.elite : DEFAULT_ELITE,
          })
        }}
        onWheelFocused={(e) => {
          e.preventDefault()
          onChange?.({
            ...adjustOperatorLevel({
              rarity,
              level: validLevel ? validLevel.level : DEFAULT_LEVEL,
              elite: validLevel ? validLevel.elite : DEFAULT_ELITE,
              delta: e.deltaY > 0 ? -10 : 10,
            }),
          })
        }}
      />
    </div>
  )
})

const OperatorSkillUsage: FC<{
  operator: EditorOperator
  onChange?: (operator: EditorOperator) => void
}> = memo(({ operator, onChange }) => {
  const t = useTranslation()
  const edit = useEdit()
  const normalizedSkillUsage = operator.skillUsage ?? CopilotDocV1.SkillUsageType.None

  return (
    <DetailedSelect
      items={[
        {
          type: 'header' as const,
          header: t.components.editor2.label.opers.skill_usage,
        },
        ...alternativeOperatorSkillUsages,
      ].map((item) =>
        item.type === 'choice' && item.value === CopilotDocV1.SkillUsageType.ReadyToUseTimes
          ? {
              ...item,
              menuItemProps: { shouldDismissPopover: false },
              description: (
                <>
                  <div>{typeof item.description === 'function' ? item.description() : item.description}</div>
                  <span className={s.multiplier}>x</span>
                  <SkillTimesInput
                    value={operator.skillTimes}
                    onChange={(skillTimes) => {
                      edit(() => {
                        onChange?.({ ...operator, skillTimes })
                        return {
                          action: 'set-operator-skillTimes',
                          desc: i18n.actions.editor2.set_operator_skill_count,
                          squashBy: operator.id,
                        }
                      })
                    }}
                  />
                </>
              ),
            }
          : item,
      )}
      value={normalizedSkillUsage}
      onItemSelect={(item) => {
        if (item.value === normalizedSkillUsage) return
        edit(() => {
          onChange?.({
            ...operator,
            skillUsage: item.value as number,
          })
          return {
            action: 'set-operator-skillUsage',
            desc: i18n.actions.editor2.set_operator_skill_usage,
          }
        })
      }}
    >
      <Button small minimal className={clsx(s.usage, skillUsageClasses[normalizedSkillUsage])}>
        {getSkillUsageAltTitle(normalizedSkillUsage, operator.skillTimes ?? 1)}
      </Button>
    </DetailedSelect>
  )
})

const OperatorSkill: FC<{
  operator: EditorOperator
  onChange?: (operator: EditorOperator) => void
}> = memo(({ operator, onChange }) => {
  const t = useTranslation()
  const edit = useEdit()
  const info = findOperatorsByIdentity(operator)[0]
  const requirements = operator.requirements
  // 如果没有设置精英化等级，则默认当作精2，也就是允许使用任何技能
  const normalizedElite = requirements?.elite ?? 2
  const skillCount = info ? getSkillCount(info) : 3

  return Array.from({ length: skillCount }, (_, index) => {
    // 该技能是否在当前精英化等级可用：精0=技能1，精1=技能1/2，精2=技能1/2/3
    const available = index <= normalizedElite
    const skillNumber = index + 1
    const selected = operator.skill === skillNumber
    const maxSkillLevel = getMaxSkillLevel(normalizedElite)
    const skillLevel = selected ? requirements?.skillLevel : recallSkillLevel(operator, skillNumber, normalizedElite)
    const mastered = skillLevel !== undefined && skillLevel > 7
    const levelText = skillLevel?.toString() ?? t.components.editor2.OperatorItem.skill_level_unset

    const selectSkill = () => {
      if (operator.skill !== skillNumber) {
        edit(() => {
          onChange?.({
            ...switchSkillLevel(operator, { skill: skillNumber }),
            skill: skillNumber,
          })
          return {
            action: 'set-operator-skill',
            desc: i18n.actions.editor2.set_operator_skill,
          }
        })
      }
    }

    return (
      <li key={index} className={clsx(s.skill, selected ? (available ? s.selected : s.unavailable) : s.unselected)}>
        <NumericInput2
          intOnly
          title={
            available
              ? selected
                ? t.components.editor2.OperatorItem.selected_skill({
                    skill: t.models.operator.skill_number({ count: skillNumber }),
                  })
                : t.models.operator.skill_number({ count: skillNumber })
              : t.components.editor2.OperatorItem.skill_not_available
          }
          min={0}
          buttonPosition="none"
          value={mastered ? '' : (skillLevel ?? '')}
          placeholder={skillLevel === undefined ? levelText : undefined}
          aria-valuetext={levelText}
          aria-description={skillLevel === undefined || mastered ? levelText : undefined}
          inputClassName={clsx(s.skillLevel, mastered && s.mastered)}
          onClick={selectSkill}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              selectSkill()
            }
          }}
          onValueChange={(_, valueStr) => {
            edit(() => {
              // 拿到新输入的一位数字（比如原来是 5，输入 2，变成 52，这里会拿到 2）
              let newLevel = valueStr.length > 1 ? +String(valueStr).replace(String(skillLevel), '') : Number(valueStr)

              if (newLevel === 0) {
                newLevel = 10
              }
              newLevel = clamp(newLevel, 1, maxSkillLevel)

              onChange?.({
                ...operator,
                requirements: {
                  ...requirements,
                  skillLevel: newLevel,
                },
              })
              return {
                action: 'set-operator-skillLevel',
                desc: i18n.actions.editor2.set_operator_skill_level,
                squashBy: operator.id,
              }
            })
          }}
          onWheelFocused={(e) => {
            e.preventDefault()
            edit(() => {
              const newLevel = clamp((skillLevel ?? 0) + (e.deltaY > 0 ? -1 : 1), 1, maxSkillLevel)
              onChange?.({
                ...operator,
                requirements: {
                  ...requirements,
                  skillLevel: newLevel,
                },
              })
              return {
                action: 'set-operator-skillLevel',
                desc: i18n.actions.editor2.set_operator_skill_level,
                squashBy: operator.id,
              }
            })
          }}
        />
        {mastered && <MasteryIcon className={s.mastery} mastery={skillLevel - 7} />}
        {!available && <div className={s.unavailableMark} />}
      </li>
    )
  })
})
OperatorSkill.displayName = 'OperatorSkills'

const OperatorModule: FC<{
  operator: EditorOperator
  info: OperatorInfo
  onChange?: (operator: EditorOperator) => void
}> = memo(({ operator, info, onChange }) => {
  const t = useTranslation()
  const edit = useEdit()
  const requirements = operator.requirements
  const normalizedModule = requirements?.module ?? CopilotDocV1.Module.Default

  if (!info.modules) return null
  return (
    <Select
      className={s.moduleSlot}
      filterable={false}
      items={[
        CopilotDocV1.Module.Default,
        ...info.modules
          .map((m) => (m ? (CopilotDocV1.Module[m] as CopilotDocV1.Module | undefined) : CopilotDocV1.Module.Original))
          .filter((m) => m !== undefined),
      ]}
      itemRenderer={(value, { handleClick, handleFocus, modifiers }) => (
        <MenuItem
          roleStructure="listoption"
          key={value}
          className={s.moduleOption}
          text={
            value === CopilotDocV1.Module.Default ? (
              <Icon icon={Ban} />
            ) : value === CopilotDocV1.Module.Original ? (
              <Icon icon={Square} filled />
            ) : (
              getModuleName(value)
            )
          }
          title={t.components.editor2.OperatorItem.module_title({
            count: value,
            name: getModuleName(value),
          })}
          onClick={handleClick}
          onFocus={handleFocus}
          selected={value === normalizedModule}
        />
      )}
      onItemSelect={(value) => {
        if (value === normalizedModule) return
        edit(() => {
          onChange?.({
            ...operator,
            requirements: {
              ...requirements,
              module: value,
            },
          })
          return {
            action: 'set-operator-module',
            desc: i18n.actions.editor2.set_operator_module,
            squashBy: operator.id,
          }
        })
      }}
      popoverProps={{
        placement: 'top',
        popoverClassName: s.moduleMenu,
      }}
    >
      <Button
        small
        minimal
        title={
          t.components.editor2.OperatorItem.module +
          ': ' +
          t.components.editor2.OperatorItem.module_title({
            count: normalizedModule,
            name: getModuleName(normalizedModule),
          })
        }
        className={clsx(s.moduleButton, normalizedModule !== CopilotDocV1.Module.Default ? s.selected : s.unselected)}
      >
        {normalizedModule === CopilotDocV1.Module.Default ? null : normalizedModule === CopilotDocV1.Module.Original ? (
          <Icon icon={Square} filled />
        ) : (
          getModuleName(normalizedModule)
        )}
      </Button>
    </Select>
  )
})
OperatorModule.displayName = 'OperatorModule'
