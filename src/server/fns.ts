// Server functions: the only way the browser talks to D1. Sign-in itself is
// plain Worker routes (src/server/github.ts). Tiers:
//   signedIn  any session (pending or approved)
//   authed    approved accounts: the only ones that store anything
//   adminOnly admins and the super admin
import { createMiddleware, createServerFn } from '@tanstack/react-start'
import { deleteCookie, getCookie } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { PROFILE_COOKIE, SESSION_COOKIE, userForToken, type Role, type SessionUser, type Status } from './auth'
import { sha256Hex } from './tokens'

const PROGRESS_KINDS = new Set(['dsa', 'question', 'primitive', 'checklist', 'mock', 'quiz', 'exercise', 'fe', 'review'])
// Notes are never stored here: they go to the user's own GitHub repo.
const MAX_ROW_BYTES = 200_000

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const currentUser = () => userForToken(env.DB, getCookie(SESSION_COOKIE), env.SUPER_ADMIN_GITHUB_ID)

export const signedIn = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const user = await currentUser()
  if (!user) throw new HttpError(401, 'Sign in required')
  return next({ context: { user } })
})

export const authed = createMiddleware({ type: 'function' })
  .middleware([signedIn])
  .server(async ({ next, context }) => {
    if (context.user.status !== 'active') throw new HttpError(403, 'Waiting for approval')
    return next()
  })

export const adminOnly = createMiddleware({ type: 'function' })
  .middleware([authed])
  .server(async ({ next, context }) => {
    if (context.user.role !== 'admin' && context.user.role !== 'superadmin') throw new HttpError(403, 'Admins only')
    return next()
  })

// ---------- Session ----------

export const getMe = createServerFn({ method: 'GET' }).handler(async (): Promise<SessionUser | null> => currentUser())

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  const token = getCookie(SESSION_COOKIE)
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256Hex(token)).run()
  deleteCookie(SESSION_COOKIE, { path: '/' })
  deleteCookie(PROFILE_COOKIE, { path: '/' })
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

// Shared with sendOutbox (src/server/outbox.ts), which carries progress rows
// and events in one request.
// A validated row, with `data` serialized for storage.
export interface CleanRow {
  kind: string
  key: string
  data: string
  updated_at: number
}

export function cleanRows(rows: unknown): CleanRow[] {
  if (!Array.isArray(rows) || rows.length > 500) throw new HttpError(400, 'Bad request')
  return rows.map((r: ProgressRow) => {
    if (!r || !PROGRESS_KINDS.has(r.kind) || typeof r.key !== 'string' || r.key.length > 200) throw new HttpError(400, 'Bad progress row')
    const data = JSON.stringify(r.data ?? null)
    if (data.length > MAX_ROW_BYTES) throw new HttpError(413, `Progress for ${r.key} is too large`)
    return { kind: r.kind, key: r.key, data, updated_at: Number(r.updated_at) || Date.now() }
  })
}

// Upserts that keep the newest copy of each row.
// Takes the database rather than importing `env`, so this module stays
// importable by the client bundle (which only keeps the server function stubs).
export function progressStatements(db: D1Database, userId: string, rows: CleanRow[]): D1PreparedStatement[] {
  if (!rows.length) return []
  const stmt = db.prepare(
    `INSERT INTO progress (user_id, kind, key, data, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id, kind, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
     WHERE excluded.updated_at >= progress.updated_at`,
  )
  return rows.map((r) => stmt.bind(userId, r.kind, r.key, r.data, r.updated_at))
}

// Superseded by sendOutbox; kept so tabs still running the previous build can
// flush their queues. Remove after a release or two.
export const pushProgress = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { rows: ProgressRow[] }) => ({ rows: cleanRows(d?.rows) }))
  .handler(async ({ data, context }) => {
    const stmts = progressStatements(env.DB, context.user.id, data.rows)
    if (stmts.length) await env.DB.batch(stmts)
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
// Admins approve, block and delete regular users. Only the super admin
// (SUPER_ADMIN_GITHUB_ID) changes roles or acts on other admins, and nobody
// can act on the super admin.

export interface AdminUser {
  id: string
  login: string
  name: string
  avatarUrl: string | null
  role: Role
  status: Status
  createdAt: number
  lastLoginAt: number | null
  approvedBy: string | null
  solved: number
}

interface UserRecord {
  id: string
  github_id: number | null
  login: string | null
  name: string
  avatar_url: string | null
  role: 'admin' | 'user'
  status: Status
  created_at: number
  last_login_at: number | null
  approved_by_login: string | null
  solved: number
}

const isSuperRow = (r: { github_id: number | null }) => r.github_id !== null && String(r.github_id) === (env.SUPER_ADMIN_GITHUB_ID ?? '').trim()

export const listUsers = createServerFn({ method: 'GET' })
  .middleware([adminOnly])
  .handler(async (): Promise<AdminUser[]> => {
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.github_id, u.login, u.name, u.avatar_url, u.role, u.status, u.created_at, u.last_login_at,
              a.login AS approved_by_login,
              (SELECT COUNT(*) FROM progress p WHERE p.user_id = u.id AND p.kind = 'dsa' AND p.data LIKE '%"status":"solved"%') AS solved
       FROM users u LEFT JOIN users a ON a.id = u.approved_by
       WHERE u.github_id IS NOT NULL
       ORDER BY CASE u.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, u.created_at DESC`,
    ).all<UserRecord>()
    return results.map((r) => ({
      id: r.id,
      login: r.login ?? '',
      name: r.name,
      avatarUrl: r.avatar_url,
      role: isSuperRow(r) ? 'superadmin' : r.role,
      status: isSuperRow(r) ? 'active' : r.status,
      createdAt: r.created_at,
      lastLoginAt: r.last_login_at,
      approvedBy: r.approved_by_login,
      solved: r.solved,
    }))
  })

type Result = { ok: true } | { ok: false; error: string }

// Loads the target and checks the actor may manage it at all.
async function manageable(actor: SessionUser, id: string): Promise<{ target: UserRecord } | { error: string }> {
  const target = await env.DB.prepare('SELECT id, github_id, login, name, role, status FROM users WHERE id = ?').bind(id).first<UserRecord>()
  if (!target) return { error: 'No such user.' }
  if (target.id === actor.id) return { error: "You can't change your own account here." }
  if (isSuperRow(target)) return { error: 'The super admin can only be changed in the Worker settings.' }
  if (target.role === 'admin' && actor.role !== 'superadmin') return { error: 'Only the super admin can manage admins.' }
  return { target }
}

export const setUserStatus = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { id: string; status: Status }) => {
    if (!['pending', 'active', 'blocked'].includes(d.status)) throw new HttpError(400, 'Bad status')
    return { id: String(d.id), status: d.status }
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const m = await manageable(context.user, data.id)
    if ('error' in m) return { ok: false, error: m.error }
    const now = Date.now()
    if (data.status === 'active') {
      await env.DB.prepare('UPDATE users SET status = ?, approved_by = ?, approved_at = ? WHERE id = ?').bind('active', context.user.id, now, data.id).run()
    } else {
      // Blocked or back to pending: they lose their admin role, and a block
      // signs them out everywhere.
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET status = ?, role = 'user' WHERE id = ?").bind(data.status, data.id),
        ...(data.status === 'blocked' ? [env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(data.id)] : []),
      ])
    }
    return { ok: true }
  })

export const setUserRole = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { id: string; role: 'admin' | 'user' }) => ({ id: String(d.id), role: d.role === 'admin' ? ('admin' as const) : ('user' as const) }))
  .handler(async ({ data, context }): Promise<Result> => {
    if (context.user.role !== 'superadmin') return { ok: false, error: 'Only the super admin can change roles.' }
    const m = await manageable(context.user, data.id)
    if ('error' in m) return { ok: false, error: m.error }
    if (data.role === 'admin' && m.target.status !== 'active') return { ok: false, error: 'Approve the account before making it an admin.' }
    await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(data.role, data.id).run()
    return { ok: true }
  })

export const deleteUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }): Promise<Result> => {
    const m = await manageable(context.user, data.id)
    if ('error' in m) return { ok: false, error: m.error }
    // Sessions, progress, events and settings cascade from users.
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(data.id).run()
    return { ok: true }
  })
