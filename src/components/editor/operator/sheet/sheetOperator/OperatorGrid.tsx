import { ReactNode } from 'react'
import { useAppendFocus } from 'hooks/useAppendFocus'
import { H6 } from 'components/ui/Display'

import { useTranslation } from '../../../../../i18n/i18n'
import { defaultPagination, useOperatorFilterProvider } from './SheetOperatorFilterProvider'
import s from '../SheetOperator.module.css'

export function OperatorGrid({
  toTop,
  className,
  children,
}: {
  toTop: () => void
  className: string
  children: ReactNode
}) {
  const t = useTranslation().components.editor.operator.sheet.sheetOperator.ShowMore
  const {
    operatorFiltered: {
      data,
      meta: { dataTotal },
    },
    usePaginationFilterState: [{ current, size }, setPagination],
  } = useOperatorFilterProvider()

  const { list, remember } = useAppendFocus<HTMLDivElement>(data.length)
  const remaining = dataTotal - current * size
  return (
    <>
      <div className={className} ref={list}>
        {children}
      </div>
      <div className={s.pagination}>
        {remaining > 0 ? (
          <button
            type="button"
            className={s.more}
            onClick={(event) => {
              remember(event)
              setPagination({ current: current + 1, size })
            }}
          >
            {t.show_more({ remaining })}
          </button>
        ) : (
          <>
            <H6>{t.showing_all_operators({ total: dataTotal })}</H6>
            {current > 1 && (
              <button
                type="button"
                className={s.collapse}
                onClick={() => {
                  setPagination(defaultPagination)
                  toTop()
                }}
              >
                {t.collapse}
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}
