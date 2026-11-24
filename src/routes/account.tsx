import { createFileRoute } from '@tanstack/react-router'
import Account from '../pages/Account'
import { requireSignIn } from '../lib/guards'
import { privateMeta } from '../lib/seo'

// The Worker gate (and requireSignIn, for in-app navigation) requires a
// session; the page reads who it is from the profile cookie, so opening it
// costs no server call.
export const Route = createFileRoute('/account')({
  beforeLoad: () => requireSignIn('/account'),
  head: () => ({ meta: privateMeta('Account') }),
  component: Account,
})
