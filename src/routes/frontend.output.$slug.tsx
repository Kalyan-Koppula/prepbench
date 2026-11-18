import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import OutputQuestionPage from '../fe/OutputQuestion'
import { loadOutputQuestion } from '../lib/content'

export const Route = createFileRoute('/frontend/output/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const q = await loadOutputQuestion(params.slug)
    if (!q) throw notFound()
    return q
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Output'} · PrepBench` }] }),
  component: function OutputPage() {
    const q = Route.useLoaderData()
    return <OutputQuestionPage key={q.slug} q={q} />
  },
})
