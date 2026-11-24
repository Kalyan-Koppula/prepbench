import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import { MockSessionPage } from '../pages/Mock'
import { requireSignIn } from '../lib/guards'
import { privateMeta } from '../lib/seo'

// Session state lives in the browser, so this page is never prerendered.
export const Route = createFileRoute('/mock/session')({
  beforeLoad: () => requireSignIn('/mock/session'),
  head: () => ({ meta: privateMeta('Mock interview') }),
  component: () => (
    <ClientOnly fallback={<Spinner label="Loading" />}>
      <MockSessionPage />
    </ClientOnly>
  ),
})
