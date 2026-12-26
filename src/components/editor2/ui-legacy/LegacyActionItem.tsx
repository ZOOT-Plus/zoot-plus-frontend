import { ComponentProps, FC } from 'react'

import { CopilotDocV1 } from '../../../models/copilot.schema'
import { EditorActionItem } from '../../editor/action/EditorActionItem'
import { EditorAction } from '../core/editor-state'

interface LegacyActionItemProps extends Omit<ComponentProps<typeof EditorActionItem>, 'action'> {
  action: EditorAction
  rearDelay?: number
}

export const LegacyActionItem: FC<LegacyActionItemProps> = ({ action, rearDelay, ...props }) => (
  <EditorActionItem
    {...props}
    action={
      {
        ...action,
        _id: action.id,
        preDelay: action.intermediatePostDelay,
        postDelay: rearDelay,
      } as CopilotDocV1.Action
    }
  />
)
