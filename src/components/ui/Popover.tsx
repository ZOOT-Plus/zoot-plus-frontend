import { Popover as Floating } from '@base-ui/react/popover'
import { PreviewCard } from '@base-ui/react/preview-card'
import { Tooltip as Hint } from '@base-ui/react/tooltip'
import clsx from 'clsx'
import { CircleHelp } from 'lucide-react'
import { cloneElement, isValidElement, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { useTranslation } from '../../i18n/i18n'
import { Button } from './Button'
import { Tag } from './Display'
import { Icon } from './Icon'
import { usePanelFocus } from './usePanelFocus'
import s from './Popover.module.css'

type Placement = 'top' | 'bottom' | 'right' | 'right-start' | 'bottom-start' | 'bottom-end'

function position(placement: Placement) {
  const [side, align = 'center'] = placement.split('-') as ['top' | 'bottom' | 'right', 'center' | 'start' | 'end']
  return { side, align }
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
  const enabled = !disabled && !!content
  const child = isValidElement<{ tabIndex?: number }>(children) && children.type !== Icon ? children : null
  return (
    <Hint.Root
      onOpenChange={(_, details) => {
        if (details.reason === 'escape-key') details.allowPropagation()
      }}
    >
      <Hint.Trigger
        render={<span />}
        className={clsx(s.target, fill && s.fill, className)}
        delay={100}
        disabled={!enabled}
        tabIndex={enabled && !child ? 0 : undefined}
      >
        {enabled && child && child.type !== Tag && child.props.tabIndex === undefined
          ? cloneElement(child, { tabIndex: 0 })
          : children}
      </Hint.Trigger>
      <Hint.Portal>
        <Hint.Positioner {...position(placement)} collisionPadding={6} sideOffset={8} className={s.hintLayer}>
          <Hint.Popup role="tooltip" className={s.hint}>
            {content}
          </Hint.Popup>
        </Hint.Positioner>
      </Hint.Portal>
    </Hint.Root>
  )
}

// Help must be reachable without hover, including on touch devices.
export function InfoTip({
  content,
  className,
  iconClassName,
}: Pick<TooltipProps, 'content' | 'className'> & { iconClassName?: string }) {
  const { common } = useTranslation()
  const descriptionId = useId()
  return (
    <Floating.Root>
      <Floating.Trigger
        type="button"
        openOnHover
        delay={100}
        className={clsx(s.infoTip, className)}
        aria-label={common.help}
        aria-describedby={descriptionId}
      >
        <Icon icon={CircleHelp} className={iconClassName} />
      </Floating.Trigger>
      <Floating.Portal>
        <Floating.Positioner side="top" collisionPadding={6} sideOffset={8} className={s.hintLayer}>
          <Floating.Popup className={s.hint} aria-label={common.help} initialFocus={false}>
            <div id={descriptionId}>{content}</div>
          </Floating.Popup>
        </Floating.Positioner>
      </Floating.Portal>
    </Floating.Root>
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
}

// Keep submenu choices directly after their trigger in the parent's native Tab order.
export function Submenu({ children, content }: Pick<PopoverProps, 'children' | 'content'>) {
  const host = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <PreviewCard.Root open={open} onOpenChange={setOpen}>
      <div ref={host}>
        <PreviewCard.Trigger
          render={children}
          delay={0}
          closeDelay={0}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        />
        <PreviewCard.Portal container={host}>
          <PreviewCard.Positioner
            className={s.layer}
            {...position('right-start')}
            positionMethod="fixed"
            sideOffset={4}
            alignOffset={-5}
            collisionPadding={0}
            collisionAvoidance={{ fallbackAxisSide: 'none' }}
          >
            <PreviewCard.Popup className={s.panel}>{content}</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </div>
    </PreviewCard.Root>
  )
}

export function Popover({
  content,
  children,
  placement = 'bottom',
  className,
  compact,
  disabled,
  isOpen,
  onClose,
}: PopoverProps) {
  const { common } = useTranslation()
  const { panelProps, tabStop } = usePanelFocus()
  const anchor = useRef<HTMLSpanElement>(null)
  const actionsRef = useRef<Floating.Root.Actions>(null)
  if (disabled) return <span className={clsx(s.target, className)}>{children}</span>
  return (
    <Floating.Root
      actionsRef={actionsRef}
      modal="trap-focus"
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose?.()
      }}
    >
      <span ref={anchor} className={clsx(s.trigger, className)}>
        <Floating.Trigger
          render={children}
          nativeButton={children.type === Button || children.type === 'button'}
          disabled={children.props.disabled}
        />
      </span>
      <Floating.Portal>
        <Floating.Positioner
          className={s.layer}
          {...position(placement)}
          anchor={anchor}
          // Compact and bottom-start panels sit flush; others keep the original arrow clearance.
          sideOffset={compact || placement === 'bottom-start' ? 0 : 15}
          collisionPadding={0}
          collisionAvoidance={{ fallbackAxisSide: 'none' }}
        >
          <Floating.Popup
            className={clsx(s.panel, compact && s.compact)}
            data-popover=""
            {...panelProps}
            onClick={(event) => {
              const target = event.target as HTMLElement
              if (target.closest('[data-dismiss-popover]') && target.closest('[data-popover]') === event.currentTarget)
                actionsRef.current?.close()
            }}
          >
            {tabStop}
            {content}
            {/* Base UI only traps focus when a Close part is present. */}
            <Floating.Close className={s.close} tabIndex={-1} aria-label={common.close} />
          </Floating.Popup>
        </Floating.Positioner>
      </Floating.Portal>
    </Floating.Root>
  )
}
