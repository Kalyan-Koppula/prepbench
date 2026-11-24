import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import MyNotes from '../pages/MyNotes'
import { requireSignIn } from '../lib/guards'
import { privateMeta } from '../lib/seo'

// Notes live in the browser and the user's GitHub repo, so this renders on the client.
export const Route = createFileRoute('/notes')({
  validateSearch: (s: Record<string, unknown>) => ({ n: typeof s.n === 'string' && s.n ? s.n : undefined }),
  beforeLoad: () => requireSignIn('/notes'),
  head: () => ({ meta: privateMeta('Notes') }),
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
