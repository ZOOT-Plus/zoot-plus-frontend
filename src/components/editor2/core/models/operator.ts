import { Active, DragEndEvent, Over } from '@dnd-kit/core'
import { produce } from 'immer'
import { useAtomCallback } from 'jotai/utils'
import { useCallback } from 'react'

import { defaults, defaultsDeep, uniqueId } from 'lodash-es'
import { i18n } from '../../../../i18n/i18n'
import {
  findOperatorById,
  findOperatorsByIdentity,
  getDefaultRequirements,
  getLocalizedOperatorName,
  getMaxSkillLevel,
  identityFromInfo,
  matchOperatorIdentity,
} from '../../../../models/operator'
import { AppToaster } from '../../../Toaster'
import {
  EditorOperation,
  EditorOperator,
  editorAtoms,
  findExistingOperator,
  getEditorConfig,
  useEdit,
} from '../editor-state'

export function createOperator(
  initialValues: Omit<EditorOperator, 'id'>,
  applyDefaultRequirements = true,
): EditorOperator {
  const info = findOperatorsByIdentity(initialValues)[0]
  const shouldApplyDefaultRequirements = applyDefaultRequirements && info && info.prof !== 'TOKEN'
  let defaultRequirements: EditorOperator['requirements'] | undefined
  if (shouldApplyDefaultRequirements) {
    const rarity = info?.rarity ?? 6
    const preset = getEditorConfig().operatorPreset?.byRarity?.[rarity]
    const rarityDefaults = getDefaultRequirements(rarity)
    if (preset) {
      defaultRequirements = {
        level: preset.level,
        elite: preset.elite,
        skillLevel: Math.min(rarityDefaults.skillLevel, getMaxSkillLevel(preset.elite)),
      }
    }
    defaultRequirements = defaults({}, defaultRequirements, rarityDefaults satisfies EditorOperator['requirements'])
  }
  const operator: EditorOperator = defaultsDeep(
    { id: uniqueId() } satisfies Omit<EditorOperator, 'name'>,
    initialValues,
    { requirements: defaultRequirements } satisfies Omit<EditorOperator, 'id' | 'name'>,
  )
  return operator
}

/** 切换技能或精英化等级，记下离开前的技能等级，并还原目标技能在目标精英化等级下的等级 */
export function switchSkillLevel(operator: EditorOperator, target: { skill?: number; elite?: number }): EditorOperator {
  const { skill = 0, requirements, skillLevelMemory } = operator
  const elite = requirements?.elite ?? 2
  const nextSkill = target.skill ?? skill
  const nextElite = target.elite ?? elite
  const memory = { ...skillLevelMemory }
  if (requirements?.skillLevel !== undefined) {
    memory[skill] = { ...memory[skill], [elite]: requirements.skillLevel }
  }
  // 首次选中的技能以默认等级作为精二等级，避免在低精英化等级下选中后，升到精二仍停留在受限的等级
  memory[nextSkill] ??= { 2: getDefaultSkillLevel(operator) }
  return {
    ...operator,
    skillLevelMemory: memory,
    requirements: {
      ...requirements,
      skillLevel: recallSkillLevel({ ...operator, skillLevelMemory: memory }, nextSkill, nextElite),
    },
  }
}

function getDefaultSkillLevel(operator: EditorOperator) {
  return getDefaultRequirements(findOperatorsByIdentity(operator)[0]?.rarity).skillLevel
}

export function recallSkillLevel(operator: EditorOperator, skill: number, elite: number) {
  const memory = operator.skillLevelMemory?.[skill] ?? {}
  // 不超过该精英化等级及以上的记录；都没有记录时，沿用最接近的较低精英化等级的记录
  const higher = [0, 1, 2].filter((e) => e >= elite && memory[e] !== undefined).map((e) => memory[e])
  const level = higher.length ? Math.min(...higher) : [1, 0].map((e) => memory[e]).find((l) => l !== undefined)
  return Math.min(level ?? getDefaultSkillLevel(operator), getMaxSkillLevel(elite))
}

/** 源码导入会重建所有干员，这里把技能等级记录转移到同一位置（编队或同名干员组）的相同干员上 */
export function inheritSkillLevelMemory(next: EditorOperation, prev: EditorOperation): EditorOperation {
  const inherit = (opers: EditorOperator[], prevOpers: EditorOperator[] = []) =>
    opers.map((operator) => {
      const skillLevelMemory = prevOpers.find((prev) => matchOperatorIdentity(prev, operator))?.skillLevelMemory
      return skillLevelMemory ? { ...operator, skillLevelMemory } : operator
    })
  // 视频作业允许重名组，按出现顺序一一匹配。
  const remaining = [...prev.groups]
  return {
    ...next,
    opers: inherit(next.opers, prev.opers),
    groups: next.groups.map((group) => {
      const index = remaining.findIndex(({ name }) => name === group.name)
      const previous = index === -1 ? undefined : remaining.splice(index, 1)[0]
      return { ...group, opers: inherit(group.opers, previous?.opers) }
    }),
  }
}

export function warnDuplicateOperator({ name }: { name: string }) {
  AppToaster.show({
    message: i18n.components.editor2.misc.already_exists({ name: getLocalizedOperatorName(name) }),
    intent: 'danger',
  })
}

export function useOperatorControl() {
  const edit = useEdit()
  const addOperator = useAtomCallback(
    useCallback(
      (get, set, operator: EditorOperator, groupId?: string) => {
        const opers = groupId
          ? get(editorAtoms.groups).find((group) => group.id === groupId)?.opers
          : get(editorAtoms.operators)
        if (!opers) return
        if (findExistingOperator({ opers }, operator)) return warnDuplicateOperator(operator)
        edit(() => {
          if (groupId) {
            set(editorAtoms.groups, (groups) =>
              produce(groups, (draft) => {
                const group = draft.find((g) => g.id === groupId)
                if (group) {
                  group.opers.push(operator)
                }
              }),
            )
          } else {
            set(editorAtoms.operatorAtoms, {
              type: 'insert',
              value: operator,
            })
          }
          return {
            action: 'add-operator',
            desc: i18n.actions.editor2.add_operator,
          }
        })
      },
      [edit],
    ),
  )
  const addOperatorById = useCallback(
    (operatorId: string, groupId?: string) => {
      const info = findOperatorById(operatorId)
      if (!info) {
        console.error(`Operator with id ${operatorId} not found`)
        return
      }
      const identity = identityFromInfo(info)
      addOperator(createOperator(identity), groupId)
    },
    [addOperator],
  )
  const addOperatorByName = useCallback(
    (operatorName: string, groupId?: string) => {
      addOperator(createOperator({ name: operatorName }), groupId)
    },
    [addOperator],
  )

  return {
    addOperator,
    addOperatorById,
    addOperatorByName,
  }
}

export const globalOperatorContainerId = 'global'

export function useOperatorDragEnd() {
  const edit = useEdit()
  return useAtomCallback(
    useCallback(
      (get, set, { active, over }: DragEndEvent) => {
        const getType = (item: Active | Over) => item.data.current?.type as 'operator' | 'group'

        if (!over || active.id === over.id || getType(active) !== 'operator') {
          return
        }
        const operation = get(editorAtoms.operation)
        const newOperation = produce(operation, (draft) => {
          const locateOperator = (
            target: Active | Over,
          ): {
            container?: { opers: EditorOperator[] }
            index: number
          } => {
            if (getType(target) === 'operator') {
              for (const [index, operator] of draft.opers.entries()) {
                if (operator.id === target.id) return { container: draft, index }
              }
              for (const group of draft.groups) {
                for (const [index, operator] of group.opers.entries()) {
                  if (operator.id === target.id) return { container: group, index }
                }
              }
            } else {
              if (target.id === globalOperatorContainerId) {
                return { container: draft, index: -1 }
              }
              for (const group of draft.groups) {
                if (group.id === target.id) return { container: group, index: -1 }
              }
            }
            return { index: -1 }
          }

          const { container: activeContainer, index: activeIndex } = locateOperator(active)
          const { container: overContainer, index: overIndex } = locateOperator(over)
          if (!activeContainer || !overContainer || activeIndex === -1) return

          if (
            activeContainer !== overContainer &&
            overContainer.opers.some((op) => matchOperatorIdentity(op, activeContainer.opers[activeIndex]))
          ) {
            return warnDuplicateOperator(activeContainer.opers[activeIndex])
          }
          const activeOperator = activeContainer.opers.splice(activeIndex, 1)[0]

          let insertionIndex = overIndex
          if (overIndex === -1) {
            insertionIndex = overContainer.opers.length
          } else if (activeContainer !== overContainer) {
            if (active.rect.current.translated) {
              const activeCenter = active.rect.current.translated.left + active.rect.current.translated.width / 2
              const overCenter = over.rect.left + over.rect.width / 2
              if (activeCenter > overCenter) {
                insertionIndex += 1
              }
            }
          }

          overContainer.opers.splice(insertionIndex, 0, activeOperator)
        })

        if (newOperation !== operation) {
          edit(() => {
            set(editorAtoms.operation, newOperation)
            return {
              action: 'move-operator',
              desc: i18n.actions.editor2.move_operator,
            }
          })
        }
      },
      [edit],
    ),
  )
}
