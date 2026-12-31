import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { authAtom } from '../../../store/auth'
import { CommentArea } from './CommentArea'

vi.mock('../../../apis/operation', () => ({ useOperation: () => ({ data: { uploaderId: '99' } }) }))
vi.mock('../../Markdown', () => ({ Markdown: () => null }))
vi.mock('../../Toaster', () => ({ AppToaster: { show: vi.fn() } }))

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function showComments() {
  render(
    h(
      SWRConfig,
      { value: { provider: () => new Map(), shouldRetryOnError: false } },
      h(MemoryRouter, null, h(CommentArea, { operationId: 42 })),
    ),
  )
}

function login(userId: string) {
  getDefaultStore().set(authAtom, { userId, token: 'test-' + userId, validBefore: '2099-01-01T00:00:00Z' })
}

function comments(main?: number, reply?: number) {
  const common = { uploader_id: '1', uploader: 'Reader', message: 'Text', upload_time: '2026-01-01T00:00:00', like: 3 }
  const sub = { ...common, comment_id: 72, main_comment_id: 71, from_comment_id: 71, rating_type: reply }
  const item = { ...common, comment_id: 71, rating_type: main, sub_comments_infos: [sub] }
  return Response.json({ status_code: 200, data: { total: 1, page: 1, has_next: false, data: [item] } })
}

const likes = () => screen.getAllByRole('button', { name: /^Like comment/ })
const dislikes = () => screen.getAllByRole('button', { name: 'Dislike comment' })
const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed')

it('restores server votes, sends None on repeat and waits for the refreshed page before the next vote', async () => {
  login('8')
  const votes: unknown[] = []
  const auth: (string | null)[] = []
  let refresh: (response: Response) => void
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    auth.push(new Headers(init.headers).get('Authorization'))
    if (url.endsWith('/comments/rating')) {
      votes.push(JSON.parse(init.body as string))
      return Response.json({ status_code: 200, data: 'ok' })
    }
    if (votes.length === 1)
      return new Promise<Response>((resolve) => {
        refresh = resolve
      })
    return votes.length ? comments(0, 1) : comments(1, 2)
  })
  showComments()
  await screen.findAllByRole('button', { name: /^Like comment/ })
  expect(likes().map(pressed)).toEqual(['true', 'false'])
  expect(dislikes().map(pressed)).toEqual(['false', 'true'])
  fireEvent.click(likes()[0])
  await waitFor(() => expect(auth).toHaveLength(3))
  expect(dislikes()[0].getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(dislikes()[0])
  expect(votes).toEqual([{ comment_id: 71, rating: 'None' }])
  refresh!(comments(0, 2))
  await waitFor(() => expect(pressed(likes()[0])).toBe('false'))
  fireEvent.click(likes()[1])
  await waitFor(() => expect(pressed(likes()[1])).toBe('true'))
  expect(pressed(dislikes()[1])).toBe('false')
  expect(votes[1]).toEqual({ comment_id: 72, rating: 'Like' })
  expect(auth).toEqual(Array(5).fill('Bearer test-8'))
})

it('keeps guest and account votes separate, including a server without rating_type', async () => {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const auth = new Headers(init.headers).get('Authorization')
    if (!auth) return comments()
    return auth === 'Bearer test-7' ? comments(0, 1) : comments(2, 0)
  })
  showComments()
  await screen.findAllByRole('button', { name: /^Like comment/ })
  expect([...likes(), ...dislikes()].map(pressed)).toEqual(['false', 'false', 'false', 'false'])
  act(() => login('7'))
  await waitFor(() => expect(likes().map(pressed)).toEqual(['false', 'true']))
  act(() => login('8'))
  await waitFor(() => expect(dislikes().map(pressed)).toEqual(['true', 'false']))
  expect(likes().map(pressed)).toEqual(['false', 'false'])
  act(() => {
    getDefaultStore().set(authAtom, {})
  })
  await waitFor(() => expect(dislikes().map(pressed)).toEqual(['false', 'false']))
})

it('allows IP votes and does not show a rejected vote as confirmed', async () => {
  const requests: unknown[] = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!url.endsWith('/comments/rating')) return comments(2, 0)
    requests.push([new Headers(init.headers).get('Authorization'), JSON.parse(init.body as string)])
    return Response.json({ status_code: 400, message: 'rejected' })
  })
  showComments()
  await screen.findAllByRole('button', { name: 'Dislike comment' })
  fireEvent.click(dislikes()[0])
  await waitFor(() => expect(requests).toEqual([[null, { comment_id: 71, rating: 'None' }]]))
  await waitFor(() => expect(dislikes()[0].hasAttribute('aria-disabled')).toBe(false))
  expect(pressed(dislikes()[0])).toBe('true')
})
