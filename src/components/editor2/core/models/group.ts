import { defaults, uniqueId } from 'lodash-es'
import { EditorGroup } from '../editor-state'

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
