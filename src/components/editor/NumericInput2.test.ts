import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, createRef, useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { NumericInput2 } from './NumericInput2'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('keeps unfinished fractions in a controlled field, toggles the sign and clears with NaN', () => {
  const changed = vi.fn()
  function Distance() {
    const [value, setValue] = useState<number | ''>('')
    return createElement(NumericInput2, {
      value,
      onValueChange: (next, raw, input) => {
        changed(next, raw, input)
        setValue(Number.isNaN(next) ? '' : next)
      },
    })
  }
  render(createElement(Distance))
  const input = screen.getByRole<HTMLInputElement>('spinbutton')
  for (const value of ['1.', '1.0', '1.03']) {
    fireEvent.change(input, { target: { value } })
    expect(input.value).toBe(value)
  }
  fireEvent.change(input, { target: { value: '1.03-' } })
  expect(changed).toHaveBeenLastCalledWith(-1.03, '1.03', input)
  fireEvent.change(input, { target: { value: '-1.0.3' } })
  expect(input.value).toBe('-1.03')
  fireEvent.change(input, { target: { value: '' } })
  expect(changed).toHaveBeenLastCalledWith(NaN, '', input)
})

it('waits for IME completion, accepts full-width digits and rejects decimals in integer fields', () => {
  const changed = vi.fn()
  render(createElement(NumericInput2, { intOnly: true, min: 0, onValueChange: changed }))
  const input = screen.getByRole('spinbutton')
  fireEvent.compositionStart(input)
  fireEvent.change(input, { target: { value: '中文１２' } })
  expect(changed).not.toHaveBeenCalled()
  fireEvent.compositionEnd(input, { data: '中文１２' })
  fireEvent.change(input, { target: { value: '12.3' } })
  expect(changed).toHaveBeenCalledExactlyOnceWith(12, '12', input)
})

it('steps with modifiers and held buttons; wheel changes stop on blur', () => {
  vi.useFakeTimers()
  const inputRef = createRef<HTMLInputElement>()
  render(
    createElement(NumericInput2, {
      inputRef,
      defaultValue: 1,
      selectAllOnFocus: true,
      minorStepSize: 0.001,
      wheelStepSize: 1,
      max: 15,
    }),
  )
  const input = inputRef.current!
  act(() => input.focus())
  expect(input.selectionEnd).toBe(1)
  fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true })
  expect(input.value).toBe('0.999')
  fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
  expect(input.value).toBe('10.999')
  fireEvent.mouseDown(screen.getByRole('button', { name: 'increment' }))
  act(() => {
    vi.advanceTimersByTime(400)
  })
  fireEvent.mouseUp(document)
  act(() => {
    vi.advanceTimersByTime(300)
  })
  expect(input.value).toBe('12.999')
  fireEvent.wheel(input, { deltaY: -1 })
  expect(input.value).toBe('13.999')
  act(() => input.blur())
  fireEvent.wheel(input, { deltaY: 1 })
  expect(input.value).toBe('13.999')
})
