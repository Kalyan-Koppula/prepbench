// Who is signed in, from the readable pb_me cookie the Worker keeps in step
// with the account (src/server.ts). Display and access hints only: the server
// checks the HttpOnly session cookie for anything that matters.
import { decodeProfile, PROFILE_COOKIE, type SessionUser } from '../server/auth'

export function readProfileCookie(): SessionUser | null {
  if (typeof document === 'undefined') return null
  const raw = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${PROFILE_COOKIE}=`))
  return decodeProfile(raw ? decodeURIComponent(raw.slice(PROFILE_COOKIE.length + 1)) : undefined)
}
