// Connects a user's own GitHub repo for notes through the "PrepBench Notes"
// GitHub App (contents read/write, only on the repos the user picks).
//   GET  /auth/notes/start?mode=install|authorize&next=/path
//   GET  /auth/notes/callback   GitHub returns here; the user token goes back
//                               to the page in the URL fragment
//   POST /auth/notes/refresh    trades a refresh token for a new user token
// Nothing is stored server-side: the token lives in the user's browser, and
// the browser talks to api.github.com directly to read and write notes.
import type { SessionUser } from './auth'
import { randomToken } from './tokens'

interface NotesEnv {
  NOTES_APP_SLUG?: string
  NOTES_APP_CLIENT_ID?: string
  NOTES_APP_CLIENT_SECRET?: string
  GITHUB_OAUTH_BASE?: string
}

const STATE_COOKIE = 'pb_notes_oauth'
const clearState = `${STATE_COOKIE}=; Path=/auth/notes; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

const b64url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
const fromB64url = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

function safeNext(next: string | null | undefined) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/auth/') ? next : '/'
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

// The page picks this up (src/lib/notesRepo.ts) and clears it from the URL.
const back = (next: string, payload: Record<string, unknown>) => redirect(`${next}#pb-notes=${b64url(JSON.stringify(payload))}`, [clearState])

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  refresh_token_expires_in?: number
  error?: string
}

async function exchange(env: NotesEnv, params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${env.GITHUB_OAUTH_BASE || 'https://github.com'}/login/oauth/access_token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'PrepBench' },
    body: JSON.stringify({ client_id: env.NOTES_APP_CLIENT_ID, client_secret: env.NOTES_APP_CLIENT_SECRET, ...params }),
  })
  return (await res.json().catch(() => ({ error: 'bad_response' }))) as TokenResponse
}

const tokens = (t: TokenResponse) => ({
  token: t.access_token,
  refreshToken: t.refresh_token ?? null,
  expiresAt: t.expires_in ? Date.now() + t.expires_in * 1000 : null,
  refreshExpiresAt: t.refresh_token_expires_in ? Date.now() + t.refresh_token_expires_in * 1000 : null,
})

export async function handleNotesAuth(request: Request, env: NotesEnv, user: SessionUser): Promise<Response> {
  const url = new URL(request.url)
  const configured = env.NOTES_APP_SLUG && env.NOTES_APP_CLIENT_ID && env.NOTES_APP_CLIENT_SECRET
  // Notes cost a Worker call to connect, so only approved accounts get them.
  if (user.status !== 'active') return new Response('Waiting for approval', { status: 403 })

  if (url.pathname === '/auth/notes/start') {
    const next = safeNext(url.searchParams.get('next'))
    if (!configured) return back(next, { error: 'config' })
    const state = randomToken()
    const target =
      url.searchParams.get('mode') === 'authorize'
        ? `${env.GITHUB_OAUTH_BASE || 'https://github.com'}/login/oauth/authorize?${new URLSearchParams({ client_id: env.NOTES_APP_CLIENT_ID!, redirect_uri: `${url.origin}/auth/notes/callback`, state })}`
        : `https://github.com/apps/${env.NOTES_APP_SLUG}/installations/new?state=${state}`
    return redirect(target, [`${STATE_COOKIE}=${state}.${b64url(next)}; Path=/auth/notes; Max-Age=900; HttpOnly; Secure; SameSite=Lax`])
  }

  if (url.pathname === '/auth/notes/callback') {
    const cookie = (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${STATE_COOKIE}=`))
    const [state, nextEnc] = (cookie?.slice(STATE_COOKIE.length + 1) ?? '').split('.')
    let next = '/'
    try {
      next = safeNext(fromB64url(nextEnc ?? ''))
    } catch {
      // home
    }
    // The flow must have started here, in this browser, in the last 15
    // minutes; GitHub echoes `state` back when it has one.
    const returned = url.searchParams.get('state')
    if (!state || (returned && returned !== state)) return back(next, { error: 'state' })
    const code = url.searchParams.get('code')
    if (!code) return back(next, { error: url.searchParams.get('setup_action') === 'request' ? 'requested' : 'denied' })
    if (!configured) return back(next, { error: 'config' })
    const t = await exchange(env, { code, redirect_uri: `${url.origin}/auth/notes/callback` })
    if (!t.access_token) return back(next, { error: 'github' })
    return back(next, { ...tokens(t), installationId: url.searchParams.get('installation_id') })
  }

  if (url.pathname === '/auth/notes/refresh' && request.method === 'POST') {
    if (!configured) return Response.json({ error: 'config' }, { status: 500 })
    const body = (await request.json().catch(() => ({}))) as { refreshToken?: string }
    if (!body.refreshToken) return Response.json({ error: 'missing' }, { status: 400 })
    const t = await exchange(env, { grant_type: 'refresh_token', refresh_token: body.refreshToken })
    if (!t.access_token) return Response.json({ error: t.error ?? 'github' }, { status: 401 })
    return Response.json(tokens(t))
  }

  return new Response('Not found', { status: 404 })
}
