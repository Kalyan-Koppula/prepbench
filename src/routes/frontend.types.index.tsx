import { createFileRoute } from '@tanstack/react-router'
import { FeList } from '../fe/FeList'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/frontend/types/')({
  head: () => ({ meta: [{ title: 'TypeScript types · PrepBench' }] }),
  component: () => (
    <FeList kind="type" title="TypeScript types" intro="Type-level challenges graded by the TypeScript compiler running in the editor." rows={manifest.frontend.typeChallenges} />
  ),
})
