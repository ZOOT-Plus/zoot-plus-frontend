import path from 'path'
import { fileURLToPath } from 'url'

import react from '@vitejs/plugin-react'

import { defineConfig, loadEnv } from 'vite'

import { generateTranslations } from './scripts/generate-translations.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), generateTranslations()],
    define: {
      __SENTRY_DEBUG__: command !== 'build',
    },
    server: {
      host: '127.0.0.1',
      port: +env.PORT || undefined,
    },
    resolve: {
      tsconfigPaths: true,
      alias: {
        src: path.resolve(__dirname, 'src'),
      },
    },
    build: {
      sourcemap: false,
      // Skip the post-build gzip size report to shave a bit off build time.
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            // 只单独缓存稳定的大依赖，其余按实际路由/弹窗引用拆分，避免拉入未打开的功能。
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/ },
              { name: 'sentry', test: /node_modules[\\/]@sentry[\\/]/ },
            ],
          },
        },
      },
    },
    test: {
      // Reuse workers, not globals: each file gets its own VM and browser state.
      pool: 'vmThreads',
      deps: {
        optimizer: { client: { enabled: true, include: ['lodash-es', 'lucide-react'] } },
      },
      environment: 'happy-dom',
      include: ['**/*.test.ts'],
      setupFiles: ['./tests/setup.ts'],
    },
  }
})
