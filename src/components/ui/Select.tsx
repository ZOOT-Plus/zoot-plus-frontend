import { Combobox } from '@base-ui/react/combobox'
import { Select as Fixed } from '@base-ui/react/select'
import clsx from 'clsx'
import { Search, X } from 'lucide-react'
import {
  cloneElement,
  isValidElement,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  type RefObject,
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
import type { MenuItemProps } from './Menu'
import styles from './Select.module.css'

const createNew = Symbol('create')
export function getCreateNewItem(): typeof createNew {
  return createNew
}

type Option = ReactElement<
  Pick<
    MenuItemProps,
    | 'roleStructure'
    | 'tabIndex'
    | 'selected'
    | 'disabled'
    | 'shouldDismissPopover'
    | 'id'
    | 'aria-selected'
    | 'className'
  >
>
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

interface Tags<T> {
  selectedItems: T[]
  tagRenderer: (item: T) => ReactNode
  tagKey: (item: T) => string
  onRemove: (item: T) => void
  onClear: () => void
}

function asOption(node: Option, selected = node.props.selected, id?: string, tabIndex = -1) {
  return cloneElement(node, {
    roleStructure: 'listoption',
    tabIndex,
    'aria-selected': !!selected,
    selected,
    ...(id && { id }),
  })
}

function trigger(children: ReactNode) {
  return isValidElement(children) ? children : <Button>{children}</Button>
}

function restoreTriggerFocus(button: RefObject<HTMLButtonElement>, closingPopup?: HTMLElement | null) {
  requestAnimationFrame(() => {
    // Escape can leave focus inside the exiting popup. Don't override an outside press on another field.
    const focused = document.activeElement
    if (focused === document.body || closingPopup?.contains(focused)) button.current?.focus({ preventScroll: true })
  })
}

export function Select<T>(props: SelectProps<T>) {
  return props.filterable === false ? <FixedSelect {...props} /> : <SearchPicker {...props} />
}

function FixedSelect<T>({
  children,
  className,
  disabled,
  items,
  activeItem,
  selectedItem,
  onActiveItemChange,
  itemDisabled,
  itemRenderer,
  onItemSelect,
  resetOnSelect,
  popoverProps,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState<T>()
  const button = useRef<HTMLButtonElement>(null)
  const actions = useRef<Fixed.Root.Actions>(null)
  const enterPressed = useRef(false)
  const prefix = useId()
  const choices = !open ? [] : itemDisabled ? items.filter((item) => !itemDisabled(item)) : items
  const current = activeItem === undefined ? highlight : activeItem
  const index = Math.max(
    0,
    choices.findIndex((item) => item === current),
  )
  const active = choices[index]
  const activeId = choices.length ? prefix + '-' + index : undefined
  useLayoutEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  function changeOpen(next: boolean) {
    setOpen(next)
    if (next) {
      if (selectedItem !== undefined && selectedItem !== null) setHighlight(selectedItem)
      return
    }
    enterPressed.current = false
    actions.current?.unmount()
    restoreTriggerFocus(button)
  }

  function pointTo(item: T) {
    if (activeItem === undefined) setHighlight(item)
    onActiveItemChange?.(item, false)
  }

  const choose = useEffectEvent((item: T, event: SyntheticEvent<HTMLElement>, dismiss = true) => {
    pointTo(resetOnSelect ? choices[0] : item)
    onItemSelect(item, event)
    if (dismiss) changeOpen(false)
  })

  const above = popoverProps?.placement === 'top'
  const options = open
    ? items.map((item, index) => {
        const disabled = !!itemDisabled?.(item)
        const node = itemRenderer(item, {
          index,
          modifiers: { active: item === active, disabled },
          handleClick: (event) => {
            if (!disabled) choose(item, event, node.props.shouldDismissPopover !== false)
          },
          handleFocus: () => pointTo(item),
        })
        if (disabled) return node.props.disabled ? asOption(node) : node
        return (
          <Fixed.Item
            key={node.key ?? index}
            value={item}
            render={asOption(node, node.props.selected, item === active ? activeId : undefined)}
            data-highlighted={item === active || undefined}
            onClick={(event) => event.preventBaseUIHandler()}
            onFocus={(event) => {
              // An embedded skill count owns focus; list navigation would move it to the option.
              if (event.target instanceof HTMLInputElement) event.preventBaseUIHandler()
            }}
            onKeyDown={(event) => {
              if (event.target instanceof HTMLInputElement) {
                event.preventBaseUIHandler()
                event.stopPropagation()
              }
            }}
          />
        )
      })
    : null

  return (
    <Fixed.Root<T>
      actionsRef={actions}
      modal={false}
      disabled={disabled}
      open={open}
      highlightItemOnHover={false}
      onOpenChange={changeOpen}
    >
      <Fixed.Trigger
        ref={button}
        className={className}
        render={trigger(children)}
        aria-activedescendant={activeId}
        onClick={(event) => {
          if (event.detail !== 0) return
          event.preventBaseUIHandler()
          changeOpen(!open)
        }}
        onBlur={() => {
          enterPressed.current = false
        }}
        onKeyDown={(event) => {
          event.preventBaseUIHandler()
          if (event.nativeEvent.isComposing) {
            event.preventDefault()
            return
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!open) changeOpen(true)
            else if (choices.length) {
              const step = event.key === 'ArrowDown' ? 1 : -1
              pointTo(choices[(index + step + choices.length) % choices.length])
            }
          } else if (open && event.key === 'Tab') {
            changeOpen(false)
          } else if (open && event.key === 'Enter') {
            event.preventDefault()
            enterPressed.current = true
          }
        }}
        onKeyUp={(event) => {
          if (event.key !== 'Enter' || !enterPressed.current) return
          enterPressed.current = false
          event.preventDefault()
          if (open && choices.length && !event.nativeEvent.isComposing) choose(active, event)
        }}
      />
      <Fixed.Portal>
        <Fixed.Positioner
          className={styles.positioner}
          data-content-width={!popoverProps?.matchTargetWidth || undefined}
          side={above ? 'top' : 'bottom'}
          align={above ? 'center' : 'start'}
          alignItemWithTrigger={false}
          sideOffset={4}
        >
          {/* Keep focus on the trigger: Popup would move it to an option and dismiss on Tab. */}
          <div className={clsx(styles.popup, popoverProps?.popoverClassName)}>
            <Fixed.List className={styles.list}>{options}</Fixed.List>
          </div>
        </Fixed.Positioner>
      </Fixed.Portal>
    </Fixed.Root>
  )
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
  const [activeTag, setActiveTag] = useState(-1)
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
    setActiveTag(-1)
  }

  function changeOpen(next: boolean) {
    if (next === open) return
    setOpen(next)
    enterPressed.current = false
    if (next) {
      setHighlight(selectedItem ?? null)
      popoverProps?.onOpening?.()
    } else {
      setActiveTag(-1)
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
          <input
            className={styles.tagInput}
            id={prefix}
            onPaste={pasteTagQuery}
            onPointerDown={() => setActiveTag(-1)}
          />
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
        if (tags) setActiveTag(-1)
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
                    setActiveTag(-1)
                    tags.onRemove(item)
                  }}
                />
              </span>
            ))}
            {field}
          </div>
          {!!tags.selectedItems.length && (
            <Button
              minimal
              icon={X}
              aria-label={clearLabel}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setActiveTag(-1)
                tags.onClear()
              }}
            />
          )}
        </Combobox.Chips>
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

// A page is taller than the 300px viewport. Measure rendered pages instead of
// assuming fixed row heights: headings, avatars and wrapped names differ.
const pageSize = 20
const windowThreshold = pageSize * 3

function SearchResults({
  count,
  active,
  tabStart,
  empty,
  children,
}: {
  count: number
  active: number
  tabStart: number
  empty: ReactNode
  children: (index: number) => ReactElement
}) {
  // A lazy catalogue can switch Combobox to virtualized mode on open.
  // This replaces the list node without changing the page count.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const pages = count > windowThreshold ? Math.ceil(count / pageSize) : 0
  // null keeps a page mounted. An offscreen page stores its measured row
  // pitch; unseen pages use the standard 30px option + 4px gap.
  const [pageRows, setPageRows] = useState(() => new Map<number, number | null>([[0, null]]))
  const [focused, setFocused] = useState(-1)

  useLayoutEffect(() => {
    if (!root || !pages) return
    const observer = new IntersectionObserver(
      (entries) => {
        // Reuse the exit measurement rather than forcing layout on each keystroke.
        const updates = new Map<number, number | null>()
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const page = Number(target.getAttribute('data-page'))
          if (isIntersecting) updates.set(page, null)
          else if (target.childElementCount && boundingClientRect.height) {
            updates.set(page, (boundingClientRect.height + 4) / target.childElementCount)
          }
        }
        setPageRows((previous) => {
          if ([...updates].every(([page, value]) => previous.get(page) === value)) return previous
          return new Map([...previous, ...updates])
        })
      },
      { root, rootMargin: '300px 0px' },
    )
    for (const page of root.children) observer.observe(page)
    return () => observer.disconnect()
  }, [root, pages])

  const render = (start: number, length: number) => Array.from({ length }, (_, i) => children(start + i))
  // Render the page above the keyboard target before scrollIntoView. Otherwise
  // replacing its estimated height can push the highlighted row out of view.
  const activePage = Math.floor(active / pageSize)
  // Tab starts at the first enabled option; never unmount the focused page.
  const pinned = [activePage, activePage - 1, Math.floor(tabStart / pageSize), focused]
  function renderPage(_: unknown, page: number) {
    const start = page * pageSize
    const size = Math.min(pageSize, count - start)
    const rowHeight = pageRows.get(page)
    const mounted = rowHeight === null || pinned.includes(page)
    return (
      <div
        key={page}
        data-page={page}
        role="presentation"
        style={mounted ? undefined : { height: size * (rowHeight ?? 34) - 4 }}
        onFocus={() => setFocused(page)}
        onBlur={() => setFocused(-1)}
      >
        {mounted && render(start, size)}
      </div>
    )
  }

  return (
    <Combobox.List ref={setRoot} className={styles.list}>
      {!count ? empty : pages ? Array.from({ length: pages }, renderPage) : render(0, count)}
    </Combobox.List>
  )
}
