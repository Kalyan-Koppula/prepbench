import { createFileRoute } from '@tanstack/react-router'
import { ReadIndex } from '../pages/Read'

export const Route = createFileRoute('/read/')({
  head: () => ({ meta: [{ title: 'Read · PrepBench' }] }),
  component: ReadIndex,
})
