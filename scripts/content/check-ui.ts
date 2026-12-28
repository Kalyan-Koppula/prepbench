// Runs every machine-coding (UI) question's tests in both modes: the reference
// solution must pass every test and the starter must fail at least one.
//   React:   react.test.jsx against App.jsx with Vitest + jsdom + Testing Library
//   Vanilla: vanilla.test.js against the HTML document with src/fe/uiHarness.ts,
//            each render() a fresh jsdom window (run under Vitest, on Node)
//   bun scripts/content/check-ui.ts [slug...]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { subdirs } from './pipeline.ts'

const MIN_TESTS = 4
const root = process.cwd()
const only = process.argv.slice(2)
const work = join(root, '.cache', 'ui-check')
rmSync(work, { recursive: true, force: true })

const slugs = subdirs(join(root, 'content', 'ui')).filter((s) => !only.length || only.includes(s))
const read = (slug: string, file: string) => {
  const p = join(root, 'content', 'ui', slug, file)
  return existsSync(p) ? readFileSync(p, 'utf8') : ''
}
const errors: string[] = []

// ---------- React ----------

for (const slug of slugs) {
  for (const variant of ['solution', 'starter'] as const) {
    const out = join(work, variant, slug)
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'App.jsx'), read(slug, `react.${variant}.jsx`))
    writeFileSync(join(out, 'App.test.jsx'), read(slug, 'react.test.jsx'))
  }
}
writeFileSync(join(work, 'setup.js'), "import { vi } from 'vitest'\nglobalThis.jest = vi\n")
writeFileSync(
  join(work, 'vitest.config.mjs'),
  `export default { test: { environment: 'jsdom', globals: true, setupFiles: ['${join(work, 'setup.js')}'], testTimeout: 8000, include: ['**/*.test.jsx'] }, esbuild: { jsx: 'automatic' } }\n`,
)

interface Report {
  testResults: { name: string; assertionResults: { title: string; status: string; failureMessages: string[] }[]; message?: string }[]
}

function runReact(variant: 'solution' | 'starter'): Report {
  const outFile = join(work, `${variant}.json`)
  spawnSync('npx', ['vitest', 'run', '--root', join(work, variant), '--config', join(work, 'vitest.config.mjs'), '--reporter=json', `--outputFile=${outFile}`], { cwd: root, encoding: 'utf8' })
  if (!existsSync(outFile)) throw new Error(`vitest produced no report for ${variant}`)
  return JSON.parse(readFileSync(outFile, 'utf8'))
}

if (slugs.length) {
  const slugOf = (file: string) => file.split('/').slice(-2)[0]
  const sol = runReact('solution')
  const st = runReact('starter')
  for (const slug of slugs) {
    const s = sol.testResults.find((r) => slugOf(r.name) === slug)
    if (!s) {
      errors.push(`${slug}: React solution tests did not run`)
      continue
    }
    if (s.assertionResults.length < MIN_TESTS) errors.push(`${slug}: react.test.jsx needs at least ${MIN_TESTS} tests (found ${s.assertionResults.length})${s.message ? ` - ${s.message.split('\n')[0]}` : ''}`)
    for (const a of s.assertionResults)
      if (a.status !== 'passed') errors.push(`${slug}: React solution fails "${a.title}": ${(a.failureMessages[0] ?? '').split('\n')[0]}`)
    const t = st.testResults.find((r) => slugOf(r.name) === slug)
    if (t && t.assertionResults.length && t.assertionResults.every((a) => a.status === 'passed')) errors.push(`${slug}: React starter passes every test; it should fail until implemented`)
  }
}

// ---------- Vanilla ----------
// jsdom runs page scripts through Node's vm module, which Bun doesn't fully
// implement, so the harness runs inside Vitest (on Node) and writes its results.

const jobs = slugs.flatMap((slug) =>
  (['solution', 'starter'] as const).map((variant) => ({ key: `${slug}/${variant}`, html: read(slug, `vanilla.${variant}.html`), tests: read(slug, 'vanilla.test.js') })),
)
const vanillaDir = join(work, 'vanilla')
mkdirSync(vanillaDir, { recursive: true })
writeFileSync(join(work, 'vanilla-jobs.json'), JSON.stringify(jobs))
writeFileSync(
  join(vanillaDir, 'run.test.mjs'),
  `import { test } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { JSDOM, VirtualConsole } from 'jsdom'
import { runUiTests } from ${JSON.stringify(join(root, 'src', 'fe', 'uiHarness.ts'))}

const mount = (html, beforeLoad) =>
  new Promise((resolve) => {
    const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(), beforeParse: beforeLoad })
    const done = () => resolve({ window: dom.window, dispose: () => dom.window.close() })
    if (dom.window.document.readyState === 'complete') done()
    else dom.window.addEventListener('load', done)
  })

test('vanilla UI questions', async () => {
  const out = {}
  for (const job of JSON.parse(readFileSync(${JSON.stringify(join(work, 'vanilla-jobs.json'))}, 'utf8'))) {
    out[job.key] = await runUiTests({ html: job.html, tests: job.tests, mount })
  }
  writeFileSync(${JSON.stringify(join(work, 'vanilla-results.json'))}, JSON.stringify(out))
}, 900000)
`,
)
writeFileSync(join(work, 'vitest.vanilla.config.mjs'), `export default { test: { environment: 'node', include: ['**/run.test.mjs'] } }\n`)

type UiRun = { loadError?: string; results: { name: string; pass: boolean; error?: string }[] }
let vanilla: Record<string, UiRun> = {}
if (slugs.length) {
  const run = spawnSync('npx', ['vitest', 'run', '--root', vanillaDir, '--config', join(work, 'vitest.vanilla.config.mjs')], { cwd: root, encoding: 'utf8' })
  const resultsFile = join(work, 'vanilla-results.json')
  if (!existsSync(resultsFile)) {
    console.error(run.stdout, run.stderr)
    throw new Error('the vanilla harness produced no results')
  }
  vanilla = JSON.parse(readFileSync(resultsFile, 'utf8'))
}

for (const slug of slugs) {
  const sol = vanilla[`${slug}/solution`]
  if (sol.loadError) {
    errors.push(`${slug}: vanilla tests could not start: ${sol.loadError}`)
    continue
  }
  if (sol.results.length < MIN_TESTS) errors.push(`${slug}: vanilla.test.js needs at least ${MIN_TESTS} tests (found ${sol.results.length})`)
  for (const r of sol.results) if (!r.pass) errors.push(`${slug}: vanilla solution fails "${r.name}": ${(r.error ?? '').split('\n')[0]}`)
  const st = vanilla[`${slug}/starter`]
  if (st.results.length && st.results.every((r) => r.pass)) errors.push(`${slug}: vanilla starter passes every test; it should fail until implemented`)
}

for (const e of errors) console.error(`error content/ui/${e}`)
console.log(`\n${slugs.length} UI questions checked (React + vanilla) — ${errors.length} errors`)
process.exit(errors.length ? 1 : 0)
