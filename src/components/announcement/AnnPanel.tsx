import s from './AnnPanel.module.css'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Ellipsis, Info } from 'lucide-react'
import { FC, ReactNode, useEffect, useMemo, useState } from 'react'

import { useAnnouncement } from '../../apis/announcement'
import { useTranslation } from '../../i18n/i18n'
import { AnnouncementSection, parseAnnouncement } from '../../models/announcement'
import { formatError } from '../../utils/error'
import { useLazyStorage } from '../../utils/useLazyStorage'
import { CardTitle } from '../CardTitle'
import { AnnDialog } from './AnnDialog'

interface AnnPanelProps {
  className?: string
  trigger?: (params: { handleClick: () => void }) => ReactNode
}

export const AnnPanel: FC<AnnPanelProps> = ({ className, trigger }) => {
  const t = useTranslation()
  const { data, error } = useAnnouncement()
  const announcement = useMemo(() => (data ? parseAnnouncement(data) : undefined), [data])
  const [lastNoticed, setLastNoticed] = useLazyStorage('zoot-plus-last-noticed', 0)
  const [displaySections, setDisplaySections] = useState<AnnouncementSection[]>()

  const [isOpen, setIsOpen] = useState<{ yes: boolean; manually: boolean }>()

  useEffect(() => {
    const freshSections = announcement?.sections.filter(
      ({ meta: { time, level } = {} }) => level !== 'verbose' && +(time || 0) > lastNoticed,
    )

    if (freshSections?.length) {
      setIsOpen({ yes: true, manually: false })
      setDisplaySections(freshSections)
      setLastNoticed(Date.now())
    }
  }, [announcement, lastNoticed, setLastNoticed])

  const handleClick = () => {
    setIsOpen({ yes: true, manually: true })
    setDisplaySections(announcement?.sections)
  }

  trigger ??= ({ handleClick }) => (
    <Card interactive className={className} onClick={handleClick}>
      <CardTitle icon={Info}>{t.components.announcement.AnnPanel.title}</CardTitle>

      <div className={s.summary}>
        {announcement && (
          <ul className={s.headlines}>
            {announcement?.sections.slice(0, 3).map(({ title }) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        )}
        {!announcement && error && (
          <div className={s.error}>
            {t.components.announcement.AnnPanel.load_failed({
              error: formatError(error),
            })}
          </div>
        )}
        <Icon className={s.more} icon={Ellipsis} size={14} />
      </div>
    </Card>
  )

  return (
    <>
      {trigger({ handleClick })}
      <AnnDialog
        sections={displaySections}
        isOpen={!!isOpen?.yes}
        canOutsideClickClose={isOpen?.manually}
        onClose={() => setIsOpen(undefined)}
      />
    </>
  )
}
