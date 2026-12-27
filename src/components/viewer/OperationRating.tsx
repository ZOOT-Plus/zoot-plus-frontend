import { Icon, IconSize, PopoverInteractionKind, Tooltip } from '@blueprintjs/core'

import clsx from 'clsx'
import { FC } from 'react'

import { Operation } from 'models/operation'
import { ratingLevelToString } from 'models/rating'

import { useTranslation } from '../../i18n/i18n'

type PickedOperation = Pick<Operation, 'notEnoughRating' | 'ratingRatio' | 'ratingLevel' | 'like' | 'dislike'>

const GetLevelDescription: FC<{
  operation: PickedOperation
  layout?: 'horizontal' | 'vertical'
}> = ({ operation, layout }) => {
  const t = useTranslation()
  const likePercent = Math.round((operation.like / (operation.like + operation.dislike)) * 100)
  const likeRatio = `${operation.like}/${operation.like + operation.dislike}`

  return operation.notEnoughRating ? (
    layout === 'vertical' ? (
      <span>{t.components.viewer.OperationRating.not_enough_ratings_long}</span>
    ) : (
      <span>{t.components.viewer.OperationRating.not_enough_ratings_short}</span>
    )
  ) : (
    <Tooltip
      className="!inline-block !mt-0"
      interactionKind={PopoverInteractionKind.HOVER}
      content={t.components.viewer.OperationRating.liked_percentage({
        percent: likePercent,
        ratio: likeRatio,
      })}
      placement="bottom-start"
    >
      {ratingLevelToString(operation.ratingLevel)}
    </Tooltip>
  )
}

export const OperationRating: FC<{
  operation: PickedOperation
  layout?: 'horizontal' | 'vertical'
  className?: string
}> = ({ operation, layout = 'vertical', className }) => {
  const size = layout === 'horizontal' ? IconSize.STANDARD : IconSize.LARGE
  return (
    <div
      className={clsx(
        'flex',
        layout === 'horizontal' && 'flex-row-reverse',
        layout === 'vertical' && 'flex-col',
        className,
      )}
    >
      {!operation.notEnoughRating && (
        <span className="inline-flex" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((index) => {
            const fill = operation.ratingRatio * 5 - index
            const star = <Icon size={size} icon="star" className="text-yellow-500" />
            return (
              <span key={index} className="relative inline-flex">
                {fill >= 1 ? (
                  star
                ) : (
                  <Icon size={size} icon="star-empty" className="text-zinc-600 dark:text-slate-100" />
                )}
                {fill > 0 && fill < 1 && (
                  <span
                    className="absolute inset-y-0 left-0 inline-flex overflow-hidden"
                    style={{ width: fill * size }}
                  >
                    {star}
                  </span>
                )}
              </span>
            )
          })}
        </span>
      )}
      <div
        className={clsx(
          'text-sm text-zinc-500 dark:text-slate-100',
          layout === 'horizontal' && !operation.notEnoughRating && 'mr-1.5',
        )}
      >
        <GetLevelDescription layout={layout} operation={operation} />
      </div>
    </div>
  )
}
