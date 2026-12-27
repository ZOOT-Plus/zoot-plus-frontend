import { Callout, CalloutProps } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { CircleX, TriangleAlert } from 'lucide-react'
import { isString } from 'lodash-es'
import { memo, ReactNode } from 'react'

import { useEditorValidation } from '../core/validation'
import s from './Validator.module.css'

export const Validator = memo(() => {
  useEditorValidation()
  return null
})
Validator.displayName = 'Validator'

interface IssuesDisplayProps extends CalloutProps {
  errors?: ReactNode[]
  warnings?: ReactNode[]
}

export function IssuesDisplay({ errors, warnings, ...props }: IssuesDisplayProps) {
  if (!errors?.length && !warnings?.length) return null
  return (
    <Callout compact {...props}>
      {errors?.map((message, i) => (
        <Callout
          minimal
          icon={null}
          intent="danger"
          className={s.message}
          key={'e' + i + (isString(message) ? message : '')}
        >
          <Icon size={12} icon={CircleX} className={s.icon} />
          {message}
        </Callout>
      ))}
      {warnings?.map((message, i) => (
        <Callout
          minimal
          icon={null}
          intent="warning"
          className={s.message}
          key={'w' + i + (isString(message) ? message : '')}
        >
          <Icon size={12} icon={TriangleAlert} className={s.icon} />
          {message}
        </Callout>
      ))}
    </Callout>
  )
}
