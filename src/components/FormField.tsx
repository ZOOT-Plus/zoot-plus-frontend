import s from './FormField.module.css'
import { FormGroup, InputGroup, TextArea } from 'components/ui/Forms'
import { Tag } from 'components/ui/Display'
import { InfoTip } from 'components/ui/Popover'
import { type ReactNode, useId } from 'react'
import { type UseControllerProps, type FieldValues, type Path, useController } from 'react-hook-form'
import { WithChildren } from 'types'

import { formatError } from '../utils/error'

interface FormFieldProps<T extends FieldValues> {
  helperText?: ReactNode
  className?: string
  error?: unknown
  label: ReactNode
  field: Path<T>
  asterisk?: boolean
  description?: ReactNode
}

export const FormField = <T extends FieldValues>({
  helperText,
  className,
  error,
  label,
  field,
  asterisk,
  description,
  children,
}: WithChildren<FormFieldProps<T>>) => {
  const annotation = (
    <>
      {asterisk && <span className={s.annotation}>*</span>}
      {!!error && (
        <Tag minimal intent="danger" className={s.error}>
          {formatError(error)}
        </Tag>
      )}
    </>
  )
  return (
    <FormGroup
      className={className}
      label={
        description ? (
          label
        ) : (
          <>
            {label}
            {annotation}
          </>
        )
      }
      labelAction={
        description && (
          <>
            <InfoTip
              iconClassName={s.annotation}
              content={typeof description === 'string' ? <div className={s.help}>{description}</div> : description}
            />
            {annotation}
          </>
        )
      }
      labelFor={field}
      helperText={helperText}
    >
      {children}
    </FormGroup>
  )
}

interface TextFieldProps<T extends FieldValues, P extends Path<T>> extends Pick<
  UseControllerProps<T, P>,
  'control' | 'name' | 'rules'
> {
  label: ReactNode
  description?: ReactNode
  placeholder?: string
  large?: boolean
  rows?: number
  autoResize?: boolean
}

export function TextField<T extends FieldValues, P extends Path<T>>({
  control,
  name,
  rules,
  label,
  description,
  rows,
  autoResize,
  large,
  placeholder,
}: TextFieldProps<T, P>) {
  const {
    field,
    fieldState: { error },
  } = useController({ control, name, rules })
  const id = useId()
  const input = { ...field, id, large, placeholder, value: field.value ?? '', 'aria-invalid': !!error }
  return (
    <FormField field={id} label={label} description={description} error={error} asterisk={!!rules?.required}>
      {rows ? <TextArea {...input} rows={rows} autoResize={autoResize} fill /> : <InputGroup {...input} />}
    </FormField>
  )
}
