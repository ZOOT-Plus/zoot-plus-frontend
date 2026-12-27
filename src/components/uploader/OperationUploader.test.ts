import { cleanup, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { OperationUploader } from './OperationUploader'

const levels = vi.hoisted(() => vi.fn())
vi.mock('apis/level', () => ({ useLevels: levels }))
afterEach(cleanup)

it('shows a level error without a render loop and clears it on recovery', () => {
  levels.mockReturnValue({ data: [], error: new Error('levels unavailable') })
  const view = render(createElement(OperationUploader))
  expect(screen.getByText('levels unavailable')).toBeTruthy()
  levels.mockReturnValue({ data: [] })
  view.rerender(createElement(OperationUploader))
  expect(screen.queryByText('levels unavailable')).toBeNull()
})
