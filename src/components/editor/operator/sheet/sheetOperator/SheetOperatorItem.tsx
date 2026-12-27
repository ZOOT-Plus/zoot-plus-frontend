import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Popover } from 'components/ui/Popover'
import { Pin, PinOff, TriangleAlert } from 'lucide-react'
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
import s from '../SheetOperator.module.css'
import sheet from '../EditorSheet.module.css'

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
  const labels = t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem
  const pinLabel = pinned
    ? labels.remove_from_favorites
    : replacement
      ? labels.will_replace_operator
      : t.components.editor2.OperatorItem.add_to_favorites

  const onOperatorSelect = () => {
    if (grouped) {
      AppToaster.show({
        message: t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.operator_in_group({ name }),
        intent: 'danger',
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
      className={clsx(sheet.operator, s.tile)}
      data-selected={selectedInView || undefined}
      elevation={grouped ? 0 : 2}
      interactive={!selectedInView}
      onClick={onOperatorSelect}
    >
      <>
        <OperatorAvatar className={s.avatar} identity={config} name={config.name} size="large" />
        <p className={sheet.operatorName}>{name}</p>

        {(showFavorite || (selected && (!favoriteId || pinned || replacement))) && (
          <div className={s.favorite} onClick={(e) => e.stopPropagation()} role="presentation">
            <Popover
              content={
                <Button minimal onClick={onPinnedChange}>
                  <Icon icon={pinned ? Pin : TriangleAlert} className={clsx(pinned && s.pinned)} />
                  <span>{pinLabel}</span>
                </Button>
              }
              disabled={!pinned && !replacement}
            >
              <button
                type="button"
                aria-label={pinLabel}
                className={s.pin}
                onClick={!pinned && !replacement ? onPinnedChange : undefined}
              >
                <Icon icon={pinned ? Pin : PinOff} className={clsx(pinned && s.pinned)} />
              </button>
            </Popover>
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
        <div className={s.status}>
          <Icon icon={TriangleAlert} size={12} className={s.info} />
          <p className={s.grouped}>{t.components.editor.operator.sheet.sheetOperator.SheetOperatorItem.in_group}</p>
        </div>
      )}
    </Card>
  )
}
