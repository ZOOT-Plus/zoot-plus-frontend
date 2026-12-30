import s from './index.module.css'
import links from '../links.module.css'
import clsx from 'clsx'
import { Card } from 'components/ui/Display'
import { Plus } from 'lucide-react'
import { useLinks } from 'hooks/useLinks'
import { ComponentType } from 'react'

import { CardTitle } from 'components/CardTitle'
import { withGlobalErrorBoundary } from 'components/GlobalErrorBoundary'
import { Operations } from 'components/Operations'
import { OperationDrawer } from 'components/drawer/OperationDrawer'
import { OperationEditorLauncher } from 'components/editor/OperationEditorLauncher'
import { OperationSetEditorLauncher } from 'components/operation-set/OperationSetEditor'
import { OperationUploaderLauncher } from 'components/uploader/OperationUploaderLauncher'

import { AnnPanel } from '../components/announcement/AnnPanel'
import { useTranslation } from '../i18n/i18n'
import { useCurrentSize } from '../utils/useCurrenSize'

export const IndexPage: ComponentType = withGlobalErrorBoundary(() => {
  const { isMD } = useCurrentSize()
  const { pages, links: linkLabels } = useTranslation()
  const { SOCIAL_LINKS, FRIENDLY_LINKS } = useLinks()
  return (
    <div className={s.page}>
      {isMD && <Ad />}
      <div className={s.results}>
        <Operations />
      </div>
      {!isMD && (
        <div className={s.sidebar}>
          <Card className={s.launchers}>
            <CardTitle icon={Plus} className={s.section}>
              {pages.index.create_new_task}
            </CardTitle>

            <OperationEditorLauncher />
            <OperationUploaderLauncher />
            <OperationSetEditorLauncher />
          </Card>

          <AnnPanel className={s.section} />

          <div className={clsx(links.group, s.section)}>
            {SOCIAL_LINKS.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                {link.icon}
                <span>{link.label}</span>
              </a>
            )).reduce((prev, curr) => (
              <>
                {prev}
                <div className={links.separator}>·</div>
                {curr}
              </>
            ))}
          </div>

          <div className={s.section}>
            <div className={links.title}>{linkLabels.friendly_links}</div>
            <div className={clsx(links.group, s.friends)}>
              {FRIENDLY_LINKS.map((link) => (
                <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                  {link.icon}
                  <span>{link.label}</span>
                </a>
              )).reduce((prev, curr) => (
                <>
                  {prev}
                  <div className={links.separator}>·</div>
                  {curr}
                </>
              ))}
            </div>
          </div>

          <Ad />
        </div>
      )}

      <OperationDrawer />
    </div>
  )
})

const Ad = () => {
  const t = useTranslation().pages.index
  const sendEvent = () => {
    window.gtag('event', 'click_ad', { ad_type: 'mirrorchyan' })
  }
  return (
    <a
      className={s.ad}
      href="https://mirrorchyan.com/zh/projects?source=prts_plus_1"
      target="_blank"
      rel="noopener noreferrer"
      onClick={sendEvent}
    >
      <img src="/ad_mirrorchyan.webp" alt="Mirror酱" />
      <div className={s.adLabel}>{t.advertisement}</div>
    </a>
  )
}
