import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { randomUUID } from 'node:crypto'
import { defineConfig } from 'vite'
import { contentPlugin } from './scripts/content/vite-plugin.ts'

// Pages that need a signed-in user or client-only state are rendered on
// demand; everything else is prerendered to static HTML at build time.
const DYNAMIC_PAGES = ['/admin', '/account', '/mock/session']

export default defineConfig(({ command }) => {
  // The build-time prerenderer has to get past the auth gate in src/server.ts.
  // It sends this one-off token, which the local Worker sees as a var; the
  // deployed Worker never has it.
  // Vite evaluates this config once per environment, so the token lives on
  // process.env to stay the same across evaluations.
  if (command === 'build') {
    process.env.PRERENDER_TOKEN ??= randomUUID()
    process.env.CLOUDFLARE_INCLUDE_PROCESS_ENV = 'true'
  }
  const prerenderToken = process.env.PRERENDER_TOKEN ?? ''

  return {
    plugins: [
      contentPlugin(),
      cloudflare({ viteEnvironment: { name: 'ssr' } }),
      tanstackStart({
        prerender: {
          enabled: true,
          crawlLinks: true,
          autoSubfolderIndex: false,
          concurrency: 8,
          headers: { 'x-prerender-token': prerenderToken },
          filter: ({ path }) => !path.includes('?') && !DYNAMIC_PAGES.some((p) => path === p || path.startsWith(p + '/')),
        },
      }),
      react(),
      tailwindcss(),
    ],
    worker: { format: 'es' },
  }
})
