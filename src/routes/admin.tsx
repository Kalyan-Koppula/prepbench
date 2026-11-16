import { createFileRoute, redirect } from '@tanstack/react-router'
import Admin from '../pages/Admin'
import { getMe, listUsers } from '../server/fns'

export const Route = createFileRoute('/admin')({
  beforeLoad: async () => {
    const user = await getMe()
    if (!user) throw redirect({ to: '/login', search: { next: '/admin' } })
    if (user.role !== 'admin') throw redirect({ to: '/' })
    return { user }
  },
  loader: () => listUsers(),
  head: () => ({ meta: [{ title: 'Users · PrepBench' }] }),
  component: () => <Admin users={Route.useLoaderData()} />,
})
