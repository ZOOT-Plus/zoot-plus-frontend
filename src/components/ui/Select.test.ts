import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { Suggest as DebouncedSuggest } from '../Suggest'
import { Button } from './Button'
import { MenuDivider, MenuItem } from './Menu'
import { getCreateNewItem, MultiSelect, Select, type SelectProps, Suggest } from './Select'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const choices: Pick<SelectProps<string>, 'items' | 'itemDisabled' | 'itemRenderer'> = {
  items: ['Header', 'Medic', 'Token'],
  itemDisabled: (item) => item === 'Header',
  itemRenderer: (item, { handleClick, modifiers }) =>
    modifiers.disabled
      ? h(MenuDivider, { key: item, title: item })
      : h(MenuItem, {
          key: item,
          text: item,
          active: modifiers.active,
          onClick: handleClick,
          selected: item === 'Medic',
        }),
}

it('mounts each option once and commits a fixed choice once, excluding the header', async () => {
  const onItemSelect = vi.fn()
  render(h(Select<string>, { ...choices, filterable: false, onItemSelect }, h(Button, { text: 'Choose' })))
  fireEvent.click(screen.getByText('Choose'))
  expect(await screen.findAllByRole('option')).toHaveLength(2)
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Medic')
  fireEvent.click(screen.getByText('Token'))
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
})

it('leaves focus and editing keys with an input nested in a fixed option', async () => {
  const onItemSelect = vi.fn()
  render(
    h(
      Select<string>,
      {
        filterable: false,
        items: ['Once', 'Times'],
        itemRenderer: (item, { handleFocus }) =>
          h(MenuItem, {
            key: item,
            onFocus: handleFocus,
            text: item === 'Times' ? h('input', { defaultValue: '2' }) : item,
          }),
        onItemSelect,
      },
      h(Button, { text: 'Choose' }),
    ),
  )
  fireEvent.click(screen.getByText('Choose'))
  const input = await screen.findByRole('textbox')
  act(() => input.focus())
  expect(document.activeElement).toBe(input)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(input)
  expect(onItemSelect).not.toHaveBeenCalled()
})

it.each([
  { activeItem: 'Token', key: 'ArrowUp', expected: 'Token' },
  { activeItem: undefined, key: 'ArrowUp', expected: 'Token' },
  { activeItem: undefined, key: 'ArrowDown', expected: 'Token' },
])(
  'keeps focus on the fixed trigger and commits $expected on release ($activeItem, $key)',
  async ({ activeItem, key, expected }) => {
    const onItemSelect = vi.fn()
    render(
      h(Select<string>, { ...choices, activeItem, filterable: false, onItemSelect }, h(Button, { text: 'Choose' })),
    )
    const trigger = screen.getByRole('combobox')
    trigger.focus()
    enter(trigger)
    await screen.findByRole('listbox')
    expect(document.activeElement).toBe(trigger)
    fireEvent.keyDown(trigger, { key })
    expect(document.getElementById(trigger.getAttribute('aria-activedescendant')!)?.textContent).toBe(expected)
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(onItemSelect).not.toHaveBeenCalled()
    fireEvent.keyUp(trigger, { key: 'Enter' })
    expect(onItemSelect).toHaveBeenCalledOnce()
    expect(onItemSelect.mock.calls[0][0]).toBe(expected)
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
)

it('opens on the first arrow and toggles a fixed list with Space without committing', async () => {
  const onItemSelect = vi.fn()
  render(h(Select<string>, { ...choices, filterable: false, onItemSelect }, h(Button, { text: 'Choose' })))
  const trigger = screen.getByRole('combobox')
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowUp' })
  await screen.findByRole('listbox')
  expect(document.getElementById(trigger.getAttribute('aria-activedescendant')!)?.textContent).toBe('Medic')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  fireEvent.keyDown(trigger, { key: ' ' })
  fireEvent.keyUp(trigger, { key: ' ' })
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  expect(onItemSelect).not.toHaveBeenCalled()
})

function enter(input: HTMLElement, isComposing = false) {
  fireEvent.keyDown(input, { key: 'Enter', isComposing })
  fireEvent.keyUp(input, { key: 'Enter' })
}

it('keeps a large catalogue addressable across pages, wraparound and filtering', async () => {
  let intersect!: (page: Element, visible: boolean) => void
  class Observer extends IntersectionObserver {
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      super(callback, options)
      if (options?.root) {
        intersect = (target, isIntersecting) =>
          callback(
            [{ target, isIntersecting, boundingClientRect: new DOMRect(0, 0, 240, 696) } as IntersectionObserverEntry],
            this,
          )
      }
    }
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  const items = Array.from({ length: 2659 }, (_, i) => 'Stage ' + i)
  const onItemSelect = vi.fn()
  render(
    h(
      Select<string>,
      {
        ...choices,
        items,
        itemDisabled: (item) => item === 'Stage 2658',
        itemListPredicate: (query) => items.filter((item) => item.includes(query)),
        onItemSelect,
      },
      h(Button, { text: 'Search' }),
    ),
  )
  const trigger = screen.getByRole('button', { name: 'Search' })
  trigger.focus()
  fireEvent.click(trigger)
  const input = await screen.findByRole('combobox')
  const active = () => document.getElementById(input.getAttribute('aria-activedescendant')!)
  expect(document.activeElement).toBe(input)
  expect(screen.getAllByRole('option').length).toBeLessThan(100)
  expect(active()?.textContent).toBe('Stage 0')
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  expect(active()?.textContent).toBe('Stage 2657')
  const pages = screen.getByRole('listbox').children
  act(() => {
    intersect(pages[0], false)
    intersect(pages[2], true)
  })
  expect(screen.getByRole('option', { name: 'Stage 0' }).tabIndex).toBe(0)
  expect(pages[2].childElementCount).toBeGreaterThan(0)
  act(() => intersect(pages[2], false))
  expect(pages[2].childElementCount).toBe(0)
  expect((pages[2] as HTMLElement).style.height).toBe('696px')
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(active()?.textContent).toBe('Stage 0')
  fireEvent.change(input, { target: { value: '2234' } })
  expect(active()?.textContent).toBe('Stage 2234')
  enter(input)
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Stage 2234')
})

it('applies a pending local search before navigating or confirming, but not on IME Enter', () => {
  const onItemSelect = vi.fn()
  render(
    h(DebouncedSuggest<string>, {
      ...choices,
      items: ['GT-1', 'CE-6', 'CE-5'],
      debounceTime: 1000,
      itemListPredicate: (query, items) => items.filter((item) => item.startsWith(query)),
      inputValueRenderer: String,
      onItemSelect,
    }),
  )
  const input = screen.getByRole('combobox')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'CE' } })
  enter(input, true)
  expect(onItemSelect).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  enter(input)
  expect(onItemSelect.mock.calls[0][0]).toBe('CE-5')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'GT' } })
  enter(input)
  expect(onItemSelect.mock.calls[1][0]).toBe('GT-1')
})

it('keeps selection separate from highlighting and does not commit an IME Enter', async () => {
  const onItemSelect = vi.fn()
  render(h(Suggest<string>, { ...choices, onItemSelect, inputValueRenderer: String, selectedItem: 'Medic' }))
  const input = screen.getByRole('combobox') as HTMLInputElement
  expect(input.value).toBe('Medic')
  fireEvent.focus(input)
  expect(input.placeholder).toBe('Medic')
  enter(input, true)
  expect(onItemSelect).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  const highlighted = screen.getByRole('option', { name: 'Token' })
  expect(highlighted.hasAttribute('data-highlighted')).toBe(true)
  expect(input.getAttribute('aria-activedescendant')).toBe(highlighted.id)
  expect(highlighted.getAttribute('aria-selected')).toBe('false')
  enter(input)
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
})

it.each([false, true])('commits on Enter release even when the editor intercepts repeats: %s', async (intercept) => {
  const onItemSelect = vi.fn()
  render(
    h(Suggest<string>, {
      ...choices,
      onItemSelect,
      inputValueRenderer: String,
      inputProps: {
        onKeyDown(event) {
          if (intercept && event.repeat) event.stopPropagation()
        },
      },
    }),
  )
  const input = screen.getByRole('combobox')
  fireEvent.focus(input)
  await screen.findByRole('option', { name: 'Token' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyDown(input, { key: 'Enter', repeat: true })
  fireEvent.keyDown(input, { key: 'Enter', repeat: true })
  expect(onItemSelect).not.toHaveBeenCalled()
  fireEvent.keyUp(input, { key: 'Enter' })
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
  expect(onItemSelect.mock.calls[0][1].type).toBe('keyup')
})

it('does not start a selection on a repeat after an IME Enter', async () => {
  const onItemSelect = vi.fn()
  render(h(Suggest<string>, { ...choices, onItemSelect, inputValueRenderer: String }))
  const input = screen.getByRole('combobox')
  fireEvent.focus(input)
  await screen.findByRole('option', { name: 'Medic' })
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
  fireEvent.keyDown(input, { key: 'Enter', repeat: true })
  fireEvent.keyUp(input, { key: 'Enter' })
  expect(onItemSelect).not.toHaveBeenCalled()
})

it.each(['Select', 'Suggest', 'MultiSelect'])(
  'keeps the keyboard choice when the mouse moves over a different %s result',
  async (kind) => {
    const onItemSelect = vi.fn()
    const onActiveItemChange = vi.fn()
    const props = { ...choices, onItemSelect, onActiveItemChange }
    if (kind === 'Select') {
      render(h(Select<string>, props, h(Button, { text: 'Search' })))
      fireEvent.click(screen.getByText('Search'))
    } else if (kind === 'Suggest') {
      render(h(Suggest<string>, { ...props, inputValueRenderer: String }))
    } else {
      render(
        h(MultiSelect<string>, {
          ...props,
          selectedItems: [],
          tagKey: String,
          tagRenderer: String,
          onRemove: vi.fn(),
          onClear: vi.fn(),
        }),
      )
    }
    const input = await screen.findByRole('combobox')
    fireEvent.focus(input)
    const other = await screen.findByRole('option', { name: 'Medic' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    const current = screen.getByRole('option', { name: 'Token' })
    expect(input.getAttribute('aria-activedescendant')).toBe(current.id)
    onActiveItemChange.mockClear()
    fireEvent.mouseMove(other)
    expect(onActiveItemChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-activedescendant')).toBe(current.id)
    enter(input)
    expect(onItemSelect).toHaveBeenCalledOnce()
    expect(onItemSelect.mock.calls[0][0]).toBe('Token')
  },
)

it.each(['Enter', ' '])('commits only the focused result and ignores held %j after focus returns', async (key) => {
  const onItemSelect = vi.fn()
  const itemRenderer: SelectProps<string>['itemRenderer'] = (item, props) =>
    h(MenuItem, {
      key: item,
      text: item,
      disabled: props.modifiers.disabled,
      onClick: props.handleClick,
      onFocus: props.handleFocus,
    })
  render(h(Select<string>, { ...choices, itemRenderer, onItemSelect }, h(Button, { text: 'Search' })))
  const trigger = screen.getByRole('button', { name: 'Search' })
  fireEvent.click(trigger)
  const input = await screen.findByRole('combobox')
  await waitFor(() => expect(document.activeElement).toBe(input))
  fireEvent.change(input, { target: { value: 'e' } })
  fireEvent.keyDown(input, { key: 'Tab' })
  const clear = screen.getByRole('button', { name: /清除|Clear/i })
  expect(clear.tabIndex).toBe(0)
  clear.focus()
  expect(document.activeElement).toBe(clear)
  const result = screen.getByRole('option', { name: 'Token' })
  expect(screen.getByRole('option', { name: 'Header' }).tabIndex).toBe(-1)
  expect(result.tabIndex).toBe(0)
  result.focus()
  await waitFor(() => expect(input.getAttribute('aria-activedescendant')).toBe(result.id))
  expect(document.activeElement).toBe(result)
  fireEvent.keyDown(result, { key: 'ArrowDown' })
  expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Medic' }).id)
  expect(document.activeElement).toBe(result)
  fireEvent.keyDown(result, { key })
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  fireEvent.keyDown(trigger, { key, repeat: true })
  fireEvent.keyUp(trigger, { key })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
  fireEvent.keyDown(trigger, { key })
  fireEvent.keyUp(trigger, { key })
  await screen.findByRole('listbox')
})

it('clears the popup query without selecting a result or closing the list', async () => {
  const onItemSelect = vi.fn()
  render(h(Select<string>, { ...choices, onItemSelect }, h(Button, { text: 'Search' })))
  fireEvent.click(screen.getByText('Search'))
  const input = (await screen.findByRole('combobox')) as HTMLInputElement
  await waitFor(() => expect(document.activeElement).toBe(input))
  fireEvent.change(input, { target: { value: 'med' } })
  const clear = screen.getByRole('button', { name: /清除|Clear/i })
  clear.focus()
  enter(clear)
  expect(input.value).toBe('')
  expect(document.activeElement).toBe(input)
  expect(screen.getByRole('listbox')).toBeTruthy()
  expect(onItemSelect).not.toHaveBeenCalled()
})

it('keeps inline suggestions out of the tab order and closes them on Tab', async () => {
  render(h(Suggest<string>, { ...choices, onItemSelect: vi.fn(), inputValueRenderer: String }))
  const input = screen.getByRole('combobox')
  fireEvent.focus(input)
  expect((await screen.findByRole('option', { name: 'Token' })).tabIndex).toBe(-1)
  fireEvent.keyDown(input, { key: 'Tab' })
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
})

it('retains a controlled custom row and suppresses it when an equal result exists', async () => {
  const onItemSelect = vi.fn()
  const props: SelectProps<string> = {
    ...choices,
    onItemSelect,
    activeItem: getCreateNewItem(),
    createNewItemFromQuery: (query) => query,
    createNewItemRenderer: (query, active, onClick) => h(MenuItem, { text: 'Create ' + query, active, onClick }),
  }
  render(h(Select<string>, props, h(Button, { text: 'Search' })))
  fireEvent.click(screen.getByText('Search'))
  const input = await screen.findByRole('combobox')
  fireEvent.change(input, { target: { value: 'Medic' } })
  expect(screen.queryByText('Create Medic')).toBeNull()
  fireEvent.change(input, { target: { value: '  Custom  ' } })
  expect(screen.getByRole('option', { name: 'Create Custom' }).hasAttribute('data-highlighted')).toBe(true)
  enter(input)
  expect(onItemSelect.mock.calls[0][0]).toBe('Custom')
  expect(onItemSelect.mock.calls[0][1].type).toBe('keyup')
})

it.each([
  ['雪绒,', '雪绒'],
  [' 雪绒,\r\n , 白雪 \r雪绒\n', '雪绒, 白雪, 雪绒'],
  [' ,\n ', ''],
  ['  雪绒  ', null],
  ['雪绒，白雪', null],
])('only replaces the multi-select query for delimited pastes: %j', (text, expected) => {
  const onItemSelect = vi.fn()
  const onQueryChange = vi.fn()
  render(
    h(MultiSelect<string>, {
      ...choices,
      query: 'previous',
      onQueryChange,
      onItemSelect,
      selectedItems: ['Medic'],
      tagKey: String,
      tagRenderer: String,
      onRemove: vi.fn(),
      onClear: vi.fn(),
    }),
  )
  const input = screen.getByRole('combobox')
  const nativePaste = fireEvent.paste(input, { clipboardData: { getData: () => text } })
  expect(nativePaste).toBe(expected === null)
  if (expected === null) expect(onQueryChange).not.toHaveBeenCalled()
  else expect(onQueryChange.mock.calls).toEqual([[expected]])
  expect(onItemSelect).not.toHaveBeenCalled()
})

function renderSelectedTags() {
  const onRemove = vi.fn()
  const onClear = vi.fn()
  const onItemSelect = vi.fn()
  render(
    h(MultiSelect<string>, {
      ...choices,
      onItemSelect,
      selectedItems: ['Medic', 'Token'],
      tagKey: String,
      tagRenderer: String,
      onRemove,
      onClear,
    }),
  )
  const input = screen.getByRole<HTMLInputElement>('combobox')
  const [remove] = screen.getAllByRole('button', { name: /删除|Delete/i })
  return { input, remove, onRemove, onClear, onItemSelect }
}

it.each(['ArrowRight', 'Delete'])('preserves native %s editing after navigating to a tag', (key) => {
  const { input, onRemove } = renderSelectedTags()
  fireEvent.change(input, { target: { value: '白雪' } })
  input.setSelectionRange(0, 0)
  fireEvent.keyDown(input, { key: 'ArrowLeft' })

  // The browser must still move the caret or delete the next character.
  expect(fireEvent.keyDown(input, { key })).toBe(true)
  expect(onRemove.mock.calls).toEqual(key === 'Delete' ? [['Token']] : [])
})

it.each(['Enter', ' '])('returns to the multi-select input on %j without deleting the focused tag', (key) => {
  const { input, remove, onRemove, onClear, onItemSelect } = renderSelectedTags()
  remove.focus()
  expect(fireEvent.keyDown(remove, { key })).toBe(false)
  expect(document.activeElement).toBe(remove)
  fireEvent.keyUp(remove, { key })
  expect(document.activeElement).toBe(input)
  expect(onRemove).not.toHaveBeenCalled()
  expect(onClear).not.toHaveBeenCalled()
  expect(onItemSelect).not.toHaveBeenCalled()
})

it('refocuses the multi-select input after removing a tag or clearing all tags', async () => {
  const { input, remove, onRemove, onClear } = renderSelectedTags()
  remove.focus()
  fireEvent.click(remove)
  expect(onRemove.mock.calls).toEqual([['Medic']])
  expect(document.activeElement).toBe(input)
  fireEvent.keyDown(input, { key: 'Tab' })
  const clear = await screen.findByRole('button', { name: /清除|Clear/i })
  clear.focus()
  enter(clear)
  expect(onClear).toHaveBeenCalledOnce()
  expect(document.activeElement).toBe(input)
})

it('clears the multi-select search without closing and focuses a tag before removing it', async () => {
  const onItemSelect = vi.fn()
  const onRemove = vi.fn()
  render(
    h(MultiSelect<string>, {
      ...choices,
      onItemSelect,
      onRemove,
      onClear: vi.fn(),
      selectedItems: ['Medic'],
      resetOnSelect: true,
      tagKey: String,
      tagRenderer: String,
    }),
  )
  const input = screen.getByRole('combobox') as HTMLInputElement
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'Token' } })
  fireEvent.click(await screen.findByRole('option', { name: 'Token' }))
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(input.value).toBe('')
  expect(screen.getByRole('listbox')).toBeTruthy()
  fireEvent.keyDown(input, { key: 'Backspace' })
  expect(onRemove).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'Backspace' })
  expect(onRemove).toHaveBeenCalledWith('Medic')
})
