import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, createRef, useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { NumericInput2 } from './NumericInput2'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('preserves fractional digits when the parent echoes a number until blur', () => {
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
  const append = (digit: string) => {
    fireEvent.change(input, { target: { value: input.value + digit } })
    return input.value
  }
  fireEvent.focus(input)
  expect(Array.from('1.03', append)).toEqual(['1', '1.', '1.0', '1.03'])
  expect(changed).toHaveBeenLastCalledWith(1.03, '1.03', input)
  fireEvent.change(input, { target: { value: '2.40' } })
  expect(input.value).toBe('2.40')
  fireEvent.blur(input)
  expect(input.value).toBe('2.4')
  // Replacing the whole value does not pass through the intermediate "1.0".
  fireEvent.change(input, { target: { value: '1.03' } })
  expect(input.value).toBe('1.03')
  fireEvent.change(input, { target: { value: '1.03-' } })
  expect(changed).toHaveBeenLastCalledWith(-1.03, '1.03', input)
  fireEvent.change(input, { target: { value: '-1.0.3' } })
  expect(input.value).toBe('-1.03')
  fireEvent.change(input, { target: { value: '' } })
  expect(changed).toHaveBeenLastCalledWith(NaN, '', input)
})

it('drops the pending fraction on an external change, even if the old number returns', () => {
  const field = (value: number) => createElement(NumericInput2, { value })
  const { rerender } = render(field(1))
  const input = screen.getByRole<HTMLInputElement>('spinbutton')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: '1.00' } })
  expect(input.value).toBe('1.00')
  rerender(field(2))
  expect(input.value).toBe('2')
  rerender(field(1))
  expect(input.value).toBe('1')
})

it('keeps the v1 invalid distance visible until the user replaces it', () => {
  const changed = vi.fn()
  render(createElement(NumericInput2, { value: 'NaN', onValueChange: changed }))
  const input = screen.getByRole<HTMLInputElement>('spinbutton')
  expect(input.value).toBe('NaN')
  fireEvent.change(input, { target: { value: 'NaN6' } })
  expect(changed).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: '6' } })
  expect(changed).toHaveBeenCalledExactlyOnceWith(6, '6', input)
})

it('normalizes full-width digits but not punctuation when pasting a distance', () => {
  render(createElement(NumericInput2))
  const input = screen.getByRole<HTMLInputElement>('spinbutton')
  const paste = (value: string) => fireEvent.input(input, { inputType: 'insertFromPaste', target: { value } })
  paste('１２.０３')
  expect(input.value).toBe('12.03')
  paste('１．５')
  expect(input.value).toBe('15')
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

it('accepts calculated button and wheel values without allowing typed fractions in integer fields', () => {
  const changed = vi.fn()
  render(createElement(NumericInput2, { defaultValue: 2, intOnly: true, wheelStepSize: 1, onValueChange: changed }))
  const input = screen.getByRole<HTMLInputElement>('spinbutton')
  fireEvent.change(input, { target: { value: '2.1' } })
  fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
  expect(changed).not.toHaveBeenCalled()

  fireEvent.mouseDown(screen.getByRole('button', { name: 'increment' }), { altKey: true })
  fireEvent.mouseUp(document)
  expect(document.activeElement).toBe(input)
  expect(input.value).toBe('2.1')
  expect(changed).toHaveBeenCalledExactlyOnceWith(2.1, '2.1', input)
  fireEvent.wheel(input, { deltaY: -1 })
  expect(input.value).toBe('3.1')
  expect(changed).toHaveBeenLastCalledWith(3.1, '3.1', input)
})

it.each(['increment', 'decrement'])('recovers an invalid controlled distance with %s, unlike an empty one', (name) => {
  const changed = vi.fn()
  const distance = (value: string) => createElement(NumericInput2, { value, stepSize: 0.5, onValueChange: changed })
  const { rerender } = render(distance('NaN'))
  const input = screen.getByRole('spinbutton')
  const button = screen.getByRole('button', { name })
  fireEvent.mouseDown(button)
  fireEvent.mouseUp(document)
  expect(changed).toHaveBeenCalledExactlyOnceWith(0, '', input)

  rerender(distance(''))
  fireEvent.mouseDown(button)
  fireEvent.mouseUp(document)
  const expected = name === 'increment' ? 0.5 : -0.5
  expect(changed).toHaveBeenLastCalledWith(expected, String(expected), input)
})

it('stops repetition at either bound after recovering an invalid skill count', () => {
  vi.useFakeTimers()
  const changed = vi.fn()
  function Count() {
    const [value, setValue] = useState(NaN)
    return createElement(NumericInput2, {
      value,
      intOnly: true,
      min: 1,
      max: 100,
      onValueChange: (next) => {
        changed(next)
        setValue(next)
      },
    })
  }
  render(createElement(Count))
  fireEvent.mouseDown(screen.getByRole('button', { name: 'increment' }))
  act(() => {
    vi.advanceTimersByTime(800)
  })
  fireEvent.mouseUp(document)
  expect(changed).toHaveBeenCalledExactlyOnceWith(0)
})

it('rounds a stepped distance at the original decimal scale', () => {
  render(createElement(NumericInput2, { defaultValue: 4.35, stepSize: 0.5 }))
  fireEvent.mouseDown(screen.getByRole('button', { name: 'decrement' }))
  fireEvent.mouseUp(document)
  expect(screen.getByRole<HTMLInputElement>('spinbutton').value).toBe('3.9')
})

it('applies a focused step button on keydown with its modifier, not again on release', () => {
  const changed = vi.fn()
  render(createElement(NumericInput2, { defaultValue: 2, intOnly: true, onValueChange: changed }))
  const button = screen.getByRole('button', { name: 'increment' })
  act(() => button.focus())
  fireEvent.keyDown(button, { key: 'Enter', altKey: true })
  expect(changed).toHaveBeenCalledExactlyOnceWith(2.1, '2.1', screen.getByRole('spinbutton'))
  fireEvent.keyUp(button, { key: 'Enter', altKey: true })
  expect(changed).toHaveBeenCalledTimes(1)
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
