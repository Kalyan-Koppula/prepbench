import { ClientOnly, createFileRoute, redirect } from '@tanstack/react-router'
import { Spinner } from '../components/ui'
import { requireOnline } from '../lib/offline'
import ContentEditor from '../pages/ContentEditor'
import { isAdmin } from '../server/auth'
import { getMe } from '../server/fns'

export const Route = createFileRoute('/admin_/content')({
  validateSearch: (s: Record<string, unknown>) => ({ item: typeof s.item === 'string' && s.item ? s.item : undefined }),
  beforeLoad: async () => {
    if (!requireOnline('The content editor')) throw redirect({ to: '/' })
    const user = await getMe()
    if (!user) throw redirect({ to: '/login', search: { next: '/admin/content', error: undefined } })
    if (!isAdmin(user)) throw redirect({ to: '/' })
  },
  head: () => ({ meta: [{ title: 'Content · PrepBench' }] }),
  component: ContentPage,
})

function ContentPage() {
  const { item } = Route.useSearch()
  return (
    <ClientOnly fallback={<Spinner label="Loading editor" />}>
      <ContentEditor item={item} />
    </ClientOnly>
  )
}
