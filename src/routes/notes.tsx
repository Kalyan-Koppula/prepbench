import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import MyNotes from '../pages/MyNotes'

// Notes live in the browser and the user's GitHub repo, so this renders on the client.
export const Route = createFileRoute('/notes')({
  head: () => ({ meta: [{ title: 'My notes · PrepBench' }] }),
  component: NotesPage,
})

function NotesPage() {
  return (
    <ClientOnly fallback={<Spinner label="Loading notes" />}>
      <MyNotes />
    </ClientOnly>
  )
}
