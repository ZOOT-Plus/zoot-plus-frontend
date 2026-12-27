import { Divider, H4, H5 } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { FC, HTMLAttributes, ImgHTMLAttributes, useEffect, useMemo, useRef, useState } from 'react'

import {
  DEFAULTPROFID,
  DEFAULTSUBPROFID,
  useOperatorFilterProvider,
} from 'components/editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import s from './ProfClassification.module.css'

export interface ProfClassification {}

export const ProfClassification: FC<ProfClassification> = () => {
  const {
    formattedProfessions,
    subProfs,
    useProfFilterState: [{ selectedProf }, setProfFilter],
  } = useOperatorFilterProvider()

  return (
    <div>
      <UlWithArrow className={s.specialties} key={selectedProf[0]}>
        {subProfs.map((subProf) => (
          <li key={subProf.id} className={s.specialty}>
            <H4
              className={clsx(s.specialtyName, selectedProf.includes(subProf.id) && s.selected)}
              onClick={() =>
                setProfFilter(({ selectedProf, ...rest }) => ({
                  selectedProf: [selectedProf[0], subProf.id],
                  ...rest,
                }))
              }
            >
              {subProf.name}
            </H4>
          </li>
        ))}
      </UlWithArrow>
      <Divider className={s.divider} />
      <UlWithArrow className={s.professions}>
        {formattedProfessions.map((prof) => (
          <ProfIcon
            key={prof.id}
            profId={prof.id}
            name={prof.name}
            selected={selectedProf.includes(prof.id)}
            onProfClick={() =>
              setProfFilter((prev) => ({
                ...prev,
                selectedProf: [prof.id, DEFAULTSUBPROFID.ALL],
              }))
            }
          />
        ))}
      </UlWithArrow>
    </div>
  )
}

interface ProfIconProp extends ImgHTMLAttributes<HTMLImageElement> {
  name: string
  profId: string
  selected: boolean
  onProfClick: () => void
}

const ProfIcon: FC<ProfIconProp> = ({ name, profId, selected, onProfClick, ...restImgProps }) => {
  return (
    <li className={s.profession} title={name} role="presentation" onClick={onProfClick}>
      {selected && <div className={s.marker} />}
      {(Object.values(DEFAULTPROFID) as string[]).includes(profId) ? (
        <H5 className={s.name}>{name}</H5>
      ) : (
        <img {...restImgProps} className={s.icon} src={'/assets/prof-icons/' + profId + '.png'} alt="" title={name} />
      )}
    </li>
  )
}

interface UlWithArrowProp extends HTMLAttributes<HTMLUListElement> {}

const UlWithArrow: FC<UlWithArrowProp> = ({ className, ...ulProps }) => {
  const containerRef = useRef<HTMLUListElement>(null)
  const [showLeft, setShowLeft] = useState(false)
  const [showRight, setShowRight] = useState(false)

  const isOverflow = useMemo(() => showLeft || showRight, [showLeft, showRight])

  useEffect(() => {
    const checkScroll = () => {
      const el = containerRef.current
      if (!el) return
      const { scrollLeft, scrollWidth, clientWidth } = el

      setShowLeft(scrollLeft > 0)
      setShowRight(scrollLeft + clientWidth < scrollWidth - 1)
    }

    const el = containerRef.current
    if (!el) {
      return undefined
    }

    checkScroll()
    el.addEventListener('scroll', checkScroll)

    const resizeObserver = new ResizeObserver(checkScroll)
    resizeObserver.observe(el)
    resizeObserver.observe(el.firstElementChild as Element)

    return () => {
      el.removeEventListener('scroll', checkScroll)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <div className={s.scroller}>
      {showLeft && <Icon icon={ChevronLeft} className={s.previous} />}
      <ul {...ulProps} ref={containerRef} className={clsx(s.list, !isOverflow && s.centered, className)} />
      {showRight && <Icon icon={ChevronRight} className={s.next} />}
    </div>
  )
}
