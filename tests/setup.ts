import { beforeEach } from 'vitest'

localStorage.clear()

// use dynamic imports after clearing localStorage so that any modules relying on localStorage start with a clean state
const [{ getDefaultStore }, { createTranslations, translationsAtom }, { default: englishTranslations }] =
  await Promise.all([import('jotai'), import('../src/i18n/i18n'), import('../src/i18n/generated/en')])

getDefaultStore().set(translationsAtom, createTranslations('en', englishTranslations))

beforeEach(() => {
  localStorage.clear()
})
