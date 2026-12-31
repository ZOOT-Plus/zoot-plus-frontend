import s from './CardTitle.module.css'
import { H4 } from 'components/ui/Display'
import { Icon, IconValue } from 'components/ui/Icon'
import clsx from 'clsx'
import { FCC } from 'types'

export const CardTitle: FCC<{
  icon?: IconValue
  large?: boolean
  className?: string
}> = ({ icon, large, className, children }) => {
  return (
    <H4 className={clsx(s.title, className)}>
      {icon && <Icon icon={icon} className={s.icon} size={large ? 20 : 16} />}
      {children}
    </H4>
  )
}
