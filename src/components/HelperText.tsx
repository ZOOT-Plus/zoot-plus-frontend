import s from './HelperText.module.css'
import { Icon } from 'components/ui/Icon'
import { Info } from 'lucide-react'
import clsx from 'clsx'
import { Fragment } from 'react'
import { FCC } from 'types'

export const HelperText: FCC<{
  className?: string
}> = ({ children, className }) => {
  const child = () => {
    if (typeof children?.[Symbol.iterator] === 'function') {
      const children_ = children as Iterable<React.ReactNode>
      return Array.from(children_).map((item, index) => (
        <Fragment key={index}>
          {!!index && <span className={s.separator}>·</span>}
          {item}
        </Fragment>
      ))
    } else {
      return children
    }
  }

  return (
    <div className={clsx(s.help, className)}>
      <Icon icon={Info} size={12} className={s.icon} />
      <div>{child()}</div>
    </div>
  )
}
