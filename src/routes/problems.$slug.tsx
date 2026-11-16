import { createFileRoute, notFound } from '@tanstack/react-router'
import Workspace from '../dsa/Workspace'
import { loadProblem } from '../lib/content'

export const Route = createFileRoute('/problems/$slug')({
  loader: async ({ params }) => {
    const problem = await loadProblem(params.slug)
    if (!problem) throw notFound()
    return problem
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Problem'} · PrepBench` }] }),
  component: () => {
    const problem = Route.useLoaderData()
    return <Workspace key={problem.slug} problem={problem} />
  },
})
