import { Button } from '@blueprintjs/core'

import { useAtomValue, useSetAtom } from 'jotai'

import { useTranslation } from 'i18n/i18n'
import { navAtom, toggleExpandNavAtom } from 'store/nav'

export const NavExpandButton = () => {
  const t = useTranslation()
  const expanded = useAtomValue(navAtom)
  const toggleExpand = useSetAtom(toggleExpandNavAtom)

  return (
    <Button
      className="lg:!hidden"
      aria-label={t.components.drawer.NavAside.menu}
      aria-expanded={expanded.expanded}
      onClick={() => toggleExpand()}
      icon={expanded.expanded ? 'cross' : 'menu'}
    />
  )
}
