import { atom, getDefaultStore, useAtomValue } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { get, isString } from 'lodash-es'
import { createNanoEvents } from 'nanoevents'
import { createElement, Fragment, type ReactNode } from 'react'

import { preserveLineBreaks } from '../utils/react'
import allEssentials from './generated/essentials'

export { allEssentials }
export type Language = keyof typeof allEssentials
export const languages = ['cn', 'en'] satisfies Language[]
export type I18NTranslations = ReturnType<typeof createTranslations>

// Bootstrap labels are read before React mounts. Re-running the entry module via HMR would initialize Sentry twice.
if (import.meta.hot) {
  import.meta.hot.accept('./generated/essentials', () => window.location.reload())
}

// Pass the formatter in so language chunks have no runtime imports.
export function createTranslations(language: Language, build: typeof import('./generated/cn').default) {
  return { ...build(message), currentLanguage: language, essentials: allEssentials[language] }
}

type Primitive = string | number | boolean | null | undefined
export type Message = typeof message

function message<Fields extends string, Tags extends string = never>(
  render: <T>(values: Record<Fields, T>, rich?: Record<Tags, (label: string) => T>) => (string | T | undefined)[],
) {
  const text = (values: Record<Fields, Primitive>) => render(values).join('')
  text.jsx = (values: Record<Fields, ReactNode> & Record<Tags, (label: string) => ReactNode>) => {
    const parts = render<ReactNode>(values, values)
    // Even positions are literals. Don't rewrite line breaks inside caller-provided values.
    const children = parts.map((part, i) =>
      i % 2 === 0 && isString(part) && part.includes('\n') ? preserveLineBreaks(part) : part,
    )
    return createElement(Fragment, null, ...children)
  }
  return text
}

const defaultLanguage = navigator.language.startsWith('zh') ? 'cn' : 'en'
export const languageAtom = atomWithStorage<Language>('zoot-plus-lang', defaultLanguage, undefined, { getOnInit: true })

export const languageChangeEmitter = createNanoEvents<{
  languageChange: (language: Language) => void
  localeLoadedForZod: () => void
}>()

// The requested language may still be loading. Keep UI, deferred labels and Zod on the same loaded catalog.
const store = getDefaultStore()
const initialLanguage = store.get(languageAtom)
const documentLanguages: Record<Language, string> = { cn: 'zh-CN', en: 'en' }
document.documentElement.lang = documentLanguages[initialLanguage]

const activeAtom = atom<I18NTranslations | undefined>(undefined)
export const translationsAtom = atom(
  (get) => {
    const active = get(activeAtom)
    if (!active) throw new Error(allEssentials[initialLanguage].translations_not_loaded)
    return active
  },
  (get, set, next: I18NTranslations) => {
    const previous = get(activeAtom)
    set(activeAtom, next)
    if (previous?.currentLanguage !== next.currentLanguage) {
      document.documentElement.lang = documentLanguages[next.currentLanguage]
      languageChangeEmitter.emit('languageChange', next.currentLanguage)
    }
  },
)

export function useTranslation() {
  return useAtomValue(translationsAtom)
}

export const i18n = new Proxy({} as I18NTranslations, {
  get(_, prop) {
    const active = store.get(activeAtom)
    if (active) return active[prop]
    if (prop === 'currentLanguage') return initialLanguage
    if (prop === 'essentials') return allEssentials[initialLanguage]
    throw new Error(allEssentials[initialLanguage].translations_not_loaded)
  },
})

type Deferred<T> = T extends string ? () => string : T extends Function ? T : { [K in keyof T]: Deferred<T[K]> }

export const i18nDefer = deferred([]) as unknown as Deferred<I18NTranslations>

function deferred(path: string[]) {
  const children = new Map<string, Function>()
  const toString = () => path.join('.')
  return new Proxy(toString, {
    get(_, prop) {
      if (prop === 'toString' || prop === Symbol.toPrimitive) return toString
      if (typeof prop !== 'string') return undefined
      if (!children.has(prop)) children.set(prop, deferred([...path, prop]))
      return children.get(prop)
    },
    apply(_, _this, args) {
      const translated = get(store.get(activeAtom), path)
      return typeof translated === 'function' ? translated(...args) : (translated ?? toString())
    },
  })
}
