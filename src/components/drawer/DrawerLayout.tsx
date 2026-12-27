import s from './DrawerLayout.module.css'
import { FCC } from 'types'

export const DrawerLayout: FCC<{
  title: JSX.Element
}> = ({ title, children }) => {
  return (
    <section className={s.drawer}>
      <div className={s.header}>{title}</div>

      {children}
    </section>
  )
}
