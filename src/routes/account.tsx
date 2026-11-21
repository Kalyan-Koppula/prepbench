import { createFileRoute, redirect } from '@tanstack/react-router'
import { isNetworkError, isOnline } from '../lib/network'
import Account from '../pages/Account'
import { getMe } from '../server/fns'

export const Route = createFileRoute('/account')({
  beforeLoad: async () => {
    // Offline the page still opens (export, import, last stats) with its
    // server-backed controls disabled.
    if (!isOnline()) return
    const user = await getMe().catch((err) => {
      if (isNetworkError(err)) return undefined
      throw err
    })
    if (user === null) throw redirect({ to: '/login', search: { next: '/account' } })
  },
  head: () => ({ meta: [{ title: 'Account · PrepBench' }] }),
  component: Account,
})
