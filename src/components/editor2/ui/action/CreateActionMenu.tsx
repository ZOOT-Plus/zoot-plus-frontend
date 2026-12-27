import { Icon as ActionIcon } from 'components/ui/Icon'
import { Icon, Menu, MenuDivider, MenuItem, PopoverNext, Tooltip } from '@blueprintjs/core'
import { PrimitiveAtom } from 'jotai'
import { ReactElement } from 'react'

import { ACTION_TYPES_BY_GROUP } from '../../../../models/types'
import { joinJSX } from '../../../../utils/react'
import { EditorAction } from '../../core/editor-state'
import { useAddAction } from '../../core/models/action'

interface CreateActionMenuProps {
  actionAtom?: PrimitiveAtom<EditorAction>
  children: ReactElement
}

export const CreateActionMenu = ({ actionAtom, children }: CreateActionMenuProps) => {
  const addAction = useAddAction(actionAtom)
  return (
    <PopoverNext
      animation="minimal"
      arrow={false}
      placement={actionAtom ? 'right-start' : 'bottom-end'}
      popoverClassName="[&>.bp6-popover-content]:!p-0 overflow-hidden"
      content={
        <Menu>
          {joinJSX(
            Object.values(ACTION_TYPES_BY_GROUP).map((actionTypes) =>
              actionTypes.map(({ title, description, icon, value }) => (
                <MenuItem
                  key={value}
                  icon={<ActionIcon icon={icon} />}
                  text={title()}
                  labelElement={
                    <Tooltip content={description()}>
                      <Icon className="!text-gray-300 dark:!text-gray-500" icon="info-sign" />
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
    </PopoverNext>
  )
}
