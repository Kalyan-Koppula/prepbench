// Cloudflare Worker entry. Static assets (/assets, /icons, ...) are served by
// Cloudflare directly (see run_worker_first in wrangler.jsonc) and never reach
// this code. Everything else comes through here first:
//   - Content pages are public and indexable. A locked item (outside the free
//     sample) is prerendered twice: the full page is served only to accounts
//     with full access, everyone else gets the preview from /_preview/.
//   - Nothing is rendered on demand except the admin pages; unknown paths get
//     the prerendered 404 page.
//   - /_c/ holds the full JSON of locked items, for accounts with full access.
//   - Personal pages (account, notes, review, mock sessions, admin) need a
//     session; progress sync and the rest go through server functions, which
//     check the session themselves.
import handler from '@tanstack/react-start/server-entry'
import type { LockedPages } from './lib/contentTypes'
import {
  ACCESS_HEADER,
  decodeProfile,
  encodeProfile,
  hasFullAccess,
  parseCookie,
  PROFILE_COOKIE,
  profileCookieHeader,
  SESSION_COOKIE,
  sessionCookieHeader,
  userForToken,
  type SessionUser,
} from './server/auth'
import { handleGitHubAuth } from './server/github'
import { handleNotesAuth } from './server/notesAuth'

const PUBLIC_PREFIXES = ['/assets/', '/.well-known/', '/icons/']
// sw.js and the web manifest must load without a session: the browser fetches
// them on its own (install, update checks) and a redirect would break both.
const PUBLIC_FILES = new Set(['/favicon.svg', '/icons.svg', '/robots.txt', '/sitemap.xml', '/sw.js', '/manifest.webmanifest'])
// Personal pages: they only make sense signed in.
const SIGNED_IN_PAGES = ['/account', '/admin', '/notes', '/review', '/mock/session']
// The only pages rendered on demand (admins only; they load server data).
const DYNAMIC_PAGES = ['/admin']

const lockedModule = import.meta.glob<LockedPages>('./generated/locked-pages.json', { eager: true, import: 'default' })
const LOCKED_PAGES = new Set(Object.values(lockedModule)[0] ?? [])

// /problems/two-sum, /problems/two-sum/ and /problems/two-sum.html are one
// page; the Worker redirects the other two to the first.
const pageOf = (path: string) => path.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/+$/, '') || '/'
const under = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`))

function isNavigation(request: Request) {
  return request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') ?? '').includes('text/html')
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

// What TanStack Start's server-side loaders may read (see readGated in
// src/server/gatedContent.ts). Always set here, never taken from the client.
function withAccess(request: Request, full: boolean) {
  const headers = new Headers(request.headers)
  headers.set(ACCESS_HEADER, full ? 'full' : 'preview')
  return new Request(request, { headers })
}

function withHeaders(res: Response, set: Record<string, string>, cookies: string[] = []) {
  if (!Object.keys(set).length && !cookies.length) return res
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(set)) out.headers.set(k, v)
  for (const c of cookies) out.headers.append('Set-Cookie', c)
  return out
}

// The prerendered 404 page, for any path that isn't a page.
async function notFoundPage(request: Request, env: Env) {
  const page = await env.ASSETS.fetch(new Request(new URL('/_404', request.url), { headers: request.headers }))
  return new Response(page.body, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } })
}

// Keeps the readable profile cookie in step with the account, so the page
// knows who is signed in (and whether they're approved) without a server call.
// A stale one (session expired or blocked) is cleared.
function profileCookies(request: Request, user: SessionUser | null): string[] {
  const current = parseCookie(request.headers.get('cookie'), PROFILE_COOKIE)
  if (user) return current === encodeProfile(user) ? [] : [profileCookieHeader(user)]
  return decodeProfile(current) ? [profileCookieHeader(null), sessionCookieHeader(null)] : []
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname

    // Build-time prerendering sends a token that only exists in local vars.
    // It renders every page in full, and locked pages a second time as their
    // preview (x-prerender-access: preview; see previewPages in vite.config.ts).
    if (env.PRERENDER_TOKEN && request.headers.get('x-prerender-token') === env.PRERENDER_TOKEN) {
      const res = await handler.fetch(withAccess(request, request.headers.get('x-prerender-access') !== 'preview'))
      // The 404 page is prerendered from a path that matches nothing; the
      // prerenderer only saves successful responses.
      return res.status === 404 && request.headers.get('x-prerender-404') ? new Response(res.body, { status: 200, headers: res.headers }) : res
    }

    if (PUBLIC_PREFIXES.some((p) => path.startsWith(p)) || PUBLIC_FILES.has(path)) {
      return env.ASSETS.fetch(request)
    }

    const auth = await handleGitHubAuth(request, env, ctx)
    if (auth) return auth

    // Server functions authenticate themselves (see src/server/fns.ts).
    if (path.startsWith('/_serverFn/')) {
      return handler.fetch(withAccess(request, false))
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && pageOf(path) !== path && !path.startsWith('/_c/')) {
      return new Response(null, { status: 308, headers: { Location: `${url.origin}${pageOf(path)}${url.search}` } })
    }

    // No D1 query without a session cookie.
    const user = await userForToken(env.DB, parseCookie(request.headers.get('cookie'), SESSION_COOKIE), env.SUPER_ADMIN_GITHUB_ID)
    const full = hasFullAccess(user)
    const navigation = isNavigation(request)
    const cookies = navigation ? profileCookies(request, user) : []

    // Previews are only served in place of their locked page.
    if (path.startsWith('/_preview/') || path === '/_404') return notFoundPage(request, env)

    if (path.startsWith('/_c/')) {
      if (!full) return new Response(user ? 'Waiting for approval' : 'Sign in required', { status: user ? 403 : 401 })
      const res = await env.ASSETS.fetch(request)
      // Content-hashed names: the browser may keep them, shared caches may not.
      return res.ok ? withHeaders(res, { 'Cache-Control': 'private, max-age=31536000, immutable' }) : res
    }

    if (path === '/login' && user) return redirect(`${url.origin}/`)
    if (path.startsWith('/auth/notes/')) {
      return user ? handleNotesAuth(request, env, user) : new Response('Sign in required', { status: 401 })
    }
    if (!user && under(path, SIGNED_IN_PAGES)) {
      if (!navigation) return new Response('Sign in required', { status: 401 })
      return redirect(`${url.origin}/login?next=${encodeURIComponent(path + url.search)}`, cookies)
    }

    const page = pageOf(path)
    const locked = LOCKED_PAGES.has(page)
    if (request.method === 'GET' || request.method === 'HEAD') {
      // A locked page without full access gets its prerendered preview.
      const asset = await env.ASSETS.fetch(locked && !full ? new Request(`${url.origin}/_preview${page}`, request) : request)
      if (asset.status !== 404) return withHeaders(asset, locked ? { 'Cache-Control': 'private, no-cache', Vary: 'Cookie' } : {}, cookies)
    }
    if (under(page, DYNAMIC_PAGES) || request.method !== 'GET') return withHeaders(await handler.fetch(withAccess(request, full)), {}, cookies)
    return withHeaders(await notFoundPage(request, env), {}, cookies)
  },

  // Daily cron (wrangler.jsonc "triggers"): drop expired sessions, which
  // userForToken already ignores, so the table doesn't grow forever.
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run()
  },
} satisfies ExportedHandler<Env>
