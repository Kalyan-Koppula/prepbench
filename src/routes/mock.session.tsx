import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import { MockSessionPage } from '../pages/Mock'

// Session state lives in the browser, so this page is never prerendered.
export const Route = createFileRoute('/mock/session')({
  head: () => ({ meta: [{ title: 'Mock interview · PrepBench' }] }),
  component: () => (
    <ClientOnly fallback={<Spinner label="Loading" />}>
      <MockSessionPage />
    </ClientOnly>
  ),
})
