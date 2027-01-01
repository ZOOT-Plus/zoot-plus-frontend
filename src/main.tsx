import './styles/theme.css'
import './styles/global.css'
import * as Sentry from '@sentry/react'

import React, { lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { initAnalytics } from 'utils/analytics'
import { matchPath, Route, Routes, useLocation, useParams } from 'react-router-dom'

import { withSuspensable } from 'components/Suspensable'
import { ViewPage } from 'pages/view'
import { clearOutdatedSwrCache } from 'utils/swr'

import { App } from './App'
import { AppLayout } from './layouts/AppLayout'
import { NotFoundPage } from './pages/404'
import { IndexPage } from './pages/index'

Sentry.init({
  dsn: 'https://0a2bb44996194bb7aff8d0e32dcacb55@o1299554.ingest.sentry.io/6545242',
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: 0.05,

  debug: import.meta.env.DEV,

  enabled: import.meta.env.PROD,
  beforeSend: (event) => {
    if (import.meta.env.DEV) return null
    return event
  },
})

initAnalytics('G-K3MCHSLB5K')

// add platform class to root element
if (navigator.userAgent.includes('Win')) {
  document.documentElement.classList.add('platform--windows')
} else {
  document.documentElement.classList.add('platform--non-windows')
}

clearOutdatedSwrCache()

// 将 maa-copilot-* / copilot-* 的 localStorage 数据迁移到 zoot-plus-* 前缀
;(function migrateStorageKeys() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i)
    if (!key) continue
    const newKey = key.replace(/^maa-copilot-/, 'zoot-plus-').replace(/^copilot-/, 'zoot-plus-')
    if (newKey !== key && localStorage.getItem(newKey) === null) {
      localStorage.setItem(newKey, localStorage.getItem(key)!)
      localStorage.removeItem(key)
    }
  }
})()

// Start the first route alongside the language catalog instead of waiting for it to render.
function page(path: string, load: () => Promise<React.ComponentType>) {
  const initial = matchPath(path, location.pathname) ? load() : undefined
  // Suspensable handles the original rejection once React mounts.
  void initial?.catch(() => {})
  const Page = withSuspensable(lazy(async () => ({ default: await (initial ?? load()) })))
  // Different IDs must not share a live form, undo history or an error boundary.
  const DocumentPage = () => {
    const { id } = useParams()
    const { key, state } = useLocation()
    // Publishing can promote the open form to its new ID. Keep edits made during the request.
    return (
      <Page
        key={
          path === '/create/:id?'
            ? (state?.draftKey ?? key)
            : path === '/editor/:id?'
              ? (state?.draftKey ?? id ?? key)
              : id
        }
      />
    )
  }
  return <Route path={path} element={<DocumentPage />} />
}

const app = (
  <React.StrictMode>
    <App>
      <AppLayout>
        <Routes>
          <Route path="/" element={<IndexPage />} />
          {page('/recommendations', async () => (await import('./pages/recommendations')).RecommendationsPage)}
          {page('/create/:id?', async () => (await import('./pages/create')).CreatePage)}
          {page('/about', async () => (await import('./pages/about')).AboutPage)}
          {page('/profile/:id', async () => (await import('./pages/profile')).ProfilePage)}
          <Route path="/operation/:id" element={<ViewPage />} />
          {page('/editor/:id?', async () => (await import('./pages/editor')).EditorPage)}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppLayout>
    </App>
  </React.StrictMode>
)

ReactDOM.createRoot(document.getElementById('root')!).render(app)
