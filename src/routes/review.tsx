import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import Review from '../pages/Review'
import { requireSignIn } from '../lib/guards'
import { privateMeta } from '../lib/seo'

export const Route = createFileRoute('/review')({
  beforeLoad: () => requireSignIn('/review'),
  head: () => ({ meta: privateMeta('Review') }),
  // Due dates live in the browser, so the queue renders after hydration.
  component: () => (
    <ClientOnly fallback={<Spinner label="Loading your review queue" />}>
      <Review />
    </ClientOnly>
  ),
})
