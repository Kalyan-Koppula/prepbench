import { ItemNavBar } from '../items/ItemNav'
import { validateNavSearch } from '../items/nav'
import { ClientOnly, createFileRoute, notFound } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import HookWorkspace from '../fe/HookWorkspace'
import { LockedPreview } from '../items/LockedPreview'
import { loadHookQuestion } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/frontend/hooks/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadHookQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'Hook', q && (isLocked(q) ? q.introHtml : q.statementHtml)) }),
  component: function HookPage() {
    const q = Route.useLoaderData()
    const banner = <ItemNavBar itemKey={`hook:${q.slug}`} />
    if (isLocked(q)) return <LockedPreview itemKey={`hook:${q.slug}`} title={q.title} difficulty={q.difficulty} tags={q.tags} introHtml={q.introHtml} banner={banner} />
    // Sandpack needs the browser; the statement is still in the prerendered HTML via the fallback.
    return (
      <ClientOnly fallback={<Spinner label="Loading the React sandbox" />}>
        <HookWorkspace key={q.slug} q={q} banner={banner} />
      </ClientOnly>
    )
  },
})
