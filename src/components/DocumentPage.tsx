import type { ComponentType } from 'react'
import { useLocation, useParams } from 'react-router-dom'

export function DocumentPage({ path, page: Page }: { path: string; page: ComponentType }) {
  const { id } = useParams()
  const { key, state } = useLocation()
  // Different documents must not share a form, history or error boundary.
  // Publishing a draft carries its original key forward to keep in-flight edits.
  let documentKey = id
  if (path === '/create/:id?') documentKey = state?.draftKey ?? key
  if (path === '/editor/:id?') documentKey = state?.draftKey ?? id ?? key
  return <Page key={documentKey} />
}
