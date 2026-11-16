import { join } from 'node:path'
import type { Plugin } from 'vite'
import { buildContent, writeGenerated } from './pipeline.ts'

// Compiles /content into src/generated/*.json before Vite resolves imports,
// and recompiles on content edits during `vite dev`.
export function contentPlugin(): Plugin {
  let root = process.cwd()
  let outDir = join(root, 'src', 'generated')
  let isBuild = false
  let pending: Promise<unknown> | null = null

  async function generate(strict: boolean) {
    const result = await buildContent(root)
    for (const w of result.warnings) console.warn(`[content] warn  ${w}`)
    for (const e of result.errors) console.error(`[content] error ${e}`)
    if (strict && result.errors.length) throw new Error(`[content] ${result.errors.length} content errors; run \`bun run content:check\``)
    writeGenerated(outDir, result)
    return result
  }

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
      pending ??= generate(isBuild && !process.env.CONTENT_LENIENT)
      await pending
    },
    configureServer(server) {
      const contentDir = join(root, 'content')
      server.watcher.add(contentDir)
      let timer: ReturnType<typeof setTimeout> | undefined
      const onChange = (file: string) => {
        if (!file.startsWith(contentDir)) return
        clearTimeout(timer)
        timer = setTimeout(async () => {
          const r = await generate(false)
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
