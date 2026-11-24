import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import OutputQuestionPage from '../fe/OutputQuestion'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { loadOutputQuestion } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/frontend/output/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadOutputQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'Output', q && `<p>What does this snippet log? A ${q.difficulty.toLowerCase()} JavaScript output question about ${q.tags.join(', ')}.</p>`) }),
  component: function OutputPage() {
    const q = Route.useLoaderData()
    if (isLocked(q)) return <LockedPreview itemKey={`output:${q.slug}`} title={q.title} difficulty={q.difficulty} tags={q.tags} banner={<ItemNavBar itemKey={`output:${q.slug}`} />} />
    return <OutputQuestionPage key={q.slug} q={q} />
  },
})
