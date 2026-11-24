// Writes dist/client/sitemap.xml: every prerendered page except personal ones.
// Locked items are listed too; their public version is an indexable preview.
// Runs after `vite build` (see the build script).
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { SITE_URL } from '../../src/lib/seo.ts'

const client = new URL('../../dist/client/', import.meta.url).pathname
const PERSONAL = ['/login', '/account', '/admin', '/notes', '/review', '/mock/session']

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const paths = walk(client)
  .filter((f) => f.endsWith('.html'))
  .map((f) => '/' + relative(client, f).split(sep).join('/').replace(/\.html$/, ''))
  .map((p) => (p === '/index' ? '/' : p))
  .filter((p) => !PERSONAL.some((x) => p === x || p.startsWith(`${x}/`)) && !p.startsWith('/_'))
  .sort()

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join('\n')}
</urlset>
`
writeFileSync(join(client, 'sitemap.xml'), xml)
console.log(`sitemap.xml: ${paths.length} pages`)
