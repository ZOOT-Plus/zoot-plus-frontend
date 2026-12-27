import { Tag } from 'components/ui/Display'
import { useTranslation } from '../../../../../i18n/i18n'
import {
  DEFAULTPROFID,
  DEFAULTSUBPROFID,
  defaultProfFilter,
  defaultRarityFilter,
  useOperatorFilterProvider,
} from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import s from './SheetList.module.css'

export const OperatorFilterSummary = () => {
  const labels = useTranslation().components.editor2.OperatorFilterSummary
  const {
    formattedProfessions,
    subProfs,
    useProfFilterState: [{ selectedProf }, setProfFilter],
    useRarityFilterState: [{ selectedRarity, reverse }, setRarityFilter],
  } = useOperatorFilterProvider()

  const rarityChanged =
    reverse !== defaultRarityFilter.reverse ||
    selectedRarity.length !== defaultRarityFilter.selectedRarity.length ||
    selectedRarity.some((rarity) => !defaultRarityFilter.selectedRarity.includes(rarity))
  const [prof, sub] = selectedProf
  const filters: { key: string; label: string; onRemove: () => void }[] = []
  if (prof !== DEFAULTPROFID.ALL) {
    const name = formattedProfessions.find((p) => p.id === prof)?.name ?? prof
    filters.push({
      key: 'profession',
      label: labels.profession({ name }),
      onRemove: () => setProfFilter(defaultProfFilter),
    })
  }
  if (sub !== DEFAULTSUBPROFID.ALL) {
    const name = subProfs.find((p) => p.id === sub)?.name ?? sub
    filters.push({
      key: 'sub-profession',
      label: labels.sub_profession({ name }),
      onRemove: () => setProfFilter({ selectedProf: [prof, DEFAULTSUBPROFID.ALL] }),
    })
  }
  if (rarityChanged) {
    filters.push({
      key: 'rarity',
      label: labels.rarity({
        rarities: [...selectedRarity].sort((a, b) => a - b).join(', '),
        order: reverse ? labels.ascending : labels.descending,
      }),
      onRemove: () => setRarityFilter(defaultRarityFilter),
    })
  }
  if (!filters.length) {
    return null
  }

  return (
    <div className={s.filters}>
      <span className={s.label}>{labels.current}</span>
      {filters.map(({ key, label, onRemove }) => (
        <Tag key={key} className={s.tag} minimal onRemove={onRemove}>
          {label}
        </Tag>
      ))}
    </div>
  )
}
