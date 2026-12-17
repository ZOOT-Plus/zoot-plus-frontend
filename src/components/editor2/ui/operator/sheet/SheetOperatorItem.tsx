import { Button, Card, Icon, Intent } from '@blueprintjs/core'

import clsx from 'clsx'
import { useSetAtom } from 'jotai'
import { FC } from 'react'

import { MasteryIcon } from 'components/MasteryIcon'
import { AppToaster } from 'components/Toaster'
import { DetailedSelectChoice } from 'components/editor/DetailedSelect'
import { CopilotDocV1 } from 'models/copilot.schema'
import {
  getEliteIconUrl,
  getModuleName,
  isSameOperatorConfig,
  operatorSkillUsages,
  useLocalizedOperatorName,
} from 'models/operator'

import { useTranslation } from '../../../../../i18n/i18n'
import { OperatorAvatar } from '../../../../OperatorAvatar'
import { editorFavOperatorsAtom } from '../../../core/models/favorite'

export interface SheetOperatorItemProp {
  operator: CopilotDocV1.Operator
  fromFavorites: boolean
  selected: boolean
  grouped: boolean
  onSelect: () => void
}

const skillDic = operatorSkillUsages as DetailedSelectChoice[]

export const SheetOperatorItem: FC<SheetOperatorItemProp> = ({
  operator,
  fromFavorites,
  selected,
  grouped,
  onSelect,
}) => {
  const { name, requirements } = operator
  const t = useTranslation()
  const setFavOperators = useSetAtom(editorFavOperatorsAtom)

  const onOperatorSelect = () => {
    if (!fromFavorites && grouped) {
      AppToaster.show({
        message: t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.operator_in_group({ name }),
        intent: Intent.DANGER,
      })
      return
    }
    onSelect()
  }

  const removeFromFavorites = () => {
    setFavOperators((prev) => {
      const index = prev.findIndex((fav) => isSameOperatorConfig(fav, operator))
      return prev.filter((_, i) => i !== index)
    })
    AppToaster.show({
      message: t.components.editor2.OperatorItem.removed_from_favorites,
      intent: 'success',
    })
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
        <div className="relative">
          <OperatorAvatar
            className="!h-12 !w-12 shrink-0"
            identity={operator}
            name={name}
            size="large"
            sourceSize={96}
          />
          <OperatorLevelBadge requirements={requirements} />
        </div>
        {fromFavorites && (
          <Button
            minimal
            small
            icon="pin"
            className="absolute right-1 top-1 z-10 -rotate-45"
            title={t.components.editor2.OperatorItem.remove_from_favorites}
            onClick={(event) => {
              event.stopPropagation()
              removeFromFavorites()
            }}
          />
        )}
        <p
          className={clsx(
            'max-w-full text-xs font-bold leading-tight text-center',
            'break-words', // Allow text to break to next line
          )}
        >
          {useLocalizedOperatorName(name)}
        </p>
        {fromFavorites && <SheetOperatorSkillAbout operator={operator} />}
        {grouped && (
          <div className={clsx('flex text-gray-500 items-center text-xs')}>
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

export const SheetOperatorSkillAbout: FC<{ operator: CopilotDocV1.Operator }> = ({ operator }) => {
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
        <Icon
          icon={skillDic.find((item) => item.value === operator.skillUsage)?.icon}
          className="flex items-center"
          size={12}
        />
      )}
      {operator.skillTimes && <p>×{operator.skillTimes}</p>}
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

export const OperatorLevelBadge: FC<{ requirements?: CopilotDocV1.Requirements }> = ({ requirements }) => {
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
