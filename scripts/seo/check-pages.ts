// Fails the build unless every locked page was prerendered twice (full and
// preview) and the 404 page exists: the Worker serves these files and never
// falls back to rendering on demand. Runs after `vite build`.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../../', import.meta.url).pathname
const client = join(root, 'dist/client')
const locked = JSON.parse(readFileSync(join(root, 'src/generated/locked-pages.json'), 'utf8')) as string[]

const missing = [
  ...(existsSync(join(client, '_404.html')) ? [] : ['/_404.html']),
  ...locked.flatMap((p) => [`${p}.html`, `/_preview${p}.html`].filter((f) => !existsSync(join(client, f)))),
]
// A preview must not carry the full item (prerendered with preview access).
const leaky = locked.filter((p) => existsSync(join(client, `_preview${p}.html`)) && /"(editorialHtml|solution|cards)":/.test(readFileSync(join(client, `_preview${p}.html`), 'utf8')))

if (missing.length || leaky.length) {
  if (missing.length) console.error(`missing prerendered pages (${missing.length}):\n  ${missing.slice(0, 20).join('\n  ')}`)
  if (leaky.length) console.error(`previews holding full content (${leaky.length}):\n  ${leaky.slice(0, 20).join('\n  ')}`)
  process.exit(1)
}
console.log(`pages: ${locked.length} locked pages prerendered in full and as previews, 404 page present`)
