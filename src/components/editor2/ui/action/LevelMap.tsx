import { NonIdealState, Spinner } from 'components/ui/Display'
import { MapPinned } from 'lucide-react'
import clsx from 'clsx'
import { produce } from 'immer'
import { Getter, atom, useAtom, useAtomValue } from 'jotai'
import { FC, memo, useCallback, useEffect, useMemo, useState } from 'react'

import { useLevels } from '../../../../apis/level'
import { useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { findLevelByStageName } from '../../../../models/level'
import { sendMessage, useMessage } from '../../../../utils/messenger'
import {
  CheckMapMessage,
  MAP_ORIGIN,
  MapReadyMessage,
  SetMapStateMessage,
  TileClickMessage,
  getMapUrl,
} from '../../../editor/floatingMap/connection'
import { editorAtoms, useEdit } from '../../core/editor-state'
import s from './LevelMap.module.css'

interface LevelMapProps {
  className?: string
}

type MapStatus = 'idle' | 'loading' | 'contentLoading' | 'ready' | 'error'

const stageNameAtom = atom((get) => get(editorAtoms.operationBase).stageName)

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

export const LevelMap: FC<LevelMapProps> = memo(({ className }) => {
  const t = useTranslation()
  const { data: levels } = useLevels()
  const [initialized, setInitialized] = useAtom(initializedAtom)
  const shouldInitialize = useAtomValue(shouldInitializeAtom)
  const stageName = useAtomValue(stageNameAtom)
  const activeLocation = useAtomValue(activeActionLocationAtom)
  const edit = useEdit()
  const level = useMemo(() => (stageName ? findLevelByStageName(levels, stageName) : undefined), [stageName, levels])
  const [mapStatus, setMapStatus] = useState<MapStatus>('idle')
  const [iframeWindow, setIframeWindow] = useState<Window | null>(null)

  useEffect(() => {
    setMapStatus((status) => {
      if (level) {
        return status === 'idle' || status === 'error' ? 'loading' : status
      }
      return 'idle'
    })
  }, [level])

  // update or reset the active tiles when active action's location changes
  const setMapState = useCallback(() => {
    if (iframeWindow) {
      const x = activeLocation?.[0]
      const y = activeLocation?.[1]
      const activeTiles =
        typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y) ? [{ x, y }] : []
      sendMessage<SetMapStateMessage>(iframeWindow, MAP_ORIGIN, {
        type: 'setMapState',
        data: { activeTiles },
      })
    }
  }, [iframeWindow, activeLocation])

  // immediately sync remote state when local state has changed
  useEffect(setMapState, [setMapState])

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

  useMessage<MapReadyMessage>(MAP_ORIGIN, 'mapReady', () => {
    setMapStatus('ready')

    // sync remote state when it is ready
    setMapState()
  })

  // check the connection when the component is re-mounted, useful during development
  useEffect(() => {
    if (iframeWindow) {
      sendMessage<CheckMapMessage>(iframeWindow, MAP_ORIGIN, {
        type: 'checkMap',
      })
    }
  }, [iframeWindow])

  useEffect(() => {
    if (shouldInitialize) {
      setInitialized(true)
    }
  }, [shouldInitialize, setInitialized])

  if (!initialized) {
    return null
  }

  return (
    <div className={clsx(s.map, className)}>
      {level && (
        <iframe
          title="Theresa Map"
          className={s.frame}
          src={getMapUrl(level)}
          onLoad={(e) => {
            setIframeWindow(e.currentTarget.contentWindow)
            setMapStatus('contentLoading')
          }}
        />
      )}
      {(mapStatus === 'idle' || mapStatus === 'loading') && (
        <NonIdealState
          className={s.status}
          icon={mapStatus === 'loading' ? <Spinner className={s.spinner} /> : MapPinned}
          description={mapStatus === 'idle' ? t.components.editor2.LevelMap.select_level : undefined}
        />
      )}
    </div>
  )
})
LevelMap.displayName = 'LevelMap'
