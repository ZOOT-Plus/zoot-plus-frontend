import { InputGroup } from 'components/ui/Forms'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form'

import { FormField } from 'components/FormField'
import { REGEX_EMAIL, REGEX_USERNAME } from 'utils/regexes'
import { useTranslation } from '../../i18n/i18n'

function useAuthFields() {
  const { AuthFormShared: t, ResetPasswordDialog: reset, EditDialog: edit } = useTranslation().components.account
  const password = {
    type: 'password',
    placeholder: '· · · · · · · ·',
    autoComplete: 'new-password',
    rules: {
      required: t.password_required,
      minLength: { value: 8, message: t.password_min_length },
      maxLength: { value: 32, message: t.password_max_length },
    },
  }
  const tokenLength = { value: 6, message: t.token_length }
  return {
    email: {
      label: t.email,
      placeholder: 'user@example.com',
      autoComplete: 'email',
      rules: { required: t.email_required, pattern: { value: REGEX_EMAIL, message: t.email_invalid } },
    },
    username: {
      label: t.username,
      placeholder: 'Pallas-Bot',
      autoComplete: 'username',
      rules: {
        required: t.username_required,
        minLength: { value: 4, message: t.username_min_length },
        maxLength: { value: 24, message: t.username_max_length },
        pattern: { value: REGEX_USERNAME, message: t.username_pattern },
      },
    },
    registrationToken: {
      label: t.email_verification_code,
      placeholder: '123456',
      autoComplete: 'one-time-code',
      rules: { required: t.token_required, minLength: tokenLength, maxLength: tokenLength },
    },
    token: {
      label: reset.verification_code,
      placeholder: reset.enter_email_code,
      autoComplete: 'one-time-code',
      rules: { required: reset.code_required },
    },
    password: { ...password, label: t.password },
    original: { ...password, label: edit.current_password, autoComplete: 'current-password' },
    newPassword: { ...password, label: edit.new_password },
    newPassword2: { ...password, label: edit.confirm_new_password },
  }
}

interface AuthFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T> & keyof ReturnType<typeof useAuthFields>
  helperText?: string
  autoComplete?: string
  validate?: (value: string) => boolean | string
  rightElement?: ReactNode
}

export function AuthField<T extends FieldValues>({
  control,
  name,
  helperText,
  autoComplete,
  rightElement,
  validate,
}: AuthFieldProps<T>) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const { label, rules, ...props } = useAuthFields()[name]
  const { field, fieldState } = useController({ control, name, rules: { ...rules, validate } })
  // Wait until the dialog has recorded its return focus target.
  useEffect(() => {
    if (name !== 'email') return
    const frame = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [name])
  return (
    <FormField label={label} field={id} error={fieldState.error} asterisk helperText={helperText}>
      <InputGroup
        {...props}
        {...field}
        inputRef={input}
        id={id}
        autoComplete={autoComplete ?? props.autoComplete}
        value={field.value ?? ''}
        aria-invalid={fieldState.invalid}
        rightElement={rightElement}
      />
    </FormField>
  )
}
