import { cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { Markdown } from './Markdown'

afterEach(cleanup)

function show(children: string) {
  return render(createElement(Markdown, null, children)).container
}

it('breaks comment lines, including nested emphasis, without rewriting code', () => {
  const root = show('**先锋\r\n医疗**\n转向\\\n撤退\n\n~~~json\n{"name":"芬"}\n{}\n~~~')
  expect(root.querySelectorAll('br')).toHaveLength(3)
  expect(root.querySelector('strong br')).not.toBeNull()
  expect(root.querySelector('pre code.language-json')?.textContent?.trim()).toBe('{"name":"芬"}\n{}')
})

it('recognizes bare links and emails without making links inside code or other links', () => {
  const root = show(
    'https://prts.plus/x_y, www.example.org\n**a@example.org** <b@example.org>\n' +
      '[www.example.org](./help) `www.example.org` example.org',
  )
  const links = Array.from(root.querySelectorAll('a'))
  expect(links.map((a) => a.getAttribute('href'))).toEqual([
    'https://prts.plus/x_y',
    'http://www.example.org',
    'mailto:a@example.org',
    'mailto:b@example.org',
    './help',
  ])
  expect(links[0].target).toBe('_blank')
  expect(links[0].rel).toBe('noopener noreferrer')
  expect(links[4].target).toBe('')
  expect(root.textContent).not.toContain('<b@example.org>')
})

it('keeps tables, disabled task boxes, strikethrough and footnote round trips', () => {
  const root = show('|干员|技能|\n|:--|--:|\n|芬|1|\n\n- [x] ~~撤退~~\n- [ ] 技能[^1]\n\n[^1]: 手动')
  expect(root.querySelector('td')?.textContent).toBe('芬')
  expect(root.querySelector('del')?.textContent).toBe('撤退')
  expect(Array.from(root.querySelectorAll<HTMLInputElement>('li input:disabled'), (box) => box.checked)).toEqual([
    true,
    false,
  ])
  for (const selector of ['[data-footnote-ref]', '[data-footnote-backref]']) {
    const ref = root.querySelector<HTMLAnchorElement>(selector)!
    expect(root.querySelector(ref.hash)).not.toBeNull()
  }
})

it('renders user input as text, never HTML or executable link and image destinations', () => {
  const root = show('<b>原文</b> [点击](javascript:alert%281%29) ![图](data:text/html,abc)')
  expect(root.querySelector('b,script,iframe')).toBeNull()
  expect(root.textContent).toContain('<b>原文</b>')
  expect(root.textContent).toContain('点击')
  expect(root.querySelector('[href^="javascript:"], [src^="data:"]')).toBeNull()
})

it('keeps indented code, underlined headings and literal entities in code', () => {
  const root = show('部署\n===\n\n    **按原样**\n      第二行\n\nA &amp; B &#x26; &copy; `&lt;`')
  expect(root.querySelector('h1')?.textContent).toBe('部署')
  expect(root.querySelector('pre')?.textContent?.trim()).toBe('**按原样**\n  第二行')
  expect(root.querySelector('p')?.textContent).toBe('A & B & © &lt;')
})

it('does not consume content between horizontal rules as frontmatter', () => {
  expect(show('---\n\n先下先锋\n\n---').textContent).toContain('先下先锋')
})
