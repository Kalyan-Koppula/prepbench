// Creates the two GitHub Apps with GitHub's manifest flow and stores their
// credentials where they're needed, without printing them:
//   PrepBench Content: admin editor + CI (private app, installed on
//     prepbench and prepbench-content). Worker: CONTENT_APP_ID var +
//     CONTENT_APP_PRIVATE_KEY secret (PKCS#8). prepbench-content Actions:
//     CONTENT_APP_ID variable + CONTENT_APP_PRIVATE_KEY secret. .env for dev.
//   PrepBench Notes: public app users install on their own notes repo.
//     Worker: NOTES_APP_SLUG + NOTES_APP_CLIENT_ID vars, NOTES_APP_CLIENT_SECRET
//     secret. .env for dev.
//
//   bun scripts/setup/github-apps.ts     then open http://localhost:8765
import { createPrivateKey, randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'

const SITE = 'https://prepbench.testkalyan007.workers.dev'
const PORT = 8765
const ROOT = new URL('../../', import.meta.url).pathname
const CONTENT_REPO = 'Kalyan-Koppula/prepbench-content'
const nonce = randomBytes(8).toString('hex')

const manifests = {
  content: {
    name: 'PrepBench Content',
    url: SITE,
    description: 'Publishes edits from the PrepBench content editor as pull requests and triggers deploys.',
    hook_attributes: { url: `${SITE}/`, active: false },
    redirect_url: `http://localhost:${PORT}/created`,
    public: false,
    default_permissions: { contents: 'write', pull_requests: 'write', checks: 'read', actions: 'read', metadata: 'read' },
    default_events: [],
  },
  notes: {
    name: 'PrepBench Notes',
    url: SITE,
    description: 'Saves your PrepBench notes to a GitHub repo you choose. It can only see the repos you give it.',
    hook_attributes: { url: `${SITE}/`, active: false },
    redirect_url: `http://localhost:${PORT}/created`,
    callback_urls: [`${SITE}/auth/notes/callback`, 'http://localhost:5173/auth/notes/callback', 'http://localhost:4173/auth/notes/callback'],
    request_oauth_on_install: true,
    setup_on_update: true,
    public: true,
    default_permissions: { contents: 'write', metadata: 'read' },
    default_events: [],
  },
}

function run(cmd: string, args: string[], input?: string) {
  const r = spawnSync(cmd, args, { cwd: ROOT, input, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} failed: ${(r.stderr || r.stdout).trim().split('\n').pop()}`)
}

function setEnv(key: string, value: string) {
  const file = `${ROOT}.env`
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []
  const out: string[] = []
  let skipping = false
  for (const line of lines) {
    if (skipping) {
      if (line.endsWith('"')) skipping = false
      continue
    }
    if (line.startsWith(`${key}=`)) {
      skipping = line.startsWith(`${key}="`) && !line.slice(key.length + 2).endsWith('"')
      continue
    }
    out.push(line)
  }
  while (out.length && out.at(-1) === '') out.pop()
  out.push(value.includes('\n') ? `${key}="${value.trim()}"` : `${key}=${value}`, '')
  writeFileSync(file, out.join('\n'), { mode: 0o600 })
}

function setWranglerVar(key: string, value: string) {
  const file = `${ROOT}wrangler.jsonc`
  const src = readFileSync(file, 'utf8')
  const next = src.replace(new RegExp(`("${key}":\\s*)"[^"]*"`), `$1"${value}"`)
  if (next === src && !src.includes(`"${key}": "${value}"`)) throw new Error(`${key} not found in wrangler.jsonc vars`)
  writeFileSync(file, next)
}

const page = (body: string) =>
  new Response(`<!doctype html><meta charset="utf-8"><title>PrepBench GitHub Apps</title><style>body{font:15px/1.5 system-ui;max-width:42rem;margin:3rem auto;padding:0 1rem}button{font:inherit;padding:.5rem 1rem;border-radius:6px;border:0;background:#2a44c9;color:#fff;cursor:pointer}form{margin:1rem 0 2rem}code{background:#eef0f4;padding:0 .3em;border-radius:4px}</style>${body}`, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })

const form = (kind: keyof typeof manifests, label: string, about: string) => `
<h2>${label}</h2><p>${about}</p>
<form action="https://github.com/settings/apps/new?state=${kind}-${nonce}" method="post">
<input type="hidden" name="manifest" value='${JSON.stringify(manifests[kind]).replace(/'/g, '&#39;')}'>
<button>Create ${manifests[kind].name} on GitHub</button></form>`

async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname === '/') {
      return page(
        `<h1>Create PrepBench's GitHub Apps</h1><p>Each button opens GitHub with the app pre-filled. Press <b>Create GitHub App</b> there; you come back here and the keys are stored for you (never shown).</p>` +
          form('content', '1. PrepBench Content', 'Private. Used by the admin content editor and the content repo CI.') +
          form('notes', '2. PrepBench Notes', 'Public. Users install it on their own notes repo.'),
      )
    }
    if (url.pathname === '/created') {
      const [kind, n] = (url.searchParams.get('state') ?? '').split('-')
      const code = url.searchParams.get('code')
      if (n !== nonce || !code || !(kind in manifests)) return page('<p>That link is not from this setup run. Start again from <a href="/">the start page</a>.</p>')
      const res = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, { method: 'POST', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PrepBench setup' } })
      if (!res.ok) return page(`<p>GitHub refused the conversion (${res.status}). Codes expire after an hour; try again from <a href="/">the start page</a>.</p>`)
      const app = (await res.json()) as { id: number; slug: string; client_id: string; client_secret: string; pem: string; html_url: string }
      try {
        if (kind === 'content') {
          const pkcs8 = createPrivateKey(app.pem).export({ type: 'pkcs8', format: 'pem' }).toString()
          setWranglerVar('CONTENT_APP_ID', String(app.id))
          run('npx', ['wrangler', 'secret', 'put', 'CONTENT_APP_PRIVATE_KEY'], pkcs8)
          run('gh', ['variable', 'set', 'CONTENT_APP_ID', '--repo', CONTENT_REPO, '--body', String(app.id)])
          run('gh', ['secret', 'set', 'CONTENT_APP_PRIVATE_KEY', '--repo', CONTENT_REPO], app.pem)
          setEnv('CONTENT_APP_ID', String(app.id))
          setEnv('CONTENT_APP_PRIVATE_KEY', pkcs8)
          console.log(`PrepBench Content: app ${app.id} (${app.slug}) stored.`)
          return page(
            `<h1>PrepBench Content created</h1><p>Keys stored in the Worker, the content repo's Actions and <code>.env</code>.</p><p><b>Now install it</b> on <b>prepbench</b> and <b>prepbench-content</b> (Only select repositories):</p><p><a href="${app.html_url}/installations/new" target="_blank">Install ${app.slug} →</a></p><p><a href="/">Back to the start page</a> for the Notes app.</p>`,
          )
        }
        setWranglerVar('NOTES_APP_SLUG', app.slug)
        setWranglerVar('NOTES_APP_CLIENT_ID', app.client_id)
        run('npx', ['wrangler', 'secret', 'put', 'NOTES_APP_CLIENT_SECRET'], app.client_secret)
        setEnv('NOTES_APP_SLUG', app.slug)
        setEnv('NOTES_APP_CLIENT_ID', app.client_id)
        setEnv('NOTES_APP_CLIENT_SECRET', app.client_secret)
        console.log(`PrepBench Notes: app ${app.id} (${app.slug}) stored.`)
        return page(`<h1>PrepBench Notes created</h1><p>Stored in the Worker and <code>.env</code>. Users install it from the Notes tab; you don't install it anywhere.</p><p>All done here; you can close this tab.</p>`)
      } catch (e) {
        return page(`<p>Created the app, but storing a key failed: ${(e as Error).message}</p>`)
      }
    }
    return new Response('Not found', { status: 404 })
}

createServer(async (req, res) => {
  const out = await handle(new Request(`http://localhost:${PORT}${req.url ?? '/'}`))
  res.writeHead(out.status, Object.fromEntries(out.headers))
  res.end(Buffer.from(await out.arrayBuffer()))
}).listen(PORT)

console.log(`Open http://localhost:${PORT} and press the two buttons.`)
