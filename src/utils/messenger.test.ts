import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { sendMessage, useMessage } from './messenger'

it('acknowledges only matching map events and uses the current listener until unmount', () => {
  const origin = 'https://map.example'
  const postMessage = vi.fn()
  const first = vi.fn()
  const second = vi.fn()
  const { rerender, unmount } = renderHook((listener) => useMessage(origin, 'mapReady', listener), {
    initialProps: first,
  })
  const receive = (sender: string, type: string) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: sender,
        source: { postMessage } as unknown as Window,
        data: { type, id: 0 },
      }),
    )

  receive('https://other.example', 'mapReady')
  receive(origin, 'tileClick')
  rerender(second)
  receive(origin, 'mapReady')
  unmount()
  receive(origin, 'mapReady')

  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledExactlyOnceWith({ type: 'mapReady', id: 0 })
  expect(postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'ack:0', id: expect.any(String) }, origin)
  sendMessage({ postMessage }, origin, { type: 'checkMap', id: 'check' })
  expect(postMessage).toHaveBeenLastCalledWith({ type: 'checkMap', id: 'check' }, origin)
})
