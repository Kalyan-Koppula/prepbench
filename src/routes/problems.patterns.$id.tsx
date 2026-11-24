import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadPatternSheet, patternsById } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'
import PatternPage from '../pages/PatternPage'

export const Route = createFileRoute('/problems/patterns/$id')({
  loader: async ({ params }) => {
    const sheet = await loadPatternSheet(params.id)
    if (sheet === null) throw notFound()
    return sheet
  },
  head: ({ params }) => {
    const p = patternsById.get(params.id)
    return { meta: pageMeta(`${p?.title ?? 'Pattern'} pattern`, p && `<p>${p.summary}</p>`) }
  },
  component: function PatternRoute() {
    const sheet = Route.useLoaderData()
    return isLocked(sheet) ? <PatternPage id={sheet.id} html={sheet.introHtml} locked /> : <PatternPage id={sheet.id} html={sheet.html} />
  },
})
