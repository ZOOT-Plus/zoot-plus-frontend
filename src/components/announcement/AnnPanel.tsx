import s from './AnnPanel.module.css'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Ellipsis, Info } from 'lucide-react'
import clsx from 'clsx'
import { FC, ReactNode, useMemo, useState } from 'react'

import { useAnnouncement } from '../../apis/announcement'
import { useTranslation } from '../../i18n/i18n'
import { parseAnnouncement } from '../../models/announcement'
import { formatError } from '../../utils/error'
import { useLazyStorage } from '../../utils/useLazyStorage'
import { CardTitle } from '../CardTitle'
import { AnnDialog } from './AnnDialog'

interface AnnPanelProps {
  className?: string
  trigger?: (params: { handleClick: () => void }) => ReactNode
}

export const AnnPanel: FC<AnnPanelProps> = ({ className, trigger }) => {
  const { AnnPanel: t } = useTranslation().components.announcement
  const { data, error, mutate, isValidating } = useAnnouncement()
  const sections = useMemo(() => (data === undefined ? undefined : parseAnnouncement(data).sections), [data])
  const [lastNoticed, setLastNoticed] = useLazyStorage('zoot-plus-last-noticed', 0)
  const [manual, setManual] = useState(false)
  const unread = sections?.filter(({ meta }) => meta && meta.level !== 'verbose' && +meta.time > lastNoticed)
  const failure = !sections && error ? t.load_failed({ error: formatError(error) }) : undefined

  trigger ??= ({ handleClick }) => (
    <Card interactive className={clsx(s.panel, className)}>
      <CardTitle icon={Info}>
        <button type="button" className={s.open} onClick={handleClick}>
          {t.title}
        </button>
      </CardTitle>

      <div className={s.summary}>
        {sections && (
          <ul className={s.headlines}>
            {sections.slice(0, 3).map(({ title }) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        )}
        {failure && <div className={s.error}>{failure}</div>}
        <Icon className={s.more} icon={Ellipsis} size={14} />
      </div>
    </Card>
  )

  return (
    <>
      {trigger({ handleClick: () => setManual(true) })}
      <AnnDialog
        sections={manual ? sections : unread}
        isOpen={manual || !!unread?.length}
        canOutsideClickClose={manual}
        failure={!isValidating ? failure : undefined}
        retry={() => void mutate().catch(() => {})}
        onClose={() => {
          setManual(false)
          if (unread?.length) setLastNoticed(Date.now())
        }}
      />
    </>
  )
}
