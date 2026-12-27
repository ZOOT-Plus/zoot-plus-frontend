import { ChevronDown } from 'lucide-react'

import { useCurrentSize } from 'utils/useCurrenSize'

import { THEME_CONFIG, useTheme } from '../hooks/useTheme'
import { useTranslation } from '../i18n/i18n'
import { Button } from './ui/Button'
import { Menu, MenuItem } from './ui/Menu'
import { Popover } from './ui/Popover'

export const ThemeSwitchButton = () => {
  const labels = useTranslation().components.ThemeSwitchButton
  const { theme, setTheme } = useTheme()
  const shrinked = useCurrentSize().is2XL
  const current = THEME_CONFIG.find((item) => item.id === theme) ?? THEME_CONFIG[0]
  const label = labels[current.i18nKey]

  return (
    <Popover
      placement="bottom"
      content={
        <Menu>
          {THEME_CONFIG.map((item) => (
            <MenuItem
              key={item.id}
              selected={theme === item.id}
              icon={item.icon}
              text={labels[item.i18nKey]}
              onClick={() => setTheme(item.id)}
            />
          ))}
        </Menu>
      }
    >
      <Button
        icon={current.icon}
        aria-label={label}
        title={label}
        text={!shrinked ? label : undefined}
        rightIcon={!shrinked && ChevronDown}
      />
    </Popover>
  )
}
