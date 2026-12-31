import { User } from 'lucide-react'
import { useCallback, useRef } from 'react'

import { useTranslation } from '../../../../i18n/i18n'
import { SheetContainerSkeleton } from './SheetContainerSkeleton'
import { OperatorNoData } from './SheetNoneData'
import { useSheet } from './SheetProvider'
import { ProfClassificationWithFilters } from './sheetOperator/ProfClassificationWithFilters'
import { OperatorFilterProvider, useOperatorFilterProvider } from './sheetOperator/SheetOperatorFilterProvider'
import { SheetOperatorItem } from './sheetOperator/SheetOperatorItem'
import { OperatorGrid } from './sheetOperator/OperatorGrid'
import s from './SheetOperator.module.css'

function SheetOperator() {
  const operatorScrollRef = useRef<HTMLDivElement>(null)

  const toTop = useCallback(() => operatorScrollRef?.current?.scrollIntoView(), [operatorScrollRef])

  const {
    operatorFiltered: { data: operatorFilteredData },
  } = useOperatorFilterProvider()

  return (
    <div className={s.layout}>
      <div className={s.results} ref={operatorScrollRef}>
        {operatorFilteredData.length ? (
          <OperatorGrid toTop={toTop} className={s.grid}>
            {operatorFilteredData.map(({ operator, favoriteId }, index) => (
              <div className={s.cell} key={favoriteId ?? index}>
                <SheetOperatorItem config={operator} favoriteId={favoriteId} />
              </div>
            ))}
          </OperatorGrid>
        ) : (
          <OperatorNoData />
        )}
      </div>
      <div className={s.filters}>
        <ProfClassificationWithFilters toTop={toTop} />
      </div>
    </div>
  )
}

export function SheetOperatorContainer() {
  const t = useTranslation()
  const { existedOperators, isSelected } = useSheet()
  return (
    <SheetContainerSkeleton title={t.components.editor.operator.sheet.SheetOperator.select_operator} icon={User}>
      <OperatorFilterProvider existedOperators={existedOperators} isSelected={isSelected}>
        <SheetOperator />
      </OperatorFilterProvider>
    </SheetContainerSkeleton>
  )
}
