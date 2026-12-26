import { Button, Card, Icon, Intent, PopoverNext } from '@blueprintjs/core'

import clsx from 'clsx'
import { useAtomValue, useSetAtom } from 'jotai'
import { FC } from 'react'

import { AppToaster } from 'components/Toaster'
import { CopilotDocV1 } from 'models/copilot.schema'
import {
  getOperatorConfig,
  isSameOperatorConfig,
  matchOperatorIdentity,
  useLocalizedOperatorName,
} from 'models/operator'
import { favOperatorAtom, favOperatorsWithIdAtom } from 'store/useFavOperators'

import { useTranslation } from '../../../../../i18n/i18n'
import { OperatorAvatar } from '../../../../OperatorAvatar'
import { SkillAboutTrigger } from '../SheetOperatorSkillAbout'
import { useSheet } from '../SheetProvider'

export interface SheetOperatorItemProp {
  config: CopilotDocV1.Operator
  favoriteId?: string
}

export const SheetOperatorItem: FC<SheetOperatorItemProp> = ({ config, favoriteId }) => {
  const t = useTranslation()
  const name = useLocalizedOperatorName(config.name)
  const { existedOperators, existedGroups, submitOperatorInSheet, submitOperators, removeOperator } = useSheet()
  const favOperators = useAtomValue(favOperatorsWithIdAtom)
  const setFavOperators = useSetAtom(favOperatorAtom)

  const matches = (op: CopilotDocV1.Operator) => matchOperatorIdentity(op, config)
  // A different saved configuration is an update, not a request to deselect the current operator.
  const showFavorite = !!favoriteId && !!submitOperators
  const isSelected = showFavorite ? (op: CopilotDocV1.Operator) => isSameOperatorConfig(op, config) : matches
  const operatorIndex = existedOperators.findIndex(isSelected)
  const selected = operatorIndex !== -1
  const grouped = !selected && existedGroups.some((group) => group.opers?.some(isSelected))
  const selectedInView = selected || grouped
  const variants = favOperators.filter(matches)
  const operator = existedOperators[operatorIndex] ?? config
  const pinned = variants.find((fav) => (!favoriteId || fav.id === favoriteId) && isSameOperatorConfig(fav, operator))
  const replacement = variants.length === 1 ? variants[0] : undefined

  const onOperatorSelect = () => {
    if (grouped) {
      AppToaster.show({
        message: t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.operator_in_group({ name }),
        intent: Intent.DANGER,
      })
    } else if (selected) {
      removeOperator(operatorIndex)
    } else {
      const value = !favoriteId && variants.length ? getOperatorConfig(variants[0]) : config
      if (submitOperators) submitOperators([value], !!favoriteId || !!variants.length)
      else submitOperatorInSheet(value)
    }
  }

  const updateFavOperator = () => {
    const { skill, skillUsage, skillTimes, ...rest } = operator
    const formattedValue = {
      ...rest,
      skill: skill ?? 1,
      skillUsage: skillUsage || 0,
      skillTimes: skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes ? skillTimes || 1 : undefined,
    }
    setFavOperators(
      replacement
        ? favOperators.map((fav) => (fav.id === replacement.id ? formattedValue : fav))
        : [...favOperators, formattedValue],
    )
    submitOperatorInSheet(formattedValue)
  }

  const onPinnedChange = () => {
    if (pinned) setFavOperators(favOperators.filter((fav) => fav.id !== pinned.id))
    else updateFavOperator()
  }

  return (
    <Card
      className={clsx(
        'flex items-center w-full h-full relative cursor-pointer flex-col',
        selectedInView && 'scale-90 bg-gray-200',
      )}
      elevation={grouped ? 0 : 2}
      interactive={!selectedInView}
      onClick={onOperatorSelect}
    >
      <>
        <OperatorAvatar className="mt-3" identity={config} name={config.name} size="large" />
        <p
          className={clsx(
            'mt-1 font-bold leading-tight text-center',
            'break-words', // Allow text to break to next line
          )}
        >
          {name}
        </p>

        {(showFavorite || (selected && (!favoriteId || pinned || replacement))) && (
          <div className="absolute top-2 right-2" onClick={(e) => e.stopPropagation()} role="presentation">
            <PopoverNext
              content={
                <Button minimal onClick={onPinnedChange}>
                  <Icon icon={pinned ? 'pin' : 'warning-sign'} className={clsx(pinned && '-rotate-45')} />
                  <span>
                    {pinned
                      ? t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.remove_from_favorites
                      : t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.will_replace_operator}
                  </span>
                </Button>
              }
              disabled={!pinned && !replacement}
            >
              <Icon
                icon={pinned ? 'pin' : 'unpin'}
                className={clsx(pinned && '-rotate-45')}
                onClick={!pinned && !replacement ? onPinnedChange : undefined}
              />
            </PopoverNext>
          </div>
        )}
      </>
      {showFavorite && !selected && (
        <span>{t.components.editor.operator.EditorOperatorSkill.skill_number({ count: config.skill ?? 0 })}</span>
      )}
      {selected && (
        <SkillAboutTrigger
          {...{
            operator,
            onSkillChange: (value) => submitOperatorInSheet(value),
            disabled: grouped,
          }}
        />
      )}
      {grouped && (
        <div className={clsx('flex mt-1 text-gray-500 items-center text-xs')}>
          <Icon icon="warning-sign" size={12} className="flex items-center mr-1" />
          <p className="font-semibold">{t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.in_group}</p>
        </div>
      )}
    </Card>
  )
}
