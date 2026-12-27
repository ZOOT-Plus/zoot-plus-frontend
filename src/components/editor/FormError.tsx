import { Callout } from 'components/ui/Display'
import { FieldError, FieldErrors, FieldValues } from 'react-hook-form'

import { useTranslation } from '../../i18n/i18n'
import s from './EditorControls.module.css'

interface FormErrorProps<T extends FieldValues> {
  errors: FieldErrors<T>
}

export const FormError = <T extends FieldValues>({ errors }: FormErrorProps<T>) => {
  const t = useTranslation()
  const errorsArray = Object.values(errors) as FieldError[]

  if (errorsArray.length === 0) {
    return null
  }

  return (
    <Callout intent="danger" className={s.error} title={t.components.editor.FormError.error_occurred}>
      <ol className={s.errors}>
        {errorsArray.map((error, i) => (
          <li key={i}>{error?.message || t.components.editor.FormError.unknown_error}</li>
        ))}
      </ol>
    </Callout>
  )
}
