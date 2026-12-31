import s from './NavAside.module.css'
import links from '../../links.module.css'
import clsx from 'clsx'
import { Drawer } from 'components/ui/Dialog'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { FolderPlus, Info } from 'lucide-react'
import { useLinks } from 'hooks/useLinks'
import { useAtomValue, useSetAtom } from 'jotai'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'

import { navAtom, toggleExpandNavAtom } from 'store/nav'

import { useTranslation } from '../../i18n/i18n'
import { useCurrentSize } from '../../utils/useCurrenSize'
import { OperationUploaderLauncher } from '../uploader/OperationUploaderLauncher'
import { AnnPanel } from '../announcement/AnnPanel'
import { OperationSetEditorDialog } from '../operation-set/OperationSetEditor'

export const NavAside = () => {
  const t = useTranslation()
  const { isLG } = useCurrentSize()
  const nav = useAtomValue(navAtom)
  const toggleNav = useSetAtom(toggleExpandNavAtom)

  const [showOperationSetDialog, setShowOperationSetDialog] = useState(false)

  const { NAV_LINKS, SOCIAL_LINKS, FRIENDLY_LINKS } = useLinks()

  if (!isLG) return null

  return (
    <>
      <Drawer
        isOpen={!!nav.expanded}
        onClose={() => toggleNav()}
        position="left"
        size="100%"
        portalClassName={s.portal}
        backdropClassName={s.backdrop}
        className={s.drawer}
        scrollClassName={s.scroll}
      >
        <Menu className={s.menu}>
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={s.link}>
              {({ isActive }) => (
                <MenuItem
                  key={link.to}
                  icon={link.icon}
                  active={isActive}
                  text={link.label}
                  className={s.item}
                  onClick={() => toggleNav()}
                />
              )}
            </NavLink>
          ))}
          <MenuDivider />
          <MenuItem
            icon={FolderPlus}
            text={t.components.drawer.NavAside.create_job_set}
            className={s.item}
            onClick={() => {
              setShowOperationSetDialog(true)
              toggleNav()
            }}
          />
          <OperationUploaderLauncher menuClassName={s.item} />
          <AnnPanel
            trigger={({ handleClick }) => (
              <MenuItem
                icon={Info}
                text={t.components.drawer.NavAside.announcement}
                className={s.item}
                onClick={handleClick}
              />
            )}
          />
          <MenuDivider />
        </Menu>
        <div className={clsx(links.group, s.section)}>
          {SOCIAL_LINKS.map((link) => (
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {link.icon}
              <span>{link.label}</span>
            </a>
          )).reduce((prev, curr) => (
            <>
              {prev}
              <div className={links.separator}>·</div>
              {curr}
            </>
          ))}
        </div>
        <div className={s.section}>
          <div className={links.title}>{t.links.friendly_links}</div>
          <div className={clsx(links.group, s.friends)}>
            {FRIENDLY_LINKS.map((link) => (
              <a href={link.href} target="_blank" rel="noopener noreferrer">
                {link.icon}
                <span>{link.label}</span>
              </a>
            )).reduce((prev, curr) => (
              <>
                {prev}
                <div className={links.separator}>·</div>
                {curr}
              </>
            ))}
          </div>
        </div>
      </Drawer>

      <OperationSetEditorDialog isOpen={showOperationSetDialog} onClose={() => setShowOperationSetDialog(false)} />
    </>
  )
}
