// Runs every React hook question's tests with Vitest + jsdom + Testing Library:
// the reference solution must pass every test, the starter must fail one.
//   bun scripts/content/check-hooks.ts [slug...]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import matter from 'gray-matter'
import { subdirs } from './pipeline.ts'

const root = process.cwd()
const only = process.argv.slice(2)
const work = join(root, '.cache', 'hooks-check')
rmSync(work, { recursive: true, force: true })

const hooks = subdirs(join(root, 'content', 'hooks')).filter((s) => !only.length || only.includes(s))
const meta = new Map<string, string>()
for (const slug of hooks) {
  const dir = join(root, 'content', 'hooks', slug)
  const hook = matter(readFileSync(join(dir, 'problem.md'), 'utf8')).data.hook as string
  meta.set(slug, hook)
  for (const variant of ['solution', 'starter'] as const) {
    const out = join(work, variant, slug)
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, `${hook}.jsx`), readFileSync(join(dir, `${variant}.js`), 'utf8'))
    writeFileSync(join(out, `${hook}.test.jsx`), readFileSync(join(dir, 'tests.js'), 'utf8'))
  }
}
writeFileSync(join(work, 'setup.js'), "import { vi } from 'vitest'\nglobalThis.jest = vi\n")
writeFileSync(
  join(work, 'vitest.config.mjs'),
  `export default { test: { environment: 'jsdom', globals: true, setupFiles: ['${join(work, 'setup.js')}'], testTimeout: 5000, include: ['**/*.test.jsx'] }, esbuild: { jsx: 'automatic' } }\n`,
)

interface Report {
  testResults: { name: string; assertionResults: { title: string; status: string; failureMessages: string[] }[]; message?: string }[]
}

function run(variant: 'solution' | 'starter'): Report {
  const outFile = join(work, `${variant}.json`)
  spawnSync('npx', ['vitest', 'run', '--root', join(work, variant), '--config', join(work, 'vitest.config.mjs'), '--reporter=json', `--outputFile=${outFile}`], { cwd: root, encoding: 'utf8' })
  if (!existsSync(outFile)) throw new Error(`vitest produced no report for ${variant}`)
  return JSON.parse(readFileSync(outFile, 'utf8'))
}

const errors: string[] = []
const slugOf = (file: string) => file.split('/').slice(-2)[0]
const sol = run('solution')
const st = run('starter')
for (const slug of hooks) {
  const s = sol.testResults.find((r) => slugOf(r.name) === slug)
  if (!s) {
    errors.push(`${slug}: solution tests did not run`)
    continue
  }
  if (s.assertionResults.length < 4) errors.push(`${slug}: needs at least 4 tests (found ${s.assertionResults.length})${s.message ? ` - ${s.message.split('\n')[0]}` : ''}`)
  for (const a of s.assertionResults)
    if (a.status !== 'passed') errors.push(`${slug}: solution fails "${a.title}": ${(a.failureMessages[0] ?? '').split('\n')[0]}`)
  const t = st.testResults.find((r) => slugOf(r.name) === slug)
  if (t && t.assertionResults.length && t.assertionResults.every((a) => a.status === 'passed')) errors.push(`${slug}: starter passes every test; it should fail until implemented`)
}
for (const e of errors) console.error(`error content/hooks/${e}`)
console.log(`\n${hooks.length} hooks checked — ${errors.length} errors`)
process.exit(errors.length ? 1 : 0)
