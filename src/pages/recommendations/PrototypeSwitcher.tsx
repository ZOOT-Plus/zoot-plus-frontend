import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'i18n/i18n'
import styles from './Training.module.css'

const variants = ['A', 'B', 'C']
export default function PrototypeSwitcher() {
  const [search, setSearch] = useSearchParams()
  const t = useTranslation().pages.recommendations
  const index = variants.indexOf(search.get('variant') ?? 'B')
  const current = index < 0 ? 1 : index
  function move(step: number) {
    const next = new URLSearchParams(search)
    next.set('variant', variants[(current + step + variants.length) % variants.length])
    setSearch(next, { replace: true })
  }
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        !(event.target instanceof Element) ||
        event.target.closest(
          'input,textarea,select,[contenteditable],[role="combobox"],[role="dialog"],[role="menu"],[role="listbox"]',
        )
      )
        return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') move(event.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  return (
    <div className={styles.switcher}>
      <button aria-label={t.previous_design} onClick={() => move(-1)}>
        <ArrowLeft />
      </button>
      <span aria-live="polite">
        PoC · {variants[current]} / {[t.original, t.gallery, t.workbench][current]}
      </span>
      <button aria-label={t.next_design} onClick={() => move(1)}>
        <ArrowRight />
      </button>
    </div>
  )
}
