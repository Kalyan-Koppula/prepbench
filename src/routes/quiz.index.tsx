import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import { ReviewAllPage, type QuizSection } from '../pages/Quiz'

const SECTIONS = ['frontend', 'java', 'ai']

export const Route = createFileRoute('/quiz/')({
  validateSearch: (s: Record<string, unknown>): { section?: QuizSection } => ({
    section: typeof s.section === 'string' && SECTIONS.includes(s.section) ? (s.section as QuizSection) : undefined,
  }),
  head: () => ({ meta: [{ title: 'Flashcards · PrepBench' }] }),
  component: function QuizIndex() {
    const { section } = Route.useSearch()
    return (
      <ClientOnly fallback={<Spinner label="Loading cards" />}>
        <ReviewAllPage key={section ?? 'all'} section={section} />
      </ClientOnly>
    )
  },
})
