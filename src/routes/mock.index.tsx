import { createFileRoute } from '@tanstack/react-router'
import { MockSetup } from '../pages/Mock'

export const Route = createFileRoute('/mock/')({
  head: () => ({ meta: [{ title: 'Mock interview · PrepBench' }] }),
  component: MockSetup,
})
