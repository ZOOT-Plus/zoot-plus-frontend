import { IconName } from '@blueprintjs/core'

import { useAtomValue } from 'jotai'
import { clamp, isEqual, mapValues, pick, uniq } from 'lodash-es'

import { CopilotDocV1 } from 'models/copilot.schema'

import { DetailedSelectChoice, isChoice } from '../components/editor/DetailedSelect'
import { Language, i18n, i18nDefer, languageAtom } from '../i18n/i18n'
import { OPERATORS, PROFESSIONS } from '../models/generated/operators.json'

export { OPERATORS, PROFESSIONS }

type NonDiscriminative<T, K extends keyof T = keyof T> = { [P in K]: T[P] }
export type OperatorInfo = NonDiscriminative<(typeof OPERATORS)[number]>
export type Profession = (typeof PROFESSIONS)[number]

const OPERATOR_CONFIG_KEYS = [
  'role',
  'skill',
  'skillUsage',
  'skillTimes',
  'requirements.level',
  'requirements.elite',
  'requirements.skillLevel',
  'requirements.module',
  'requirements.potentiality',
] as const

export function getOperatorConfig(operator: CopilotDocV1.Operator): CopilotDocV1.Operator {
  return { name: operator.name, ...pick(operator, OPERATOR_CONFIG_KEYS) }
}

export function isSameOperatorConfig(a: CopilotDocV1.Operator, b: CopilotDocV1.Operator) {
  return a.name === b.name && isEqual(getOperatorConfig(a), getOperatorConfig(b))
}

export function isSameGroupConfig(group: CopilotDocV1.Group, favorite: CopilotDocV1.Group) {
  const members = group.opers ?? []
  const remaining = [...(favorite.opers ?? [])]
  if (group.name !== favorite.name || members.length !== remaining.length) return false
  // Legacy groups can contain duplicate members; each match can only be used once.
  return members.every((member) => {
    const index = remaining.findIndex((other) => isSameOperatorConfig(member, other))
    if (index < 0) return false
    remaining.splice(index, 1)
    return true
  })
}

const OPERATORS_BY_ID = Object.fromEntries(OPERATORS.map((operator) => [operator.id, operator]))
export function findOperatorById(id: string): OperatorInfo | undefined {
  return OPERATORS_BY_ID[id]
}

interface StackedOperatorInfo extends OperatorInfo {
  duplicates?: OperatorInfo[]
}
const OPERATORS_BY_NAME = OPERATORS.reduce<Record<string, StackedOperatorInfo>>((acc, operator) => {
  if (acc[operator.name]) {
    if (!acc[operator.name].duplicates) {
      // 把 info 复制一份，避免修改原始数据
      acc[operator.name] = { ...acc[operator.name], duplicates: [] }
    }
    acc[operator.name].duplicates!.push(operator)
  } else {
    acc[operator.name] = operator
  }
  return acc
}, {})
export function findOperatorByName(name: string): StackedOperatorInfo | undefined {
  return OPERATORS_BY_NAME[name]
}

export function findOperatorsByIdentity({ name, role }: CopilotDocV1.OperatorIdentity): OperatorInfo[] {
  const info = findOperatorByName(name)
  if (!info) {
    return []
  }
  if (!info.duplicates?.length) {
    return [info]
  }
  const operators = [info, ...info.duplicates]
  if (!role) {
    return operators
  }
  return operators.filter((op) => getRoleByInfo(op) === role)
}

/**
 * @example
 * // 阿米娅只有一个角色 Caster，允许其中一边的角色为空
 * matchOperatorIdentity({ name: '阿米娅', role: 'Caster' }, { name: '阿米娅', role: 'Caster' }) // true
 * matchOperatorIdentity({ name: '阿米娅', role: 'Caster' }, { name: '阿米娅', role: 'Guard' }) // false
 * matchOperatorIdentity({ name: '阿米娅', role: 'Caster' }, { name: '阿米娅' }) // true
 * matchOperatorIdentity({ name: '阿米娅' }, { name: '阿米娅', role: 'Caster' }) // true
 * matchOperatorIdentity({ name: '阿米娅' }, { name: '阿米娅', role: 'Guard' }) // false
 * matchOperatorIdentity({ name: '阿米娅' }, { name: '阿米娅' }) // true
 *
 * // Mon3tr 有两个角色 Medic 和 Drone，两边的角色必须完全匹配
 * matchOperatorIdentity({ name: 'Mon3tr', role: 'Medic' }, { name: 'Mon3tr', role: 'Medic' }) // true
 * matchOperatorIdentity({ name: 'Mon3tr', role: 'Medic' }, { name: 'Mon3tr' }) // false
 * matchOperatorIdentity({ name: 'Mon3tr' }, { name: 'Mon3tr', role: 'Medic' }) // false
 * matchOperatorIdentity({ name: 'Mon3tr' }, { name: 'Mon3tr' }) // true
 */
export function matchOperatorIdentity(a: CopilotDocV1.OperatorIdentity, b: CopilotDocV1.OperatorIdentity): boolean {
  if (a.name !== b.name) return false
  if (b.role === a.role) return true
  if (!b.role && !a.role) return true
  // 兜底：如果只有其中一边指定了角色，但该干员本身也只有这一个角色可选，也算匹配
  if (!(b.role && a.role)) {
    const roles = getRolesByName(a.name)
    if (roles.length === 0 || (roles.length === 1 && roles[0] === (b.role || a.role))) {
      return true
    }
  }
  return false
}

export function findDuplicateOperator(operators: CopilotDocV1.OperatorIdentity[]) {
  return operators.find((operator, index) =>
    operators.some((other, i) => i < index && matchOperatorIdentity(other, operator)),
  )
}

export function identityFromInfo(info: OperatorInfo): CopilotDocV1.OperatorIdentity {
  const identity: CopilotDocV1.OperatorIdentity = { name: info.name }
  // 只有在 name 对应多个干员时才需要指定 role
  if (getRolesByName(info.name).length > 1) {
    identity.role = getRoleByInfo(info)
  }
  return identity
}

export function getRolesByName(name: string): CopilotDocV1.Role[] {
  return uniq(findOperatorsByIdentity({ name }).map((op) => getRoleByInfo(op)))
}

export function getRoleByInfo(info: OperatorInfo) {
  const profToRole: Record<string, CopilotDocV1.Role> = {
    PIONEER: CopilotDocV1.Role.Pioneer,
    WARRIOR: CopilotDocV1.Role.Warrior,
    TANK: CopilotDocV1.Role.Tank,
    SNIPER: CopilotDocV1.Role.Sniper,
    CASTER: CopilotDocV1.Role.Caster,
    MEDIC: CopilotDocV1.Role.Medic,
    SUPPORT: CopilotDocV1.Role.Support,
    SPECIAL: CopilotDocV1.Role.Special,
    TOKEN: CopilotDocV1.Role.Token,
    TRAP: CopilotDocV1.Role.Trap,
  }
  return profToRole[info.prof] ?? CopilotDocV1.Role.Unknown
}

export const MODULE_ALT_NAMES = {
  A: 'α',
  D: 'Δ',
  [CopilotDocV1.Module.A]: 'α',
  [CopilotDocV1.Module.D]: 'Δ',
}

export function getModuleName(module: CopilotDocV1.Module): string {
  return MODULE_ALT_NAMES[module] ?? CopilotDocV1.Module[module] ?? '?'
}

const defaultSkillUsage = CopilotDocV1.SkillUsageType.None

export type DetailedOperatorSkillUsage = DetailedSelectChoice & {
  value: number
  title: () => string
  description: () => string
  altTitle: () => string
}

// skill counts that do not follow the general rules
const specialSkillCounts = {
  char_002_amiya: 3, // 阿米娅
  char_509_acast: 1, // Pith
  char_508_aguard: 1, // Sharp
  char_511_asnipe: 1, // Stormeye
  char_510_amedic: 1, // Touch
  char_606_csuppo: 3, // 预备干员-辅助
  char_506_rmedic: 0, // 预备干员-后勤
  char_601_cguard: 3, // 预备干员-近卫
  char_504_rguard: 0, // 预备干员-近战
  char_507_rsnipe: 0, // 预备干员-狙击
  char_603_csnipe: 3, // 预备干员-狙击
  char_505_rcast: 0, // 预备干员-术师
  char_604_ccast: 3, // 预备干员-术师
  char_607_cspec: 3, // 预备干员-特种
  char_600_cpione: 3, // 预备干员-先锋
  char_605_cmedic: 3, // 预备干员-医疗
  char_514_rdfend: 0, // 预备干员-重装
  char_602_cdfend: 3, // 预备干员-重装
  char_513_apionr: 1, // 郁金香
}

export function getSkillCount({ id, rarity }: OperatorInfo): number {
  if (specialSkillCounts[id]) {
    return specialSkillCounts[id]
  }
  if (rarity === 6) {
    return 3
  }
  if (rarity === 5 || rarity === 4) {
    return 2
  }
  if (rarity === 3) {
    return 1
  }
  return 0
}

const defaultRequirementsByRarity: Record<number, Required<CopilotDocV1.Requirements>> = mapValues(
  {
    0: { elite: 0, level: 1, skillLevel: 1 },
    1: { elite: 0, level: 30, skillLevel: 1 },
    2: { elite: 0, level: 30, skillLevel: 1 },
    3: { elite: 1, level: 55, skillLevel: 7 },
    4: { elite: 1, level: 60, skillLevel: 7 },
    5: { elite: 2, level: 40, skillLevel: 7 },
    6: { elite: 2, level: 60, skillLevel: 10 },
  },
  (baseRequirements) => ({
    ...baseRequirements,
    potentiality: 1,
    module: CopilotDocV1.Module.Default,
  }),
)

export function getDefaultRequirements(rarity = 6) {
  return defaultRequirementsByRarity[rarity] ?? defaultRequirementsByRarity[6]
}

/** 各精英化等级可用的最高技能等级，8-10 为专精 */
export function getMaxSkillLevel(elite: number) {
  if (elite >= 2) return 10
  return elite === 1 ? 7 : 4
}

export function adjustOperatorLevel({
  // 未知稀有度按6星算
  rarity = 6,
  elite,
  level,
  delta,
  roundTo = Math.abs(delta),
}: {
  rarity?: number
  elite: number
  level: number
  delta: number
  roundTo?: number
}) {
  if (delta === 0) {
    return { elite, level }
  }

  let elite1 = 50
  let elite2: number
  let maxLevel: number

  if (rarity === 6) {
    elite2 = elite1 + 80
    maxLevel = elite2 + 90
  } else if (rarity === 5) {
    elite2 = elite1 + 70
    maxLevel = elite2 + 80
  } else if (rarity === 4) {
    elite2 = elite1 + 60
    maxLevel = elite2 + 70
  } else if (rarity === 3) {
    elite2 = 0
    maxLevel = elite1 + 55
  } else {
    elite1 = 0
    elite2 = 0
    maxLevel = 30
  }

  if (elite === 1) {
    level += elite1
  } else if (elite === 2) {
    level += elite2
  }

  ;(() => {
    // 特殊处理：把精英1满级和精英2 1级当成两个边界点，从任何方向尝试跨越时都只能落到这两个点上
    if (elite2 !== 0) {
      if ((level > elite2 + 1 && level + delta <= elite2 + 1) || (level === elite2 && delta > 0)) {
        level = elite2 + 1
        return
      } else if ((level < elite2 && level + delta >= elite2) || (level === elite2 + 1 && delta < 0)) {
        level = elite2
        return
      }
    }
    // 同上，处理精英0满级和精英1 1级
    if (elite1 !== 0) {
      if ((level > elite1 + 1 && level + delta <= elite1 + 1) || (level === elite1 && delta > 0)) {
        level = elite1 + 1
        return
      } else if ((level < elite1 && level + delta >= elite1) || (level === elite1 + 1 && delta < 0)) {
        level = elite1
        return
      }
    }

    level += delta
    level = (delta < 0 ? Math.ceil : Math.floor)(level / roundTo) * roundTo
    level = clamp(level, 1, maxLevel)
  })()

  if (elite2 !== 0 && level > elite2) {
    elite = 2
    level -= elite2
  } else if (elite1 !== 0 && level > elite1) {
    elite = 1
    level -= elite1
  } else {
    elite = 0
  }
  return { elite, level }
}

export const operatorSkillUsages: DetailedOperatorSkillUsage[] = [
  {
    type: 'choice',
    icon: 'disable',
    title: i18nDefer.models.operator.skill_usage.none.title,
    altTitle: i18nDefer.models.operator.skill_usage.none.alt_title,
    value: CopilotDocV1.SkillUsageType.None,
    description: i18nDefer.models.operator.skill_usage.none.description,
  },
  {
    type: 'choice',
    icon: 'automatic-updates',
    title: i18nDefer.models.operator.skill_usage.ready_to_use.title,
    altTitle: i18nDefer.models.operator.skill_usage.ready_to_use.alt_title,
    value: CopilotDocV1.SkillUsageType.ReadyToUse,
    description: i18nDefer.models.operator.skill_usage.ready_to_use.description,
  },
  {
    type: 'choice',
    icon: 'circle',
    title: i18nDefer.models.operator.skill_usage.ready_to_use_times.title,
    altTitle: i18nDefer.models.operator.skill_usage.ready_to_use_times.alt_title,
    value: CopilotDocV1.SkillUsageType.ReadyToUseTimes,
    description: i18nDefer.models.operator.skill_usage.ready_to_use_times.description,
  },
  {
    type: 'choice',
    icon: 'predictive-analysis',
    title: i18nDefer.models.operator.skill_usage.automatically.title,
    altTitle: i18nDefer.models.operator.skill_usage.automatically.alt_title,
    value: CopilotDocV1.SkillUsageType.Automatically,
    description: i18nDefer.models.operator.skill_usage.automatically.description,
    disabled: true,
  },
]

export const alternativeOperatorSkillUsages: DetailedOperatorSkillUsage[] = operatorSkillUsages.map((item) => ({
  ...item,
  title: item.altTitle,
}))

const unknownSkillUsage: DetailedOperatorSkillUsage = {
  type: 'choice',
  icon: 'error',
  title: i18nDefer.models.operator.skill_usage.unknown.title,
  altTitle: i18nDefer.models.operator.skill_usage.unknown.title,
  value: -999,
  description: () => '',
}

export function findOperatorSkillUsage(value: number = defaultSkillUsage): DetailedOperatorSkillUsage {
  return operatorSkillUsages.filter(isChoice).find((item) => item.value === value) || unknownSkillUsage
}

export function getSkillUsageTitle(skillUsage: CopilotDocV1.SkillUsageType, skillTimes?: CopilotDocV1.SkillTimes) {
  if (skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes && skillTimes !== undefined) {
    return i18n.models.operator.skill_usage.ready_to_use_times.format({
      count: skillTimes,
      times: skillTimes,
    })
  }
  return findOperatorSkillUsage(skillUsage).title()
}

export function getSkillUsageAltTitle(skillUsage: CopilotDocV1.SkillUsageType, skillTimes?: CopilotDocV1.SkillTimes) {
  if (skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes) {
    return i18n.models.operator.skill_usage.ready_to_use_times.alt_format({
      times: skillTimes ?? 1,
    })
  }
  return findOperatorSkillUsage(skillUsage).altTitle()
}

export interface OperatorDirection {
  icon?: IconName
  title: () => string
  value: CopilotDocV1.Direction | null
}

const defaultDirection: CopilotDocV1.Direction = 'None' as CopilotDocV1.Direction.None

export const operatorDirections: OperatorDirection[] = [
  // TODO: remove these string literals when CopilotDocV1 can be imported
  {
    icon: 'slash',
    title: i18nDefer.models.operator.direction.none,
    value: 'None' as CopilotDocV1.Direction.None,
  },
  {
    icon: 'arrow-up',
    title: i18nDefer.models.operator.direction.up,
    value: 'Up' as CopilotDocV1.Direction.Up,
  },
  {
    icon: 'arrow-down',
    title: i18nDefer.models.operator.direction.down,
    value: 'Down' as CopilotDocV1.Direction.Down,
  },
  {
    icon: 'arrow-left',
    title: i18nDefer.models.operator.direction.left,
    value: 'Left' as CopilotDocV1.Direction.Left,
  },
  {
    icon: 'arrow-right',
    title: i18nDefer.models.operator.direction.right,
    value: 'Right' as CopilotDocV1.Direction.Right,
  },
]

const unknownDirection: OperatorDirection = {
  icon: 'error',
  title: i18nDefer.models.operator.direction.unknown,
  value: null,
}

export function findOperatorDirection(value: CopilotDocV1.Direction = defaultDirection): OperatorDirection {
  return operatorDirections.find((item) => item.value === value) || unknownDirection
}

export interface ActionDocColor {
  title: () => string
  value: string
}

// Colors from
// https://github.com/MaaAssistantArknights/MaaAssistantArknights/blob/50f5f94dfcc2ec175556bbaa55d0ffec74128a8e/src/MeoAsstGui/Helper/LogColor.cs
// 上游协议规范的日志颜色定义
export const actionDocColors: ActionDocColor[] = [
  {
    title: i18nDefer.models.operator.color.gray,
    value: 'Gray',
  },
  {
    title: i18nDefer.models.operator.color.black,
    value: 'Black',
  },
  {
    title: i18nDefer.models.operator.color.dark_red,
    value: 'DarkRed',
  },
  {
    title: i18nDefer.models.operator.color.dark_goldenrod,
    value: 'DarkGoldenrod',
  },
  {
    title: i18nDefer.models.operator.color.gold,
    value: 'Gold',
  },
  {
    title: i18nDefer.models.operator.color.spring_green,
    value: 'SpringGreen',
  },
  {
    title: i18nDefer.models.operator.color.dark_cyan,
    value: 'DarkCyan',
  },
  {
    title: i18nDefer.models.operator.color.deep_sky_blue,
    value: 'DeepSkyBlue',
  },
  {
    title: i18nDefer.models.operator.color.purple,
    value: '#6f42c1',
  },
  {
    title: i18nDefer.models.operator.color.pink,
    value: '#d63384',
  },
]

export function getLocalizedOperatorName(name: string, lang: Language = i18n.currentLanguage): string {
  return lang === 'cn' ? name : (findOperatorByName(name)?.name_en ?? name)
}

export function useLocalizedOperatorName(name: string): string {
  const lang = useAtomValue(languageAtom)
  return getLocalizedOperatorName(name, lang)
}

export function getEliteIconUrl(elite: number) {
  return new URL(`/src/assets/icons/elite_${elite}.webp`, import.meta.url).href
}

let eliteIconsPreloaded = false

/**
 * Preloads all elite icons. Images requested by a later <img> will then
 * resolve from the browser cache instead of issuing a new network request.
 */
export function preloadEliteIcons() {
  if (eliteIconsPreloaded) return
  eliteIconsPreloaded = true

  for (let elite = 0; elite <= 2; elite++) {
    const image = new Image()
    image.src = getEliteIconUrl(elite)
  }
}
