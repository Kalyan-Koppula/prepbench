import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadPatternSheet, patternsById } from '../lib/content'
import PatternPage from '../pages/PatternPage'

export const Route = createFileRoute('/problems/patterns/$id')({
  loader: async ({ params }) => {
    const html = await loadPatternSheet(params.id)
    if (html === null) throw notFound()
    return { id: params.id, html }
  },
  head: ({ params }) => ({ meta: [{ title: `${patternsById.get(params.id)?.title ?? 'Pattern'} · PrepBench` }] }),
  component: () => {
    const { id, html } = Route.useLoaderData()
    return <PatternPage id={id} html={html} />
  },
})
