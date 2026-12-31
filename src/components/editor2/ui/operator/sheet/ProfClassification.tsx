import { Divider } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { type HTMLAttributes, useEffect, useRef, useState } from 'react'

import { useProfessionChoices } from 'components/editor/operator/sheet/sheetOperator/ProfessionChoices'
import s from './ProfClassification.module.css'

export function ProfClassification({ toTop }: { toTop: () => void }) {
  const { profession, professions, branches } = useProfessionChoices(toTop)
  return (
    <div>
      <ScrollList className={s.specialties} key={profession}>
        {branches}
      </ScrollList>
      <Divider className={s.divider} />
      <ScrollList className={s.professions}>{professions}</ScrollList>
    </div>
  )
}

function ScrollList({ className, ...props }: HTMLAttributes<HTMLUListElement>) {
  const containerRef = useRef<HTMLUListElement>(null)
  const [showLeft, setShowLeft] = useState(false)
  const [showRight, setShowRight] = useState(false)

  useEffect(() => {
    const el = containerRef.current!
    const checkScroll = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el

      setShowLeft(scrollLeft > 0)
      setShowRight(scrollLeft + clientWidth < scrollWidth - 1)
    }

    checkScroll()
    el.addEventListener('scroll', checkScroll)

    const resizeObserver = new ResizeObserver(checkScroll)
    resizeObserver.observe(el)
    if (el.firstElementChild) resizeObserver.observe(el.firstElementChild)

    return () => {
      el.removeEventListener('scroll', checkScroll)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <div className={s.scroller}>
      {showLeft && <Icon icon={ChevronLeft} className={s.previous} />}
      <ul {...props} ref={containerRef} className={clsx(s.list, className)} />
      {showRight && <Icon icon={ChevronRight} className={s.next} />}
    </div>
  )
}
