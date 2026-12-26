import path from 'path'
import { fileURLToPath } from 'url'

import react from '@vitejs/plugin-react'

import { defineConfig, loadEnv } from 'vite'

import { blueprintIconPaths } from './scripts/blueprint-icons.ts'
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
      __BLUEPRINT_ICONS__: JSON.stringify(command === 'build' ? blueprintIconPaths() : []),
    },
    // react-draggable reads this flag on every floating map drag, including in the browser.
    optimizeDeps: {
      rolldownOptions: { transform: { define: { 'process.env.DRAGGABLE_DEBUG': 'false' } } },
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
            groups: [
              { name: 'zootplusclient', test: /zoot-plus-client/ },
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router-dom)[\\/]/ },
              {
                name: 'reactplugins',
                test: /node_modules[\\/](react-markdown|react-hook-form)[\\/]/,
              },
              { name: 'blueprint', test: /node_modules[\\/]@blueprintjs[\\/]core[\\/]/ },
              { name: 'blueprintaddon', test: /node_modules[\\/]@blueprintjs[\\/]select[\\/]/ },
              { name: 'sentry', test: /node_modules[\\/]@sentry[\\/]/ },
              { name: 'dnd', test: /node_modules[\\/]@dnd-kit[\\/]/ },
              { name: 'jotai', test: /node_modules[\\/](jotai|jotai-[^\\/]+|immer)[\\/]/ },
              { name: 'remark', test: /node_modules[\\/](remark-gfm|remark-breaks)[\\/]/ },
              { name: 'ajv', test: /node_modules[\\/](ajv|ajv-i18n)[\\/]/ },
              { name: 'linkify', test: /node_modules[\\/](linkify-react|linkifyjs)[\\/]/ },
              {
                name: 'utils',
                test: /node_modules[\\/](lodash-es|clsx|dayjs|fuse.js|mitt|swr|camelcase-keys|snakecase-keys|zod)[\\/]/,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'happy-dom',
      include: ['**/*.test.ts'],
      setupFiles: ['./tests/setup.ts'],
    },
  }
})
