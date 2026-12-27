import clsx from 'clsx'
import { LoaderCircle } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'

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

function buttonParts<T extends Appearance>({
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
  ...props
}: T) {
  return {
    ...props,
    className: clsx(s.button, className),
    'data-button': '',
    'data-size': small ? 'sm' : large ? 'lg' : undefined,
    'data-variant': minimal ? 'minimal' : outlined ? 'outline' : undefined,
    'data-fill': fill || undefined,
    'data-intent': intent || 'none',
    'data-active': active || undefined,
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
  <button type="button" ref={ref} disabled={props.disabled || props.loading} {...buttonParts(props)} />
))
Button.displayName = 'Button'

export const AnchorButton = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'> & Appearance>((props, ref) => {
  const disabled = props.disabled || props.loading
  const { children, ...parts } = buttonParts(props)
  return (
    <a
      ref={ref}
      {...parts}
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
