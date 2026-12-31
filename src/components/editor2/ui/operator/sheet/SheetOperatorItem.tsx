import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Info, Pin, Square, TriangleAlert } from 'lucide-react'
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
import s from './SheetOperatorItem.module.css'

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
        intent: 'danger',
      })
      return
    }
    onSelect()
  }

  return (
    <Card className={clsx(s.card, selected && s.selected)} elevation={0} interactive={false} onClick={onOperatorSelect}>
      <div className={clsx(s.details, grouped && s.grouped)}>
        <SheetOperatorDetails operator={operator} selected={selected} showSkill={!!favoriteId} />
        {favoriteId && <UnpinButton onRemove={() => removeFavoriteOperator(favoriteId)} />}
        {grouped && (
          <div className={s.groupNotice}>
            <Icon icon={TriangleAlert} size={12} className={s.noticeIcon} />
            <p className={s.noticeText}>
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
    icon={Pin}
    className={s.unpin}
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
  selected,
}: {
  selected?: boolean
  operator: CopilotDocV1.Operator
  showSkill: boolean
}) => {
  const name = useLocalizedOperatorName(operator.name)
  return (
    <>
      <div className={s.portrait}>
        <OperatorAvatar
          className={s.avatar}
          identity={operator}
          name={operator.name}
          size="large"
          sourceSize={96}
          defer
        />
        <OperatorLevelBadge requirements={operator.requirements} />
      </div>
      {selected === undefined ? (
        <p className={s.name}>{name}</p>
      ) : (
        <button type="button" className={s.name} aria-pressed={selected}>
          {name}
        </button>
      )}
      {showSkill && <SheetOperatorSkillAbout operator={operator} />}
    </>
  )
}

const SheetOperatorSkillAbout: FC<{ operator: CopilotDocV1.Operator }> = ({ operator }) => {
  const t = useTranslation()

  return (
    <div className={s.skill}>
      {!operator.skill && <Icon icon={Info} size={12} className={s.noticeIcon} />}
      <p>
        {operator.skill
          ? t.models.operator.skill_number({ count: operator.skill })
          : t.components.editor.operator.sheet.SheetOperatorSkillAbout.not_set}
      </p>
      {operator.requirements?.skillLevel !== undefined &&
        (operator.requirements.skillLevel < 8 ? (
          <p className={s.skillLevel}>Lv.{operator.requirements.skillLevel}</p>
        ) : (
          <MasteryIcon
            className={s.mastery}
            mastery={operator.requirements.skillLevel - 7}
            subClassName={s.emptyMastery}
          />
        ))}
      {operator.skillUsage !== undefined && <p className={s.separator}>·</p>}
      {operator.skillUsage !== undefined && (
        <Icon icon={findOperatorSkillUsage(operator.skillUsage).icon} className={s.usage} size={12} />
      )}
      {operator.skillUsage === CopilotDocV1.SkillUsageType.ReadyToUseTimes && operator.skillTimes !== undefined && (
        <p>×{operator.skillTimes}</p>
      )}
      {operator.requirements?.module !== undefined && operator.requirements.module !== CopilotDocV1.Module.Default && (
        <>
          <p className={s.separator}>·</p>
          {operator.requirements.module === CopilotDocV1.Module.Original ? (
            <Icon icon={Square} filled size={12} />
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
    <div className={s.badges}>
      {level !== undefined && <div className={s.level}>{level}</div>}
      {elite !== undefined && <img className={s.elite} src={getEliteIconUrl(elite)} alt="" />}
    </div>
  )
}
