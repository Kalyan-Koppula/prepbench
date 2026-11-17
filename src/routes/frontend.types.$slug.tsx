import { createFileRoute, notFound } from '@tanstack/react-router'
import TypeWorkspace from '../fe/TypeWorkspace'
import { loadTypeChallenge } from '../lib/content'

export const Route = createFileRoute('/frontend/types/$slug')({
  loader: async ({ params }) => {
    const q = await loadTypeChallenge(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Type challenge'} · PrepBench` }] }),
  component: function TypePage() {
    const q = Route.useLoaderData()
    return <TypeWorkspace key={q.slug} q={q} />
  },
})
