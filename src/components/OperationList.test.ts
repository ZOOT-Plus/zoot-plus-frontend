import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import type { Operation } from '../models/operation'
import { neoLayoutAtom } from '../store/pref'
import { OperationListView } from './OperationList'

vi.mock('../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
afterEach(() => {
  cleanup()
  getDefaultStore().set(neoLayoutAtom, true)
})

it('allows individual selection in list mode and preserves it across layout changes', () => {
  const store = getDefaultStore()
  const data = {
    operations: [
      {
        id: 1,
        notEnoughRating: true,
        type: 'PRTS',
        status: 'PUBLIC',
        uploadTime: new Date(1000),
        uploaderId: '1',
        uploader: 'Author',
        ratingLevel: 0,
        ratingRatio: 0,
        like: 0,
        dislike: 0,
        content: '{}',
        parsedContent: { stageName: '1-7', minimumRequired: 'v6.0.0', doc: { title: 'Example' } },
      } satisfies Operation,
    ],
    total: 1,
    isLoading: false,
    isValidating: false,
    isReachingEnd: true,
    error: undefined,
    mutate: vi.fn(),
    setSize: vi.fn(),
  }
  render(h(MemoryRouter, null, h(OperationListView, { data, multiselect: true })))
  expect(screen.getByRole('link', { name: 'Example' }).getAttribute('href')).toBe('/?op=1')
  expect(screen.getByRole('link', { name: 'Author' }).getAttribute('href')).toBe('/profile/1')
  const toggle = (pressed: boolean) => within(screen.getByRole('listitem')).getByRole('button', { pressed })
  act(() => store.set(neoLayoutAtom, false))
  fireEvent.click(toggle(false))
  expect(screen.getByText('1 Jobs selected')).toBeTruthy()
  act(() => store.set(neoLayoutAtom, true))
  fireEvent.click(toggle(true))
  expect(screen.getByText('0 Jobs selected')).toBeTruthy()
})
