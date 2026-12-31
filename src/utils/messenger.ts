import { type RefObject, useEffect } from 'react'

import { useEffectEvent } from './react'

export type Message<T extends string = string, D = undefined> = {
  readonly id?: number | string
  readonly type: T
} & (D extends undefined ? {} : { readonly data: D })

// The map protocol uses message IDs, but no editor action waits for an acknowledgement.
export function sendMessage<M extends Message>(target: Pick<Window, 'postMessage'>, origin: string, message: M) {
  try {
    target.postMessage({ ...message, id: message.id ?? Math.random().toString(36).slice(2, 6) }, origin)
  } catch (error) {
    console.warn('Could not send map message', error)
  }
}

export function useMessage<M extends Message>(
  origin: string,
  type: M['type'],
  listener: (message: M) => void,
  frame?: RefObject<HTMLIFrameElement>,
) {
  const onMessage = useEffectEvent(listener)
  useEffect(() => {
    const handler = ({ origin: sender, source, data }: MessageEvent) => {
      if (sender !== origin || data?.type !== type || (frame && source !== frame.current?.contentWindow)) return
      if (source && (typeof data.id === 'string' || typeof data.id === 'number')) {
        sendMessage(source as Window, origin, { type: `ack:${data.id}` })
      }
      try {
        onMessage(data)
      } catch (error) {
        console.warn('Could not handle map message', error)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [origin, type, frame])
}
