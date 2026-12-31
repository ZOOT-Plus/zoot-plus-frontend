import { NonIdealState } from 'components/ui/Display'
import { MapPinned } from 'lucide-react'
import { produce } from 'immer'
import { Getter, atom, useAtom, useAtomValue } from 'jotai'
import { memo, useEffect, useMemo } from 'react'

import { useLevels } from '../../../../apis/level'
import { useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { findLevelByStageName } from '../../../../models/level'
import { useMessage } from '../../../../utils/messenger'
import { MAP_ORIGIN, TileClickMessage } from '../../../editor-shared/floatingMap/connection'
import { MapFrame } from '../../../editor-shared/floatingMap/MapFrame'
import { editorAtoms, useEdit } from '../../core/editor-state'

const findActiveActionAtom = (get: Getter) => {
  const activeActionId = get(editorAtoms.activeActionIdAtom)
  const actionAtoms = get(editorAtoms.actionAtoms)
  return actionAtoms.find((atom) => get(atom).id === activeActionId)
}
const activeActionLocationAtom = atom(
  (get) => {
    const actionAtom = findActiveActionAtom(get)
    if (!actionAtom) return undefined
    const action = get(actionAtom)
    if ('location' in action) {
      return action.location
    }
    return undefined
  },
  (get, set, location: [number, number]) => {
    const actionAtom = findActiveActionAtom(get)
    if (!actionAtom) return
    set(actionAtom, (prev) =>
      produce(prev, (draft) => {
        if (
          draft.type === CopilotDocV1.Type.Deploy ||
          draft.type === CopilotDocV1.Type.Retreat ||
          draft.type === CopilotDocV1.Type.Skill ||
          draft.type === CopilotDocV1.Type.BulletTime ||
          draft.type === CopilotDocV1.Type.SetUnitLocation
        ) {
          draft.location = location
        } else if (draft.type === CopilotDocV1.Type.Click) {
          // Click 的 rect 与 location 互斥，点选地图即明确使用 location，清掉 rect 以免同填
          draft.location = location
          delete draft.rect
        }
      }),
    )
  },
)

// Defer initializing the map until it's visible. It's handled via atoms instead of
// component states to avoid unnecessary rerenders when the map has already been initialized.
const initializedAtom = atom(false)
const shouldInitializeAtom = atom((get) => !get(initializedAtom) && get(editorAtoms.selectorPanelMode) === 'map')

export const LevelMap = memo(function LevelMap() {
  const t = useTranslation()
  const { data: levels } = useLevels()
  const [initialized, setInitialized] = useAtom(initializedAtom)
  const shouldInitialize = useAtomValue(shouldInitializeAtom)
  const stageName = useAtomValue(editorAtoms.stageName)
  const activeLocation = useAtomValue(activeActionLocationAtom)
  const edit = useEdit()
  const level = useMemo(() => (stageName ? findLevelByStageName(levels, stageName) : undefined), [stageName, levels])
  const activeTiles = useMemo(() => {
    if (!activeLocation) return []
    const [x, y] = activeLocation
    return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? [{ x, y }] : []
  }, [activeLocation])

  useMessage<TileClickMessage>(MAP_ORIGIN, 'tileClick', (message) => {
    const location = message.data.maaLocation
    edit((get, set, skip) => {
      const previous = get(activeActionLocationAtom)
      if (previous?.[0] === location[0] && previous?.[1] === location[1]) return skip
      const before = get(editorAtoms.actions)
      set(activeActionLocationAtom, location)
      if (get(editorAtoms.actions) === before) return skip
      return { action: 'set-action-location', desc: t.actions.editor2.set_action_location }
    })
  })

  useEffect(() => {
    if (shouldInitialize) {
      setInitialized(true)
    }
  }, [shouldInitialize, setInitialized])

  if (!initialized) return null
  return level ? (
    <MapFrame level={level} activeTiles={activeTiles} title="Theresa Map" />
  ) : (
    <NonIdealState icon={MapPinned} description={t.components.editor2.LevelMap.select_level} />
  )
})
