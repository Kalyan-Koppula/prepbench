import { createFileRoute } from '@tanstack/react-router'
import Primitives from '../pages/Primitives'

export const Route = createFileRoute('/frontend/primitives')({
  head: () => ({ meta: [{ title: 'Primitives · PrepBench' }] }),
  component: Primitives,
})
