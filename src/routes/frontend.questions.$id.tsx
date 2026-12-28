import { validateNavSearch } from '../items/nav'
import { ClientOnly, createFileRoute, notFound } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import UiWorkspace from '../fe/UiWorkspace'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { loadUiQuestion } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'

export const Route = createFileRoute('/frontend/questions/$id')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const question = await loadUiQuestion(params.id)
    if (!question) throw notFound()
    return question
  },
  head: ({ loaderData: q }) => ({ meta: pageMeta(q?.title ?? 'Question', q && (isLocked(q) ? q.introHtml : q.statementHtml)) }),
  component: function UiQuestionPage() {
    const q = Route.useLoaderData()
    const banner = <ItemNavBar itemKey={`ui:${q.id}`} />
    if (isLocked(q)) return <LockedPreview itemKey={`ui:${q.id}`} title={q.title} difficulty={q.difficulty} tags={[q.category]} introHtml={q.introHtml} banner={banner} />
    // Sandpack and the editor need the browser; the prerendered HTML carries the statement through the fallback.
    return (
      <ClientOnly fallback={<Spinner label="Loading the workspace" />}>
        <UiWorkspace key={q.id} q={q} banner={banner} />
      </ClientOnly>
    )
  },
})
