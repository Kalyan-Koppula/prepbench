// Server functions: the only way the browser talks to D1. Every function that
// touches user data runs behind `authed` or `adminOnly`.
import { createMiddleware, createServerFn } from '@tanstack/react-start'
import { deleteCookie, getCookie, getRequestHeader, setCookie } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { SESSION_COOKIE, SESSION_DAYS, sessionCookieOptions, userForToken, type Role, type SessionUser, type UserRow } from './auth'
import { hashPassword, randomToken, sha256Hex, validatePassword, verifyPassword } from './password'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PROGRESS_KINDS = new Set(['dsa', 'question', 'primitive', 'checklist', 'mock', 'quiz', 'exercise', 'fe', 'review', 'notes'])
const MAX_ROW_BYTES = 200_000

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const authed = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const user = await userForToken(env.DB, getCookie(SESSION_COOKIE))
  if (!user) throw new HttpError(401, 'Sign in required')
  return next({ context: { user } })
})

const adminOnly = createMiddleware({ type: 'function' })
  .middleware([authed])
  .server(async ({ next, context }) => {
    if (context.user.role !== 'admin') throw new HttpError(403, 'Admins only')
    return next()
  })

async function createSession(userId: string) {
  const token = randomToken()
  const now = Date.now()
  await env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now, now + SESSION_DAYS * 86_400_000, (getRequestHeader('user-agent') ?? '').slice(0, 200))
    .run()
  setCookie(SESSION_COOKIE, token, sessionCookieOptions())
}

// ---------- Auth ----------

export const getMe = createServerFn({ method: 'GET' }).handler(async (): Promise<SessionUser | null> => {
  return userForToken(env.DB, getCookie(SESSION_COOKIE))
})

export const login = createServerFn({ method: 'POST' })
  .validator((d: { email: string; password: string }) => ({ email: String(d.email).trim(), password: String(d.password) }))
  .handler(async ({ data }): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> => {
    const row = await env.DB.prepare('SELECT id, email, name, role, disabled, password_hash FROM users WHERE email = ?')
      .bind(data.email)
      .first<UserRow & { password_hash: string }>()
    // Always run the hash so a missing account takes as long as a wrong password.
    const ok = await verifyPassword(data.password, row?.password_hash ?? 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=')
    if (!row || !ok) return { ok: false, error: 'Wrong email or password.' }
    if (row.disabled) return { ok: false, error: 'This account is disabled.' }
    await createSession(row.id)
    await env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(Date.now(), row.id).run()
    return { ok: true, user: { id: row.id, email: row.email, name: row.name, role: row.role } }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  const token = getCookie(SESSION_COOKIE)
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256Hex(token)).run()
  deleteCookie(SESSION_COOKIE, { path: '/' })
  return { ok: true }
})

export const changePassword = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { current: string; next: string }) => ({ current: String(d.current), next: String(d.next) }))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(context.user.id).first<{ password_hash: string }>()
    if (!row || !(await verifyPassword(data.current, row.password_hash))) return { ok: false, error: 'Current password is wrong.' }
    const problem = validatePassword(data.next)
    if (problem) return { ok: false, error: problem }
    await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(data.next), context.user.id).run()
    // Sign out every other device.
    const token = getCookie(SESSION_COOKIE)!
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(context.user.id, await sha256Hex(token)).run()
    return { ok: true }
  })

// ---------- Progress ----------

// Anything JSON can carry; the stores decide the shape per kind.
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export interface ProgressRow {
  kind: string
  key: string
  data: Json
  updated_at: number
}

export const pullProgress = createServerFn({ method: 'GET' })
  .middleware([authed])
  .handler(async ({ context }): Promise<ProgressRow[]> => {
    const { results } = await env.DB.prepare('SELECT kind, key, data, updated_at FROM progress WHERE user_id = ?')
      .bind(context.user.id)
      .all<{ kind: string; key: string; data: string; updated_at: number }>()
    return results.map((r) => ({ ...r, data: JSON.parse(r.data) as Json }))
  })

export const pushProgress = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { rows: ProgressRow[] }) => {
    if (!Array.isArray(d.rows) || d.rows.length > 500) throw new HttpError(400, 'Bad request')
    return {
      rows: d.rows.map((r) => {
        if (!PROGRESS_KINDS.has(r.kind) || typeof r.key !== 'string' || r.key.length > 200) throw new HttpError(400, 'Bad progress row')
        const data = JSON.stringify(r.data ?? null)
        if (data.length > MAX_ROW_BYTES) throw new HttpError(413, `Progress for ${r.key} is too large`)
        return { kind: r.kind, key: r.key, data, updated_at: Number(r.updated_at) || Date.now() }
      }),
    }
  })
  .handler(async ({ data, context }) => {
    if (!data.rows.length) return { ok: true }
    const stmt = env.DB.prepare(
      `INSERT INTO progress (user_id, kind, key, data, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, kind, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
       WHERE excluded.updated_at >= progress.updated_at`,
    )
    await env.DB.batch(data.rows.map((r) => stmt.bind(context.user.id, r.kind, r.key, r.data, r.updated_at)))
    return { ok: true }
  })

export const deleteProgress = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { kind: string; key: string }) => d)
  .handler(async ({ data, context }) => {
    await env.DB.prepare('DELETE FROM progress WHERE user_id = ? AND kind = ? AND key = ?').bind(context.user.id, data.kind, data.key).run()
    return { ok: true }
  })

// ---------- Admin ----------

export interface AdminUser {
  id: string
  email: string
  name: string
  role: Role
  disabled: boolean
  created_at: number
  last_login_at: number | null
  solved: number
}

export const listUsers = createServerFn({ method: 'GET' })
  .middleware([adminOnly])
  .handler(async (): Promise<AdminUser[]> => {
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.role, u.disabled, u.created_at, u.last_login_at,
              (SELECT COUNT(*) FROM progress p WHERE p.user_id = u.id AND p.kind = 'dsa' AND p.data LIKE '%"status":"solved"%') AS solved
       FROM users u ORDER BY u.created_at`,
    ).all<Omit<AdminUser, 'disabled'> & { disabled: number }>()
    return results.map((r) => ({ ...r, disabled: !!r.disabled }))
  })

export const createUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { email: string; name: string; password: string; role: Role }) => ({
    email: String(d.email).trim(),
    name: String(d.name).trim(),
    password: String(d.password),
    role: d.role === 'admin' ? 'admin' : ('user' as Role),
  }))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    if (!EMAIL_RE.test(data.email)) return { ok: false, error: 'Enter a valid email address.' }
    if (!data.name) return { ok: false, error: 'Enter a name.' }
    const problem = validatePassword(data.password)
    if (problem) return { ok: false, error: problem }
    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(data.email).first()
    if (exists) return { ok: false, error: 'That email already has an account.' }
    await env.DB.prepare('INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), data.email, data.name, await hashPassword(data.password), data.role, Date.now())
      .run()
    return { ok: true }
  })

export const updateUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { id: string; name?: string; role?: Role; disabled?: boolean; password?: string }) => d)
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const target = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?').bind(data.id).first<{ id: string; role: Role }>()
    if (!target) return { ok: false, error: 'No such user.' }
    const self = target.id === context.user.id
    if (self && (data.disabled || (data.role && data.role !== 'admin'))) return { ok: false, error: "You can't disable or demote your own account." }
    if (target.role === 'admin' && (data.disabled || data.role === 'user')) {
      const { count } = (await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND disabled = 0").first<{ count: number }>())!
      if (count <= 1) return { ok: false, error: 'Keep at least one active admin.' }
    }
    const sets: string[] = []
    const values: unknown[] = []
    if (data.name !== undefined) {
      if (!data.name.trim()) return { ok: false, error: 'Enter a name.' }
      sets.push('name = ?')
      values.push(data.name.trim())
    }
    if (data.role !== undefined) {
      sets.push('role = ?')
      values.push(data.role === 'admin' ? 'admin' : 'user')
    }
    if (data.disabled !== undefined) {
      sets.push('disabled = ?')
      values.push(data.disabled ? 1 : 0)
    }
    if (data.password !== undefined) {
      const problem = validatePassword(data.password)
      if (problem) return { ok: false, error: problem }
      sets.push('password_hash = ?')
      values.push(await hashPassword(data.password))
    }
    if (!sets.length) return { ok: true }
    await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...values, data.id).run()
    if (data.disabled || data.password !== undefined) {
      await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(data.id).run()
    }
    return { ok: true }
  })

export const deleteUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { id: string }) => d)
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    if (data.id === context.user.id) return { ok: false, error: "You can't delete your own account." }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(data.id),
      env.DB.prepare('DELETE FROM progress WHERE user_id = ?').bind(data.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(data.id),
    ])
    return { ok: true }
  })
