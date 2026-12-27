import clsx from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { forwardRef, type HTMLAttributes, type ReactElement } from 'react'

import s from './Icon.module.css'

export type Intent = 'none' | 'primary' | 'success' | 'warning' | 'danger'
export type IconValue = LucideIcon | ReactElement | null | undefined | false

export interface IconProps extends HTMLAttributes<HTMLSpanElement> {
  icon: IconValue
  intent?: Intent
  size?: number
  filled?: boolean
}

export const Icon = forwardRef<HTMLSpanElement, IconProps>(
  ({ icon: Glyph, size = 16, intent, filled, color, className, style, ...props }, ref) => {
    if (!Glyph) return null
    if ('props' in Glyph) return Glyph
    return (
      <span
        ref={ref}
        data-icon=""
        aria-hidden="true"
        {...props}
        data-intent={intent}
        className={clsx(s.icon, className)}
        style={color ? { ...style, color } : style}
      >
        <Glyph size={size} fill={filled ? 'currentColor' : undefined} aria-hidden="true" />
      </span>
    )
  },
)
Icon.displayName = 'Icon'
