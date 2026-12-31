import { cloneElement, isValidElement, type ReactElement, type ReactNode, type RefObject } from 'react'
import type { MenuItemProps } from './Menu'
import { Button } from './Button'

export type Option = ReactElement<
  Pick<
    MenuItemProps,
    | 'roleStructure'
    | 'tabIndex'
    | 'selected'
    | 'disabled'
    | 'shouldDismissPopover'
    | 'id'
    | 'aria-selected'
    | 'className'
  >
>
export function asOption(node: Option, selected = node.props.selected, id?: string, tabIndex = -1) {
  return cloneElement(node, {
    roleStructure: 'listoption',
    tabIndex,
    'aria-selected': !!selected,
    selected,
    ...(id && { id }),
  })
}

export function trigger(children: ReactNode) {
  return isValidElement(children) ? children : <Button>{children}</Button>
}

export function restoreTriggerFocus(button: RefObject<HTMLButtonElement>, closingPopup?: HTMLElement | null) {
  requestAnimationFrame(() => {
    // Escape can leave focus inside the exiting popup. Don't override an outside press on another field.
    const focused = document.activeElement
    if (focused === document.body || closingPopup?.contains(focused)) button.current?.focus({ preventScroll: true })
  })
}
