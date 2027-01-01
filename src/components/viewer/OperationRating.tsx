import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { Star } from 'lucide-react'
import clsx from 'clsx'
import { FC } from 'react'

import { Operation } from 'models/operation'
import { ratingLevelToString } from 'models/rating'

import { useTranslation } from '../../i18n/i18n'
import s from './OperationRating.module.css'

type PickedOperation = Pick<Operation, 'notEnoughRating' | 'ratingRatio' | 'ratingLevel' | 'like' | 'dislike'>

const GetLevelDescription: FC<{
  operation: PickedOperation
  layout?: 'horizontal' | 'vertical'
}> = ({ operation, layout }) => {
  const t = useTranslation()
  const total = operation.like + operation.dislike
  const likePercent = total > 0 ? Math.round((operation.like / total) * 100) : 0
  const likeRatio = `${operation.like}/${total}`

  return (
    <>
      {operation.notEnoughRating ? (
        layout === 'vertical' ? (
          <span>{t.components.viewer.OperationRating.not_enough_ratings_long}</span>
        ) : (
          <span>{t.components.viewer.OperationRating.not_enough_ratings_short}</span>
        )
      ) : (
        <Tooltip
          className={s.hint}
          content={t.components.viewer.OperationRating.liked_percentage({
            percent: likePercent,
            ratio: likeRatio,
          })}
          placement="bottom-start"
        >
          {ratingLevelToString(operation.ratingLevel)}
        </Tooltip>
      )}
      {layout === 'vertical' && <div>{t.components.viewer.OperationRating.liked_count({ ratio: likeRatio })}</div>}
    </>
  )
}

export const OperationRating: FC<{
  operation: PickedOperation
  layout?: 'horizontal' | 'vertical'
  className?: string
}> = ({ operation, layout = 'vertical', className }) => {
  const size = layout === 'horizontal' ? 16 : 20
  return (
    <div className={clsx(s.rating, className)} data-layout={layout}>
      {!operation.notEnoughRating && (
        <span className={s.stars} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((index) => {
            const fill = operation.ratingRatio * 5 - index
            const star = <Icon size={size} icon={Star} filled className={s.filled} />
            return (
              <span key={index} className={s.star}>
                {fill >= 1 ? star : <Icon size={size} icon={Star} className={s.empty} />}
                {fill > 0 && fill < 1 && (
                  <span className={s.partial} style={{ width: fill * size }}>
                    {star}
                  </span>
                )}
              </span>
            )
          })}
        </span>
      )}
      <div className={s.description}>
        <GetLevelDescription layout={layout} operation={operation} />
      </div>
    </div>
  )
}
