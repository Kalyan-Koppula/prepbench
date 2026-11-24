// Session lookup shared by the Worker gate (src/server.ts) and the server
// functions. The cookie holds a random token; the database stores its hash.
import { sha256Hex } from './tokens'

export const SESSION_COOKIE = 'pb_session'
// Readable by the page: who is signed in, so the client never has to ask the
// server. Display only; every server check uses the session cookie.
export const PROFILE_COOKIE = 'pb_me'
export const SESSION_DAYS = 30

// 'superadmin' is never stored: it's whoever SUPER_ADMIN_GITHUB_ID names.
export type Role = 'superadmin' | 'admin' | 'user'
export type StoredRole = 'admin' | 'user'
export type Status = 'pending' | 'active' | 'blocked'

export interface SessionUser {
  id: string
  login: string
  name: string
  avatarUrl: string | null
  role: Role
  status: Status
}

interface Row {
  id: string
  github_id: number | null
  login: string | null
  name: string
  avatar_url: string | null
  role: StoredRole
  status: Status
}

export function toSessionUser(row: Row, superAdminId: string | undefined): SessionUser {
  const isSuper = !!superAdminId && row.github_id !== null && String(row.github_id) === superAdminId.trim()
  return {
    id: row.id,
    login: row.login ?? '',
    name: row.name,
    avatarUrl: row.avatar_url,
    role: isSuper ? 'superadmin' : row.role,
    status: isSuper ? 'active' : row.status,
  }
}

export const isAdmin = (u: Pick<SessionUser, 'role'> | null | undefined) => u?.role === 'admin' || u?.role === 'superadmin'

// Who can open everything beyond the free sample. Today: any approved account
// (the super admin is always active). A paid tier would be decided here.
export const hasFullAccess = (u: Pick<SessionUser, 'status'> | null | undefined) => u?.status === 'active'

// Set by the Worker on every request it hands to TanStack Start (never taken
// from the client): 'full' or 'preview'. Server-side loaders read it.
export const ACCESS_HEADER = 'x-pb-access'

export function parseCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return undefined
}

// Blocked users have no session at all; pending ones do, with no stored data.
export async function userForToken(db: D1Database, token: string | undefined, superAdminId: string | undefined): Promise<SessionUser | null> {
  if (!token) return null
  const id = await sha256Hex(token)
  const row = await db
    .prepare(
      `SELECT u.id, u.github_id, u.login, u.name, u.avatar_url, u.role, u.status FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .bind(id, Date.now())
    .first<Row>()
  if (!row) return null
  const user = toSessionUser(row, superAdminId)
  return user.status === 'blocked' ? null : user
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

// ---------- Profile cookie ----------

function toBase64Url(s: string) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function fromBase64Url(s: string) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)))
}

export function encodeProfile(u: SessionUser): string {
  return toBase64Url(JSON.stringify(u))
}

export function decodeProfile(value: string | undefined): SessionUser | null {
  if (!value) return null
  try {
    const u = JSON.parse(fromBase64Url(value)) as SessionUser
    return u && typeof u.id === 'string' && typeof u.role === 'string' && typeof u.status === 'string' ? u : null
  } catch {
    return null
  }
}

export function profileCookieHeader(u: SessionUser | null): string {
  if (!u) return `${PROFILE_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax`
  return `${PROFILE_COOKIE}=${encodeProfile(u)}; Path=/; Max-Age=${SESSION_DAYS * 86_400}; Secure; SameSite=Lax`
}

export function sessionCookieHeader(token: string | null): string {
  if (!token) return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86_400}; HttpOnly; Secure; SameSite=Lax`
}
