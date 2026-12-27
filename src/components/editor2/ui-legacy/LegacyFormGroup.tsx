import { FormGroup, FormGroupProps } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { CircleHelp } from 'lucide-react'
import { FC, ReactNode } from 'react'
import s from './LegacyEditor.module.css'

interface LegacyFormGroupProps extends Omit<FormGroupProps, 'label'> {
  label: ReactNode
  description?: ReactNode
}

export const LegacyFormGroup: FC<LegacyFormGroupProps> = ({ label, description, ...props }) => (
  <FormGroup
    label={
      <span>
        {label}
        {description && (
          <Tooltip
            className={s.help}

            content={
              typeof description === 'string' ? <div className={s.description}>{description}</div> : <>{description}</>
            }
          >
            <Icon className={s.helpIcon} icon={CircleHelp} />
          </Tooltip>
        )}
      </span>
    }
    {...props}
  />
)
