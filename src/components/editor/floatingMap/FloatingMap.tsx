import { Button } from 'components/ui/Button'
import { Card, NonIdealState, Spinner } from 'components/ui/Display'
import { ChevronDown, ChevronUp, MapPinned } from 'lucide-react'
import clsx from 'clsx'
import { isNil } from 'lodash-es'
import { type PointerEvent, useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { useTranslation } from '../../../i18n/i18n'
import { Level } from '../../../models/operation'
import { sendMessage, useMessage } from '../../../utils/messenger'
import { useLazyStorage } from '../../../utils/useLazyStorage'
import { useFloatingMap } from './FloatingMapContext'
import { CheckMapMessage, ErrorMessage, MAP_ORIGIN, MapReadyMessage, SetMapStateMessage, getMapUrl } from './connection'
import {
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  HEADER_HEIGHT,
  type MapRect,
  type ResizeEdge,
  fitMap,
  resizeEdges,
  resizeMap,
} from './mapWindow'
import s from './FloatingMap.module.css'

interface FloatingMapConfig extends MapRect {
  show: boolean
  level?: Level
}

interface Gesture {
  pointerId: number
  clientX: number
  clientY: number
  start: MapRect
  edge?: ResizeEdge
}

const UID = 'floating-map'
const STORAGE_KEY = `zoot-plus-${UID}`

const enum MapStatus {
  Loading,
  Ready,
  Error,
}

export function FloatingMap() {
  const t = useTranslation()

  const [config, setConfig] = useLazyStorage<FloatingMapConfig>(
    STORAGE_KEY,
    {
      show: true,
      x: 0,
      y: window.innerHeight - DEFAULT_HEIGHT,
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
      level: undefined,
    },
    // merge two values in case the saved value is missing some properties
    (savedValue, defaultValue) => {
      const restored = { ...defaultValue, ...savedValue }
      return { ...restored, ...fitMap(restored) }
    },
  )

  const [gesture, setGesture] = useState<Gesture>()

  useEffect(() => {
    function cancelGesture() {
      setGesture(undefined)
    }
    function keepInViewport() {
      cancelGesture()
      setConfig((cfg) => ({ ...cfg, ...fitMap(cfg) }))
    }
    window.addEventListener('blur', cancelGesture)
    window.addEventListener('resize', keepInViewport)
    return () => {
      window.removeEventListener('blur', cancelGesture)
      window.removeEventListener('resize', keepInViewport)
    }
  }, [setConfig])

  const [iframeWindow, setIframeWindow] = useState<Window | null | undefined>()
  const [mapStatus, setMapStatus] = useState(MapStatus.Loading)

  const { level, activeTiles } = useFloatingMap()

  useEffect(() => {
    // when level changes, the iframe should reload
    setMapStatus(MapStatus.Loading)
    setConfig((cfg) => ({ ...cfg, level }))
  }, [setConfig, level])

  const setMapState = useCallback(() => {
    if (iframeWindow) {
      sendMessage<SetMapStateMessage>(iframeWindow, MAP_ORIGIN, {
        type: 'setMapState',
        data: { activeTiles },
      })
    }
  }, [iframeWindow, activeTiles])

  useEffect(setMapState, [setMapState])

  useMessage<MapReadyMessage>(MAP_ORIGIN, 'mapReady', () => {
    setMapStatus(MapStatus.Ready)

    // sync state when the map is ready
    setMapState()
  })

  useMessage<ErrorMessage>(MAP_ORIGIN, 'error', (message) => {
    setMapStatus(MapStatus.Error)

    // no need to display the error, the map site will show it reasonably
    console.warn('Map error:', message.data.reason)
  })

  // check the connection when the component is re-mounted, useful during development
  useEffect(() => {
    if (iframeWindow) {
      sendMessage<CheckMapMessage>(iframeWindow, MAP_ORIGIN, {
        type: 'checkMap',
      })
    }
  }, [iframeWindow])

  function startGesture(event: PointerEvent, edge?: ResizeEdge) {
    if (gesture || !event.isPrimary || event.button !== 0) return
    const { pointerId, clientX, clientY } = event
    // Capture on the original target so the header button still receives its click.
    const target = event.target as Element
    target.setPointerCapture(pointerId)
    setGesture({ pointerId, clientX, clientY, start: config, edge })
  }

  function moveGesture(event: PointerEvent) {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const { start, edge } = gesture
    const dx = event.clientX - gesture.clientX
    const dy = event.clientY - gesture.clientY
    const rect = edge ? resizeMap(start, edge, dx, dy) : fitMap({ ...start, x: start.x + dx, y: start.y + dy })
    setConfig((cfg) => ({ ...cfg, ...rect }))
  }

  function endGesture(event: PointerEvent) {
    if (gesture?.pointerId === event.pointerId) setGesture(undefined)
  }

  function toggleMap() {
    setGesture(undefined)
    setConfig((cfg) => ({ ...cfg, show: !cfg.show }))
  }

  return createPortal(
    <div className={s.overlay} data-moving={gesture ? '' : undefined}>
      {config.show ? (
        <div
          className={s.window}
          style={{
            width: config.width,
            height: config.height,
            transform: `translate(${config.x}px, ${config.y}px)`,
          }}
          onPointerMove={moveGesture}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
        >
          <Card className={s.panel} elevation={3}>
            <FloatingMapHeader config={config} onToggle={toggleMap} onPointerDown={startGesture} />
            {level ? (
              <div className={s.viewport}>
                <iframe
                  title={UID}
                  className={s.map}
                  src={getMapUrl(level)}
                  onLoad={(e) => {
                    setIframeWindow((e.target as HTMLIFrameElement).contentWindow)
                  }}
                />
                {mapStatus === MapStatus.Loading && (
                  <NonIdealState
                    className={s.loading}
                    icon={<Spinner />}
                    description={
                      iframeWindow ? undefined : t.components.editor.floatingMap.FloatingMap.waiting_connection
                    }
                  />
                )}
              </div>
            ) : (
              <NonIdealState icon={MapPinned} title={t.components.editor.floatingMap.FloatingMap.no_stage_selected} />
            )}
          </Card>
          {resizeEdges.map((edge) => (
            <div key={edge} className={clsx(s.handle, s[edge])} onPointerDown={(event) => startGesture(event, edge)} />
          ))}
        </div>
      ) : (
        <Card className={s.minimized} elevation={2}>
          <FloatingMapHeader config={config} onToggle={toggleMap} />
        </Card>
      )}
    </div>,

    document.body,
  )
}

function FloatingMapHeader({
  onPointerDown,
  config,
  onToggle,
}: {
  onPointerDown?: (event: PointerEvent) => void
  config: FloatingMapConfig
  onToggle: () => void
}) {
  const t = useTranslation()
  let levelName = config.level?.name

  if (isNil(levelName)) {
    levelName = t.components.editor.floatingMap.FloatingMap.no_stage_selected
  } else if (!levelName.trim()) {
    levelName = t.components.editor.floatingMap.FloatingMap.unnamed_stage
  }

  return (
    <div
      className={clsx(s.header, config.show && s.draggable)}
      style={{ height: HEADER_HEIGHT }}
      onPointerDown={onPointerDown}
    >
      <Button
        minimal
        style={{ height: HEADER_HEIGHT }}
        className={s.toggle}
        title={
          config.show
            ? t.components.editor.floatingMap.FloatingMap.hide_map
            : t.components.editor.floatingMap.FloatingMap.show_map
        }
        icon={config.show ? ChevronDown : ChevronUp}
        onClick={onToggle}
      >
        {t.components.editor.floatingMap.FloatingMap.map}
        {config.show && ` - ${levelName}`}
      </Button>
    </div>
  )
}
