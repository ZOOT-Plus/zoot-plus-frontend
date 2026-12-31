import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { Operations } from './Operations'

vi.mock('./LevelSelect', () => ({ LevelSelect: () => null }))
vi.mock('./OperationList', () => ({ OperationList: ({ keyword }: { keyword?: string }) => 'jobs:' + (keyword ?? '') }))
vi.mock('./OperationSetList', () => ({
  OperationSetList: ({ keyword }: { keyword?: string }) => 'sets:' + (keyword ?? ''),
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('shares the submitted search across tabs without submitting IME candidates or restoring a cleared search', async () => {
  vi.useFakeTimers()
  render(createElement(Operations))
  const input = screen.getByRole('searchbox')
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  type('pending')
  fireEvent.compositionStart(input)
  type('wei')
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
  await act(() => vi.advanceTimersByTimeAsync(600))
  expect(screen.getByText('jobs:')).toBeTruthy()
  type(' 卫戍 ')
  fireEvent.compositionEnd(input)
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
  expect(screen.getByText('jobs:')).toBeTruthy()
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByText('jobs:卫戍')).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Job Sets' }))
  expect(screen.getByRole('searchbox')).toBe(input)
  expect(screen.getByText('sets:卫戍')).toBeTruthy()
  type('pending')
  type('')
  expect(screen.getByText('sets:')).toBeTruthy()
  await act(() => vi.advanceTimersByTimeAsync(600))
  expect(screen.getByText('sets:')).toBeTruthy()
})
