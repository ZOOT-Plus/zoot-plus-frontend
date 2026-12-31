import clsx from 'clsx'
import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef, type HTMLAttributes, type ReactNode } from 'react'

import { Icon, type IconValue, type Intent } from './Icon'
import s from './Display.module.css'

function heading(Element: 'h2' | 'h3' | 'h4' | 'h5' | 'h6') {
  return function Heading({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
    return <Element className={clsx(s.heading, className)} {...props} />
  }
}

export const H2 = heading('h2')
export const H3 = heading('h3')
export const H4 = heading('h4')
export const H5 = heading('h5')
export const H6 = heading('h6')

export function Divider({ className }: { className?: string }) {
  return <hr className={clsx(s.divider, className)} />
}

type CardProps = HTMLAttributes<HTMLDivElement> & { interactive?: boolean; elevation?: number }

export const Card = forwardRef<HTMLDivElement, CardProps>(({ interactive, elevation, className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={clsx(s.card, className)}
      data-elevation={elevation}
      data-interactive={interactive || undefined}
      {...props}
    />
  )
})
Card.displayName = 'Card'

interface TagProps extends ComponentPropsWithoutRef<'span'> {
  intent?: Intent
  icon?: IconValue
  minimal?: boolean
  onRemove?: () => void
}

export function Tag({ icon, intent = 'none', minimal, onRemove, children, className, ...props }: TagProps) {
  return (
    <span className={clsx(s.tag, className)} data-intent={intent} data-minimal={minimal || undefined} {...props}>
      <Icon icon={icon} size={12} />
      <span>{children}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="×">
          <X size={14} />
        </button>
      )}
    </span>
  )
}

export interface CalloutProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  intent?: Intent
  icon?: IconValue
  title?: ReactNode
  minimal?: boolean
  compact?: boolean
}

export const statusIcons = { danger: CircleX, warning: TriangleAlert, primary: Info, success: CircleCheck, none: null }

export function Callout({
  className,
  intent = 'none',
  icon = statusIcons[intent],
  title,
  compact,
  minimal,
  children,
  ...props
}: CalloutProps) {
  return (
    <div
      className={clsx(s.callout, className)}
      data-intent={intent}
      data-compact={compact || undefined}
      data-minimal={minimal || undefined}
      data-with-icon={!!icon || undefined}
      {...props}
    >
      <Icon icon={icon} className={s.statusIcon} />
      {title && <H5>{title}</H5>}
      {children}
    </div>
  )
}

interface EmptyProps {
  children?: ReactNode
  icon?: IconValue
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
  layout?: 'horizontal' | 'vertical'
}

export function NonIdealState({ icon, title, description, action, layout, className, children }: EmptyProps) {
  return (
    <div className={clsx(s.empty, className)} data-layout={layout}>
      {icon && (
        <div className={s.visual}>
          <Icon icon={icon} size={48} />
        </div>
      )}
      {(title || description) && (
        <div>
          {title && <H4>{title}</H4>}
          {description && <div>{description}</div>}
        </div>
      )}
      {action}
      {children}
    </div>
  )
}

export function Spinner({
  size = 50,
  value,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { size?: number; value?: number }) {
  return (
    <span className={clsx(s.spinner, className)} {...props}>
      <progress value={value} max={1} />
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
        <circle cx="16" cy="16" r="14" opacity=".18" />
        <circle
          data-progress=""
          cx="16"
          cy="16"
          r="14"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - (value ?? 0.3)}
          strokeLinecap="round"
          transform="rotate(-90 16 16)"
        />
      </svg>
    </span>
  )
}
