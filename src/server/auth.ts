// Session lookup shared by the Worker gate (src/server.ts) and the server
// functions. The cookie holds a random token; the database stores its hash.
import { sha256Hex } from './password'

export const SESSION_COOKIE = 'pb_session'
export const SESSION_DAYS = 30

export type Role = 'admin' | 'user'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
}

export interface UserRow extends SessionUser {
  disabled: number
  created_at: number
  last_login_at: number | null
}

export function parseCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return undefined
}

export async function userForToken(db: D1Database, token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null
  const id = await sha256Hex(token)
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ? AND u.disabled = 0`,
    )
    .bind(id, Date.now())
    .first<SessionUser>()
  return row ?? null
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  }
}
