import clsx from 'clsx'
import { Check, ChevronRight } from 'lucide-react'
import { forwardRef, type HTMLAttributes, type ReactNode } from 'react'

import { Icon, type IconValue, type Intent } from './Icon'
import { Submenu } from './Popover'
import s from './Menu.module.css'

export function Menu({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="menu" className={clsx(s.menu, className)} {...props} />
}

export interface MenuItemProps extends HTMLAttributes<HTMLElement> {
  icon?: IconValue
  text?: ReactNode
  label?: ReactNode
  labelElement?: ReactNode
  intent?: Intent
  active?: boolean
  selected?: boolean
  disabled?: boolean
  multiline?: boolean
  roleStructure?: 'listoption'
  shouldDismissPopover?: boolean
  href?: string
  target?: string
  rel?: string
}

export const MenuItem = forwardRef<HTMLDivElement & HTMLAnchorElement, MenuItemProps>(
  (
    {
      text,
      icon,
      label,
      labelElement,
      intent = 'none',
      disabled,
      active,
      selected,
      children,
      href,
      className,
      multiline,
      roleStructure,
      shouldDismissPopover = true,
      onClick,
      ...props
    },
    ref,
  ) => {
    const option = roleStructure === 'listoption'
    const Element = href ? 'a' : 'div'
    const item = (
      <Element
        ref={ref}
        role={option ? 'option' : 'menuitem'}
        href={disabled ? undefined : href}
        tabIndex={disabled ? -1 : 0}
        className={clsx(s.item, className)}
        data-intent={intent}
        data-highlighted={active || undefined}
        data-multiline={multiline || undefined}
        data-dismiss-popover={(!disabled && !children && shouldDismissPopover) || undefined}
        aria-selected={option ? !!selected : undefined}
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : onClick}
        onKeyDown={(event) => {
          if (disabled || children || (event.key !== 'Enter' && event.key !== ' ')) return
          event.preventDefault()
          event.currentTarget.click()
        }}
        {...props}
      >
        <Icon icon={icon} />
        <span className={s.text}>{text}</span>
        {label && <span className={s.label}>{label}</span>}
        {labelElement}
        {selected && <Check size={16} className={s.check} aria-hidden />}
        {children && <ChevronRight size={16} aria-hidden />}
      </Element>
    )
    return children ? <Submenu content={<Menu>{children}</Menu>}>{item}</Submenu> : item
  },
)
MenuItem.displayName = 'MenuItem'

export function MenuDivider({ title, className }: { title?: ReactNode; className?: string }) {
  return title ? (
    <div className={clsx(s.heading, className)}>{title}</div>
  ) : (
    <hr className={clsx(s.separator, className)} />
  )
}
