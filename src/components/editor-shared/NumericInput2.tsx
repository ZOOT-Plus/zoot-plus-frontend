import clsx from 'clsx'
import { clamp } from 'lodash-es'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

import { useEffectEvent } from '../../utils/react'
import { Button } from '../ui/Button'
import { InputGroup, type InputGroupProps } from '../ui/Forms'
import s from '../ui/Forms.module.css'

export interface NumericInput2Props extends Omit<InputGroupProps, 'type' | 'value' | 'defaultValue' | 'min' | 'max'> {
  value?: string | number
  defaultValue?: string | number
  min?: number
  max?: number
  intOnly?: boolean
  buttonPosition?: 'right' | 'none'
  stepSize?: number
  minorStepSize?: number | null
  majorStepSize?: number | null
  wheelStepSize?: number
  selectAllOnFocus?: boolean
  clampValueOnBlur?: boolean
  allowNumericCharactersOnly?: boolean
  /** Also report non-numeric text (e.g. the level placeholder). Clearing always reports NaN. */
  emitNaNString?: boolean
  onValueChange?: (value: number, text: string, input: HTMLInputElement | null) => void
  onWheelFocused?: (event: WheelEvent) => void
}

function numericText(text: string) {
  // Normalize only digits: a full-width punctuation mark was never a decimal separator.
  return text.replace(/[０-９]/g, (digit) => digit.normalize('NFKC')).replace(/[^0-9eE+.-]/g, '')
}

export function NumericInput2({
  value,
  defaultValue = '',
  onValueChange,
  min,
  max,
  intOnly,
  stepSize = 1,
  minorStepSize = 0.1,
  majorStepSize = 10,
  buttonPosition = 'right',
  wheelStepSize,
  onWheelFocused,
  selectAllOnFocus,
  clampValueOnBlur,
  allowNumericCharactersOnly = true,
  emitNaNString,
  className,
  onChange,
  onBlur,
  onFocus,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  onKeyPress,
  ...props
}: NumericInput2Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [local, setLocal] = useState(defaultValue)
  const [composition, setComposition] = useState<string>()
  // Keep trailing decimal zeros across numeric echoes, but never mask an external edit or undo.
  const [fraction, setFraction] = useState<{ number: number; raw: string }>()
  const text = String(value ?? local)
  if (fraction && (text === '' || Number(text) !== fraction.number)) setFraction(undefined)
  const display = composition ?? fraction?.raw ?? text
  const locked = props.disabled || props.readOnly
  const wheel = wheelStepSize !== undefined || !!onWheelFocused
  const minor = minorStepSize === null ? null : Math.max(0.001, minorStepSize)
  const precision = String(minor ?? stepSize).split('.')[1]?.length ?? 0
  const scale = 10 ** precision
  const bounded = (num: number) => clamp(Math.round(num * scale) / scale, min ?? -Infinity, max ?? Infinity)

  function commit(next: number, raw = String(next)) {
    if (value === undefined) setLocal(next)
    onValueChange?.(next, raw, input.current)
  }

  function change(raw: string, sanitize = false) {
    // Only paste and IME bypass the key filter. Keep parent-supplied text intact on ordinary edits.
    const cleaned = sanitize && allowNumericCharactersOnly ? numericText(raw) : raw
    const unsigned = cleaned.replaceAll('-', '')
    const dots = unsigned.split('.').length - 1
    if (dots > 1 || (intOnly && dots)) return

    // A minus anywhere toggles the sign, regardless of cursor position.
    const negative = (min === undefined || min < 0) && (cleaned.length - unsigned.length) % 2 === 1
    const parsed = parseFloat(unsigned)
    const number = negative ? -parsed : parsed
    if (!Number.isFinite(number)) {
      if (unsigned !== '' && !emitNaNString) return
      setFraction(undefined)
      if (value === undefined) setLocal(unsigned)
      onValueChange?.(NaN, unsigned, input.current)
      return
    }

    const signed = negative ? '-' + unsigned : unsigned
    setFraction(dots && Number(signed) === number ? { number, raw: signed } : undefined)
    commit(intOnly ? ~~number : number, unsigned)
  }

  function delta(direction: number, event: MouseEvent | KeyboardEvent) {
    if (event.shiftKey && majorStepSize !== null) return direction * majorStepSize
    if (event.altKey && minor !== null) return direction * minor
    return direction * stepSize
  }

  function steppedText(amount: number) {
    const current = Number(display)
    return Number.isFinite(current) ? String(bounded(current + amount)) : ''
  }

  // Button and wheel results bypass typed-text validation, including intOnly.
  const pressStep = useEffectEvent((amount: number, repeating = false) => {
    if (locked) return false
    // Only the first press may step away from a limit (including a recovered 0 below min).
    if (repeating && (Number(display) <= (min ?? -Infinity) || Number(display) >= (max ?? Infinity))) return false
    const next = steppedText(amount)
    if (next === display) return false
    setFraction(undefined)
    // An invalid displayed value yields an empty result (0), unlike stepping from an empty input.
    commit(Number(next), next)
    return true
  })

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (locked) return
    onWheelFocused?.(event)
    if (wheelStepSize) {
      event.preventDefault()
      const next = clamp(
        (Number(text) || 0) - Math.sign(event.deltaY) * wheelStepSize,
        min ?? -Infinity,
        max ?? Infinity,
      )
      if (String(next) !== text) {
        setFraction(undefined)
        commit(next)
      }
    }
  })

  const repeatTimer = useRef<number>()
  const stopRepeating = useCallback(function stop() {
    window.clearTimeout(repeatTimer.current)
    window.removeEventListener('mouseup', stop)
    window.removeEventListener('blur', stop)
  }, [])

  useEffect(() => {
    const element = input.current
    return () => {
      stopRepeating()
      element?.removeEventListener('wheel', handleWheel)
    }
  }, [stopRepeating])

  function startRepeating(event: MouseEvent, direction: number) {
    event.preventDefault()
    input.current?.focus({ preventScroll: true })
    const amount = delta(direction, event)
    stopRepeating()
    if (!pressStep(amount)) return
    const repeat = () => {
      if (pressStep(amount, true)) repeatTimer.current = window.setTimeout(repeat, 100)
      else stopRepeating()
    }
    repeatTimer.current = window.setTimeout(repeat, 400)
    window.addEventListener('mouseup', stopRepeating)
    window.addEventListener('blur', stopRepeating)
  }

  function stepButton(direction: number, limit: number | undefined) {
    return (
      <Button
        type="button"
        tabIndex={-1}
        aria-label={direction > 0 ? 'increment' : 'decrement'}
        aria-controls={props.id ?? id}
        disabled={locked || (limit !== undefined && text !== '' && direction * Number(text) >= direction * limit)}
        icon={direction > 0 ? ChevronUp : ChevronDown}
        intent={props.intent}
        onMouseDown={(event) => startRepeating(event, direction)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          pressStep(delta(direction, event))
        }}
        onClick={(event) => {
          if (event.detail === 0) pressStep(delta(direction, event))
        }}
      />
    )
  }

  return (
    <div
      className={clsx(s.number, props.fill && s.fill, className)}
      data-buttons={buttonPosition}
      data-size={props.large ? 'large' : props.size}
      data-wheel={wheel || undefined}
    >
      <InputGroup
        autoComplete="off"
        role={allowNumericCharactersOnly ? 'spinbutton' : undefined}
        {...props}
        id={props.id ?? id}
        ref={input}
        min={min}
        max={max}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number.isFinite(Number(text)) ? Number(text) : undefined}
        value={display}
        onFocus={(event) => {
          if (selectAllOnFocus) event.currentTarget.select()
          if (wheel) event.currentTarget.addEventListener('wheel', handleWheel, { passive: false })
          onFocus?.(event)
        }}
        onBlur={(event) => {
          event.currentTarget.removeEventListener('wheel', handleWheel)
          if (clampValueOnBlur && !locked) {
            const raw = event.currentTarget.value
            change(raw && Number.isFinite(Number(raw)) ? String(bounded(Number(raw))) : '')
          }
          setFraction(undefined)
          onBlur?.(event)
        }}
        onCompositionStart={(event) => {
          setComposition(event.currentTarget.value)
          onCompositionStart?.(event)
        }}
        onCompositionEnd={(event) => {
          setComposition(undefined)
          change(event.currentTarget.value, true)
          onCompositionEnd?.(event)
        }}
        onChange={(event) => {
          onChange?.(event)
          if (composition !== undefined) setComposition(event.currentTarget.value)
          else change(event.currentTarget.value, (event.nativeEvent as InputEvent).inputType === 'insertFromPaste')
        }}
        onKeyPress={(event) => {
          // Keep keydown available to editor shortcuts, even for non-numeric keys.
          if (
            allowNumericCharactersOnly &&
            !event.nativeEvent.isComposing &&
            composition === undefined &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            event.key.length === 1 &&
            !/^[0-9eE+.-]$/.test(event.key)
          ) {
            event.preventDefault()
          }
          onKeyPress?.(event)
        }}
        onKeyDown={(event) => {
          if (locked) return
          if (
            !event.nativeEvent.isComposing &&
            composition === undefined &&
            (event.key === 'ArrowUp' || event.key === 'ArrowDown')
          ) {
            event.preventDefault()
            const next = steppedText(delta(event.key === 'ArrowUp' ? 1 : -1, event))
            if (next !== display) change(next)
          }
          onKeyDown?.(event)
        }}
      />
      {buttonPosition === 'right' && (
        <div className={s.steps}>
          {stepButton(1, max)}
          {stepButton(-1, min)}
        </div>
      )}
    </div>
  )
}
