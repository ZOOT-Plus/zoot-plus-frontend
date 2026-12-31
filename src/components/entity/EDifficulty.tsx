import { Tag } from 'components/ui/Display'
import { Tooltip } from 'components/ui/Popover'
import clsx from 'clsx'
import { FC, ReactNode } from 'react'

import { OpDifficulty, OpDifficultyBitFlag } from 'models/operation'

import { useTranslation } from '../../i18n/i18n'
import s from './Level.module.css'

const DifficultyTag: FC<{
  tooltip?: string | JSX.Element
  content: ReactNode
  hardLevel?: boolean
}> = ({ tooltip, content, hardLevel }) => {
  return (
    <Tooltip placement="bottom" content={<div className={s.tooltip}>{tooltip}</div>}>
      <Tag className={clsx(s.difficulty, hardLevel && s.hard)}>{content}</Tag>
    </Tooltip>
  )
}

export const EDifficulty: FC<{
  difficulty: OpDifficulty
}> = ({ difficulty }) => {
  const t = useTranslation()
  const descriptions = {
    regular: {
      title: t.components.entity.EDifficulty.regular,
      description: t.components.entity.EDifficulty.regular_description,
    },
    hard: {
      title: t.components.entity.EDifficulty.hard,
      description: t.components.entity.EDifficulty.hard_description,
    },
  }

  if (difficulty === OpDifficulty.UNKNOWN) {
    return <></>
  }

  const children: JSX.Element[] = []

  if (difficulty & OpDifficultyBitFlag.REGULAR) {
    children.push(
      <DifficultyTag key="regular" tooltip={descriptions.regular.description} content={descriptions.regular.title} />,
    )
  }

  if (difficulty & OpDifficultyBitFlag.HARD) {
    children.push(
      <DifficultyTag key="hard" tooltip={descriptions.hard.description} content={descriptions.hard.title} hardLevel />,
    )
  }

  return <span className={s.difficulties}>{children}</span>
}
