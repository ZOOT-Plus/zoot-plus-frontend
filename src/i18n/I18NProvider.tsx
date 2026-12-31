import { useAtomValue, useSetAtom } from 'jotai'
import { useHydrateAtoms } from 'jotai/utils'
import { Suspense, useEffect } from 'react'
import useSWR, { mutate } from 'swr'

import { allEssentials, createTranslations, type Language, languageAtom, translationsAtom } from './i18n'

async function loadTranslations(language: Language) {
  try {
    // Literal import paths keep each language in its own chunk and allow Vite to hot-update it.
    const catalog = language === 'cn' ? await import('./generated/cn') : await import('./generated/en')
    return createTranslations(language, catalog.default)
  } catch {
    throw new Error(allEssentials[language].translation_load_failed)
  }
}

export const I18NProvider = ({ children }: { children: JSX.Element }) => (
  <Suspense fallback={null}>
    <I18NProviderInner>{children}</I18NProviderInner>
  </Suspense>
)

function I18NProviderInner({ children }: { children: JSX.Element }) {
  const language = useAtomValue(languageAtom)
  const setTranslations = useSetAtom(translationsAtom)
  const { data } = useSWR('i18n-' + language, () => loadTranslations(language), {
    suspense: true,
    keepPreviousData: true,
    revalidateIfStale: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  })

  useHydrateAtoms([[translationsAtom, data]])
  useEffect(() => {
    setTranslations(data)
  }, [data, setTranslations])
  return children
}

if (import.meta.hot) {
  import.meta.hot.accept(['./generated/cn', './generated/en'], ([cn, en]) => {
    if (cn) void mutate('i18n-cn', createTranslations('cn', cn.default), false)
    if (en) void mutate('i18n-en', createTranslations('en', en.default), false)
  })
}
