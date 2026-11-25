// Writes dist/client/sw.js from scripts/pwa/sw.template.js with the list of
// files to save when someone turns on offline use. Runs after `vite build`
// (see the build script).
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = new URL('../../', import.meta.url).pathname
const client = join(root, 'dist/client')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const toUrl = (file: string) => '/' + relative(client, file).split(sep).join('/')

const all = walk(client)
const assets = all.filter((f) => toUrl(f).startsWith('/assets/') && !f.endsWith('.map')).map(toUrl).sort()

// Unhashed public files the app references directly.
const files = ['/favicon.svg', '/icons.svg', '/manifest.webmanifest', ...all.map(toUrl).filter((u) => u.startsWith('/icons/'))]
  .filter((u) => all.some((f) => toUrl(f) === u))
  .sort()

// Hub pages: top-level sections and their list pages. Item pages are cached as
// they're visited; offline, any other path boots from "/" and the client
// router renders it from the precached chunks. Personal pages need a session,
// so they're cached when visited instead (a fresh install may be signed out).
const HUB_DIRS = ['', 'frontend', 'java', 'mock']
const PERSONAL = new Set(['index', 'login', 'review', 'notes', 'account', 'mock/session', '_404'])
const pages = [
  '/',
  ...all
    .filter((f) => f.endsWith('.html'))
    .map((f) => relative(client, f).split(sep).join('/').replace(/\.html$/, ''))
    .filter((p) => !PERSONAL.has(p) && HUB_DIRS.includes(p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : ''))
    .map((p) => `/${p}`),
].sort()

// Full versions of locked items (content-hashed names). Saved only when an
// approved account turns on offline use.
const full = all.map(toUrl).filter((u) => u.startsWith('/_c/')).sort()

// The version changes whenever any precached byte (or the locked set) does.
const hash = createHash('sha256')
for (const url of [...assets, ...files, ...full]) hash.update(url)
for (const url of [...files, ...pages]) {
  const file = url === '/' ? join(client, 'index.html') : all.find((f) => toUrl(f) === url || toUrl(f) === `${url}.html`)
  if (file) hash.update(readFileSync(file))
}
const template = readFileSync(join(root, 'scripts/pwa/sw.template.js'), 'utf8')
hash.update(template)
const version = hash.digest('hex').slice(0, 12)

// Download sizes shown before someone opts in to offline use (uncompressed).
const size = (urls: string[]) => urls.reduce((n, u) => n + statSync(join(client, u)).size, 0)
const bytes = { app: size(assets), full: size(full) }

const manifest = JSON.stringify({ version, assets, files, pages, full, bytes })
writeFileSync(join(client, 'sw.js'), template.replace('self.__PB_MANIFEST__', manifest))

const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`
console.log(`sw.js ${version}: ${assets.length} assets (${mb(bytes.app)}), ${files.length} files, ${pages.length} pages, ${full.length} locked items (${mb(bytes.full)}); saved on opt-in`)
