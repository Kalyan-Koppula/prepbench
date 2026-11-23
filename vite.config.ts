import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { contentPlugin } from './scripts/content/vite-plugin.ts'

// Pages that need a signed-in user or client-only state are rendered on
// demand; everything else is prerendered to static HTML at build time.
const DYNAMIC_PAGES = ['/admin', '/account', '/mock/session', '/auth']

// Item links carry list context in the query (?from=list:js), which the
// crawler skips, so every item page is seeded explicitly from the manifest
// the last content build wrote. (A fresh checkout's first build falls back to
// crawling; those pages still render on demand in the Worker.)
function itemPages(): { path: string }[] {
  const file = new URL('./src/generated/manifest.json', import.meta.url)
  if (!existsSync(file)) return []
  type M = {
    problems: { slug: string }[]
    articles: { slug: string }[]
    quizDecks: { id: string }[]
    exercises: { id: string }[]
    ui: { id: string }[]
    plans: { id: string }[]
    frontend: Record<'jsQuestions' | 'outputQuestions' | 'hooks' | 'typeChallenges', { slug: string }[]>
  }
  const m = JSON.parse(readFileSync(file, 'utf8')) as M
  return [
    ...m.problems.map((p) => `/problems/${p.slug}`),
    ...m.articles.map((a) => `/read/${a.slug}`),
    ...m.quizDecks.map((d) => `/quiz/${d.id}`),
    ...m.exercises.map((e) => `/java/exercises/${e.id}`),
    ...(m.ui ?? []).map((q) => `/frontend/questions/${q.id}`),
    ...(m.plans ?? []).map((p) => `/plans/${p.id}`),
    ...m.frontend.jsQuestions.map((q) => `/frontend/js/${q.slug}`),
    ...m.frontend.outputQuestions.map((q) => `/frontend/output/${q.slug}`),
    ...m.frontend.hooks.map((q) => `/frontend/hooks/${q.slug}`),
    ...m.frontend.typeChallenges.map((q) => `/frontend/types/${q.slug}`),
  ].map((path) => ({ path }))
}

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
        pages: command === 'build' ? itemPages() : [],
        prerender: {
          enabled: true,
          crawlLinks: true,
          autoSubfolderIndex: false,
          concurrency: 8,
          headers: { 'x-prerender-token': prerenderToken },
          filter: ({ path }) => {
            const bare = path.split('#')[0]
            return !path.includes('?') && !DYNAMIC_PAGES.some((p) => bare === p || bare.startsWith(p + '/'))
          },
        },
      }),
      react(),
      tailwindcss(),
    ],
    worker: { format: 'es' },
  }
})
