import { atomWithStorage } from 'jotai/utils'
import { useAtom } from 'jotai'
import { Contrast, Moon, Zap } from 'lucide-react'
import { useEffect } from 'react'

export const THEME_CONFIG = [
  { id: 'light', i18nKey: 'light', icon: Zap },
  { id: 'dark', i18nKey: 'dark', icon: Moon },
  { id: 'high-contrast', i18nKey: 'highContrast', icon: Contrast },
] as const

export type ThemeMode = (typeof THEME_CONFIG)[number]['id']

const systemTheme =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

export const themeAtom = atomWithStorage<ThemeMode>('theme', systemTheme)

export function useTheme() {
  const [theme, setTheme] = useAtom(themeAtom)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.classList.toggle('dark', theme !== 'light')
    document.body.classList.toggle('dark', theme !== 'light')
    document.body.classList.toggle('bp6-dark', theme !== 'light')
    document.body.classList.toggle('high-contrast-theme', theme === 'high-contrast')
  }, [theme])

  return { theme, setTheme }
}
