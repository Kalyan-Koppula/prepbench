import { createFileRoute, notFound } from '@tanstack/react-router'
import { validateNavSearch } from '../items/nav'
import { manifest } from '../lib/content'
import JavaExercise from '../pages/JavaExercise'

export const Route = createFileRoute('/java/exercises/$id')({
  validateSearch: validateNavSearch,
  loader: ({ params }) => {
    const e = manifest.exercises.find((x) => x.id === params.id)
    if (!e) throw notFound()
    return e
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Exercise'} · PrepBench` }] }),
  component: () => <JavaExercise exercise={Route.useLoaderData()} />,
})
