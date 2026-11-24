import { createFileRoute } from '@tanstack/react-router'
import Login from '../pages/Login'
import { privateMeta } from '../lib/seo'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s.next === 'string' && s.next.startsWith('/') && !s.next.startsWith('//') ? s.next : undefined,
    error: typeof s.error === 'string' ? s.error : undefined,
  }),
  head: () => ({ meta: privateMeta('Sign in') }),
  component: Login,
})
