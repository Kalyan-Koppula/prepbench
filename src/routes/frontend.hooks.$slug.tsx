import { ItemNavBar } from '../items/ItemNav'
import { validateNavSearch } from '../items/nav'
import { ClientOnly, createFileRoute, notFound } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import HookWorkspace from '../fe/HookWorkspace'
import { loadHookQuestion } from '../lib/content'

export const Route = createFileRoute('/frontend/hooks/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadHookQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Hook'} · PrepBench` }] }),
  component: function HookPage() {
    const q = Route.useLoaderData()
    // Sandpack needs the browser; the statement is still in the prerendered HTML via the fallback.
    return (
      <ClientOnly fallback={<Spinner label="Loading the React sandbox" />}>
        <HookWorkspace key={q.slug} q={q} banner={<ItemNavBar itemKey={`hook:${q.slug}`} />} />
      </ClientOnly>
    )
  },
})
