import { Popover as Floating } from '@base-ui/react/popover'
import { Tooltip as Hint } from '@base-ui/react/tooltip'
import clsx from 'clsx'
import { createContext, useContext, useRef, type ReactElement, type ReactNode } from 'react'

import { Button } from './Button'
import s from './Popover.module.css'

type Placement = 'top' | 'bottom' | 'right' | 'right-start' | 'bottom-start' | 'bottom-end'

function position(placement: Placement) {
  const [side, align = 'center'] = placement.split('-') as ['top' | 'bottom' | 'right', 'center' | 'start' | 'end']
  return { side, align, collisionPadding: 6 }
}

export interface TooltipProps {
  children?: ReactNode
  className?: string
  fill?: boolean
  content: ReactNode
  placement?: Placement
  disabled?: boolean
}

export function Tooltip({ children, content, placement = 'top', className, fill, disabled }: TooltipProps) {
  return (
    <Hint.Root>
      <Hint.Trigger
        render={<span />}
        className={clsx(s.target, fill && s.fill, className)}
        delay={100}
        disabled={disabled || !content}
      >
        {children}
      </Hint.Trigger>
      <Hint.Portal>
        <Hint.Positioner {...position(placement)} sideOffset={8} className={s.hintLayer}>
          <Hint.Popup className={s.hint}>{content}</Hint.Popup>
        </Hint.Positioner>
      </Hint.Portal>
    </Hint.Root>
  )
}

interface PopoverProps {
  content: ReactNode
  children: ReactElement
  placement?: Placement
  className?: string
  compact?: boolean
  disabled?: boolean
  isOpen?: boolean
  onClose?: () => void
  onOpening?: () => void
  onClosed?: () => void
  submenu?: boolean
}

const CloseMenu = createContext<(() => void) | undefined>(undefined)

export function Popover({
  content,
  children,
  placement = 'bottom',
  className,
  compact,
  disabled,
  isOpen,
  onClose,
  onOpening,
  onClosed,
  submenu,
}: PopoverProps) {
  const actionsRef = useRef<Floating.Root.Actions>(null)
  const closeParent = useContext(CloseMenu)
  if (disabled) return <span className={clsx(s.target, className)}>{children}</span>
  const close = () => {
    actionsRef.current?.close()
    if (submenu) closeParent?.()
  }
  return (
    <Floating.Root
      actionsRef={actionsRef}
      open={isOpen}
      onOpenChange={(open) => (open ? onOpening?.() : onClose?.())}
      onOpenChangeComplete={(open) => {
        if (!open) onClosed?.()
      }}
    >
      <CloseMenu.Provider value={close}>
        <span className={clsx(s.trigger, submenu && s.fill, className)}>
          <Floating.Trigger
            render={children}
            openOnHover={submenu}
            nativeButton={children.type === Button || children.type === 'button'}
            disabled={children.props.disabled}
          />
        </span>
        <Floating.Portal>
          <Floating.Positioner className={s.layer} {...position(placement)} sideOffset={compact || submenu ? 4 : 10}>
            <Floating.Popup
              className={clsx(s.panel, compact && s.compact)}
              data-popover=""
              initialFocus={(type) => type === 'keyboard'}
              onClick={(event) => {
                const target = event.target as HTMLElement
                if (
                  target.closest('[data-dismiss-popover]') &&
                  target.closest('[data-popover]') === event.currentTarget
                )
                  close()
              }}
            >
              {content}
            </Floating.Popup>
          </Floating.Positioner>
        </Floating.Portal>
      </CloseMenu.Provider>
    </Floating.Root>
  )
}
