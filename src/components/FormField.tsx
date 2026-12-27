import s from './FormField.module.css'
import { FormGroup, FormGroupProps } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Tag } from 'components/ui/Display'
import { Tooltip, TooltipProps } from 'components/ui/Popover'
import { CircleHelp } from 'lucide-react'
import { ReactNode } from 'react'
import { Control, Controller, ControllerProps, FieldError, FieldValues, Path } from 'react-hook-form'
import { WithChildren } from 'types'

import { formatError } from '../utils/error'

export interface FormFieldRenderProps<T extends FieldValues, P extends Path<T>> {
  name: Path<T>
  control: Control<T>
  props?: Omit<ControllerProps<T, P>, 'name' | 'render'>
}

export interface FormFieldProps<T extends FieldValues, P extends Path<T>> {
  FormGroupProps?: Omit<FormGroupProps, 'label' | 'labelFor'>
  control: Control<T>
  error?: FieldError
  label: ReactNode
  field: P
  ControllerProps?: Omit<ControllerProps<T, P>, 'name'>
  description?: TooltipProps['content']
  render?: (props: FormFieldRenderProps<T, P>) => ReactNode
}

export const FormField = <T extends FieldValues, P extends Path<T>>({
  ControllerProps,
  FormGroupProps,
  control,
  error,
  label,
  field,
  description,
  render,
}: FormFieldProps<T, P>) => {
  return (
    <FormGroup
      label={
        <span>
          {label}
          {description && (
            <Tooltip
              content={typeof description === 'string' ? <div className={s.help}>{description}</div> : description}
            >
              <Icon className={s.annotation} icon={CircleHelp} />
            </Tooltip>
          )}
          {error && (
            <Tag minimal intent="danger" className={s.error}>
              {formatError(error)}
            </Tag>
          )}
        </span>
      }
      labelFor={field}
      labelInfo={FormGroupProps?.labelInfo || (ControllerProps?.rules?.required && '*')}
      {...FormGroupProps}
    >
      {render ? (
        render({ name: field, control, props: ControllerProps })
      ) : (
        <Controller control={control} name={field} {...ControllerProps!} />
      )}
    </FormGroup>
  )
}

export interface FormField2Props<T extends FieldValues> {
  FormGroupProps?: Omit<FormGroupProps, 'label' | 'labelFor'>
  className?: string
  error?: any
  label: ReactNode
  field: Path<T>
  asterisk?: boolean
  description?: TooltipProps['content']
}

export const FormField2 = <T extends FieldValues>({
  FormGroupProps,
  className,
  error,
  label,
  field,
  asterisk,
  description,
  children,
}: WithChildren<FormField2Props<T>>) => {
  return (
    <FormGroup
      className={className}
      label={
        <div className={s.label}>
          <span>{label}</span>
          {description && (
            <Tooltip
              content={typeof description === 'string' ? <div className={s.help}>{description}</div> : description}
            >
              <Icon className={s.annotation} icon={CircleHelp} />
            </Tooltip>
          )}
          {asterisk && <span className={s.annotation}>*</span>}
          {error && (
            <Tag minimal intent="danger" className={s.error}>
              {formatError(error)}
            </Tag>
          )}
        </div>
      }
      labelFor={field}
      {...FormGroupProps}
    >
      {children}
    </FormGroup>
  )
}
