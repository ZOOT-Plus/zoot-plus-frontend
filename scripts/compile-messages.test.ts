import { expect, it } from 'vitest'

import { compileCatalog } from './compile-messages'

it.each([
  [{ cn: '首页' }, 'expected cn and en'],
  [{ cn: '', en: 'Home' }, 'non-empty message'],
  [{ cn: '{{count}}', en: '{{total}}' }, 'placeholder mismatch'],
  [{ cn: '{{link(说明)}}', en: '{{link}}' }, 'placeholder mismatch'],
  [{ cn: '{{count}}', en: { 1: 'one' } }, 'missing "other"'],
  [{ cn: '{{count}}', en: { one: 'one', other: '{{count}}' } }, 'invalid numeric branch'],
  [{ cn: '{{count}}', en: { 1: '{{typo}}', other: '{{count}}' } }, 'placeholder mismatch'],
  [{ cn: '{{count}}', en: '{{count}' }, 'unmatched braces'],
  [{ cn: '{{count}}', en: '{{user.name}}' }, 'invalid placeholder'],
] as const)('rejects invalid catalog entries with their full path: %j', (entry, reason) => {
  expect(() => compileCatalog({ pages: { index: { title: entry } } })).toThrow('pages.index.title')
  expect(() => compileCatalog({ title: entry })).toThrow(reason)
})

it('keeps bootstrap labels independent of the message formatter', () => {
  const label = { cn: '错误: {{error}}', en: 'Error: {{error}}' }
  expect(() => compileCatalog({ label }, 'essentials')).toThrow('essentials.label: essentials must be plain text')
})

it('accepts reordered and repeated parameters, translated rich labels and one-sided selectors', () => {
  expect(() =>
    compileCatalog({
      total: { cn: '{{name}}：{{times}} 次', en: { 1: '{{name}} once', other: '{{times}} for {{name}} ({{name}})' } },
      docs: { cn: '{{link(文档)}}', en: '{{link(Docs)}}' },
    }),
  ).not.toThrow()
})
