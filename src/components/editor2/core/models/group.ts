import { defaults, uniqueId } from 'lodash-es'
import { CopilotType } from '../../../../models/operation'
import { EditorGroup, EditorOperation } from '../editor-state'

export function isGroupNameTaken(
  { groups, opers }: Pick<EditorOperation, 'groups' | 'opers'>,
  type: CopilotType,
  name: string,
  exceptGroupId?: string,
) {
  return (
    type !== CopilotType.VIDEO &&
    (groups.some((group) => group.id !== exceptGroupId && group.name === name) ||
      opers.some((operator) => operator.name === name))
  )
}

export function availableGroupName(name: string, taken: { name: string }[]) {
  const names = new Set(taken.map((item) => item.name))
  let candidate = name
  for (let n = 2; names.has(candidate); n++) candidate = name + ' (' + n + ')'
  return candidate
}

export function createGroup(initialValues: Partial<Omit<EditorGroup, 'id' | 'opers'>> = {}): EditorGroup {
  const group: EditorGroup = defaults({ id: uniqueId() }, initialValues, {
    name: '',
    opers: [],
  })
  return group
}
