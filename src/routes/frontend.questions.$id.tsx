import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { loadUiQuestion } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'
import QuestionDetail from '../pages/QuestionDetail'

export const Route = createFileRoute('/frontend/questions/$id')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const question = await loadUiQuestion(params.id)
    if (!question) throw notFound()
    return question
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'Question', q && (isLocked(q) ? q.introHtml : `<p>${q.problem}</p>`)) }),
  component: function UiQuestionPage() {
    const q = Route.useLoaderData()
    if (isLocked(q)) return <LockedPreview itemKey={`ui:${q.id}`} title={q.title} difficulty={q.difficulty} tags={[q.category]} introHtml={q.introHtml} banner={<ItemNavBar itemKey={`ui:${q.id}`} />} />
    return <QuestionDetail question={q} />
  },
})
