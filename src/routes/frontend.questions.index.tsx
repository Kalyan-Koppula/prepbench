import { createFileRoute } from '@tanstack/react-router'
import Questions from '../pages/Questions'

export const Route = createFileRoute('/frontend/questions/')({
  head: () => ({ meta: [{ title: 'Machine coding · PrepBench' }] }),
  component: Questions,
})
