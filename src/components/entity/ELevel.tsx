import { H4, Tag } from 'components/ui/Display'
import { FC } from 'react'

import { EDifficulty } from 'components/entity/EDifficulty'
import { Level, OpDifficulty } from 'models/operation'

import { useTranslation } from '../../i18n/i18n'
import { isCustomLevel } from '../../models/level'
import s from './Level.module.css'

export const NeoELevel: FC<{
  className?: string
  level: Level
}> = ({ level }) => {
  const t = useTranslation()
  let { catOne, catTwo, catThree } = level

  if (isCustomLevel(level)) {
    catOne = t.components.entity.ELevel.custom_level
    catTwo = ''
    catThree = level.name
  }

  return (
    <Tag className={s.compact}>
      <div className={s.summary}>
        <div className={s.summaryText}>
          <span className={s.stage}>{catThree}</span>
          {catTwo && (
            <>
              {' | '}
              <span>{catTwo}</span>
            </>
          )}
          {' | '}
          <span>{catOne}</span>
        </div>
      </div>
    </Tag>
  )
}

export const ELevel: FC<{
  className?: string
  level: Level
}> = ({ level }) => {
  const t = useTranslation()
  let { catOne, catTwo, catThree } = level

  if (isCustomLevel(level)) {
    catOne = t.components.entity.ELevel.custom_level
    catTwo = ''
    catThree = level.name
  }

  return (
    <Tag className={s.level}>
      <div className={s.details}>
        <div className={s.stageColumn}>
          <H4 className={s.stage}>{catThree}</H4>
        </div>
        <div className={s.categories}>
          <span className={s.category}>{catOne}</span>
          <span>{catTwo}</span>
        </div>
      </div>
    </Tag>
  )
}

export const EDifficultyLevel: FC<{
  level: Level
  difficulty?: OpDifficulty
}> = ({ level, difficulty = OpDifficulty.UNKNOWN }) => {
  return (
    <div className={s.badges}>
      <ELevel level={level} />
      <EDifficulty difficulty={difficulty} />
    </div>
  )
}
