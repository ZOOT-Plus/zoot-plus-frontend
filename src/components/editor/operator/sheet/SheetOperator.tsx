import { User } from 'lucide-react'
import { FC, useCallback, useRef } from 'react'

import { useTranslation } from '../../../../i18n/i18n'
import { SheetContainerSkeleton } from './SheetContainerSkeleton'
import { OperatorNoData } from './SheetNoneData'
import { useSheet } from './SheetProvider'
import { ProfClassificationWithFilters } from './sheetOperator/ProfClassificationWithFilters'
import { OperatorFilterProvider, useOperatorFilterProvider } from './sheetOperator/SheetOperatorFilterProvider'
import { SheetOperatorItem } from './sheetOperator/SheetOperatorItem'
import { ShowMore } from './sheetOperator/ShowMore'
import s from './SheetOperator.module.css'

export interface SheetOperatorProps {}

const SheetOperator: FC<SheetOperatorProps> = () => {
  const operatorScrollRef = useRef<HTMLDivElement>(null)

  const toTop = useCallback(() => operatorScrollRef?.current?.scrollIntoView(), [operatorScrollRef])

  const {
    operatorFiltered: { data: operatorFilteredData },
  } = useOperatorFilterProvider()

  return (
    <div className={s.layout}>
      <div className={s.results} ref={operatorScrollRef}>
        {operatorFilteredData.length ? (
          <>
            <div key="operatorContainer" className={s.grid}>
              {operatorFilteredData.map(({ operator, favoriteId }, index) => (
                <div className={s.cell} key={favoriteId ?? index}>
                  <SheetOperatorItem config={operator} favoriteId={favoriteId} />
                </div>
              ))}
            </div>
            <ShowMore {...{ toTop }} />
          </>
        ) : (
          <OperatorNoData />
        )}
      </div>
      <div className={s.filters}>
        <ProfClassificationWithFilters {...{ toTop }} />
      </div>
    </div>
  )
}

export const SheetOperatorContainer = (sheetOperatorProp: SheetOperatorProps) => {
  const t = useTranslation()
  const { existedOperators, isSelected } = useSheet()
  return (
    <SheetContainerSkeleton title={t.components.editor.operator.sheet.SheetOperator.select_operator} icon={User}>
      <OperatorFilterProvider existedOperators={existedOperators} isSelected={isSelected}>
        <SheetOperator {...sheetOperatorProp} />
      </OperatorFilterProvider>
    </SheetContainerSkeleton>
  )
}
