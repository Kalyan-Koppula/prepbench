import { createFileRoute } from '@tanstack/react-router'
import FrontendHub from '../pages/FrontendHub'

export const Route = createFileRoute('/frontend/')({
  head: () => ({ meta: [{ title: 'Frontend · PrepBench' }] }),
  component: FrontendHub,
})
