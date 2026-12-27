import { Button } from 'components/ui/Button'
import { Divider, H5 } from 'components/ui/Display'
import { ArrowDown, ArrowUp, RotateCcw, Star } from 'lucide-react'
import { Icon } from 'components/ui/Icon'
import { debounce } from 'lodash-es'
import { FC } from 'react'

import { useTranslation } from '../../../../../../i18n/i18n'
import { defaultRarityFilter, useOperatorFilterProvider } from '../SheetOperatorFilterProvider'
import s from '../ProfClassificationWithFilters.module.css'

export interface OperatorRaritySelectProp {}

export const OperatorRaritySelect: FC<OperatorRaritySelectProp> = () => {
  const t = useTranslation()
  const {
    useRarityFilterState: [{ selectedRarity, reverse }, setRarityFilter],
  } = useOperatorFilterProvider()

  return (
    <>
      <div className={s.rarityHeader}>
        <H5 className={s.rarityTitle}>
          {t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect.display_by_rarity}
        </H5>
        <Button
          icon={RotateCcw}
          minimal
          title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect.reset_selection}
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
              onClick={debounce(
                () =>
                  setRarityFilter(({ selectedRarity, ...rest }) => ({
                    ...rest,
                    selectedRarity: isSelect
                      ? selectedRarity.filter((selectedRarityIndex) => selectedRarityIndex !== rarityIndex)
                      : [...selectedRarity, rarityIndex],
                  })),
                150,
              )}
            />
          )
        })}
      </div>
      <div className={s.sort}>
        <Button
          minimal
          icon={ArrowUp}
          active={!reverse}
          onClick={() =>
            setRarityFilter((prev) => ({
              ...prev,
              reverse: false,
            }))
          }
          title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect.sort_ascending}
        />
        <Button
          minimal
          icon={ArrowDown}
          active={reverse}
          onClick={() =>
            setRarityFilter((prev) => ({
              ...prev,
              reverse: true,
            }))
          }
          title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorRaritySelect.sort_descending}
        />
      </div>
      <Divider />
    </>
  )
}
