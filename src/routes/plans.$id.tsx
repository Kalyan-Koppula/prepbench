import { createFileRoute, notFound } from '@tanstack/react-router'
import { plansById } from '../items/plans'
import PlanPage from '../pages/PlanPage'

export const Route = createFileRoute('/plans/$id')({
  loader: ({ params }) => {
    const plan = plansById.get(params.id)
    if (!plan) throw notFound()
    return plan
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Plan'} · PrepBench` }] }),
  component: () => <PlanPage plan={Route.useLoaderData()} />,
})
