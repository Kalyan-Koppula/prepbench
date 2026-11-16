import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import { ReviewAllPage } from '../pages/Quiz'

export const Route = createFileRoute('/java/quiz/')({
  head: () => ({ meta: [{ title: 'Review · PrepBench' }] }),
  component: () => (
    <ClientOnly fallback={<Spinner label="Loading cards" />}>
      <ReviewAllPage />
    </ClientOnly>
  ),
})
