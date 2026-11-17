import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import PhoneScreen from '../fe/PhoneScreen'

export const Route = createFileRoute('/frontend/mock')({
  head: () => ({ meta: [{ title: 'Phone screen · PrepBench' }] }),
  component: () => (
    <ClientOnly fallback={<Spinner />}>
      <PhoneScreen />
    </ClientOnly>
  ),
})
