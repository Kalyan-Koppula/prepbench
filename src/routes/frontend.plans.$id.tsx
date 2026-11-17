import { createFileRoute, notFound } from '@tanstack/react-router'
import PlanPage from '../fe/PlanPage'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/frontend/plans/$id')({
  loader: ({ params }) => {
    const plan = manifest.frontend.plans.find((p) => p.id === params.id)
    if (!plan) throw notFound()
    return plan
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Plan'} · PrepBench` }] }),
  component: () => <PlanPage plan={Route.useLoaderData()} />,
})
