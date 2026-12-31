import { Button } from 'components/ui/Button'
import { Triangle } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { useTranslation } from '../i18n/i18n'

function subscribe(onScroll: () => void) {
  window.addEventListener('scroll', onScroll)
  return () => window.removeEventListener('scroll', onScroll)
}

export function BackToTop() {
  const t = useTranslation()
  const visible = useSyncExternalStore(subscribe, () => window.scrollY > 100)
  if (!visible) return null
  return (
    <Button
      title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorBackToTop.back_to_top}
      style={{ position: 'fixed', bottom: 20, right: 20 }}
      icon={Triangle}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        })
      }
    />
  )
}
