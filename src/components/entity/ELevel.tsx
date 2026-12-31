import { Tag } from 'components/ui/Display'

import { EDifficulty } from 'components/entity/EDifficulty'
import { Level, OpDifficulty } from 'models/operation'

import { useTranslation } from '../../i18n/i18n'
import { isCustomLevel } from '../../models/level'
import s from './Level.module.css'

interface DifficultyLevelProps {
  level: Level
  compact?: boolean
  difficulty?: OpDifficulty
}

export function EDifficultyLevel({ level, compact, difficulty = OpDifficulty.UNKNOWN }: DifficultyLevelProps) {
  const t = useTranslation().components.entity.ELevel
  const custom = isCustomLevel(level)
  const stage = custom ? level.name : level.catThree || level.stageId
  const category = custom ? t.custom_level : level.catOne
  const event = custom ? '' : level.catTwo
  return (
    <div className={s.badges}>
      {compact ? (
        <Tag className={s.compact}>
          <span className={s.summaryText}>
            <strong>{stage}</strong> | {event && event + ' | '}
            {category}
          </span>
        </Tag>
      ) : (
        <Tag className={s.level}>
          <div className={s.details}>
            <strong className={s.stage}>{stage}</strong>
            <div className={s.categories}>
              <span className={s.category}>{category}</span>
              <span>{event}</span>
            </div>
          </div>
        </Tag>
      )}
      <EDifficulty difficulty={difficulty} />
    </div>
  )
}
