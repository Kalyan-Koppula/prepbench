import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import Review from '../pages/Review'

export const Route = createFileRoute('/review')({
  head: () => ({ meta: [{ title: 'Review · PrepBench' }] }),
  // Due dates live in the browser, so the queue renders after hydration.
  component: () => (
    <ClientOnly fallback={<Spinner label="Loading your review queue" />}>
      <Review />
    </ClientOnly>
  ),
})
