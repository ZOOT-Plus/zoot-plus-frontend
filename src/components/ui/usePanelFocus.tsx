import { useRef, type FocusEvent, type KeyboardEvent } from 'react'

import s from './usePanelFocus.module.css'

// Base UI cycles through descendants only. Include the panel before its first control.
export function usePanelFocus() {
  const panel = useRef<HTMLDivElement>(null)
  const stop = useRef<HTMLSpanElement>(null)
  const fieldFocusedFirst = useRef<boolean>()

  const panelProps = {
    ref: panel,
    initialFocus() {
      fieldFocusedFirst.current = undefined
      return panel.current
    },
    onFocus({ target, currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>) {
      fieldFocusedFirst.current ??= target !== currentTarget
      if (target !== stop.current) return
      // An auto-focused form also passes through the entry stop on each wrap.
      if (!fieldFocusedFirst.current || relatedTarget === currentTarget) target.tabIndex = -1
      currentTarget.focus({ preventScroll: true })
    },
    onBlur({ target, currentTarget }: FocusEvent<HTMLDivElement>) {
      if (target === currentTarget && stop.current) stop.current.tabIndex = 0
    },
    onKeyDown({ target, currentTarget, key, shiftKey }: KeyboardEvent<HTMLDivElement>) {
      if (target !== currentTarget || key !== 'Tab' || !shiftKey || stop.current?.tabIndex === -1) return
      // The opening Shift+Tab starts at the last control, then the browser steps back.
      const controls = currentTarget.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      )
      Array.from(controls)
        .reverse()
        .find((el) => el !== stop.current && el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
        ?.focus()
    },
  }

  // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focus immediately moves to the panel
  const tabStop = <span ref={stop} className={s.stop} tabIndex={0} />
  return { panelProps, tabStop }
}
