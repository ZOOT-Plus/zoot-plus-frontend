import { Tooltip, TooltipProps } from 'components/ui/Popover'
import { useSyncExternalStore } from 'react'

import { formatDateTime, formatRelativeTime } from '../utils/times'

interface RelativeTimeProps {
  moment: string | number | Date
  className?: string
  TooltipProps?: Omit<TooltipProps, 'content'>
}

const subscribers = new Set<() => void>()
let timer: number

function tick() {
  if (!document.hidden) subscribers.forEach((update) => update())
}

function subscribe(update: () => void) {
  if (!subscribers.size) {
    timer = window.setInterval(tick, 5000)
    document.addEventListener('visibilitychange', tick)
  }
  subscribers.add(update)
  return () => {
    subscribers.delete(update)
    if (!subscribers.size) {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }
}

export function RelativeTime({ moment, className, TooltipProps }: RelativeTimeProps) {
  const timestamp = new Date(moment).getTime()
  const formattedDate = formatDateTime(timestamp)
  const relativeTime = useSyncExternalStore(subscribe, () => formatRelativeTime(timestamp))

  return (
    <Tooltip content={formattedDate} {...TooltipProps} disabled={!formattedDate}>
      <time className={className} dateTime={Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined}>
        {relativeTime}
      </time>
    </Tooltip>
  )
}
