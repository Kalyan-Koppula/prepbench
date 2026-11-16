import { createFileRoute } from '@tanstack/react-router'
import JavaHub from '../pages/JavaHub'

export const Route = createFileRoute('/java/')({
  head: () => ({ meta: [{ title: 'Java · PrepBench' }] }),
  component: JavaHub,
})
