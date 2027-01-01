import { BrowserRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'

import { GlobalErrorBoundary } from './components/GlobalErrorBoundary'
import { ManualCopyDialog } from './components/ManualCopyDialog'
import { Toaster } from './components/Toaster'
import { I18NProvider } from './i18n/I18NProvider'
import { FCC } from './types'

export const App: FCC = ({ children }) => {
  return (
    <SWRConfig
      value={{
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        dedupingInterval: 1000 * 60,
        errorRetryInterval: 1000 * 3,
        errorRetryCount: 3,
      }}
    >
      <GlobalErrorBoundary>
        <I18NProvider>
          {/* 搜索框由 URL 控制，延迟导航会把中间插入文字后的光标移到末尾。 */}
          <BrowserRouter useTransitions={false}>
            <Toaster />
            {children}
            <ManualCopyDialog />
          </BrowserRouter>
        </I18NProvider>
      </GlobalErrorBoundary>
    </SWRConfig>
  )
}
