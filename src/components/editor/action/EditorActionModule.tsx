import { Icon, type IconValue } from 'components/ui/Icon'
import { ChevronUp } from 'lucide-react'
import type { ReactNode } from 'react'

import s from './EditorActions.module.css'

export function EditorActionModule({ children, icon, title }: { children: ReactNode; icon: IconValue; title: string }) {
  return (
    <details open className={s.module}>
      <summary>
        <Icon icon={icon} />
        {title}
        <Icon icon={ChevronUp} className={s.toggle} />
      </summary>
      {children}
    </details>
  )
}
