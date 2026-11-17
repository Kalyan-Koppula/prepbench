import { createFileRoute, notFound } from '@tanstack/react-router'
import JsWorkspace from '../fe/JsWorkspace'
import { loadJsQuestion } from '../lib/content'

export const Route = createFileRoute('/frontend/js/$slug')({
  loader: async ({ params }) => {
    const q = await loadJsQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'JS question'} · PrepBench` }] }),
  component: function JsPage() {
    const q = Route.useLoaderData()
    return <JsWorkspace key={q.slug} q={q} />
  },
})
