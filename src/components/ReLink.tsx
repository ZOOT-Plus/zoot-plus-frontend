import { forwardRef } from 'react'
import { Link, useSearchParams, type LinkProps } from 'react-router-dom'

type Detail = { op: number } | { opset: number }

// Keep the current filters (and parent set when opening a nested operation).
export const ReLink = forwardRef<HTMLAnchorElement, Omit<LinkProps, 'to'> & { search: Detail }>(
  ({ search, ...props }, ref) => {
    const [current] = useSearchParams()
    const params = new URLSearchParams(current)
    if ('op' in search) params.set('op', String(search.op))
    else params.set('opset', String(search.opset))
    return <Link ref={ref} {...props} to={{ search: params.toString() }} />
  },
)
ReLink.displayName = 'ReLink'
