import { getDefaultStore } from 'jotai'
import { expect, it } from 'vitest'

import cn from './generated/cn'
import en from './generated/en'
import { i18n, i18nDefer, rawTranslationsAtom } from './i18n'

it('resolves deferred labels and interpolations in the current language, even for late imports', () => {
  const home = i18nDefer.links.home
  const limit = i18nDefer.components.OperationSetList.match_limit
  const store = getDefaultStore()

  expect(home()).toBe('Home')
  expect(home + '').toBe('links.home')
  expect(limit({ limit: 42 })).toBe(i18n.components.OperationSetList.match_limit({ limit: 42 }))
  try {
    store.set(rawTranslationsAtom, { language: 'cn', data: cn })
    expect(home()).toBe('首页')
    expect(limit({ limit: 42 })).toBe(i18n.components.OperationSetList.match_limit({ limit: 42 }))
  } finally {
    store.set(rawTranslationsAtom, { language: 'en', data: en })
  }
})
