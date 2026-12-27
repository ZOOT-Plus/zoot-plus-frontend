import clsx from 'clsx'
import { LoaderCircle } from 'lucide-react'
import {
  forwardRef,
  useState,
  type ComponentPropsWithoutRef,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

import { Icon, type IconValue, type Intent } from './Icon'
import s from './Button.module.css'

interface Appearance {
  icon?: IconValue
  rightIcon?: IconValue
  text?: ReactNode
  children?: ReactNode
  minimal?: boolean
  outlined?: boolean
  active?: boolean
  small?: boolean
  large?: boolean
  intent?: Intent
  fill?: boolean
  loading?: boolean
  disabled?: boolean
  className?: string
}

export type ButtonProps = ComponentPropsWithoutRef<'button'> & Appearance

function useButtonParts<T extends Appearance & HTMLAttributes<HTMLElement>>({
  icon,
  rightIcon,
  text,
  children,
  minimal,
  outlined,
  active,
  small,
  large,
  intent,
  fill,
  loading,
  disabled,
  className,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: T) {
  const [pressedKey, setPressedKey] = useState<string>()
  const unavailable = disabled || loading
  return {
    ...props,
    // Both buttons activate on release, not on each repeated Enter keydown.
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      onKeyDown?.(event)
      if (unavailable || event.defaultPrevented || (event.key !== 'Enter' && event.key !== ' ')) return
      event.preventDefault()
      setPressedKey(event.key)
    },
    onKeyUp(event: KeyboardEvent<HTMLElement>) {
      onKeyUp?.(event)
      if (event.key !== pressedKey) return
      setPressedKey(undefined)
      if (!unavailable && !event.defaultPrevented) event.currentTarget.click()
    },
    onBlur(event: FocusEvent<HTMLElement>) {
      setPressedKey(undefined)
      onBlur?.(event)
    },
    className: clsx(s.button, className),
    'data-button': '',
    'data-size': small ? 'sm' : large ? 'lg' : undefined,
    'data-variant': minimal ? 'minimal' : outlined ? 'outline' : undefined,
    'data-fill': fill || undefined,
    'data-intent': intent || 'none',
    'data-active': (!unavailable && (active || !!pressedKey)) || undefined,
    'aria-busy': loading || undefined,
    children: (
      <>
        <Icon icon={icon} />
        {(!!text || !!children || text === 0 || children === 0) && (
          <span data-label="">
            {text}
            {children}
          </span>
        )}
        <Icon icon={rightIcon} />
        {loading && <LoaderCircle className={s.spinner} size={small ? 14 : 18} aria-hidden />}
      </>
    ),
  }
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => (
  <button type="button" ref={ref} disabled={props.disabled || props.loading} {...useButtonParts(props)} />
))
Button.displayName = 'Button'

export const AnchorButton = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'> & Appearance>((props, ref) => {
  const disabled = props.disabled || props.loading
  const { children, role = 'button', tabIndex = 0, ...parts } = useButtonParts(props)
  return (
    <a
      ref={ref}
      {...parts}
      role={role}
      tabIndex={disabled ? -1 : tabIndex}
      aria-disabled={disabled || undefined}
      href={disabled ? undefined : props.href}
      onClick={disabled ? undefined : props.onClick}
    >
      {children}
    </a>
  )
})
AnchorButton.displayName = 'AnchorButton'

export function ButtonGroup({ minimal, className, ...props }: ComponentPropsWithoutRef<'div'> & { minimal?: boolean }) {
  return <div className={clsx(s.group, minimal && s.minimal, className)} {...props} />
}
