import { Drawer } from 'components/ui/Dialog'
import { H6 } from 'components/ui/Display'
import type { ReactNode } from 'react'

import { useTranslation } from '../../../i18n/i18n'
import { Confirm } from '../../Confirm'

interface SourceDrawerProps {
  open: boolean
  flush: () => boolean
  close: () => void
  size: string
  className?: string
  children: ReactNode
}

export function SourceDrawer({ open, flush, close, children, ...props }: SourceDrawerProps) {
  const t = useTranslation()
  const labels = t.components.editor2.SourceEditor

  return (
    <Confirm
      intent="danger"
      canEscapeKeyCancel
      confirmButtonText={t.common.close}
      onConfirm={close}
      trigger={({ handleClick }) => (
        <Drawer
          {...props}
          aria-label={labels.edit_json}
          isOpen={open}
          onClose={() => (flush() ? close() : handleClick())}
        >
          {open && children}
        </Drawer>
      )}
    >
      <H6>{labels.unsaved_changes}</H6>
      <p>{labels.unsaved_warning}</p>
    </Confirm>
  )
}
