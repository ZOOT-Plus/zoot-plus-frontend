import s from '../layouts/AppLayout.module.css'
import { Button } from 'components/ui/Button'
import { Menu as MenuIcon, X } from 'lucide-react'
import { useAtomValue, useSetAtom } from 'jotai'

import { useTranslation } from 'i18n/i18n'
import { navAtom, toggleExpandNavAtom } from 'store/nav'

export const NavExpandButton = () => {
  const t = useTranslation()
  const expanded = useAtomValue(navAtom)
  const toggleExpand = useSetAtom(toggleExpandNavAtom)

  return (
    <Button
      className={s.toggle}
      aria-label={t.components.drawer.NavAside.menu}
      aria-expanded={expanded.expanded}
      onClick={() => toggleExpand()}
      icon={expanded.expanded ? X : MenuIcon}
    />
  )
}
