import { Button } from 'components/ui/Button'
import { Drawer } from 'components/ui/Dialog'
import { CloudUpload } from 'lucide-react'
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

      <Button large fill icon={CloudUpload} onClick={() => setUploaderActive(true)}>
        {t.components.uploader.OperationUploaderLauncher.upload_local_jobs}
      </Button>
    </>
  )
}
