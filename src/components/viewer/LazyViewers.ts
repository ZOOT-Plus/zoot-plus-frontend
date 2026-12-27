import { lazy } from 'react'

import { withSuspensable } from '../Suspensable'

export const OperationViewer = withSuspensable(
  lazy(() => import('./OperationViewer').then((m) => ({ default: m.OperationViewer }))),
)

export const OperationSetViewer = withSuspensable(
  lazy(() => import('./OperationSetViewer').then((m) => ({ default: m.OperationSetViewer }))),
)
