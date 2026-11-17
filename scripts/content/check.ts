// Validates content and runs every reference solution.
//   bun scripts/content/check.ts                      # everything
//   bun scripts/content/check.ts content/dsa/stack    # only paths under these prefixes
import { buildContent } from './pipeline.ts'

const only = process.argv.slice(2).map((p) => p.replace(/\/$/, ''))
const started = performance.now()
const result = await buildContent(process.cwd(), { only })

for (const w of result.warnings) console.warn(`warn  ${w}`)
for (const e of result.errors) console.error(`error ${e}`)
const secs = ((performance.now() - started) / 1000).toFixed(1)
console.log(
  `\n${result.problems.length} problems, ${result.articles.length} articles, ${result.quizDecks.length} quiz decks, ${result.manifest.exercises.length} exercises, ${result.frontend.js.length} JS, ${result.frontend.output.length} output, ${result.frontend.hooks.length} hooks, ${result.frontend.types.length} types, ${result.manifest.frontend.plans.length} plans checked in ${secs}s — ${result.errors.length} errors, ${result.warnings.length} warnings`,
)
process.exit(result.errors.length ? 1 : 0)
