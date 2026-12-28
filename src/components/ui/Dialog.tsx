import { Collapsible } from '@base-ui/react/collapsible'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { type CSSProperties, type ReactNode, type SyntheticEvent, useId, useRef } from 'react'

import { useTranslation } from 'i18n/i18n'
import { Button } from './Button'
import { Icon, type IconValue, type Intent } from './Icon'
import { usePanelFocus } from './usePanelFocus'
import s from './Dialog.module.css'

export interface DialogProps {
  children?: ReactNode
  isOpen?: boolean
  onClose?: (event?: SyntheticEvent<HTMLElement>) => void
  title?: ReactNode
  icon?: IconValue
  className?: string
  style?: CSSProperties
  portalClassName?: string
  backdropClassName?: string
  usePortal?: boolean
  canOutsideClickClose?: boolean
  canEscapeKeyClose?: boolean
  isCloseButtonShown?: boolean
  role?: 'dialog' | 'alertdialog'
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

interface DrawerProps extends DialogProps {
  position?: 'left' | 'right' | 'top' | 'bottom'
  size?: number | string
  scrollClassName?: string
}

function Header({ title, icon, isCloseButtonShown = true, position }: DrawerProps) {
  const { common } = useTranslation()
  return (
    <header className={s.header}>
      <Icon icon={icon} size={position ? 20 : 16} className={s.headerIcon} />
      <BaseDialog.Title className={s.title}>{title}</BaseDialog.Title>
      {isCloseButtonShown && (
        <BaseDialog.Close
          aria-label={common.close}
          render={<Button minimal icon={<Icon icon={X} size={position ? 20 : 16} />} />}
        />
      )}
    </header>
  )
}

function Overlay({
  isOpen = false,
  onClose,
  canOutsideClickClose = true,
  canEscapeKeyClose = true,
  usePortal = true,
  portalClassName,
  backdropClassName,
  title,
  icon,
  isCloseButtonShown,
  position,
  size,
  scrollClassName,
  style,
  className,
  children,
  ...props
}: DrawerProps) {
  const host = useRef<HTMLDivElement>(null)
  const { panelProps, tabStop } = usePanelFocus()
  const dimension = position === 'top' || position === 'bottom' ? 'height' : 'width'
  const content = (
    <BaseDialog.Popup
      {...props}
      {...panelProps}
      aria-modal
      className={clsx(position ? s.drawer : s.dialog, className)}
      data-position={position}
      style={size === undefined ? style : { ...style, [dimension]: size }}
    >
      {!scrollClassName && tabStop}
      {title !== undefined && title !== null && (
        <Header title={title} icon={icon} position={position} isCloseButtonShown={isCloseButtonShown} />
      )}
      {scrollClassName ? (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Tab enters the scroll region after the popup
        <div className={scrollClassName} tabIndex={0}>
          {children}
        </div>
      ) : (
        children
      )}
    </BaseDialog.Popup>
  )

  return (
    <BaseDialog.Root
      open={isOpen}
      modal={usePortal || 'trap-focus'}
      disablePointerDismissal
      onOpenChange={(open, details) => {
        if (details.reason === 'escape-key' && !canEscapeKeyClose) details.cancel()
        else if (!open) onClose?.()
      }}
    >
      {!usePortal && <div ref={host} className={s.host} />}
      <BaseDialog.Portal
        container={usePortal ? undefined : host}
        className={clsx(s.portal, portalClassName)}
        data-inline={!usePortal || undefined}
        data-drawer={!!position || undefined}
      >
        {/* The operation-set drawer handles presses outside its inline child, including mouse back/forward buttons. */}
        <BaseDialog.Backdrop
          forceRender
          className={clsx(s.backdrop, backdropClassName)}
          onMouseDown={(event) => {
            // Keep focus in the popup when an alert or its owner rejects dismissal.
            if (event.button === 0) event.preventDefault()
            if (isOpen && canOutsideClickClose) onClose?.(event)
          }}
        />
        {position ? content : <BaseDialog.Viewport className={s.center}>{content}</BaseDialog.Viewport>}
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

export function Dialog(props: DialogProps) {
  return <Overlay {...props} />
}

export function Drawer({ position = 'right', ...props }: DrawerProps) {
  return <Overlay {...props} position={position} />
}

interface SectionProps {
  className?: string
  children?: ReactNode
}

export function DialogBody({ className, children }: SectionProps) {
  return <div className={clsx(s.body, className)}>{children}</div>
}

export function DialogFooter({ className, children, actions }: SectionProps & { actions?: ReactNode }) {
  return (
    <footer className={clsx(s.footer, className)}>
      <div>{children}</div>
      {actions !== undefined && actions !== null && <div className={s.actions}>{actions}</div>}
    </footer>
  )
}

export interface AlertProps extends SectionProps {
  isOpen: boolean
  icon?: IconValue
  intent?: Intent
  loading?: boolean
  canEscapeKeyCancel?: boolean
  canOutsideClickCancel?: boolean
  cancelButtonText?: string
  confirmButtonText?: string
  onCancel?: DialogProps['onClose']
  onConfirm?: DialogProps['onClose']
}

export function Alert({
  icon,
  intent,
  children,
  className,
  canEscapeKeyCancel = false,
  canOutsideClickCancel = false,
  loading,
  cancelButtonText,
  confirmButtonText = 'OK',
  onCancel,
  onConfirm,
  isOpen,
}: AlertProps) {
  const label = useId()
  return (
    <Dialog
      role="alertdialog"
      aria-labelledby={label}
      className={clsx(s.alert, className)}
      isOpen={isOpen}
      onClose={onCancel}
      canOutsideClickClose={canOutsideClickCancel}
      canEscapeKeyClose={canEscapeKeyCancel}
    >
      <div className={s.alertBody}>
        <Icon icon={icon} size={40} intent={intent} />
        <div className={s.alertContents} id={label}>
          {children}
        </div>
      </div>
      <div className={s.alertFooter}>
        <Button intent={intent} loading={loading} text={confirmButtonText} onClick={onConfirm} />
        {cancelButtonText && <Button disabled={loading} text={cancelButtonText} onClick={onCancel} />}
      </div>
    </Dialog>
  )
}

export function Collapse({ isOpen, className, children }: SectionProps & { isOpen: boolean }) {
  return (
    <Collapsible.Root open={isOpen} className={className}>
      <Collapsible.Panel className={s.collapse}>{children}</Collapsible.Panel>
    </Collapsible.Root>
  )
}
