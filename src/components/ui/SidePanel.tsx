import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { useTranslation } from 'i18n/i18n'

export function SidePanel({
  styles,
  open,
  title,
  onClose,
  children,
  keepMounted = false,
}: {
  styles: Readonly<Record<string, string>>
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  keepMounted?: boolean
}) {
  const { common } = useTranslation()
  // A nested drawer may temporarily hide a mounted panel. Restore the last focused link on return.
  const lastFocus = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          lastFocus.current = null
          onClose()
        }
      }}
    >
      <Dialog.Portal keepMounted={keepMounted}>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup
          className={styles.panel}
          initialFocus={keepMounted ? () => lastFocus.current : undefined}
          onFocusCapture={(event) => {
            if (keepMounted) lastFocus.current = event.target
          }}
        >
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label={common.close} className={styles.button}>
              <X />
            </Dialog.Close>
          </header>
          <div className={styles.panelBody}>{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
