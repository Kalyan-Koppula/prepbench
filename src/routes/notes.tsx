import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import MyNotes from '../pages/MyNotes'

// Notes live in the browser and the user's GitHub repo, so this renders on the client.
export const Route = createFileRoute('/notes')({
  validateSearch: (s: Record<string, unknown>) => ({ n: typeof s.n === 'string' && s.n ? s.n : undefined }),
  head: () => ({ meta: [{ title: 'Notes · PrepBench' }] }),
  component: NotesPage,
})

function NotesPage() {
  const { n } = Route.useSearch()
  return (
    <ClientOnly fallback={<Spinner label="Loading notes" />}>
      <MyNotes selected={n} />
    </ClientOnly>
  )
}
