import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'
import { buildContent, writeGenerated } from './pipeline.ts'

// Compiles /content into src/generated/*.json before Vite resolves imports,
// and recompiles on content edits during `vite dev`. Full versions of locked
// items (src/generated/_locked) are not imported by any module: the client
// build emits them to dist/client/_c/, where only the Worker serves them.

function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesIn(path) : [path]
  })
}
async function generate(root: string, strict: boolean) {
  const result = await buildContent(root)
  for (const w of result.warnings) console.warn(`[content] warn  ${w}`)
  for (const e of result.errors) console.error(`[content] error ${e}`)
  if (strict && result.errors.length) throw new Error(`[content] ${result.errors.length} content errors; run \`bun run content:check\``)
  writeGenerated(join(root, 'src', 'generated'), result)
  return result
}

// One content build per `vite build`, shared by vite.config.ts (which needs
// the generated page lists before prerendering is configured) and the plugin.
// Kept on globalThis because Vite may evaluate the config more than once.
export function generateContentOnce(root: string): Promise<unknown> {
  const g = globalThis as { __prepbenchContent?: Promise<unknown> }
  g.__prepbenchContent ??= generate(root, !process.env.CONTENT_LENIENT)
  return g.__prepbenchContent
}

export function contentPlugin(): Plugin {
  let root = process.cwd()
  let outDir = join(root, 'src', 'generated')
  let isBuild = false

  return {
    name: 'prepbench-content',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
      outDir = join(root, 'src', 'generated')
      isBuild = config.command === 'build'
    },
    // buildStart fires once per Vite environment; generate only once.
    async buildStart() {
      await (isBuild ? generateContentOnce(root) : ((globalThis as { __prepbenchDev?: Promise<unknown> }).__prepbenchDev ??= generate(root, false)))
    },
    generateBundle() {
      if (this.environment?.name !== 'client') return
      const locked = join(outDir, '_locked')
      for (const file of filesIn(locked)) {
        this.emitFile({ type: 'asset', fileName: `_c/${relative(locked, file).split(sep).join('/')}`, source: readFileSync(file) })
      }
    },
    configureServer(server) {
      // Dev has no asset store: serve gated files straight from src/generated
      // (no access check in dev).
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (!path.startsWith('/_c/') || path.includes('..')) return next()
        const file = join(outDir, '_locked', path.slice('/_c/'.length))
        if (!existsSync(file)) return next()
        res.setHeader('content-type', 'application/json')
        res.end(readFileSync(file))
      })
      const contentDir = join(root, 'content')
      server.watcher.add(contentDir)
      let timer: ReturnType<typeof setTimeout> | undefined
      const onChange = (file: string) => {
        if (!file.startsWith(contentDir)) return
        clearTimeout(timer)
        timer = setTimeout(async () => {
          const r = await generate(root, false)
          server.config.logger.info(`[content] rebuilt: ${r.problems.length} problems, ${r.articles.length} articles`)
          server.ws.send({ type: 'full-reload' })
        }, 150)
      }
      server.watcher.on('change', onChange)
      server.watcher.on('add', onChange)
      server.watcher.on('unlink', onChange)
    },
  }
}
