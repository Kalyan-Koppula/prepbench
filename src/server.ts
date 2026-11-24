// Cloudflare Worker entry. Static assets (/assets, /icons, ...) are served by
// Cloudflare directly (see run_worker_first in wrangler.jsonc) and never reach
// this code. Everything else comes through here first so pages are gated
// behind a session; then the Worker serves the prerendered page or hands the
// request to TanStack Start for server rendering and server functions.
import handler from '@tanstack/react-start/server-entry'
import { decodeProfile, encodeProfile, parseCookie, PROFILE_COOKIE, profileCookieHeader, SESSION_COOKIE, sessionCookieHeader, userForToken, type SessionUser } from './server/auth'
import { handleGitHubAuth } from './server/github'
import { handleNotesAuth } from './server/notesAuth'

const PUBLIC_PREFIXES = ['/assets/', '/.well-known/', '/icons/']
// sw.js and the web manifest must load without a session: the browser fetches
// them on its own (install, update checks) and a redirect would break both.
const PUBLIC_FILES = new Set(['/favicon.svg', '/icons.svg', '/robots.txt', '/sw.js', '/manifest.webmanifest'])
const PUBLIC_PAGES = new Set(['/login'])

function isNavigation(request: Request) {
  return request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') ?? '').includes('text/html')
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

// Keeps the readable profile cookie in step with the account, so the page
// knows who is signed in (and whether they're approved) without a server call.
function withProfile(res: Response, request: Request, user: SessionUser) {
  const current = parseCookie(request.headers.get('cookie'), PROFILE_COOKIE)
  if (current === encodeProfile(user)) return res
  const out = new Response(res.body, res)
  out.headers.append('Set-Cookie', profileCookieHeader(user))
  return out
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname

    // Build-time prerendering sends a token that only exists in local vars.
    if (env.PRERENDER_TOKEN && request.headers.get('x-prerender-token') === env.PRERENDER_TOKEN) {
      return handler.fetch(request)
    }

    if (PUBLIC_PREFIXES.some((p) => path.startsWith(p)) || PUBLIC_FILES.has(path)) {
      return env.ASSETS.fetch(request)
    }

    const auth = await handleGitHubAuth(request, env, ctx)
    if (auth) return auth

    // Server functions authenticate themselves (see src/server/fns.ts).
    if (path.startsWith('/_serverFn/')) {
      return handler.fetch(request)
    }

    const cookies = request.headers.get('cookie')
    const user = await userForToken(env.DB, parseCookie(cookies, SESSION_COOKIE), env.SUPER_ADMIN_GITHUB_ID)

    if (!user && !PUBLIC_PAGES.has(path)) {
      if (!isNavigation(request)) return new Response('Sign in required', { status: 401 })
      const next = path === '/' ? '' : `?next=${encodeURIComponent(path + url.search)}`
      // A stale profile cookie (session expired, blocked) goes too.
      const clear = decodeProfile(parseCookie(cookies, PROFILE_COOKIE)) ? [profileCookieHeader(null), sessionCookieHeader(null)] : []
      return redirect(`${url.origin}/login${next}`, clear)
    }
    if (user && PUBLIC_PAGES.has(path)) {
      return redirect(`${url.origin}/`)
    }
    if (user && path.startsWith('/auth/notes/')) {
      return handleNotesAuth(request, env, user)
    }

    let res: Response | undefined
    if (request.method === 'GET' || request.method === 'HEAD') {
      const asset = await env.ASSETS.fetch(request)
      if (asset.status !== 404) res = asset
    }
    res ??= await handler.fetch(request)
    return user && isNavigation(request) ? withProfile(res, request, user) : res
  },

  // Daily cron (wrangler.jsonc "triggers"): drop expired sessions, which
  // userForToken already ignores, so the table doesn't grow forever.
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run()
  },
} satisfies ExportedHandler<Env>
