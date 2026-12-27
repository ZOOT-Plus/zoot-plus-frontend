import { Icon, IconValue } from 'components/ui/Icon'
import { ChevronUp } from 'lucide-react'
import clsx from 'clsx'
import { ReactNode, useState } from 'react'
import { FCC } from 'types'

import { FactItem } from 'components/FactItem'
import s from './EditorActions.module.css'

export const EditorActionModule: FCC<{
  icon?: IconValue
  title?: ReactNode
  dense?: boolean
  relaxed?: boolean
  className?: string
}> = ({ children, ...props }) => {
  const [isCollapsed, setIsCollapsed] = useState(false)
  return (
    <>
      <FactItem {...props}>
        {
          <Icon
            icon={ChevronUp}
            className={clsx(s.toggle, isCollapsed && s.collapsed)}
            onClick={() => setIsCollapsed(!isCollapsed)}
          />
        }
      </FactItem>
      <div className={clsx(s.moduleContent, isCollapsed && s.collapsed)}>{children}</div>
    </>
  )
}
