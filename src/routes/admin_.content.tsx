import { ClientOnly, createFileRoute, redirect } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { Spinner } from '../components/ui'
import { requireOnline } from '../lib/offline'
import { privateMeta } from '../lib/seo'
import { isAdmin } from '../server/auth'
import { getMe } from '../server/fns'

// Browser only (inside ClientOnly); the SSR branch keeps the editor's TipTap
// and Monaco code out of the Worker bundle.
const ContentEditor = lazy(() => (import.meta.env.SSR ? new Promise<never>(() => {}) : import('../pages/ContentEditor')))

export const Route = createFileRoute('/admin_/content')({
  validateSearch: (s: Record<string, unknown>) => ({ item: typeof s.item === 'string' && s.item ? s.item : undefined }),
  beforeLoad: async () => {
    if (!requireOnline('The content editor')) throw redirect({ to: '/' })
    const user = await getMe()
    if (!user) throw redirect({ to: '/login', search: { next: '/admin/content', error: undefined } })
    if (!isAdmin(user)) throw redirect({ to: '/' })
  },
  head: () => ({ meta: privateMeta('Content') }),
  component: ContentPage,
})

function ContentPage() {
  const { item } = Route.useSearch()
  return (
    <ClientOnly fallback={<Spinner label="Loading editor" />}>
      <Suspense fallback={<Spinner label="Loading editor" />}>
        <ContentEditor item={item} />
      </Suspense>
    </ClientOnly>
  )
}
