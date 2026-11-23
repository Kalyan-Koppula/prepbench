// "Sign in with GitHub" (OAuth App, no scopes: public profile only).
//   GET /auth/github?next=/path   -> redirect to GitHub with state + PKCE
//   GET /auth/github/callback     -> exchange the code, read /user, upsert the
//                                    account, start a session, redirect back
// The GitHub token is used once to read the profile, then revoked; it is never
// stored. Accounts are keyed by GitHub's numeric id.
import { profileCookieHeader, sessionCookieHeader, SESSION_DAYS, toSessionUser, type Status, type StoredRole } from './auth'
import { randomToken, sha256Hex } from './tokens'

interface GitHubEnv {
  DB: D1Database
  SUPER_ADMIN_GITHUB_ID?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
  // Only for local end-to-end tests against a stub server.
  GITHUB_OAUTH_BASE?: string
  GITHUB_API_BASE?: string
}

const STATE_COOKIE = 'pb_oauth'

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

function safeNext(next: string | null | undefined) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/auth/') ? next : '/'
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

const clearState = `${STATE_COOKIE}=; Path=/auth/github; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
const loginError = (code: string) => redirect(`/login?error=${code}`, [clearState])

export async function handleGitHubAuth(request: Request, env: GitHubEnv, ctx: ExecutionContext): Promise<Response | null> {
  const url = new URL(request.url)
  if (url.pathname === '/auth/github') return start(url, env)
  if (url.pathname === '/auth/github/callback') return callback(request, url, env, ctx)
  return null
}

async function start(url: URL, env: GitHubEnv) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return loginError('config')
  const state = randomToken()
  const verifier = randomToken() + randomToken()
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
  const next = safeNext(url.searchParams.get('next'))
  const authorize = new URL('/login/oauth/authorize', env.GITHUB_OAUTH_BASE || 'https://github.com')
  authorize.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${url.origin}/auth/github/callback`,
    state,
    scope: '',
    allow_signup: 'true',
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString()
  const value = [state, verifier, b64url(new TextEncoder().encode(next))].join('.')
  return redirect(authorize.toString(), [`${STATE_COOKIE}=${value}; Path=/auth/github; Max-Age=600; HttpOnly; Secure; SameSite=Lax`])
}

interface GitHubUser {
  id: number
  login: string
  name: string | null
  avatar_url: string | null
}

async function callback(request: Request, url: URL, env: GitHubEnv, ctx: ExecutionContext) {
  if (url.searchParams.get('error')) return loginError('denied')
  const cookie = (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${STATE_COOKIE}=`))
  const [state, verifier, nextEnc] = (cookie?.slice(STATE_COOKIE.length + 1) ?? '').split('.')
  const code = url.searchParams.get('code')
  if (!state || !verifier || !code || state !== url.searchParams.get('state')) return loginError('state')
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return loginError('config')
  let next = '/'
  try {
    next = safeNext(new TextDecoder().decode(Uint8Array.from(atob((nextEnc ?? '').replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
  } catch {
    // Fall back to home.
  }

  const oauthBase = env.GITHUB_OAUTH_BASE || 'https://github.com'
  const apiBase = env.GITHUB_API_BASE || 'https://api.github.com'
  const tokenRes = await fetch(`${oauthBase}/login/oauth/access_token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'PrepBench' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/auth/github/callback`,
      code_verifier: verifier,
    }),
  })
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string }
  const accessToken = tokenJson.access_token
  if (!accessToken) return loginError('github')

  const userRes = await fetch(`${apiBase}/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json', 'User-Agent': 'PrepBench' },
  })
  // Done with the token either way.
  ctx.waitUntil(
    fetch(`${apiBase}/applications/${env.GITHUB_CLIENT_ID}/token`, {
      method: 'DELETE',
      headers: {
        Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'PrepBench',
      },
      body: JSON.stringify({ access_token: accessToken }),
    }).catch(() => {}),
  )
  if (!userRes.ok) return loginError('github')
  const gh = (await userRes.json()) as GitHubUser
  if (!Number.isSafeInteger(gh.id) || !gh.login) return loginError('github')

  const now = Date.now()
  const isSuper = String(gh.id) === (env.SUPER_ADMIN_GITHUB_ID ?? '').trim()
  const name = (gh.name || gh.login).slice(0, 100)
  let row = await env.DB.prepare('SELECT id, role, status FROM users WHERE github_id = ?').bind(gh.id).first<{ id: string; role: StoredRole; status: Status }>()
  if (row) {
    await env.DB.prepare('UPDATE users SET login = ?, name = ?, avatar_url = ?, last_login_at = ? WHERE id = ?').bind(gh.login, name, gh.avatar_url, now, row.id).run()
  } else {
    row = { id: crypto.randomUUID(), role: 'user', status: isSuper ? 'active' : 'pending' }
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, password_hash, role, created_at, last_login_at, github_id, login, avatar_url, status)
       VALUES (?, ?, ?, '', 'user', ?, ?, ?, ?, ?, ?)`,
    )
      .bind(row.id, `${gh.id}+${gh.login}@users.noreply.github.com`, name, now, now, gh.id, gh.login, gh.avatar_url, row.status)
      .run()
  }

  const user = toSessionUser({ id: row.id, github_id: gh.id, login: gh.login, name, avatar_url: gh.avatar_url, role: row.role, status: row.status }, env.SUPER_ADMIN_GITHUB_ID)
  if (user.status === 'blocked') return loginError('blocked')

  const token = randomToken()
  await env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), row.id, now, now + SESSION_DAYS * 86_400_000, (request.headers.get('user-agent') ?? '').slice(0, 200))
    .run()
  return redirect(next, [sessionCookieHeader(token), profileCookieHeader(user), clearState])
}
