// Writes src/generated from /content. Fails on any content error.
import { join } from 'node:path'
import { buildContent, writeGenerated } from './pipeline.ts'

const result = await buildContent(process.cwd())
for (const e of result.errors) console.error(`error ${e}`)
// --lenient skips broken items instead of failing (useful while authoring).
if (result.errors.length && !process.argv.includes('--lenient')) process.exit(1)
writeGenerated(join(process.cwd(), 'src', 'generated'), result)
console.log(`generated ${result.problems.length} problems, ${result.articles.length} articles`)
