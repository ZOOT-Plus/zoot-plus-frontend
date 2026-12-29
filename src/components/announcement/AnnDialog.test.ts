import { cleanup, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { parseAnnouncement } from '../../models/announcement'
import { AnnDialog } from './AnnDialog'

vi.mock('../../apis/announcement', () => ({ announcementBaseURL: 'https://example.org/news/' }))

afterEach(cleanup)

it('adds timestamps only to the corresponding top-level headings and resolves safe announcement URLs', async () => {
  const { sections } = parseAnnouncement(
    [
      '## 第一条',
      '> ### 引用标题',
      '## **第二条**',
      '```json\n{"time":"2025-04-18T02:06:00Z"}\n```',
      '[说明](./details) ![示意图](../image.png) [无效](javascript:alert%281%29) ![无效](data:text/html,abc)',
    ].join('\n\n'),
  )

  render(h(AnnDialog, { sections, isOpen: true, onClose: vi.fn() }))
  const heading = (await screen.findByText('第二条')).closest('h2')!
  expect(heading.querySelector('span[title]')?.textContent).toBeTruthy()
  expect(screen.getByText('第一条').querySelector('span')).toBeNull()
  expect(screen.getByText('引用标题').querySelector('span')).toBeNull()
  expect(screen.getByRole('link', { name: '说明' }).getAttribute('href')).toBe('https://example.org/news/details')
  expect(screen.getByAltText('示意图').getAttribute('src')).toBe('https://example.org/image.png')
  expect(document.querySelector('[href^="javascript:"], [src^="data:"]')).toBeNull()
  expect(heading.parentElement?.querySelector('pre')).toBeNull()
})
