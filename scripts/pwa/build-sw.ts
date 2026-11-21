// Writes dist/client/sw.js from scripts/pwa/sw.template.js with the list of
// files to precache. Runs after `vite build` (see the build script).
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
// router renders it from the precached chunks.
const HUB_DIRS = ['', 'frontend', 'java', 'mock']
const pages = [
  '/',
  ...all
    .filter((f) => f.endsWith('.html'))
    .map((f) => relative(client, f).split(sep).join('/').replace(/\.html$/, ''))
    .filter((p) => p !== 'index' && p !== 'login' && HUB_DIRS.includes(p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : ''))
    .map((p) => `/${p}`),
].sort()

// The version changes whenever any precached byte does.
const hash = createHash('sha256')
for (const url of [...assets, ...files]) hash.update(url)
for (const url of [...files, ...pages]) {
  const file = url === '/' ? join(client, 'index.html') : all.find((f) => toUrl(f) === url || toUrl(f) === `${url}.html`)
  if (file) hash.update(readFileSync(file))
}
const template = readFileSync(join(root, 'scripts/pwa/sw.template.js'), 'utf8')
hash.update(template)
const version = hash.digest('hex').slice(0, 12)

const manifest = JSON.stringify({ version, assets, files, pages })
writeFileSync(join(client, 'sw.js'), template.replace('self.__PB_MANIFEST__', manifest))

const bytes = assets.reduce((n, u) => n + statSync(join(client, u)).size, 0)
console.log(`sw.js ${version}: ${assets.length} assets (${(bytes / 1048576).toFixed(1)} MB), ${files.length} files, ${pages.length} pages`)
