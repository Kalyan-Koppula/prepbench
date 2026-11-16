import { createFileRoute, redirect } from '@tanstack/react-router'
import Account from '../pages/Account'
import { getMe } from '../server/fns'

export const Route = createFileRoute('/account')({
  beforeLoad: async () => {
    const user = await getMe()
    if (!user) throw redirect({ to: '/login', search: { next: '/account' } })
    return { user }
  },
  head: () => ({ meta: [{ title: 'Account · PrepBench' }] }),
  component: Account,
})
