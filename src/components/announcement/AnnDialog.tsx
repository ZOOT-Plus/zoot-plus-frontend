import s from './AnnDialog.module.css'
import { Button } from 'components/ui/Button'
import { Dialog, DialogBody, DialogFooter, DialogProps } from 'components/ui/Dialog'
import { NonIdealState, Spinner } from 'components/ui/Display'
import { CircleHelp, Info, RefreshCw } from 'lucide-react'
import { FC, lazy } from 'react'

import { announcementBaseURL } from '../../apis/announcement'
import { useTranslation } from '../../i18n/i18n'
import { AnnouncementSection } from '../../models/announcement'
import { formatDateTime, formatRelativeTime } from '../../utils/times'
import { withSuspensable } from '../Suspensable'

const Markdown = withSuspensable(lazy(() => import('../Markdown').then((m) => ({ default: m.Markdown }))))

interface AnnDialogProps extends DialogProps {
  sections?: AnnouncementSection[]
  failure?: string
  retry?: () => void
}

export const AnnDialog: FC<AnnDialogProps> = ({ sections, failure, retry, ...dialogProps }) => {
  const t = useTranslation()
  const content = sections?.map(({ raw }) => raw).join('\n\n')

  return (
    <Dialog title={t.components.announcement.AnnDialog.title} icon={Info} {...dialogProps}>
      <DialogBody>
        {failure ? (
          <NonIdealState
            title={failure}
            action={<Button icon={RefreshCw} text={t.components.Suspensable.retry} onClick={retry} />}
          />
        ) : !sections ? (
          <Spinner aria-label={t.components.Suspensable.loading} />
        ) : content ? (
          <Markdown
            baseUrl={announcementBaseURL}
            headingSuffix={(index) => {
              const time = sections[index]?.meta?.time
              return (
                time && (
                  <span className={s.time} title={formatDateTime(time)}>
                    {formatRelativeTime(time)}
                  </span>
                )
              )
            }}
          >
            {content}
          </Markdown>
        ) : (
          <NonIdealState icon={CircleHelp} title={t.components.announcement.AnnDialog.no_announcements} />
        )}
      </DialogBody>
      <DialogFooter
        actions={
          <Button intent="primary" text={t.components.announcement.AnnDialog.ok} onClick={dialogProps.onClose} />
        }
      />
    </Dialog>
  )
}
