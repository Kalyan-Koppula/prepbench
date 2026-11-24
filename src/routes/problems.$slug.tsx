import { ItemNavBar } from '../items/ItemNav'
import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import Workspace from '../dsa/Workspace'
import { LockedPreview } from '../items/LockedPreview'
import { loadProblem } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/problems/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const problem = await loadProblem(params.slug)
    if (!problem) throw notFound()
    return problem
  },
  head: ({ loaderData: p }) => ({ meta: pageMeta(p?.title ?? 'Problem', p && (isLocked(p) ? p.introHtml : p.statementHtml)) }),
  component: function ProblemPage() {
    const problem = Route.useLoaderData()
    const banner = <ItemNavBar itemKey={`dsa:${problem.slug}`} />
    if (isLocked(problem)) return <LockedPreview itemKey={`dsa:${problem.slug}`} title={problem.title} difficulty={problem.difficulty} tags={problem.tags} introHtml={problem.introHtml} banner={banner} />
    return <Workspace key={problem.slug} problem={problem} banner={banner} />
  },
})
