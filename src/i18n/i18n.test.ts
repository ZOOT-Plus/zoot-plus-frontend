import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import cn from './generated/cn'
import en from './generated/en'
import { createTranslations, i18n, i18nDefer, languageChangeEmitter, translationsAtom } from './i18n'

it('resolves deferred labels and interpolations in the current language, even for late imports', () => {
  const home = i18nDefer.links.home
  const limit = i18nDefer.components.OperationSetList.match_limit
  const store = getDefaultStore()

  expect(home()).toBe('Home')
  expect(home + '').toBe('links.home')
  expect(limit({ limit: 42 })).toBe(i18n.components.OperationSetList.match_limit({ limit: 42 }))
  const changes: string[] = []
  const unsubscribe = languageChangeEmitter.on('languageChange', () => changes.push(i18n.currentLanguage))
  try {
    store.set(translationsAtom, createTranslations('cn', cn))
    store.set(translationsAtom, createTranslations('cn', cn))
    expect(changes).toEqual(['cn'])
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(home()).toBe('首页')
    expect(limit({ limit: 42 })).toBe(i18n.components.OperationSetList.match_limit({ limit: 42 }))
  } finally {
    unsubscribe()
    store.set(translationsAtom, createTranslations('en', en))
  }
  expect(document.documentElement.lang).toBe('en')
})

it('selects exact numeric branches and falls back to other for non-numeric counts', () => {
  const english = createTranslations('en', en)
  const chinese = createTranslations('cn', cn)
  expect(english.pages.recommendations.results({ count: 1 })).toBe('1 operator')
  expect(english.models.operator.skill_number({ count: '1' })).toBe('Unknown Skill')
  expect(chinese.pages.recommendations.results({ count: 2 })).toBe('2 名干员')

  const title = chinese.components.editor2.OperatorItem.module_title
  expect(title({ count: -1, name: 'X' })).toBe('不改变')
  expect(title({ count: 0, name: 'X' })).toBe('切换到初始模组')
  expect(title({ count: 1, name: 'X' })).toBe('切换到X模组')
  const format = english.models.operator.skill_usage.ready_to_use_times.format
  expect(format({ count: 1, times: 1 })).toBe('Use when ready (1 time)')
  expect(format({ count: 2, times: 2 })).toBe('Use when ready (2 times)')
})

it('renders translated labels, line breaks and caller-provided JSX without interpreting input as markup', () => {
  const bold = (text: string) => createElement('b', null, text)
  const note = i18n.components.viewer.OperatorsAndGroupsHelpNote.note
  const html = renderToStaticMarkup(note.jsx({ operators: bold, groups: bold }))
  expect(html).toContain('<b>Operators</b><br/>')
  expect(html).toContain('<br/><br/><b>Operator Groups</b><br/>')
  const days = i18n.pages.recommendations.day_count
  expect(renderToStaticMarkup(days.jsx({ count: bold('<7>') }))).toBe('Last <b>&lt;7&gt;</b> days')
  expect(days({ count: 0 })).toBe('Last 0 days')
})
