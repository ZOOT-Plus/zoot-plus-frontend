import { Combobox } from '@base-ui/react/combobox'
import { Dialog } from '@base-ui/react/dialog'
import { Select } from '@base-ui/react/select'
import { Check, ChevronDown, Star, X } from 'lucide-react'
import { ReactNode, useRef, useState } from 'react'
import { useTranslation } from 'i18n/i18n'
import styles from './Training.module.css'

type Choices = { label: string; items: { id: string; name: string }[]; onChange: (value: string) => void }

export function Options({ items, value, label, onChange }: Choices & { value: string }) {
  const selected = items.find((item) => item.id === value)
  const options = selected || !value ? items : [{ id: value, name: value }, ...items]
  return (
    <div>
      <Select.Root
        value={value}
        modal={false}
        onValueChange={(id) => {
          if (id !== null && id !== value) onChange(id)
        }}
      >
        <Select.Label className={styles.fieldLabel}>{label}</Select.Label>
        <Select.Trigger className={styles.trigger}>
          <Select.Value>{selected?.name ?? value}</Select.Value>
          <ChevronDown />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false} sideOffset={6} align="start" className={styles.positioner}>
            <Select.Popup className={styles.popup}>
              <Select.List className={styles.list}>
                {options.map(({ id, name }) => (
                  <Select.Item className={styles.option} key={id} value={id}>
                    <Select.ItemText>{name}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}

const limit = 50
export function CatalogSearch({
  items,
  value,
  label,
  searchLabel,
  placeholder,
  disabled,
  onChange,
}: Choices & { value: string; searchLabel: string; placeholder: string; disabled: boolean }) {
  const t = useTranslation().pages.recommendations
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase().split(/\s+/)
  const matches = query.trim()
    ? items.filter((item) => words.every((word) => (item.name + ' ' + item.id).toLowerCase().includes(word)))
    : items
  const visible = matches.slice(0, limit)
  const text = items.find((item) => item.id === value)?.name || value || label
  return (
    <div className={styles.catalog}>
      <Combobox.Root
        items={visible.map((item) => item.id)}
        filter={null}
        autoHighlight
        value={value || null}
        disabled={disabled}
        onValueChange={(id) => onChange(id ?? '')}
        inputValue={query}
        onInputValueChange={setQuery}
        onOpenChange={(open) => {
          if (!open) setQuery('')
        }}
      >
        <Combobox.Trigger className={styles.trigger} aria-label={label} title={text}>
          <span>{text}</span>
          <ChevronDown />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} align="start" className={styles.positioner}>
            <Combobox.Popup className={styles.popup}>
              <Combobox.Input aria-label={searchLabel} placeholder={placeholder} />
              {!matches.length && <p>{t.no_matches}</p>}
              <Combobox.List className={styles.list}>
                {visible.map((item) => (
                  <Combobox.Item
                    className={styles.option}
                    key={item.id}
                    value={item.id}
                    aria-label={item.name && item.name !== item.id ? item.name + ' ' + item.id : undefined}
                  >
                    <span>{item.name || item.id}</span>
                    <Combobox.ItemIndicator>
                      <Check />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {value && (
        <button className={styles.clear} aria-label={t.clear_filter({ filter: label })} onClick={() => onChange('')}>
          <X />
        </button>
      )}
    </div>
  )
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

export function SidePanel({
  open,
  title,
  onClose,
  children,
  keepMounted = false,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  keepMounted?: boolean
}) {
  const { common } = useTranslation()
  // The source drawer temporarily hides the detail panel, so restore its last focused link on return.
  const lastFocus = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          lastFocus.current = null
          onClose()
        }
      }}
    >
      <Dialog.Portal keepMounted={keepMounted}>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup
          className={styles.panel}
          initialFocus={keepMounted ? () => lastFocus.current : undefined}
          onFocusCapture={(event) => {
            if (keepMounted) lastFocus.current = event.target
          }}
        >
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label={common.close} className={styles.button}>
              <X />
            </Dialog.Close>
          </header>
          <div className={styles.panelBody}>{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
