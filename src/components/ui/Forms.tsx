import clsx from 'clsx'
import { Check } from 'lucide-react'
import {
  createContext,
  forwardRef,
  useContext,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ChangeEventHandler,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type Ref,
} from 'react'

import { Icon, type IconValue, type Intent } from './Icon'
import s from './Forms.module.css'

interface FieldProps<T> {
  inputRef?: Ref<T>
  fill?: boolean
  large?: boolean
  small?: boolean
  size?: 'small' | 'medium' | 'large'
  intent?: Intent
}

// Both Controller's ref and inputRef must point to the actual editable element.
function useFieldRef<T extends HTMLElement>(ref: Ref<T>, inputRef?: Ref<T>) {
  const element = useRef<T>(null)
  useImperativeHandle(ref, () => element.current!, [])
  useImperativeHandle(inputRef, () => element.current!, [])
  return element
}

export interface InputGroupProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size'>, FieldProps<HTMLInputElement> {
  inputClassName?: string
  inputSize?: number
  leftIcon?: IconValue
  leftElement?: ReactNode
  rightElement?: ReactNode
}

// Arbitrary actions (reset, resend countdown, translated password links) reserve their own width.
function InputAction({ children, side }: { children: ReactNode; side: 'left' | 'right' }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const action = ref.current!
    const group = action.parentElement!
    const property = '--input-' + side
    const measure = () => group.style.setProperty(property, action.offsetWidth + 'px')
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(action)
    return () => {
      observer.disconnect()
      group.style.removeProperty(property)
    }
  }, [side])
  return (
    <span ref={ref} className={s.action} data-side={side}>
      {children}
    </span>
  )
}

export const InputGroup = forwardRef<HTMLInputElement, InputGroupProps>(
  (
    {
      className,
      inputClassName,
      inputRef,
      inputSize,
      leftIcon,
      leftElement,
      rightElement,
      fill,
      large,
      small,
      size,
      intent,
      ...props
    },
    ref,
  ) => {
    const element = useFieldRef(ref, inputRef)
    return (
      <div
        data-input-group=""
        data-size={large ? 'large' : small ? 'small' : size}
        data-intent={intent ?? 'none'}
        className={clsx(s.inputGroup, fill && s.fill, className)}
      >
        {leftElement ? (
          <InputAction side="left">{leftElement}</InputAction>
        ) : (
          leftIcon && (
            <span className={s.leftIcon}>
              <Icon icon={leftIcon} />
            </span>
          )
        )}
        <input
          type="text"
          {...props}
          data-input=""
          size={inputSize}
          ref={element}
          className={clsx(s.input, inputClassName)}
        />
        {rightElement && <InputAction side="right">{rightElement}</InputAction>}
      </div>
    )
  },
)
InputGroup.displayName = 'InputGroup'

export interface FormGroupProps extends ComponentPropsWithoutRef<'div'> {
  contentClassName?: string
  helperText?: ReactNode
  label?: ReactNode
  labelFor?: string
  labelAction?: ReactNode
  labelInfo?: ReactNode
  intent?: Intent
}

export function Label({ className, htmlFor, ...props }: ComponentPropsWithoutRef<'label'>) {
  return <label data-label="" htmlFor={htmlFor} className={clsx(s.label, className)} {...props} />
}

export function FormGroup({
  className,
  contentClassName,
  label,
  labelFor,
  labelAction,
  labelInfo,
  helperText,
  intent,
  children,
  ...props
}: FormGroupProps) {
  return (
    <div data-form-group="" data-intent={intent ?? 'none'} className={clsx(s.formGroup, className)} {...props}>
      {labelAction ? (
        <span data-label="" className={s.label}>
          <label htmlFor={labelFor}>{label}</label>
          {labelAction} <span className={s.labelInfo}>{labelInfo}</span>
        </span>
      ) : (
        label && (
          <Label htmlFor={labelFor}>
            {label} <span className={s.labelInfo}>{labelInfo}</span>
          </Label>
        )
      )}
      <div className={contentClassName}>
        {children}
        {helperText && <div className={s.helper}>{helperText}</div>}
      </div>
    </div>
  )
}

type TextAreaProps = ComponentPropsWithoutRef<'textarea'> & FieldProps<HTMLTextAreaElement> & { autoResize?: boolean }

function fitContent(element: HTMLTextAreaElement) {
  element.style.height = '0px'
  element.style.height = element.scrollHeight + 'px'
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ autoResize, inputRef, className, fill, large, small, size, intent, onChange, ...props }, ref) => {
    const element = useFieldRef(ref, inputRef)
    useLayoutEffect(() => {
      if (!autoResize) return
      const area = element.current!
      fitContent(area)
      return () => {
        area.style.removeProperty('height')
      }
    }, [autoResize, element, props.value, props.style])

    return (
      <textarea
        {...props}
        ref={element}
        data-size={large ? 'large' : small ? 'small' : size}
        data-intent={intent ?? 'none'}
        data-auto-resize={autoResize || undefined}
        className={clsx(s.input, fill && s.fill, className)}
        onChange={(event) => {
          if (autoResize && props.value === undefined) fitContent(event.currentTarget)
          onChange?.(event)
        }}
      />
    )
  },
)
TextArea.displayName = 'TextArea'

interface ChoiceProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type'> {
  label?: ReactNode
  labelElement?: ReactNode
  labelAction?: ReactNode
  inline?: boolean
}

interface SwitchProps extends ChoiceProps {
  innerLabel?: string
  innerLabelChecked?: string
}

function Choice({
  kind,
  children,
  className,
  label,
  labelElement,
  labelAction,
  inline,
  innerLabel,
  innerLabelChecked,
  inputRef,
  style,
  ...props
}: SwitchProps & { kind: 'switch' | 'radio' | 'checkbox'; inputRef?: Ref<HTMLInputElement> }) {
  const choice = (
    <label
      className={clsx(s.choice, labelAction ? s.withAction : className)}
      data-kind={kind}
      data-inline={inline || undefined}
      style={style}
    >
      <input ref={inputRef} type={kind === 'radio' ? 'radio' : 'checkbox'} {...props} />
      <span data-indicator="" aria-hidden className={s.indicator}>
        {kind === 'checkbox' && <Check size={16} strokeWidth={3} />}
        {(innerLabel || innerLabelChecked) && (
          <>
            <span>{innerLabelChecked ?? innerLabel}</span>
            <span>{innerLabel}</span>
          </>
        )}
      </span>
      {label}
      {labelElement}
      {children}
    </label>
  )
  // A help button inside a label would also activate the field.
  return labelAction ? (
    <span className={clsx(s.choiceRow, className)}>
      {choice}
      {labelAction}
    </span>
  ) : (
    choice
  )
}

export const Checkbox = forwardRef<HTMLInputElement, ChoiceProps>((props, ref) => (
  <Choice {...props} kind="checkbox" inputRef={ref} />
))
Checkbox.displayName = 'Checkbox'

export function Switch(props: SwitchProps) {
  return <Choice {...props} kind="switch" />
}

interface RadioGroupProps {
  children?: ReactNode
  selectedValue?: string | number
  name?: string
  inline?: boolean
  onChange: ChangeEventHandler<HTMLInputElement>
}

const RadioContext = createContext<Omit<RadioGroupProps, 'children'> | null>(null)

export function RadioGroup({ children, ...group }: RadioGroupProps) {
  const name = useId()
  return (
    <RadioContext.Provider value={{ name, ...group }}>
      <div role="radiogroup">{children}</div>
    </RadioContext.Provider>
  )
}

export function Radio(props: ChoiceProps) {
  const group = useContext(RadioContext)
  return (
    <Choice
      {...props}
      kind="radio"
      inline={group?.inline ?? props.inline}
      name={group?.name ?? props.name}
      checked={group ? props.value === group.selectedValue : props.checked}
      onChange={group?.onChange ?? props.onChange}
    />
  )
}

interface FileInputProps {
  large?: boolean
  fill?: boolean
  disabled?: boolean
  text: ReactNode
  buttonText: string
  inputProps?: ComponentPropsWithoutRef<'input'>
  onInputChange?: ChangeEventHandler<HTMLInputElement>
}

export function FileInput({ large, fill, disabled, text, buttonText, inputProps, onInputChange }: FileInputProps) {
  return (
    <label className={clsx(s.file, fill && s.fill)} data-size={large ? 'large' : undefined}>
      <input
        {...inputProps}
        type="file"
        disabled={disabled}
        onChange={(event) => {
          onInputChange?.(event)
          inputProps?.onChange?.(event)
        }}
      />
      <span>{text}</span>
      <span>{buttonText}</span>
    </label>
  )
}
