import { createFileRoute, notFound } from '@tanstack/react-router'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { validateNavSearch } from '../items/nav'
import { loadExercise } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'
import JavaExercise from '../pages/JavaExercise'

export const Route = createFileRoute('/java/exercises/$id')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const e = await loadExercise(params.id)
    if (!e) throw notFound()
    return e
  },
  head: ({ loaderData: e }) => ({ meta: pageMeta(e?.title ?? 'Exercise', e && (isLocked(e) ? e.introHtml : `<p>${e.goal}</p>`)) }),
  component: function ExercisePage() {
    const e = Route.useLoaderData()
    if (isLocked(e)) return <LockedPreview itemKey={`java:${e.id}`} title={e.title} introHtml={e.introHtml} banner={<ItemNavBar itemKey={`java:${e.id}`} />} />
    return <JavaExercise exercise={e} />
  },
})
