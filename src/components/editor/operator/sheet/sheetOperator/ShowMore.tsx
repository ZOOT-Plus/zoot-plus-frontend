import { H6 } from 'components/ui/Display'
import { FC, useEffect } from 'react'

import { useTranslation } from '../../../../../i18n/i18n'
import { defaultPagination, useOperatorFilterProvider } from './SheetOperatorFilterProvider'
import s from '../SheetOperator.module.css'

export interface ShowMoreProp {
  toTop: () => void
}

export const ShowMore: FC<ShowMoreProp> = ({ toTop }) => {
  const t = useTranslation()
  const {
    operatorFiltered: {
      meta: { dataTotal },
    },
    usePaginationFilterState: [{ current, size }, setPagination],
  } = useOperatorFilterProvider()

  const lastIndex = current * size

  useEffect(() => {
    if (current === 1) toTop()
  }, [current, toTop])

  return (
    <div className={s.pagination}>
      {lastIndex >= dataTotal ? (
        <>
          <H6>
            {t.components.editor.operator.sheet.sheetOperator.ShowMore.showing_all_operators({ total: dataTotal })}
          </H6>
          {dataTotal > size && (
            <H6 className={s.collapse} onClick={() => setPagination(defaultPagination)}>
              {t.components.editor.operator.sheet.sheetOperator.ShowMore.collapse}
            </H6>
          )}
        </>
      ) : (
        <H6
          className={s.more}
          onClick={() =>
            setPagination(({ current, ...rest }) => ({
              ...rest,
              current: current + 1,
            }))
          }
        >
          {t.components.editor.operator.sheet.sheetOperator.ShowMore.show_more({
            remaining: dataTotal - lastIndex,
          })}
        </H6>
      )}
    </div>
  )
}
