import { Button } from 'components/ui/Button'
import { Drawer } from 'components/ui/Dialog'
import { MenuItem } from 'components/ui/Menu'
import { CloudUpload } from 'lucide-react'
import { lazy, useState } from 'react'

import { withSuspensable } from 'components/Suspensable'

import { useTranslation } from '../../i18n/i18n'

const OperationUploader = withSuspensable(
  lazy(() => import('./OperationUploader').then((m) => ({ default: m.OperationUploader }))),
)

export function OperationUploaderLauncher({ menuClassName }: { menuClassName?: string }) {
  const title = useTranslation().components.uploader.OperationUploader.upload_local_jobs
  const [open, setOpen] = useState(false)
  const trigger = { icon: CloudUpload, text: title, onClick: () => setOpen(true) }

  return (
    <>
      {menuClassName ? <MenuItem className={menuClassName} {...trigger} /> : <Button large fill {...trigger} />}
      <Drawer size="min(100%, 560px)" title={title} icon={CloudUpload} isOpen={open} onClose={() => setOpen(false)}>
        <OperationUploader />
      </Drawer>
    </>
  )
}
