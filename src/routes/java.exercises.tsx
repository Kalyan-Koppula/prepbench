import { createFileRoute } from '@tanstack/react-router'
import Exercises from '../pages/Exercises'

export const Route = createFileRoute('/java/exercises')({
  head: () => ({ meta: [{ title: 'Java exercises · PrepBench' }] }),
  component: Exercises,
})
