import { ChevronDown } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { Collapse } from '../ui/Dialog'
import { H4 } from '../ui/Display'
import { Icon } from '../ui/Icon'
import { OperatorsAndGroupsHelpNote } from './OperatorsAndGroupsHelpNote'
import s from './Viewer.module.css'

interface ViewerSectionProps {
  kind: 'operators' | 'actions'
  title: string
  children: ReactNode
  toolbar?: ReactNode
}

export function ViewerSection({ kind, title, children, toolbar }: ViewerSectionProps) {
  const operators = kind === 'operators'
  const [open, setOpen] = useState(operators)
  const id = useId()
  const heading = (
    <H4 className={s.sectionTitle}>
      <button type="button" aria-controls={id} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {title}
        <Icon icon={ChevronDown} className={s.chevron} />
      </button>
    </H4>
  )
  return (
    <>
      {operators ? (
        <>
          {heading}
          <OperatorsAndGroupsHelpNote />
        </>
      ) : (
        <div className={s.actionsHeader}>
          {heading}
          {open && toolbar}
        </div>
      )}
      <div id={id}>
        <Collapse isOpen={open}>{children}</Collapse>
      </div>
    </>
  )
}
