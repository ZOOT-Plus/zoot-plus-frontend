import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { ChevronDown, ChevronUp } from 'lucide-react'
import clsx from 'clsx'
import { type PointerEvent, useEffect, useMemo, useReducer, useState } from 'react'
import { createPortal } from 'react-dom'

import { useLevels } from '../../../apis/level'
import { createCustomLevel, findLevelByStageName, toNormalMode } from '../../../models/level'
import { useTranslation } from '../../../i18n/i18n'
import { useLazyStorage } from '../../../utils/useLazyStorage'
import { useFloatingMap } from './FloatingMapContext'
import { MapFrame } from './MapFrame'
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

export function FloatingMap({ stageName }: { stageName?: string }) {
  const { data: levels } = useLevels()
  const level = useMemo(() => {
    if (!stageName) return undefined
    const id = toNormalMode(stageName)
    return (
      levels.find((level) => level.stageId === id) ??
      findLevelByStageName(levels, stageName) ??
      createCustomLevel(stageName)
    )
  }, [levels, stageName])
  const { activeTiles } = useFloatingMap()

  const [config, setConfig] = useLazyStorage<FloatingMapConfig>(
    STORAGE_KEY,
    {
      show: true,
      x: 0,
      y: window.innerHeight - DEFAULT_HEIGHT,
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
    },
    // merge two values in case the saved value is missing some properties
    (savedValue, defaultValue) => ({ ...defaultValue, ...savedValue }),
  )

  const [gesture, setGesture] = useState<Gesture>()
  // Only explicit resizes change the preferred size. Viewport constraints are temporary.
  const [, refit] = useReducer((revision: number) => revision + 1, 0)
  const visible = fitMap(config)

  useEffect(() => {
    function cancelGesture() {
      setGesture(undefined)
    }
    function keepInViewport() {
      cancelGesture()
      refit()
    }
    window.addEventListener('blur', cancelGesture)
    window.addEventListener('resize', keepInViewport)
    return () => {
      window.removeEventListener('blur', cancelGesture)
      window.removeEventListener('resize', keepInViewport)
    }
  }, [])

  if (!level) return null

  function startGesture(event: PointerEvent, edge?: ResizeEdge) {
    if (gesture || !event.isPrimary || event.button !== 0) return
    const { pointerId, clientX, clientY } = event
    // Capture on the original target so the header button still receives its click.
    const target = event.target as Element
    target.setPointerCapture(pointerId)
    setGesture({ pointerId, clientX, clientY, start: visible, edge })
  }

  function moveGesture(event: PointerEvent) {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const { start, edge } = gesture
    const dx = event.clientX - gesture.clientX
    const dy = event.clientY - gesture.clientY
    const rect = edge ? resizeMap(start, edge, dx, dy) : fitMap({ ...start, x: start.x + dx, y: start.y + dy })
    setConfig((cfg) => (edge ? { ...cfg, ...rect } : { ...cfg, x: rect.x, y: rect.y }))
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
            width: visible.width,
            height: visible.height,
            transform: `translate(${visible.x}px, ${visible.y}px)`,
          }}
          onPointerMove={moveGesture}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
        >
          <Card className={s.panel} elevation={3}>
            <FloatingMapHeader name={level.name} onToggle={toggleMap} onPointerDown={startGesture} />
            <div className={s.viewport}>
              <MapFrame level={level} activeTiles={activeTiles} title={UID} />
            </div>
          </Card>
          {resizeEdges.map((edge) => (
            <div key={edge} className={clsx(s.handle, s[edge])} onPointerDown={(event) => startGesture(event, edge)} />
          ))}
        </div>
      ) : (
        <Card className={s.minimized} elevation={2}>
          <FloatingMapHeader onToggle={toggleMap} />
        </Card>
      )}
    </div>,

    document.body,
  )
}

function FloatingMapHeader({
  onPointerDown,
  name,
  onToggle,
}: {
  onPointerDown?: (event: PointerEvent) => void
  name?: string
  onToggle: () => void
}) {
  const t = useTranslation().components.editor.floatingMap.FloatingMap
  const expanded = !!onPointerDown

  return (
    <div
      className={clsx(s.header, expanded && s.draggable)}
      style={{ height: HEADER_HEIGHT }}
      onPointerDown={onPointerDown}
    >
      <Button
        minimal
        style={{ height: HEADER_HEIGHT }}
        className={s.toggle}
        title={expanded ? t.hide_map : t.show_map}
        icon={expanded ? ChevronDown : ChevronUp}
        onClick={onToggle}
      >
        {t.map}
        {expanded && ` - ${name?.trim() || t.unnamed_stage}`}
      </Button>
    </div>
  )
}
