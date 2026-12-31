import { Combobox } from '@base-ui/react/combobox'
import { FixedSelect } from './FixedSelect'
import { SearchResults, windowThreshold } from './SearchResults'
import { TagInput, useTagNavigation, type Tags } from './TagInput'
import { asOption, trigger, restoreTriggerFocus, type Option } from './selectOptions'
import clsx from 'clsx'
import { Search, X } from 'lucide-react'
import {
  type MouseEventHandler,
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { useTranslation } from '../../i18n/i18n'
import { useEffectEvent } from '../../utils/react'
import { Button } from './Button'
import { InputGroup, type InputGroupProps } from './Forms'
import styles from './Select.module.css'

const createNew = Symbol('create')
export function getCreateNewItem(): typeof createNew {
  return createNew
}

interface RenderProps {
  index: number
  id?: string
  ref?: (node: HTMLElement | null) => void
  modifiers: { active: boolean; disabled: boolean }
  handleClick: MouseEventHandler<HTMLElement>
  handleFocus: () => void
}

export interface SelectProps<T> {
  children?: ReactNode
  className?: string
  filterable?: boolean
  disabled?: boolean
  items: readonly T[]
  selectedItem?: T | null
  activeItem?: T | typeof createNew | null
  onActiveItemChange?: (item: T | null, created: boolean) => void
  itemDisabled?: (item: T) => boolean
  itemRenderer: (item: T, props: RenderProps) => Option
  onItemSelect: (item: T, event?: SyntheticEvent<HTMLElement>) => void
  itemListPredicate?: (query: string, items: readonly T[]) => readonly T[]
  itemsEqual?: (a: T, b: T) => boolean
  createNewItemFromQuery?: (query: string) => T
  createNewItemRenderer?: (query: string, active: boolean, handleClick: MouseEventHandler<HTMLElement>) => Option
  noResults?: ReactNode
  query?: string
  onQueryChange?: (query: string) => void
  resetOnQuery?: boolean
  resetOnClose?: boolean
  resetOnSelect?: boolean
  inputProps?: Omit<InputGroupProps, 'onChange' | 'value'>
  popoverProps?: {
    placement?: 'bottom-start' | 'top'
    popoverClassName?: string
    minimal?: boolean
    matchTargetWidth?: boolean
    onOpening?: () => void
    onClosing?: () => void
    onClosed?: () => void
  }
}

export interface SuggestProps<T> extends SelectProps<T> {
  inputValueRenderer: (item: T) => string
}

export function Select<T>(props: SelectProps<T>) {
  return props.filterable === false ? <FixedSelect {...props} /> : <SearchPicker {...props} />
}

export function Suggest<T>(props: SuggestProps<T>) {
  return <SearchPicker {...props} inline />
}

export function MultiSelect<T>({
  selectedItems,
  tagKey,
  tagRenderer,
  onRemove,
  onClear,
  ...props
}: SelectProps<T> & Tags<T>) {
  return <SearchPicker {...props} inline tags={{ selectedItems, tagKey, tagRenderer, onRemove, onClear }} />
}

function SearchPicker<T>({
  inline,
  tags,
  children,
  items,
  itemListPredicate,
  itemDisabled,
  itemRenderer,
  onItemSelect,
  itemsEqual = Object.is,
  activeItem,
  onActiveItemChange,
  createNewItemFromQuery,
  createNewItemRenderer,
  noResults,
  selectedItem,
  inputValueRenderer,
  query: controlledQuery,
  onQueryChange,
  resetOnQuery = true,
  resetOnSelect,
  resetOnClose,
  className,
  inputProps = {},
  popoverProps,
  disabled,
}: SelectProps<T> & {
  inline?: boolean
  tags?: Tags<T>
  inputValueRenderer?: (item: T) => string
}) {
  const t = useTranslation()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const query = controlledQuery ?? draft
  const trimmed = query.trim()
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const actions = useRef<Combobox.Root.Actions>(null)
  const anchor = useRef<HTMLDivElement>(null)
  const enterPressed = useRef(false)
  const { activeTag, clearActiveTag, pasteTagQuery, navigateTags } = useTagNavigation(tags, changeQuery)
  const [highlight, setHighlight] = useState<T | typeof createNew | null>(null)
  const prefix = useId()
  const filtered = useMemo(
    () => (open ? (itemListPredicate?.(trimmed, items) ?? items) : []),
    [open, trimmed, items, itemListPredicate],
  )
  const created = open && trimmed && createNewItemRenderer ? createNewItemFromQuery?.(trimmed) : undefined
  const canCreate = created !== undefined && !filtered.some((item) => itemsEqual(item, created))
  const rows: readonly (T | typeof createNew)[] = canCreate ? [...filtered, createNew] : filtered
  const current = activeItem === undefined ? highlight : activeItem
  const enabled = (item: T | typeof createNew) => item === createNew || !itemDisabled?.(item)
  let index =
    current === null
      ? -1
      : rows.findIndex(
          (item) =>
            enabled(item) &&
            (item === createNew || current === createNew ? item === current : itemsEqual(item, current)),
        )
  if (index < 0) index = rows.findIndex(enabled)
  const active = rows[index]
  const activeId = index < 0 ? undefined : prefix + '-' + index
  const selectedText = selectedItem === undefined || selectedItem === null ? '' : inputValueRenderer?.(selectedItem)
  const { placeholder, onKeyDown, ...fieldProps } = inputProps
  const clearLabel = t.pages.recommendations.clear_filter({ filter: placeholder ?? inputProps['aria-label'] ?? '' })

  const report = useEffectEvent((row: T | typeof createNew | undefined) => {
    onActiveItemChange?.(row === createNew ? null : (row ?? null), row === createNew)
  })
  useLayoutEffect(() => {
    if (!open) return
    if (activeItem === undefined || activeItem !== active) report(active)
    if (!activeId) return
    const option = document.getElementById(activeId)
    // Once Tab enters the list, Enter activates the focused row. Move focus only
    // after the destination page mounts, without stealing it from the search field.
    if (!inline && option?.closest('[role="listbox"]')?.contains(document.activeElement)) {
      option.focus({ preventScroll: true })
    }
    option?.scrollIntoView({ block: 'nearest' })
  }, [open, active, activeId, activeItem, inline])

  useLayoutEffect(() => {
    if (!open || inline || !input) return
    const doc = input.ownerDocument
    // The positioner hides the input until placement. Focus before the next
    // keyboard event, without waiting for paint.
    queueMicrotask(() => {
      const focused = doc.activeElement
      if (
        input.isConnected &&
        (focused === button.current || focused === doc.body || focused instanceof HTMLInputElement)
      ) {
        input.focus({ preventScroll: true })
      }
    })
  }, [open, inline, input])

  function pointTo(row: T | typeof createNew) {
    if (activeItem === undefined) setHighlight(row)
    else report(row)
  }

  function changeQuery(value: string) {
    if (value === query) return
    if (controlledQuery === undefined) setDraft(value)
    onQueryChange?.(value)
    if (resetOnQuery) setHighlight(null)
    clearActiveTag()
  }

  function changeOpen(next: boolean) {
    if (next === open) return
    setOpen(next)
    enterPressed.current = false
    if (next) {
      setHighlight(selectedItem ?? null)
      popoverProps?.onOpening?.()
    } else {
      clearActiveTag()
      if (resetOnClose) changeQuery('')
      if (!inline) {
        const popup = document.getElementById(prefix)
        actions.current?.unmount()
        restoreTriggerFocus(button, popup)
      }
      popoverProps?.onClosing?.()
    }
  }

  const choose = useEffectEvent((row: T | typeof createNew, event: SyntheticEvent<HTMLElement>) => {
    if (!enabled(row)) return
    const item = row === createNew ? created : row
    if (item === undefined) return
    onItemSelect(item, event)
    if (resetOnSelect && (!resetOnClose || tags)) changeQuery('')
    if (tags) input?.focus()
    else {
      changeOpen(false)
      if (inline) input?.blur()
    }
  })

  function move(step: number) {
    if (!open) return changeOpen(true)
    if (index < 0) return
    // Base UI includes disabled items in its arrow loop; skip them and section headers.
    let next = index
    do {
      next = (next + step + rows.length) % rows.length
    } while (!enabled(rows[next]))
    pointTo(rows[next])
  }

  const field = (
    <Combobox.Input
      render={
        tags ? (
          <input className={styles.tagInput} id={prefix} onPaste={pasteTagQuery} onPointerDown={clearActiveTag} />
        ) : (
          <InputGroup
            {...fieldProps}
            className={clsx(styles.field, fieldProps.className, inline && className)}
            leftIcon={!inline && Search}
            rightElement={
              inline
                ? fieldProps.rightElement
                : query && (
                    <Button
                      minimal
                      small
                      icon={X}
                      aria-label={clearLabel}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        changeQuery('')
                        input?.focus()
                      }}
                    />
                  )
            }
          />
        )
      }
      ref={setInput}
      aria-label={inputProps['aria-label'] ?? placeholder}
      placeholder={open && selectedText ? selectedText : placeholder}
      aria-activedescendant={activeId}
      disabled={disabled || inputProps.disabled}
      onFocus={() => changeOpen(true)}
      onBlur={(event) => {
        if (tags) clearActiveTag()
        // The portal removes tab stops on focus-out. Shift+Tab out, then Tab must reach the field again.
        if (!inline && open && event.currentTarget.tabIndex < 0) event.currentTarget.tabIndex = 0
      }}
      onChange={(event) => changeQuery(event.currentTarget.value)}
      onKeyDownCapture={(event) => {
        // Only the initial press can arm a selection. The editor may consume repeats in capture.
        if (event.key === 'Enter' && !event.repeat) enterPressed.current = false
        // The editor can flush its debounce here, before the bubbling handler reads the list.
        onKeyDown?.(event)
      }}
      onKeyDown={(event) => {
        const { key, nativeEvent } = event
        if (nativeEvent.isComposing || nativeEvent.keyCode === 229) {
          event.preventBaseUIHandler()
          return
        }
        if (key === ' ' || key === 'Enter' || key === 'ArrowUp' || key === 'ArrowDown') event.preventBaseUIHandler()
        if (navigateTags(event)) {
          // One keystroke must not remove a tag and the first character of the query.
          event.preventDefault()
          event.preventBaseUIHandler()
        } else if (key === 'Enter') {
          event.preventDefault()
          if (!event.repeat) enterPressed.current = open
        } else if (key === 'ArrowDown' || key === 'ArrowUp') {
          event.preventDefault()
          move(key === 'ArrowDown' ? 1 : -1)
        } else if (key === 'Escape' || (inline && key === 'Tab')) {
          changeOpen(false)
          if (key === 'Escape' && inline) event.currentTarget.blur()
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' && enterPressed.current) {
          enterPressed.current = false
          event.preventDefault()
          if (!event.nativeEvent.isComposing && index >= 0) choose(active, event)
        }
      }}
    />
  )

  // Button-opened searches follow document order. Popup's focus manager would
  // send focus back to the input on every option and to the trigger at either end.
  const Popup = inline ? Combobox.Popup : 'div'
  return (
    <Combobox.Root
      actionsRef={inline ? undefined : actions}
      // Focus already opens inline suggestions. A second, delayed touch open can outlive selection.
      openOnInputClick={!inline}
      multiple={!!tags}
      value={tags?.selectedItems ?? null}
      open={open}
      onOpenChange={changeOpen}
      onOpenChangeComplete={(next) => {
        if (!next) popoverProps?.onClosed?.()
      }}
      inputValue={open || !selectedText ? query : selectedText}
      disabled={disabled}
      highlightItemOnHover={false}
      filter={null}
      virtualized={items.length > windowThreshold || !!tags}
    >
      {tags ? (
        <TagInput
          anchor={anchor}
          className={className}
          tags={tags}
          input={input}
          activeTag={activeTag}
          clearActiveTag={clearActiveTag}
          clearLabel={clearLabel}
        >
          {field}
        </TagInput>
      ) : inline ? (
        field
      ) : (
        <Combobox.Trigger
          ref={button}
          role={undefined}
          className={className}
          render={trigger(children)}
          aria-controls={open ? prefix : undefined}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventBaseUIHandler()
            // Focus can return here while the key that selected a result is still held.
            if (event.repeat) event.preventDefault()
          }}
        />
      )}
      <Combobox.Portal>
        <Combobox.Positioner
          anchor={tags ? anchor : undefined}
          sideOffset={popoverProps?.minimal ? 0 : 4}
          align="start"
          className={styles.positioner}
        >
          <Popup
            {...(inline ? { initialFocus: false as const } : { role: 'dialog', id: prefix })}
            onKeyDownCapture={(event) => {
              if (inline || event.target === input || event.nativeEvent.isComposing) return
              if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault()
                event.stopPropagation()
                move(event.key === 'ArrowDown' ? 1 : -1)
              }
            }}
            className={clsx(styles.popup, popoverProps?.popoverClassName)}
            hidden={!!tags && !rows.length && !noResults}
          >
            {!inline && field}
            <SearchResults
              count={rows.length}
              active={index}
              tabStart={inline ? -1 : rows.findIndex(enabled)}
              empty={noResults}
            >
              {(i) => {
                const row = rows[i]
                const id = prefix + '-' + i
                const disabled = !enabled(row)
                const handleClick: MouseEventHandler<HTMLElement> = (event) => choose(row, event)
                const node =
                  row === createNew
                    ? createNewItemRenderer!(trimmed, i === index, handleClick)
                    : itemRenderer(row, {
                        index: i,
                        id,
                        handleClick,
                        // Hover is visual only; Enter still commits the keyboard choice.
                        handleFocus: () => {
                          if (!disabled && i !== index) pointTo(row)
                        },
                        modifiers: { active: i === index, disabled },
                      })
                if (disabled && !node.props.disabled) return node
                const selected =
                  node.props.selected ??
                  (selectedItem !== undefined &&
                    selectedItem !== null &&
                    row !== createNew &&
                    itemsEqual(row, selectedItem))
                return (
                  <Combobox.Item
                    key={node.key ?? i}
                    index={i}
                    aria-posinset={i + 1}
                    aria-setsize={rows.length}
                    value={row === createNew ? created : row}
                    render={asOption(node, selected, id, inline || disabled ? -1 : 0)}
                    disabled={disabled}
                    data-highlighted={i === index ? '' : undefined}
                    onFocus={row === createNew && i !== index ? () => pointTo(row) : undefined}
                    onClick={(event) => event.preventBaseUIHandler()}
                    onMouseUp={(event) => event.preventBaseUIHandler()}
                  />
                )
              }}
            </SearchResults>
          </Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
