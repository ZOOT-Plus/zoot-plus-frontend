import s from './NavAside.module.css'
import { ExternalLinks, NavLinks } from '../../links'
import { Drawer } from 'components/ui/Dialog'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { FolderPlus, Info } from 'lucide-react'
import { useAtomValue, useSetAtom } from 'jotai'
import { useState } from 'react'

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

  if (!isLG) return null

  return (
    <>
      <Drawer
        aria-label={t.components.drawer.NavAside.menu}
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
          <NavLinks className={s.item} onNavigate={() => toggleNav()} />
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
        <ExternalLinks className={s.section} />
      </Drawer>

      <OperationSetEditorDialog isOpen={showOperationSetDialog} onClose={() => setShowOperationSetDialog(false)} />
    </>
  )
}
