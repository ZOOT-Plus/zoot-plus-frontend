import '@blueprintjs/core/lib/css/blueprint.css'
import './styles/blueprint-icons.css'
import '@blueprintjs/select/lib/css/blueprint-select.css'
import { Icons, type IconName, type IconPaths } from '@blueprintjs/icons'
import * as Sentry from '@sentry/react'

import 'normalize.css'
import React, { lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { initAnalytics } from 'utils/analytics'
import { Route, Routes } from 'react-router-dom'

import { withSuspensable } from 'components/Suspensable'
import { ViewPage } from 'pages/view'
import { clearOutdatedSwrCache } from 'utils/swr'

import { App } from './App'
import { AppLayout } from './layouts/AppLayout'
import { NotFoundPage } from './pages/404'
import { IndexPage } from './pages/index'
import './styles/blueprint.less'

import './styles/index.css'

Sentry.init({
  dsn: 'https://0a2bb44996194bb7aff8d0e32dcacb55@o1299554.ingest.sentry.io/6545242',
  integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration()],
  tracesSampleRate: 0.05,

  replaysSessionSampleRate: 0.001,
  replaysOnErrorSampleRate: 0.1,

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

// 只在首帧前填充源码中出现的图标；未命中和开发模式仍走 Blueprint 默认加载器和字体兜底。
declare const __BLUEPRINT_ICONS__: [IconName, IconPaths, IconPaths][]
const iconsReady = Promise.all(
  __BLUEPRINT_ICONS__.flatMap(([name, small, large]) => [
    Icons.load(name, 16, { loader: async () => small }),
    Icons.load(name, 20, { loader: async () => large }),
  ]),
)

const RecommendationsPageLazy = withSuspensable(
  lazy(() => import('./pages/recommendations').then((m) => ({ default: m.RecommendationsPage }))),
)
const CreatePageLazy = withSuspensable(lazy(() => import('./pages/create').then((m) => ({ default: m.CreatePage }))))
const EditorPageLazy = withSuspensable(lazy(() => import('./pages/editor').then((m) => ({ default: m.EditorPage }))))
const AboutPageLazy = withSuspensable(lazy(() => import('./pages/about').then((m) => ({ default: m.AboutPage }))))
const ProfilePageLazy = withSuspensable(lazy(() => import('./pages/profile').then((m) => ({ default: m.ProfilePage }))))

const app = (
  <React.StrictMode>
    <App>
      <AppLayout>
        <Routes>
          <Route path="/" element={<IndexPage />} />
          <Route path="/recommendations" element={<RecommendationsPageLazy />} />
          <Route path="/create/:id" element={<CreatePageLazy />} />
          <Route path="/create" element={<CreatePageLazy />} />
          <Route path="/about" element={<AboutPageLazy />} />
          <Route path="/profile/:id" element={<ProfilePageLazy />} />
          <Route path="/operation/:id" element={<ViewPage />} />
          <Route path="/editor" element={<EditorPageLazy />} />
          <Route path="/editor/:id" element={<EditorPageLazy />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppLayout>
    </App>
  </React.StrictMode>
)

void iconsReady.then(() => ReactDOM.createRoot(document.getElementById('root')!).render(app))
