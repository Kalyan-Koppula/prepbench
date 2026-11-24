import { ItemNavBar } from '../items/ItemNav'
import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import TypeWorkspace from '../fe/TypeWorkspace'
import { LockedPreview } from '../items/LockedPreview'
import { loadTypeChallenge } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/frontend/types/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadTypeChallenge(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'Type challenge', q && (isLocked(q) ? q.introHtml : q.statementHtml)) }),
  component: function TypePage() {
    const q = Route.useLoaderData()
    const banner = <ItemNavBar itemKey={`type:${q.slug}`} />
    if (isLocked(q)) return <LockedPreview itemKey={`type:${q.slug}`} title={q.title} difficulty={q.difficulty} tags={q.tags} introHtml={q.introHtml} banner={banner} />
    return <TypeWorkspace key={q.slug} q={q} banner={banner} />
  },
})
