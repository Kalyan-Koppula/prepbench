import { ItemNavBar } from '../items/ItemNav'
import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import JsWorkspace from '../fe/JsWorkspace'
import { LockedPreview } from '../items/LockedPreview'
import { loadJsQuestion } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/frontend/js/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadJsQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'JS question', q && (isLocked(q) ? q.introHtml : q.statementHtml)) }),
  component: function JsPage() {
    const q = Route.useLoaderData()
    const banner = <ItemNavBar itemKey={`js:${q.slug}`} />
    if (isLocked(q)) return <LockedPreview itemKey={`js:${q.slug}`} title={q.title} difficulty={q.difficulty} tags={q.tags} introHtml={q.introHtml} banner={banner} />
    return <JsWorkspace key={q.slug} q={q} banner={banner} />
  },
})
