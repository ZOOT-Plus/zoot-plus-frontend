import s from './AnnDialog.module.css'
import { Button } from 'components/ui/Button'
import { Dialog, DialogBody, DialogFooter, DialogProps } from 'components/ui/Dialog'
import { NonIdealState } from 'components/ui/Display'
import { CircleHelp, Info } from 'lucide-react'
import { FC, lazy } from 'react'
import { type Components } from 'react-markdown'

import { announcementBaseURL } from '../../apis/announcement'
import { useTranslation } from '../../i18n/i18n'
import { AnnouncementSection, AnnouncementSectionMeta } from '../../models/announcement'
import { formatDateTime, formatRelativeTime } from '../../utils/times'
import { withSuspensable } from '../Suspensable'

const Markdown = withSuspensable(lazy(() => import('../Markdown').then((m) => ({ default: m.Markdown }))))

interface AnnDialogProps extends DialogProps {
  sections?: AnnouncementSection[]
}

export const AnnDialog: FC<AnnDialogProps> = ({ sections, ...dialogProps }) => {
  const t = useTranslation()
  const content = sections?.map(({ raw }) => raw).join('\n\n')

  // attach each section's meta to its heading node
  const attachMetaPlugin = () => {
    // https://github.com/remarkjs/remark#what-is-this
    // the tree's type definition is not exported, if you want to know, log it to console
    return (tree: any) => {
      let headingIndex = 0

      tree.children.forEach((node: any) => {
        if (node.type === 'element' && node.tagName.match(/^h[1-6]$/)) {
          const section = sections?.[headingIndex]

          if (section && !node._meta) {
            node._meta = section.meta
            headingIndex++
          }
        }
      })
    }
  }

  const Heading: Components['h1'] = ({ node, children, ...props }) => {
    if (!node) return <h1 {...(props as any)}>{children}</h1>
    const Tag = node.tagName as React.ElementType
    const meta = (node as any)._meta as AnnouncementSectionMeta | undefined

    return (
      <Tag {...(props as any)}>
        {children}
        {meta?.time && (
          <span className={s.time} title={formatDateTime(meta.time)}>
            {formatRelativeTime(meta.time)}
          </span>
        )}
      </Tag>
    )
  }

  return (
    <Dialog title={t.components.announcement.AnnDialog.title} icon={Info} {...dialogProps}>
      <DialogBody>
        {content ? (
          <Markdown
            rehypePlugins={[attachMetaPlugin]}
            components={{
              h1: Heading,
              h2: Heading,
              h3: Heading,
              h4: Heading,
              h5: Heading,
              h6: Heading,
            }}
            urlTransform={transformUri}
          >
            {content || ''}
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

function transformUri(url: string) {
  try {
    return new URL(url, announcementBaseURL).href
  } catch (e) {
    console.warn(e)
    return url
  }
}
