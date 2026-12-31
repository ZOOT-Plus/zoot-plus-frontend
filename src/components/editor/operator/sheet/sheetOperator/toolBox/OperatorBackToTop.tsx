import { Button } from 'components/ui/Button'
import { Triangle } from 'lucide-react'
import { FC, RefObject, useEffect, useState } from 'react'

import { useTranslation } from '../../../../../../i18n/i18n'
import { defaultPagination, useOperatorFilterProvider } from '../SheetOperatorFilterProvider'

export interface OperatorBackToTopProp {
  toTop: () => void
  scrollRef?: RefObject<HTMLElement>
}

export const OperatorBackToTop: FC<OperatorBackToTopProp> = ({ toTop, scrollRef }) => {
  const t = useTranslation()
  const [scrolled, setScrolled] = useState(false)
  const {
    usePaginationFilterState: [{ current }, setPaginationFilter],
  } = useOperatorFilterProvider()

  useEffect(() => {
    const viewport = scrollRef?.current
    if (!viewport) return

    const update = () => setScrolled(viewport.scrollTop > 0)
    update()
    viewport.addEventListener('scroll', update)
    return () => viewport.removeEventListener('scroll', update)
  }, [scrollRef])

  return (
    <Button
      minimal
      icon={Triangle}
      disabled={!scrolled && current < 2}
      title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorBackToTop.back_to_top}
      onClick={() => {
        setPaginationFilter(defaultPagination)
        toTop()
      }}
    />
  )
}
