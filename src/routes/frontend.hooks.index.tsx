import { createFileRoute } from '@tanstack/react-router'
import { FeList } from '../fe/FeList'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/frontend/hooks/')({
  head: () => ({ meta: [{ title: 'React hooks · PrepBench' }] }),
  component: () => (
    <FeList kind="hook" title="React hooks" intro="Implement custom hooks in an in-browser React sandbox; Testing Library tests check timing, cleanup and stale closures." rows={manifest.frontend.hooks} />
  ),
})
