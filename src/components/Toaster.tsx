import { Toast } from '@base-ui/react/toast'
import { Info, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { useTranslation } from '../i18n/i18n'
import { statusIcons } from './ui/Display'
import { Icon, type Intent } from './ui/Icon'
import s from './Toaster.module.css'

export interface ToastProps {
  message: ReactNode
  intent?: Intent
  action?: { text: ReactNode; className?: string; onClick: () => void }
}

const manager = Toast.createToastManager()

export const AppToaster = {
  show({ message, intent, action }: ToastProps) {
    manager.add({
      description: message,
      type: intent,
      priority: intent === 'danger' ? 'high' : 'low',
      actionProps: action && { children: action.text, className: action.className, onClick: action.onClick },
    })
  },
}

function Notifications() {
  const { toasts } = Toast.useToastManager()
  const { common } = useTranslation()
  return (
    <Toast.Portal>
      <Toast.Viewport className={s.viewport}>
        {toasts.map((toast) => (
          <Toast.Root key={toast.id} toast={toast} className={s.toast} data-intent={toast.type}>
            <Icon className={s.status} icon={statusIcons[toast.type as Intent] ?? Info} size={18} />
            <Toast.Description className={s.message} />
            {toast.actionProps && <Toast.Action className={s.action} onClick={() => manager.close(toast.id)} />}
            <Toast.Close className={s.close} aria-label={common.close}>
              <X size={16} aria-hidden />
            </Toast.Close>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} limit={Infinity}>
      <Notifications />
    </Toast.Provider>
  )
}
