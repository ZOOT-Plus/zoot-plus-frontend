import { useRef, type ComponentProps, type ReactNode } from 'react'
import { Clock, UserRound } from 'lucide-react'

import { Card, H4 } from './ui/Display'
import { Icon } from './ui/Icon'
import { Tooltip } from './ui/Popover'
import { ReLink } from './ReLink'
import { RelativeTime } from './RelativeTime'
import { UserName } from './UserName'
import s from './OperationCard.module.css'

interface PreviewProps {
  grid: boolean
  search: ComponentProps<typeof ReLink>['search']
  title: string
  badges: ReactNode
  level?: ReactNode
  description?: string
  operators?: ReactNode
  stats: ReactNode
  time: ComponentProps<typeof RelativeTime>['moment']
  author: ComponentProps<typeof UserName>
}

export function PreviewCard({
  grid,
  search,
  title,
  badges,
  level,
  description,
  operators,
  stats,
  time,
  author,
}: PreviewProps) {
  const link = useRef<HTMLAnchorElement>(null)
  const heading = (
    <H4 className={grid ? s.title : s.rowTitle} tabIndex={-1}>
      <ReLink
        ref={link}
        search={search}
        className={s.link}
        onKeyDown={(event) => {
          if (event.key === ' ') {
            event.preventDefault()
            if (!event.repeat) event.currentTarget.click()
          }
        }}
      >
        {title}
      </ReLink>
      {badges}
    </H4>
  )
  const date = (
    <div>
      <Icon icon={Clock} className={s.metaIcon} />
      <RelativeTime moment={time} />
    </div>
  )
  const user = (
    <div className={s.author}>
      <Icon icon={UserRound} className={s.metaIcon} />
      <UserName {...author} />
    </div>
  )
  const summary = <div className={s.summary}>{description}</div>

  return (
    <Card
      interactive
      elevation={2}
      className={grid ? s.card : undefined}
      onClick={(event) => {
        // Clicks on the rest of the card use its real title link. Never intercept nested links.
        if (event.defaultPrevented || (event.target as Element).closest('a,button')) return
        link.current?.focus({ preventScroll: true })
        link.current?.click()
      }}
    >
      {grid ? (
        <>
          <Tooltip content={title} className={s.ellipsis}>
            {heading}
          </Tooltip>
          {level}
          <div className={s.description}>{summary}</div>
          {operators}
          {level ? (
            <>
              <div className={s.footer}>{stats}</div>
              <div className={s.footer}>
                {date}
                {user}
              </div>
            </>
          ) : (
            <div className={s.footer}>
              {stats}
              {date}
              {user}
            </div>
          )}
        </>
      ) : (
        <>
          <div className={s.header}>
            <div className={s.identity}>
              {heading}
              {level}
            </div>
            <div className={s.metadata}>
              {stats}
              {date}
              {user}
            </div>
          </div>
          <div className={s.columns}>
            {summary}
            {operators}
          </div>
        </>
      )}
    </Card>
  )
}
