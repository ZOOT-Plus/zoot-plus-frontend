import clsx from 'clsx'
import { H2 } from 'components/ui/Display'
import { Markdown } from 'components/Markdown'

import changelog from '../../CHANGELOG.md?raw'
import { useTranslation } from '../i18n/i18n'
import s from './about.module.css'

export const AboutPage = () => {
  const t = useTranslation().pages.about
  return (
    <div className={s.page}>
      <div className={s.hero}>
        <div className={s.brand}>
          <div className={clsx('bg-rainbow', s.slogan)}>
            <div className={s.lead}>{t.slogan_line1}</div>
            <div className={s.emphasis}>{t.slogan_line2}</div>
          </div>
          <div className={clsx('bg-rainbow', s.underline)} />
        </div>
      </div>

      <div className={s.changelog}>
        <H2>{t.changelog}</H2>
        <Markdown>{changelog}</Markdown>
      </div>
    </div>
  )
}
