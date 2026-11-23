// Talks to GitHub as the "PrepBench Content" GitHub App: a short-lived JWT
// signed with the app's private key buys an installation token (1 hour) for
// the repos the app is installed on. Used by the admin content editor.
import { env } from 'cloudflare:workers'

export const CONTENT_REPO = 'Kalyan-Koppula/prepbench-content'
export const APP_REPO = 'Kalyan-Koppula/prepbench'
// GITHUB_API_BASE only exists for local end-to-end tests against a stub.
const api = () => (env as unknown as { GITHUB_API_BASE?: string }).GITHUB_API_BASE || 'https://api.github.com'

interface AppEnv {
  CONTENT_APP_ID?: string
  CONTENT_APP_PRIVATE_KEY?: string
}

export class GitHubError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

let keyPromise: Promise<CryptoKey> | null = null

// The secret is a PKCS#8 PEM ("BEGIN PRIVATE KEY"). GitHub hands out PKCS#1
// ("BEGIN RSA PRIVATE KEY"); convert with
//   openssl pkcs8 -topk8 -nocrypt -in app.pem
function signingKey(pem: string) {
  keyPromise ??= (() => {
    if (pem.includes('BEGIN RSA PRIVATE KEY')) throw new GitHubError(500, 'CONTENT_APP_PRIVATE_KEY must be PKCS#8 (openssl pkcs8 -topk8 -nocrypt)')
    const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0))
    return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  })()
  return keyPromise
}

async function appJwt(): Promise<string> {
  const { CONTENT_APP_ID: id, CONTENT_APP_PRIVATE_KEY: pem } = env as unknown as AppEnv
  if (!id || !pem) throw new GitHubError(500, 'The content GitHub App is not configured (CONTENT_APP_ID, CONTENT_APP_PRIVATE_KEY).')
  const now = Math.floor(Date.now() / 1000)
  const enc = (o: object) => b64url(new TextEncoder().encode(JSON.stringify(o)))
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iat: now - 60, exp: now + 540, iss: id })}`
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await signingKey(pem), new TextEncoder().encode(unsigned))
  return `${unsigned}.${b64url(new Uint8Array(sig))}`
}

const tokens = new Map<string, { token: string; expires: number }>()

// Installation token for the account that owns `repo` (cached per isolate).
async function installationToken(repo: string): Promise<string> {
  const owner = repo.split('/')[0]
  const hit = tokens.get(owner)
  if (hit && hit.expires - Date.now() > 5 * 60_000) return hit.token
  const jwt = await appJwt()
  const headers = { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'User-Agent': 'PrepBench' }
  const inst = await fetch(`${api()}/repos/${repo}/installation`, { headers })
  if (!inst.ok) throw new GitHubError(inst.status, `The content app isn't installed on ${repo} (${inst.status}).`)
  const { id } = (await inst.json()) as { id: number }
  const res = await fetch(`${api()}/app/installations/${id}/access_tokens`, { method: 'POST', headers })
  if (!res.ok) throw new GitHubError(res.status, `Couldn't get an installation token (${res.status}).`)
  const body = (await res.json()) as { token: string; expires_at: string }
  tokens.set(owner, { token: body.token, expires: Date.parse(body.expires_at) })
  return body.token
}

// REST call as the app on `repo`'s installation. `path` is relative to /repos/<repo>.
export async function gh<T>(repo: string, path: string, init: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<T> {
  const token = await installationToken(repo)
  const res = await fetch(`${api()}/repos/${repo}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'User-Agent': 'PrepBench',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  })
  if (!res.ok) {
    const detail = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? res.statusText
    throw new GitHubError(res.status, `GitHub ${init.method ?? 'GET'} ${path}: ${detail}`)
  }
  if (res.status === 204) return undefined as T
  return (init.raw ? await res.text() : await res.json()) as T
}

export async function ghGraphql<T>(repo: string, query: string, variables: Record<string, unknown>): Promise<T> {
  const token = await installationToken(repo)
  const res = await fetch(`${api()}/graphql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'PrepBench' },
    body: JSON.stringify({ query, variables }),
  })
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] }
  if (!res.ok || body.errors?.length) throw new GitHubError(res.status, body.errors?.map((e) => e.message).join('; ') ?? res.statusText)
  return body.data as T
}
