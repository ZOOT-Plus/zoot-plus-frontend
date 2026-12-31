import { Icon } from 'components/ui/Icon'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover, Tooltip } from 'components/ui/Popover'
import { Info } from 'lucide-react'
import { PrimitiveAtom } from 'jotai'
import { ReactElement } from 'react'

import { ACTION_TYPES_BY_GROUP } from '../../../../models/types'
import { joinJSX } from '../../../../utils/react'
import { EditorAction } from '../../core/editor-state'
import { useAddAction } from '../../core/models/action'
import s from './ActionEditor.module.css'

interface CreateActionMenuProps {
  actionAtom?: PrimitiveAtom<EditorAction>
  children: ReactElement
}

export const CreateActionMenu = ({ actionAtom, children }: CreateActionMenuProps) => {
  const addAction = useAddAction(actionAtom)
  return (
    <Popover
      placement={actionAtom ? 'right-start' : 'bottom-end'}
      compact
      content={
        <Menu>
          {joinJSX(
            Object.values(ACTION_TYPES_BY_GROUP).map((actionTypes) =>
              actionTypes.map(({ title, description, icon, value }) => (
                <MenuItem
                  key={value}
                  icon={icon}
                  text={title()}
                  labelElement={
                    <Tooltip content={description()}>
                      <Icon className={s.info} icon={Info} />
                    </Tooltip>
                  }
                  onClick={() => addAction(value)}
                />
              )),
            ),
            <MenuDivider />,
          ).flat()}
        </Menu>
      }
    >
      {children}
    </Popover>
  )
}
