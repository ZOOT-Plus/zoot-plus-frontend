import { Button } from 'components/ui/Button'
import { ChevronDown, Languages } from 'lucide-react'
import { useAtom } from 'jotai'
import { ComponentType } from 'react'

import { useCurrentSize } from 'utils/useCurrenSize'

import { allEssentials, languageAtom, languages } from '../i18n/i18n'
import { withGlobalErrorBoundary } from './GlobalErrorBoundary'
import { Select } from './ui/Select'
import { MenuItem } from './ui/Menu'

const options = [...languages].sort((a, b) => allEssentials[a].language.localeCompare(allEssentials[b].language))

export const LanguageSwitcher: ComponentType = withGlobalErrorBoundary(() => {
  const shrinked = useCurrentSize().isXL
  const [language, setLanguage] = useAtom(languageAtom)

  return (
    <Select
      items={options}
      filterable={false}
      selectedItem={language}
      itemRenderer={(lang, { handleClick }) => (
        <MenuItem key={lang} selected={lang === language} text={allEssentials[lang].language} onClick={handleClick} />
      )}
      onItemSelect={(lang) => setLanguage(lang)}
      popoverProps={{
        matchTargetWidth: !shrinked,
      }}
    >
      <Button
        icon={Languages}
        aria-label={allEssentials[language].language}
        text={!shrinked && allEssentials[language].language}
        rightIcon={shrinked ? undefined : ChevronDown}
      />
    </Select>
  )
})
