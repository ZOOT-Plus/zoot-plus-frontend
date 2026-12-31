import { Select as Fixed } from '@base-ui/react/select'
import clsx from 'clsx'
import { type SyntheticEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { useEffectEvent } from '../../utils/react'
import type { SelectProps } from './Select'
import { asOption, trigger, restoreTriggerFocus } from './selectOptions'
import styles from './Select.module.css'

export function FixedSelect<T>({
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
              // Base UI moves DOM focus on typeahead. Keep Enter and Space on the trigger.
              else if (event.relatedTarget === button.current && event.currentTarget === event.target) {
                button.current?.focus({ preventScroll: true })
              }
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
      onItemHighlighted={(item, details) => {
        if (details.reason === 'keyboard' && item !== undefined) {
          pointTo(item)
        }
      }}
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
          // Keep navigation on the trigger and commit on release. Ordinary text
          // belongs to Base UI's typeahead, not the editor shortcut handler.
          if (!event.nativeEvent.isComposing && !['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Tab'].includes(event.key))
            return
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
