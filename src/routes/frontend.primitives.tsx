import { createFileRoute } from '@tanstack/react-router'
import { loadPrimitives } from '../lib/content'
import { pageMeta } from '../lib/seo'
import Primitives from '../pages/Primitives'

export const Route = createFileRoute('/frontend/primitives')({
  loader: () => loadPrimitives(),
  head: () => ({ meta: pageMeta('Primitives', '<p>State, effects, events, lists and the other building blocks of UI rounds, side by side in React and plain JavaScript.</p>') }),
  component: function PrimitivesRoute() {
    return <Primitives items={Route.useLoaderData()} />
  },
})
