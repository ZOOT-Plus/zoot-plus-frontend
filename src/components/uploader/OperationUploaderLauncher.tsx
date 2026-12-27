import { Button, Drawer } from '@blueprintjs/core'

import { FC, lazy, useState } from 'react'

import { withSuspensable } from 'components/Suspensable'

import { useTranslation } from '../../i18n/i18n'

const OperationUploader = withSuspensable(
  lazy(() => import('./OperationUploader').then((m) => ({ default: m.OperationUploader }))),
)

export const OperationUploaderLauncher: FC = () => {
  const t = useTranslation()
  const [uploaderActive, setUploaderActive] = useState(false)

  return (
    <>
      <Drawer size="560px" isOpen={uploaderActive} onClose={() => setUploaderActive(false)}>
        <OperationUploader />
      </Drawer>

      <Button large fill icon="cloud-upload" onClick={() => setUploaderActive(true)}>
        {t.components.uploader.OperationUploaderLauncher.upload_local_jobs}
      </Button>
    </>
  )
}
