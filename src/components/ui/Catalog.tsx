import { Combobox } from '@base-ui/react/combobox'
import { Select } from '@base-ui/react/select'
import { Check, ChevronDown, X } from 'lucide-react'
import { useState } from 'react'

// Compact filter controls use the page's typography and density, with Base UI's
// default selection and focus model rather than the editor's custom item renderers.
export type Choices = { label: string; items: { id: string; name: string }[]; onChange: (value: string) => void }

type FieldProps = Choices & { value: string; styles: Readonly<Record<string, string>> }

export function LabeledSelect({ styles, items, value, label, onChange }: FieldProps) {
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
  styles,
  messages: t,
  items,
  value,
  label,
  searchLabel,
  placeholder,
  disabled,
  onChange,
}: FieldProps & {
  searchLabel: string
  placeholder: string
  disabled: boolean
  messages: {
    no_matches: string
    narrow_results: string
    clear_filter: (args: { filter: string }) => string
  }
}) {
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
                {matches.length > limit && <p role="presentation">{t.narrow_results}</p>}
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
