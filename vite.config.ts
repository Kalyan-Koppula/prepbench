import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { contentPlugin, generateContentOnce } from './scripts/content/vite-plugin.ts'

// Everything is prerendered to static HTML at build time except the admin
// pages, which load server data for admins only and render on demand, and the
// sign-in routes (/auth/…), which are Worker routes the crawler finds as links.
const DYNAMIC_PAGES = ['/admin', '/auth']

// Item links carry list context in the query (?from=list:js), which the
// crawler skips, so every item page is seeded explicitly from the manifest
// (generated before this list is read; see generateContentOnce).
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

// Locked items are prerendered twice: in full at their own path (served to
// accounts with full access) and as the public preview under /_preview/
// (served to everyone else). The trailing slash only keeps the crawler from
// treating the two as one page; the request is the same.
function previewPages(token: string) {
  const file = new URL('./src/generated/locked-pages.json', import.meta.url)
  if (!existsSync(file)) return []
  const paths = JSON.parse(readFileSync(file, 'utf8')) as string[]
  return paths.map((path) => ({
    path: `${path}/`,
    prerender: { outputPath: `/_preview${path}`, headers: { 'x-prerender-token': token, 'x-prerender-access': 'preview' } },
  }))
}

export default defineConfig(async ({ command }) => {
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
  if (command === 'build') await generateContentOnce(process.cwd())
  const pages =
    command === 'build'
      ? [
          ...itemPages(),
          ...previewPages(prerenderToken),
          // The page the Worker answers unknown paths with (status 404): the
          // router's own not-found render of a path no route matches, so it
          // hydrates the same at any unknown URL.
          { path: '/__not-found', prerender: { outputPath: '/_404', headers: { 'x-prerender-token': prerenderToken, 'x-prerender-404': 'ok' } } },
        ]
      : []

  return {
    plugins: [
      contentPlugin(),
      cloudflare({ viteEnvironment: { name: 'ssr' } }),
      tanstackStart({
        pages,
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
    worker: { format: 'es' as const },
  }
})
