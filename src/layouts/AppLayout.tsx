import s from './AppLayout.module.css'
import { Button } from 'components/ui/Button'
import { Tag } from 'components/ui/Display'
import { useLinks } from 'hooks/useLinks'
import { Link, NavLink } from 'react-router-dom'
import { FCC } from 'types'

import { AccountManager } from 'components/AccountManager'
import { BackToTop } from 'components/BackToTop'
import { LanguageSwitcher } from 'components/LanguageSwitcher'
import { NavExpandButton } from 'components/NavExpandButton'
import { ThemeSwitchButton } from 'components/ThemeSwitchButton'
import { NavAside } from 'components/drawer/NavAside'

export const AppLayout: FCC = ({ children }) => {
  const { NAV_LINKS } = useLinks()

  return (
    <div className={s.layout}>
      <nav className={s.navbar}>
        <Link to="/" className={s.brand}>
          <div className={s.title}>PRTS Plus</div>

          <Tag minimal className={s.beta} intent="warning">
            Beta
          </Tag>
        </Link>

        <div className={s.divider} />

        <div className={s.desktop}>
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={s.link}>
              {({ isActive }) => (
                <Button minimal icon={link.icon} active={isActive}>
                  {link.label}
                </Button>
              )}
            </NavLink>
          ))}
        </div>

        <div className={s.actions}>
          <NavExpandButton />
          <LanguageSwitcher />
          <ThemeSwitchButton />
          <AccountManager />
        </div>
      </nav>
      <NavAside />

      <div className={s.content}>{children}</div>

      <BackToTop />
    </div>
  )
}
