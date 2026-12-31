import { Button } from 'components/ui/Button'
import { NonIdealState } from 'components/ui/Display'
import { Slash } from 'lucide-react'
import { ComponentType } from 'react'
import { Link } from 'react-router-dom'

import { withGlobalErrorBoundary } from 'components/GlobalErrorBoundary'

import { useTranslation } from '../i18n/i18n'
import s from './404.module.css'

export const NotFoundPage: ComponentType = withGlobalErrorBoundary(() => {
  const t = useTranslation().pages._404

  return (
    <NonIdealState
      className={s.notFound}
      icon={Slash}
      title={t.page_not_found}
      description={t.check_url}
      action={
        <Link to="/">
          <Button intent="primary" text={t.return_home} />
        </Link>
      }
    />
  )
})
