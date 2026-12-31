import { Button } from 'components/ui/Button'
import { NonIdealState, Spinner } from 'components/ui/Display'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../../i18n/i18n'
import type { Level } from '../../../models/operation'
import { sendMessage, useMessage } from '../../../utils/messenger'
import { CheckMapMessage, ErrorMessage, MAP_ORIGIN, MapReadyMessage, SetMapStateMessage, getMapUrl } from './connection'
import s from './FloatingMap.module.css'

interface MapFrameProps {
  level: Level
  activeTiles: SetMapStateMessage['data']['activeTiles']
  title: string
}

// Start a fresh handshake for each stage. An iframe load alone can also be a cached error page.
export function MapFrame(props: MapFrameProps) {
  return <MapConnection key={props.level.stageId} {...props} />
}

function MapConnection({ level, activeTiles, title }: MapFrameProps) {
  const t = useTranslation().components
  const frame = useRef<HTMLIFrameElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending')

  useEffect(() => {
    if (status !== 'pending') return
    const timer = window.setTimeout(() => setStatus('failed'), 10000)
    return () => window.clearTimeout(timer)
  }, [status, attempt])

  const syncTiles = useCallback(() => {
    const target = frame.current?.contentWindow
    if (target) sendMessage<SetMapStateMessage>(target, MAP_ORIGIN, { type: 'setMapState', data: { activeTiles } })
  }, [activeTiles])

  useMessage<MapReadyMessage>(
    MAP_ORIGIN,
    'mapReady',
    () => {
      if (status === 'ready') syncTiles()
      else setStatus('ready')
    },
    frame,
  )
  useMessage<ErrorMessage>(MAP_ORIGIN, 'error', () => setStatus('failed'), frame)

  useEffect(() => {
    if (status === 'ready') syncTiles()
  }, [status, syncTiles])

  const failed = status === 'failed'
  return (
    <>
      <iframe
        key={attempt}
        ref={frame}
        title={title}
        className={s.map}
        src={getMapUrl(level) + (attempt ? '?retry=' + attempt : '')}
        onLoad={(e) => {
          const target = e.currentTarget.contentWindow
          if (target) sendMessage<CheckMapMessage>(target, MAP_ORIGIN, { type: 'checkMap' })
        }}
      />
      {status !== 'ready' && (
        <NonIdealState
          className={s.loading}
          icon={failed ? undefined : <Spinner />}
          description={failed ? t.Suspensable.loadFailed : t.editor.floatingMap.FloatingMap.waiting_connection}
          action={
            failed && (
              <Button
                intent="primary"
                onClick={() => {
                  setStatus('pending')
                  setAttempt((n) => n + 1)
                }}
              >
                {t.Suspensable.retry}
              </Button>
            )
          }
        />
      )}
    </>
  )
}
