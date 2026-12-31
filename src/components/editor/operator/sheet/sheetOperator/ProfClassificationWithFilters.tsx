import { Divider } from 'components/ui/Display'

import { useProfessionChoices } from './ProfessionChoices'
import { OperatorBackToTop } from './toolBox/OperatorBackToTop'
import { QuickBulkSelection } from './toolBox/QuickBulkSelection'
import { OperatorRaritySelect } from './toolBox/OperatorRaritySelect'
import s from './ProfClassificationWithFilters.module.css'

export function ProfClassificationWithFilters({ toTop }: { toTop: () => void }) {
  const { professions, branches } = useProfessionChoices(toTop)
  return (
    <div className={s.filters}>
      <ul className={s.professions}>{professions}</ul>
      <Divider className={s.divider} />
      <div className={s.branches}>
        <ul>{branches}</ul>
        <div className={s.tools}>
          <OperatorRaritySelect />
          <QuickBulkSelection />
          <OperatorBackToTop toTop={toTop} />
        </div>
      </div>
    </div>
  )
}
