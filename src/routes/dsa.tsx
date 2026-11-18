import { createFileRoute } from '@tanstack/react-router'
import DsaHub from '../pages/DsaHub'

export const Route = createFileRoute('/dsa')({
  head: () => ({ meta: [{ title: 'DSA · PrepBench' }] }),
  component: DsaHub,
})
