import { IconValue } from 'components/ui/Icon'
import {
  Antenna,
  ArrowLeftRight,
  Camera,
  CircleHelp,
  Clock,
  DollarSign,
  FastForward,
  Locate,
  MousePointerClick,
  MoveHorizontal,
  Pilcrow,
  Rewind,
  Target,
  UserRoundMinus,
  UserRoundPlus,
  Users,
} from 'lucide-react'
import { groupBy } from 'lodash-es'

import { i18nDefer } from '../i18n/i18n'
import { CopilotDocV1 } from './copilot.schema'

interface ActionType {
  type: 'choice'
  icon: IconValue
  title: () => string
  shortTitle: () => string
  value: CopilotDocV1.Type
  alternativeValue: string
  description: () => string
  group: () => string
}
const ACTION_TYPES: ActionType[] = [
  {
    type: 'choice',
    icon: UserRoundPlus,
    title: i18nDefer.models.types.action_type.deploy.title,
    shortTitle: i18nDefer.models.types.action_type.deploy.short_title,
    value: CopilotDocV1.Type.Deploy,
    alternativeValue: '部署',
    description: i18nDefer.models.types.action_type.deploy.description,
    group: i18nDefer.models.types.action_group.operator_deploy_retreat,
  },
  {
    type: 'choice',
    icon: UserRoundMinus,
    title: i18nDefer.models.types.action_type.retreat.title,
    shortTitle: i18nDefer.models.types.action_type.retreat.short_title,
    value: CopilotDocV1.Type.Retreat,
    alternativeValue: '撤退',
    description: i18nDefer.models.types.action_type.retreat.description,
    group: i18nDefer.models.types.action_group.operator_deploy_retreat,
  },
  {
    type: 'choice',
    icon: Target,
    title: i18nDefer.models.types.action_type.skill.title,
    shortTitle: i18nDefer.models.types.action_type.skill.short_title,
    value: CopilotDocV1.Type.Skill,
    alternativeValue: '技能',
    description: i18nDefer.models.types.action_type.skill.description,
    group: i18nDefer.models.types.action_group.operator_skills,
  },
  {
    type: 'choice',
    icon: ArrowLeftRight,
    title: i18nDefer.models.types.action_type.skill_usage.title,
    shortTitle: i18nDefer.models.types.action_type.skill_usage.short_title,
    value: CopilotDocV1.Type.SkillUsage,
    alternativeValue: '技能用法',
    description: i18nDefer.models.types.action_type.skill_usage.description,
    group: i18nDefer.models.types.action_group.operator_skills,
  },
  {
    type: 'choice',
    icon: FastForward,
    title: i18nDefer.models.types.action_type.speed_up.title,
    shortTitle: i18nDefer.models.types.action_type.speed_up.short_title,
    value: CopilotDocV1.Type.SpeedUp,
    alternativeValue: '二倍速',
    description: i18nDefer.models.types.action_type.speed_up.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: Rewind,
    title: i18nDefer.models.types.action_type.bullet_time.title,
    shortTitle: i18nDefer.models.types.action_type.bullet_time.short_title,
    value: CopilotDocV1.Type.BulletTime,
    alternativeValue: '子弹时间',
    description: i18nDefer.models.types.action_type.bullet_time.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: Camera,
    title: i18nDefer.models.types.action_type.move_camera.title,
    shortTitle: i18nDefer.models.types.action_type.move_camera.short_title,
    value: CopilotDocV1.Type.MoveCamera,
    alternativeValue: '移动相机',
    description: i18nDefer.models.types.action_type.move_camera.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: MousePointerClick,
    title: i18nDefer.models.types.action_type.click.title,
    shortTitle: i18nDefer.models.types.action_type.click.short_title,
    value: CopilotDocV1.Type.Click,
    alternativeValue: '点击',
    description: i18nDefer.models.types.action_type.click.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: MoveHorizontal,
    title: i18nDefer.models.types.action_type.swipe.title,
    shortTitle: i18nDefer.models.types.action_type.swipe.short_title,
    value: CopilotDocV1.Type.Swipe,
    alternativeValue: '滑动',
    description: i18nDefer.models.types.action_type.swipe.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: Locate,
    title: i18nDefer.models.types.action_type.set_unit_location.title,
    shortTitle: i18nDefer.models.types.action_type.set_unit_location.short_title,
    value: CopilotDocV1.Type.SetUnitLocation,
    alternativeValue: '设置单位坐标',
    description: i18nDefer.models.types.action_type.set_unit_location.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: Antenna,
    title: i18nDefer.models.types.action_type.skill_daemon.title,
    shortTitle: i18nDefer.models.types.action_type.skill_daemon.short_title,
    value: CopilotDocV1.Type.SkillDaemon,
    alternativeValue: '摆完挂机',
    description: i18nDefer.models.types.action_type.skill_daemon.description,
    group: i18nDefer.models.types.action_group.battle_control,
  },
  {
    type: 'choice',
    icon: Pilcrow,
    title: i18nDefer.models.types.action_type.output.title,
    shortTitle: i18nDefer.models.types.action_type.output.short_title,
    value: CopilotDocV1.Type.Output,
    alternativeValue: '打印',
    description: i18nDefer.models.types.action_type.output.description,
    group: i18nDefer.models.types.action_group.miscellaneous,
  },
]

export const ACTION_TYPES_BY_GROUP = groupBy(ACTION_TYPES, (item) => item.group.toString())
export const ACTION_TYPE_ITEMS = Object.values(ACTION_TYPES_BY_GROUP).flatMap((items) => [
  { type: 'header' as const, header: items[0].group },
  ...items,
])

export const validTypesFollowingBulletTime = [
  CopilotDocV1.Type.Deploy,
  CopilotDocV1.Type.Skill,
  CopilotDocV1.Type.Retreat,
]

const notFoundActionType: Omit<ActionType, 'value'> & { value: 'Unknown' } = {
  type: 'choice',
  icon: CircleHelp,
  title: i18nDefer.models.types.action_type.unknown.title,
  shortTitle: i18nDefer.models.types.action_type.unknown.short_title,
  value: 'Unknown',
  alternativeValue: '',
  description: i18nDefer.models.types.action_type.unknown.description,
  group: i18nDefer.models.types.action_group.unknown,
}

export const findActionType = (type?: string) => {
  if (!type) return notFoundActionType
  return ACTION_TYPES.find((item) => item.value === type || item.alternativeValue === type) || notFoundActionType
}

export type ActionConditionType =
  | 'costs'
  | 'costChanges'
  | 'kills'
  | 'cooling'
  | 'intermediatePreDelay'
  | 'intermediatePostDelay'

export const ACTION_CONDITIONS: Record<
  ActionConditionType,
  { title: () => string; icon: IconValue; description: () => string }
> = {
  // 注意这里 intermediatePreDelay/intermediatePostDelay 和动作里 preDelay/rearDelay 的含义是反过来的！！！
  // 主要是便于设计 UI 和易于让用户理解
  intermediatePreDelay: {
    title: i18nDefer.models.types.action_condition.intermediate_pre_delay.title,
    icon: Clock,
    description: i18nDefer.models.types.action_condition.intermediate_pre_delay.description,
  },
  intermediatePostDelay: {
    title: i18nDefer.models.types.action_condition.intermediate_post_delay.title,
    icon: Clock,
    description: i18nDefer.models.types.action_condition.intermediate_post_delay.description,
  },
  costs: {
    title: i18nDefer.models.types.action_condition.costs.title,
    icon: DollarSign,
    description: i18nDefer.models.types.action_condition.costs.description,
  },
  costChanges: {
    title: i18nDefer.models.types.action_condition.cost_changes.title,
    icon: DollarSign,
    description: i18nDefer.models.types.action_condition.cost_changes.description,
  },
  kills: {
    title: i18nDefer.models.types.action_condition.kills.title,
    icon: Locate,
    description: i18nDefer.models.types.action_condition.kills.description,
  },
  cooling: {
    title: i18nDefer.models.types.action_condition.cooling.title,
    icon: Users,
    description: i18nDefer.models.types.action_condition.cooling.description,
  },
}
