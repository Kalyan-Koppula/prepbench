// Cloudflare Worker entry. Runs before static assets (run_worker_first) so the
// prerendered pages are gated behind a session, then serves assets itself or
// hands the request to TanStack Start for server rendering and server functions.
import handler from '@tanstack/react-start/server-entry'
import { parseCookie, SESSION_COOKIE, userForToken } from './server/auth'

const PUBLIC_PREFIXES = ['/assets/', '/.well-known/', '/icons/']
// sw.js and the web manifest must load without a session: the browser fetches
// them on its own (install, update checks) and a redirect would break both.
const PUBLIC_FILES = new Set(['/favicon.svg', '/icons.svg', '/robots.txt', '/sw.js', '/manifest.webmanifest'])
const PUBLIC_PAGES = new Set(['/login'])

function isNavigation(request: Request) {
  return request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') ?? '').includes('text/html')
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname

    // Build-time prerendering sends a token that only exists in local vars.
    if (env.PRERENDER_TOKEN && request.headers.get('x-prerender-token') === env.PRERENDER_TOKEN) {
      return handler.fetch(request)
    }

    if (PUBLIC_PREFIXES.some((p) => path.startsWith(p)) || PUBLIC_FILES.has(path)) {
      return env.ASSETS.fetch(request)
    }

    // Server functions authenticate themselves (see src/server/fns.ts).
    if (path.startsWith('/_serverFn/')) {
      return handler.fetch(request)
    }

    const user = await userForToken(env.DB, parseCookie(request.headers.get('cookie'), SESSION_COOKIE))

    if (!user && !PUBLIC_PAGES.has(path)) {
      if (!isNavigation(request)) return new Response('Sign in required', { status: 401 })
      const next = path === '/' ? '' : `?next=${encodeURIComponent(path + url.search)}`
      return Response.redirect(`${url.origin}/login${next}`, 302)
    }
    if (user && PUBLIC_PAGES.has(path)) {
      return Response.redirect(`${url.origin}/`, 302)
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      const asset = await env.ASSETS.fetch(request)
      if (asset.status !== 404) return asset
    }
    return handler.fetch(request)
  },
} satisfies ExportedHandler<Env>
