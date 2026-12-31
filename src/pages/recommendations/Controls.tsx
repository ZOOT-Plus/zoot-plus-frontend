import { Star } from 'lucide-react'
import { type ComponentProps } from 'react'
import { useTranslation } from 'i18n/i18n'
import { LabeledSelect, CatalogSearch as Catalog, type Choices } from 'components/ui/Catalog'
import { SidePanel as Panel } from 'components/ui/SidePanel'
import styles from './Training.module.css'

export function Options(props: Omit<ComponentProps<typeof LabeledSelect>, 'styles'>) {
  return <LabeledSelect {...props} styles={styles} />
}

export function CatalogSearch(props: Omit<ComponentProps<typeof Catalog>, 'styles' | 'messages'>) {
  const t = useTranslation().pages.recommendations
  return <Catalog {...props} styles={styles} messages={t} />
}

export function SidePanel(props: Omit<ComponentProps<typeof Panel>, 'styles'>) {
  return <Panel {...props} styles={styles} />
}

export function FilterGroup({
  label,
  items,
  selected,
  onChange,
  professions,
}: Choices & { selected: string[]; professions?: boolean }) {
  const t = useTranslation().pages.recommendations
  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]
    onChange(next.length === items.length ? '' : next.join(','))
  }
  return (
    <fieldset aria-label={label} className={styles.group} data-professions={professions}>
      <span>{label}</span>
      <button aria-label={t.all} aria-pressed={!selected.length} onClick={() => onChange('')}>
        {t.all}
      </button>
      {items.map(({ id, name }) => (
        <button key={id} aria-label={name} title={name} aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
          {professions ? (
            <>
              <img src={'/assets/prof-icons/' + id.toUpperCase() + '.png'} alt="" />
              <span>{name}</span>
            </>
          ) : (
            <>
              {id}
              <Star />
            </>
          )}
        </button>
      ))}
    </fieldset>
  )
}
