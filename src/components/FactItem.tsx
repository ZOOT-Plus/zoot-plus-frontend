import { Icon, IconValue } from 'components/ui/Icon'
import clsx from 'clsx'
import { ReactNode } from 'react'
import { FCC } from 'types'
import s from './FactItem.module.css'

export const FactItem: FCC<{
  icon?: IconValue
  title?: ReactNode
  dense?: boolean
  relaxed?: boolean
  className?: string
}> = ({ icon, title, dense, className, relaxed, children }) => (
  <div className={clsx(s.fact, !dense && s.spaced, !relaxed && s.centered, className)}>
    {icon && <Icon icon={icon} className={s.icon} />}
    <div className={s.title}>{title}</div>
    {children}
  </div>
)
