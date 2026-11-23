import { createFileRoute } from '@tanstack/react-router'
import Account from '../pages/Account'

// The Worker gate already requires a session; the page reads who it is from
// the profile cookie, so opening it costs no server call.
export const Route = createFileRoute('/account')({
  head: () => ({ meta: [{ title: 'Account · PrepBench' }] }),
  component: Account,
})
