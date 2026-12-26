import { Button, Card, Icon, Intent } from '@blueprintjs/core'

import clsx from 'clsx'
import { FC } from 'react'

import { MasteryIcon } from 'components/MasteryIcon'
import { AppToaster } from 'components/Toaster'
import { CopilotDocV1 } from 'models/copilot.schema'
import {
  findOperatorSkillUsage,
  getEliteIconUrl,
  getLocalizedOperatorName,
  getModuleName,
  useLocalizedOperatorName,
} from 'models/operator'

import { useTranslation } from '../../../../../i18n/i18n'
import { OperatorAvatar } from '../../../../OperatorAvatar'
import { useFavoriteOperatorControls } from '../../../core/models/favorite'

export interface SheetOperatorItemProp {
  operator: CopilotDocV1.Operator
  favoriteId?: string
  selected: boolean
  grouped: boolean
  onSelect: () => void
}

export const SheetOperatorItem: FC<SheetOperatorItemProp> = ({ operator, favoriteId, selected, grouped, onSelect }) => {
  const t = useTranslation()
  const { removeFavoriteOperator } = useFavoriteOperatorControls()

  const onOperatorSelect = () => {
    if (!favoriteId && grouped) {
      const name = getLocalizedOperatorName(operator.name)
      AppToaster.show({
        message: t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.operator_in_group({ name }),
        intent: Intent.DANGER,
      })
      return
    }
    onSelect()
  }

  return (
    <Card
      className={clsx(
        'flex items-center w-full h-full relative cursor-pointer flex-col !rounded-none',
        selected && 'scale-90 bg-gray-200',
      )}
      elevation={0}
      interactive={false}
      onClick={onOperatorSelect}
    >
      <div
        className={clsx(
          'flex min-h-0 grow w-full flex-col items-center justify-center px-2 py-3',
          grouped ? 'gap-1.5' : 'gap-2',
        )}
      >
        <SheetOperatorDetails operator={operator} showSkill={!!favoriteId} />
        {favoriteId && <UnpinButton onRemove={() => removeFavoriteOperator(favoriteId)} />}
        {grouped && (
          <div className="flex text-gray-500 items-center text-xs">
            <Icon icon="warning-sign" size={12} className="flex items-center mr-1" />
            <p className="font-semibold">
              {t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.in_group}
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}

export const UnpinButton = ({ onRemove }: { onRemove: () => void }) => (
  <Button
    minimal
    small
    icon="pin"
    className="absolute right-1 top-1 z-10 -rotate-45"
    title={useTranslation().components.editor2.OperatorItem.remove_from_favorites}
    onClick={(event) => {
      event.stopPropagation()
      onRemove()
    }}
  />
)

export const SheetOperatorDetails = ({
  operator,
  showSkill,
}: {
  operator: CopilotDocV1.Operator
  showSkill: boolean
}) => (
  <>
    <div className="relative">
      <OperatorAvatar
        className="!h-12 !w-12 shrink-0"
        identity={operator}
        name={operator.name}
        size="large"
        sourceSize={96}
        defer
      />
      <OperatorLevelBadge requirements={operator.requirements} />
    </div>
    <p className="max-w-full break-words text-center text-xs font-bold leading-tight">
      {useLocalizedOperatorName(operator.name)}
    </p>
    {showSkill && <SheetOperatorSkillAbout operator={operator} />}
  </>
)

const SheetOperatorSkillAbout: FC<{ operator: CopilotDocV1.Operator }> = ({ operator }) => {
  const t = useTranslation()

  return (
    <div className="flex mt-1 max-w-full flex-nowrap items-center justify-center text-xs text-gray-500 whitespace-nowrap">
      {!operator.skill && <Icon icon="info-sign" size={12} className="flex items-center mr-1" />}
      <p>
        {operator.skill
          ? t.models.operator.skill_number({ count: operator.skill })
          : t.components.editor.operator.sheet.SheetOperatorSkillAbout.not_set}
      </p>
      {operator.requirements?.skillLevel !== undefined &&
        (operator.requirements.skillLevel < 8 ? (
          <p className="ml-1">Lv.{operator.requirements.skillLevel}</p>
        ) : (
          <MasteryIcon
            className="ml-1 h-3 w-3"
            mastery={operator.requirements.skillLevel - 7}
            subClassName="fill-gray-300"
          />
        ))}
      {operator.skillUsage !== undefined && <p className="mx-1">·</p>}
      {operator.skillUsage !== undefined && (
        <Icon icon={findOperatorSkillUsage(operator.skillUsage).icon} className="flex items-center" size={12} />
      )}
      {operator.skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes && operator.skillTimes !== undefined && (
        <p>×{operator.skillTimes}</p>
      )}
      {operator.requirements?.module !== undefined && operator.requirements.module !== CopilotDocV1.Module.Default && (
        <>
          <p className="mx-1">·</p>
          {operator.requirements.module === CopilotDocV1.Module.Original ? (
            <Icon icon="small-square" size={12} />
          ) : (
            <p>{getModuleName(operator.requirements.module)}</p>
          )}
        </>
      )}
    </div>
  )
}

const OperatorLevelBadge: FC<{ requirements?: CopilotDocV1.Requirements }> = ({ requirements }) => {
  const level = requirements?.level
  const elite = requirements?.elite
  if (level === undefined && elite === undefined) {
    return null
  }

  return (
    <div className="pointer-events-none absolute -left-2 -top-2 flex flex-col items-center">
      {level !== undefined && (
        <div className="flex size-7 items-center justify-center rounded-full border-2 border-yellow-300 bg-black/70 text-sm font-semibold leading-none text-white shadow">
          {level}
        </div>
      )}
      {elite !== undefined && (
        <img
          className={clsx('h-5 w-5 object-contain drop-shadow', level !== undefined && '-mt-1')}
          src={getEliteIconUrl(elite)}
          alt=""
        />
      )}
    </div>
  )
}
