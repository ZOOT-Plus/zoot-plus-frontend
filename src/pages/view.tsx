import { Navigate, useParams } from 'react-router-dom'

import { OperationViewer } from 'components/viewer/LazyViewers'

export const ViewPage = () => {
  const { id } = useParams()
  if (!id) return <Navigate to="/" replace />

  return (
    <div className="pb-16">
      <OperationViewer operationId={+id} onCloseDrawer={() => {}} />
    </div>
  )
}
