import { FormGroup, FormGroupProps } from 'components/ui/Forms'
import { InfoTip } from 'components/ui/Popover'
import { FC, ReactNode } from 'react'
import s from './LegacyEditor.module.css'

interface LegacyFormGroupProps extends Omit<FormGroupProps, 'label'> {
  label: ReactNode
  description?: ReactNode
}

export const LegacyFormGroup: FC<LegacyFormGroupProps> = ({ label, description, ...props }) => (
  <FormGroup
    label={label}
    labelAction={
      description && (
        <InfoTip
          iconClassName={s.helpIcon}
          className={s.help}
          content={
            typeof description === 'string' ? <div className={s.description}>{description}</div> : <>{description}</>
          }
        />
      )
    }
    {...props}
  />
)
