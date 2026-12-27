import { Navigate, useParams } from 'react-router-dom'

import { OperationViewer } from 'components/viewer/LazyViewers'
import s from './view.module.css'

export const ViewPage = () => {
  const { id } = useParams()
  if (!id) return <Navigate to="/" replace />

  return (
    <div className={s.page}>
      <OperationViewer operationId={+id} onCloseDrawer={() => {}} />
    </div>
  )
}
