// In-app navigation never reaches the Worker gate, so personal pages also
// check the profile cookie in the browser. On the server the Worker has
// already checked the session.
import { redirect } from '@tanstack/react-router'
import { readProfileCookie } from './profile'

export function requireSignIn(next: string) {
  if (typeof document === 'undefined') return
  if (!readProfileCookie()) throw redirect({ to: '/login', search: { next, error: undefined } })
}
