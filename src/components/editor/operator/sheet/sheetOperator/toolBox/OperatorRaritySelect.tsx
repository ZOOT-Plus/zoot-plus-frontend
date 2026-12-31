import { Button } from 'components/ui/Button'
import { Divider, H5 } from 'components/ui/Display'
import { Popover } from 'components/ui/Popover'
import { ArrowDown, ArrowUp, ListFilter, RotateCcw, Star } from 'lucide-react'
import { Icon } from 'components/ui/Icon'

import { useTranslation } from '../../../../../../i18n/i18n'
import { defaultRarityFilter, useOperatorFilterProvider } from '../SheetOperatorFilterProvider'
import s from '../ProfClassificationWithFilters.module.css'

export function OperatorRaritySelect({ className }: { className?: string }) {
  const t = useTranslation().components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect
  return (
    <Popover
      content={
        <div className={className}>
          <RarityOptions />
        </div>
      }
    >
      <Button minimal icon={ListFilter} aria-label={t.display_by_rarity} />
    </Popover>
  )
}

function RarityOptions() {
  const t = useTranslation().components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect
  const {
    useRarityFilterState: [{ selectedRarity, reverse }, setRarityFilter],
  } = useOperatorFilterProvider()

  return (
    <>
      <div className={s.rarityHeader}>
        <H5 className={s.rarityTitle}>{t.display_by_rarity}</H5>
        <Button
          icon={RotateCcw}
          minimal
          title={t.reset_selection}
          onClick={() => setRarityFilter(defaultRarityFilter)}
        />
      </div>
      <div className={s.rarities}>
        {defaultRarityFilter.selectedRarity.map((rarityIndex) => {
          const isSelect = selectedRarity.includes(rarityIndex)
          return (
            <Button
              key={rarityIndex}
              active={isSelect}
              text={rarityIndex}
              minimal
              rightIcon={<Icon icon={Star} filled />}
              aria-pressed={isSelect}
              onClick={() =>
                setRarityFilter({
                  reverse,
                  selectedRarity: isSelect
                    ? selectedRarity.filter((r) => r !== rarityIndex)
                    : [...selectedRarity, rarityIndex],
                })
              }
            />
          )
        })}
      </div>
      <div className={s.sort}>
        {[false, true].map((reversed) => (
          <Button
            key={String(reversed)}
            minimal
            icon={reversed ? ArrowDown : ArrowUp}
            active={reverse === reversed}
            aria-pressed={reverse === reversed}
            onClick={() => setRarityFilter({ selectedRarity, reverse: reversed })}
            title={reversed ? t.sort_descending : t.sort_ascending}
          />
        ))}
      </div>
      <Divider />
    </>
  )
}
