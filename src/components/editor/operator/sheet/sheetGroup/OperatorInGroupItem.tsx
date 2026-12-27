import { Card } from 'components/ui/Display'
import { FC } from 'react'

import { useLocalizedOperatorName } from 'models/operator'

import { OperatorAvatar } from '../../../../OperatorAvatar'
import { Operator } from '../../EditorSheet'
import { SkillAboutTrigger } from '../SheetOperatorSkillAbout'
import s from '../SheetGroup.module.css'

export interface OperatorInGroupItemProp {
  operatorInfo: Operator
  onOperatorSkillChange?: (operatorInfo: Operator) => void
}

export const OperatorInGroupItem: FC<OperatorInGroupItemProp> = ({
  onOperatorSkillChange,
  operatorInfo: { name, ...restField },
}) => (
  <Card className={s.member}>
    <>
      <div className={s.identity}>
        <OperatorAvatar identity={{ name, role: restField.role }} name={name} size="large" />
        <p className={s.memberName}>{useLocalizedOperatorName(name)}</p>
      </div>
      {!!onOperatorSkillChange && (
        <SkillAboutTrigger operator={{ name, ...restField }} onSkillChange={onOperatorSkillChange} />
      )}
    </>
  </Card>
)
