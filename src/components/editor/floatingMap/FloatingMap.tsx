import { Button } from 'components/ui/Button'
import { Card, NonIdealState, Spinner } from 'components/ui/Display'
import { ChevronDown, ChevronUp, ScanLine } from 'lucide-react'
import clsx from 'clsx'
import { clamp, isNil } from 'lodash-es'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Rnd, RndResizeCallback } from 'react-rnd'

import { useTranslation } from '../../../i18n/i18n'
import { Level } from '../../../models/operation'
import { sendMessage, useMessage } from '../../../utils/messenger'
import { useLazyStorage } from '../../../utils/useLazyStorage'
import { useFloatingMap } from './FloatingMapContext'
import { CheckMapMessage, ErrorMessage, MAP_ORIGIN, MapReadyMessage, SetMapStateMessage, getMapUrl } from './connection'
import s from './FloatingMap.module.css'

interface FloatingMapConfig {
  show: boolean
  x: number
  y: number
  width: number
  height: number
  level?: Level
}

const UID = 'floating-map'
const STORAGE_KEY = `zoot-plus-${UID}`

const HEADER_HEIGHT = 36
const ASPECT_RATIO = 16 / 9
const MIN_HEIGHT = 150 + HEADER_HEIGHT
const MIN_WIDTH = 150 * ASPECT_RATIO
const DEFAULT_HEIGHT = 300 + HEADER_HEIGHT
const DEFAULT_WIDTH = 300 * ASPECT_RATIO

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
    (savedValue, defaultValue) => ({ ...defaultValue, ...savedValue }),
  )

  useEffect(() => {
    function keepInViewport() {
      setConfig((cfg) => {
        const x = clamp(cfg.x, 0, Math.max(0, window.innerWidth - cfg.width))
        const y = clamp(cfg.y, 0, Math.max(0, window.innerHeight - cfg.height))
        return x === cfg.x && y === cfg.y ? cfg : { ...cfg, x, y }
      })
    }
    keepInViewport()
    window.addEventListener('resize', keepInViewport)
    return () => window.removeEventListener('resize', keepInViewport)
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

  // this function and the following resize/drag handlers are used to
  // disable pointer events on every iframe while resizing/dragging,
  // see: https://github.com/bokuweb/react-rnd/issues/609
  const toggleIframePointerEvents = useCallback((disable = false) => {
    Array.from(document.getElementsByTagName('iframe')).forEach((iframe) => {
      // eslint-disable-next-line no-param-reassign
      iframe.style.pointerEvents = disable ? 'none' : 'auto'
    })
  }, [])

  const onDragStartHandler = useCallback(() => {
    toggleIframePointerEvents(true)
  }, [toggleIframePointerEvents])

  const onDragStopHandler = useCallback(
    (e, { x, y }) => {
      toggleIframePointerEvents(false)
      setConfig((cfg) => ({ ...cfg, x, y }))
    },
    [setConfig, toggleIframePointerEvents],
  )

  const onResizeStartHandler = useCallback(() => {
    toggleIframePointerEvents(true)
  }, [toggleIframePointerEvents])

  const onResizeStopHandler: RndResizeCallback = useCallback(
    (e, direction, ref, delta, pos) => {
      toggleIframePointerEvents(false)
      setConfig((cfg) => ({
        ...cfg,
        ...pos,
        width: parseFloat(ref.style.width),
        height: parseFloat(ref.style.height),
      }))
    },
    [setConfig, toggleIframePointerEvents],
  )

  return createPortal(
    <div className={s.overlay}>
      {config.show ? (
        <Rnd
          className={s.window}
          dragHandleClassName={s.header}
          bounds="window"
          minWidth={MIN_WIDTH}
          minHeight={MIN_HEIGHT}
          lockAspectRatio={ASPECT_RATIO}
          lockAspectRatioExtraHeight={HEADER_HEIGHT}
          default={config}
          position={config}
          onDragStart={onDragStartHandler}
          onDragStop={onDragStopHandler}
          onResizeStart={onResizeStartHandler}
          onResizeStop={onResizeStopHandler}
        >
          <Card className={s.panel} elevation={3}>
            <FloatingMapHeader config={config} setConfig={setConfig} />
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
              <NonIdealState icon={ScanLine} title={t.components.editor.floatingMap.FloatingMap.no_stage_selected} />
            )}
          </Card>
        </Rnd>
      ) : (
        <Card className={s.minimized} elevation={2}>
          <FloatingMapHeader config={config} setConfig={setConfig} />
        </Card>
      )}
    </div>,

    document.body,
  )
}

function FloatingMapHeader({
  className,
  config,
  setConfig,
}: {
  className?: string
  config: FloatingMapConfig
  setConfig: (config: FloatingMapConfig) => void
}) {
  const t = useTranslation()
  let levelName = config.level?.name

  if (isNil(levelName)) {
    levelName = t.components.editor.floatingMap.FloatingMap.no_stage_selected
  } else if (!levelName.trim()) {
    levelName = t.components.editor.floatingMap.FloatingMap.unnamed_stage
  }

  return (
    <div className={clsx(s.header, config.show && s.draggable, className)} style={{ height: HEADER_HEIGHT }}>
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
        onClick={() => setConfig({ ...config, show: !config.show })}
      >
        {t.components.editor.floatingMap.FloatingMap.map}
        {config.show && ` - ${levelName}`}
      </Button>
    </div>
  )
}
