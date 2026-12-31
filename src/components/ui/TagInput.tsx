import { Combobox } from '@base-ui/react/combobox'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { useState, type ReactNode, type RefObject, type ClipboardEvent, type KeyboardEvent } from 'react'
import { useTranslation } from '../../i18n/i18n'
import { Button } from './Button'
import styles from './Select.module.css'

export interface Tags<T> {
  selectedItems: T[]
  tagRenderer: (item: T) => ReactNode
  tagKey: (item: T) => string
  onRemove: (item: T) => void
  onClear: () => void
}

export function useTagNavigation<T>(tags: Tags<T> | undefined, changeQuery: (value: string) => void) {
  const [activeTag, setActiveTag] = useState(-1)

  function pasteTagQuery(event: ClipboardEvent<HTMLInputElement>) {
    const parts = event.clipboardData.getData('text/plain').split(/[,\r\n]/)
    // Leave a single value to the browser so it respects the caret and selection.
    if (parts.length === 1) return
    event.preventDefault()
    changeQuery(
      parts
        .map((part) => part.trim())
        .filter(Boolean)
        .join(', '),
    )
  }

  function navigateTags(event: KeyboardEvent<HTMLInputElement>) {
    if (!tags || !tags.selectedItems.length || event.currentTarget.selectionEnd !== 0) return false
    const last = tags.selectedItems.length - 1
    const { key } = event
    if (event.shiftKey || event.metaKey || event.altKey || event.ctrlKey || key === 'Home' || key === 'End') {
      setActiveTag(-1)
      return false
    }
    if (key === 'ArrowLeft' || key === 'Backspace') {
      setActiveTag(activeTag === -1 ? last : Math.max(0, activeTag - 1))
    } else if (key === 'ArrowRight' && activeTag !== -1) {
      setActiveTag(activeTag === last ? -1 : activeTag + 1)
    } else if (key !== 'Delete' || activeTag === -1) return false
    if ((key === 'Backspace' || key === 'Delete') && activeTag !== -1) {
      tags.onRemove(tags.selectedItems[activeTag])
      if (!last || (key === 'Delete' && activeTag === last)) setActiveTag(-1)
    }
    return true
  }

  return { activeTag, clearActiveTag: () => setActiveTag(-1), navigateTags, pasteTagQuery }
}

export function TagInput<T>({
  tags,
  anchor,
  className,
  input,
  clearLabel,
  children,
  activeTag,
  clearActiveTag,
}: {
  tags: Tags<T>
  anchor: RefObject<HTMLDivElement>
  className?: string
  input: HTMLInputElement | null
  clearLabel: string
  children: ReactNode
  activeTag: number
  clearActiveTag: () => void
}) {
  const t = useTranslation()
  return (
    <Combobox.Chips ref={anchor} className={clsx(styles.tags, className)} onClick={() => input?.focus()}>
      <div className={styles.values}>
        {tags.selectedItems.map((item, i) => (
          <span key={tags.tagKey(item)} data-active={activeTag === i || undefined} className={styles.tag}>
            {tags.tagRenderer(item)}
            <Button
              icon={<X size={16} aria-hidden />}
              aria-label={t.common.delete}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                clearActiveTag()
                tags.onRemove(item)
              }}
            />
          </span>
        ))}
        {children}
      </div>
      {!!tags.selectedItems.length && (
        <Button
          minimal
          icon={X}
          aria-label={clearLabel}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            clearActiveTag()
            tags.onClear()
          }}
        />
      )}
    </Combobox.Chips>
  )
}
