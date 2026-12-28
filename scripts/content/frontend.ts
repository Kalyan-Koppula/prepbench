// Build step for the frontend first-round content:
//   content/js/<category>/<slug>/      JS coding questions (scenario tests)
//   content/output/<category>/<slug>.md "what gets logged?" questions
//   content/hooks/<slug>/              React hook questions (tested by check-hooks.ts)
//   content/ui/<slug>/                 machine-coding questions, React + vanilla (tested by check-ui.ts)
//   content/types/<slug>/              TypeScript type challenges
//   content/plans/<id>.md              study plans, lists and worksheets
// Every question is executed here: reference solutions must pass, starters
// must fail, output snippets are run to produce the expected log.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { parseHTML } from 'linkedom'
import { runJsTests, type DomFactory } from '../../src/fe/jsHarness.ts'
import { TYPE_TEST_HELPERS } from '../../src/fe/typeHelpers.ts'
import type {
  FeCategory,
  FrontendManifest,
  HookQuestionData,
  JsQuestionData,
  OutputQuestionData,
  Plan,
  PlanItem,
  TypeChallengeData,
  UiQuestionData,
} from '../../src/lib/contentTypes.ts'
import { DIFFICULTIES, highlight, IDENT_RE, isStringArray, parseFrontmatter, readIf, renderMarkdown, SLUG_RE, stripTypes, subdirs, type Problems } from './pipeline.ts'

const FREQUENCIES = ['high', 'medium', 'low']
const realSetTimeout = globalThis.setTimeout.bind(globalThis)
const realClearTimeout = globalThis.clearTimeout.bind(globalThis)

export interface FrontendBuild {
  manifest: FrontendManifest
  js: JsQuestionData[]
  output: OutputQuestionData[]
  hooks: HookQuestionData[]
  types: TypeChallengeData[]
  ui: UiQuestionData[]
}

type Scope = (path: string) => boolean

function checkCommon(where: string, fm: Record<string, unknown>, report: Problems) {
  if (typeof fm.title !== 'string' || !fm.title.trim()) report.err(where, 'title is required')
  if (!DIFFICULTIES.includes(fm.difficulty as never)) report.err(where, `difficulty must be one of ${DIFFICULTIES.join(', ')}`)
  if (typeof fm.order !== 'number') report.err(where, 'order (number) is required')
  if (!isStringArray(fm.tags ?? [])) report.err(where, 'tags must be a list of strings')
  if (!FREQUENCIES.includes(fm.frequency as string)) report.err(where, 'frequency must be high, medium or low (how often interviewers ask it)')
}

function checkHints(where: string, hints: unknown, report: Problems) {
  if (!isStringArray(hints) || hints.length < 1 || hints.length > 3) report.err(where, 'hints must be a list of 1-3 strings')
}

function loadCategories(dir: string, root: string, report: Problems, scope: Scope) {
  const cats: { id: string; title: string; order: number; summary: string; dir: string }[] = []
  for (const id of subdirs(dir)) {
    const cdir = join(dir, id)
    const where = relative(root, cdir)
    if (!scope(where)) continue
    const md = readIf(join(cdir, '_category.md'))
    if (!md) {
      report.err(where, 'missing _category.md')
      continue
    }
    const { data } = parseFrontmatter(md, where, report)
    if (typeof data.title !== 'string' || typeof data.order !== 'number' || typeof data.summary !== 'string')
      report.err(where, '_category.md needs title, order (number), summary')
    cats.push({ id, title: data.title, order: data.order, summary: data.summary, dir: cdir })
  }
  return cats.sort((a, b) => a.order - b.order)
}

const linkedomFactory: DomFactory = () => {
  const parsed = parseHTML('<!doctype html><html><head></head><body></body></html>') as unknown as { window: Record<string, unknown>; document: unknown }
  return { window: parsed.window, document: parsed.document }
}

// ---------- JS coding questions ----------

async function buildJs(root: string, report: Problems, scope: Scope) {
  const cats = loadCategories(join(root, 'content', 'js'), root, report, scope)
  const out: JsQuestionData[] = []
  const categories: FeCategory[] = []
  for (const cat of cats) {
    const before = out.length
    for (const slug of subdirs(cat.dir)) {
      const dir = join(cat.dir, slug)
      const where = relative(root, dir)
      if (!scope(where)) continue
      const q = await buildJsQuestion(dir, slug, cat.id, where, report)
      if (q) out.push(q)
    }
    categories.push({ id: cat.id, title: cat.title, order: cat.order, summary: cat.summary, count: out.length - before })
  }
  return { categories, questions: out }
}

async function buildJsQuestion(dir: string, slug: string, category: string, where: string, report: Problems): Promise<JsQuestionData | null> {
  const errorsBefore = report.errors.length
  if (!SLUG_RE.test(slug)) report.err(where, 'folder name must be kebab-case')
  const files = { problem: readIf(join(dir, 'problem.md')), editorial: readIf(join(dir, 'editorial.md')), starter: readIf(join(dir, 'starter.ts')), solution: readIf(join(dir, 'solution.ts')), tests: readIf(join(dir, 'tests.js')) }
  for (const [name, content] of Object.entries(files)) if (!content?.trim()) report.err(where, `missing ${name === 'tests' ? 'tests.js' : name === 'problem' || name === 'editorial' ? name + '.md' : name + '.ts'}`)
  if (report.errors.length > errorsBefore) return null
  const { data: fm, content: body } = parseFrontmatter(files.problem!, where, report)
  checkCommon(where, fm, report)
  checkHints(where, fm.hints, report)
  const exportsList = fm.exports
  if (!isStringArray(exportsList) || exportsList.length === 0 || exportsList.some((e) => !IDENT_RE.test(e))) report.err(where, 'exports must list the identifiers the solution defines, e.g. [debounce]')
  if (fm.dom !== undefined && typeof fm.dom !== 'boolean') report.err(where, 'dom must be true or false')
  for (const [file, src] of Object.entries({ 'starter.ts': files.starter, 'solution.ts': files.solution }))
    if (/^\s*(import|export)\b/m.test(src!)) report.err(where, `${file}: no import/export; just declare the function or class`)
  if (report.errors.length > errorsBefore) return null

  let starterJs: string, solutionJs: string
  try {
    starterJs = stripTypes(files.starter!)
    solutionJs = stripTypes(files.solution!)
  } catch (e) {
    report.err(where, `could not compile: ${(e as Error).message}`)
    return null
  }
  const dom = fm.dom === true ? linkedomFactory : undefined
  const run = (code: string, testTimeoutMs = 2000) => runJsTests({ userCode: code, exports: exportsList as string[], testsCode: files.tests!, realSetTimeout, realClearTimeout: (id) => realClearTimeout(id as never), dom, testTimeoutMs })

  const started = performance.now()
  const sol = await run(solutionJs)
  if (sol.loadError) report.err(where, `solution: ${sol.loadError}`)
  if (sol.results.length < 5) report.err(where, `tests.js needs at least 5 tests (found ${sol.results.length})`)
  for (const r of sol.results) if (r.status !== 'pass') report.err(where, `solution fails "${r.name}": ${r.error}`)
  if (performance.now() - started > 3000) report.warn(where, 'tests take over 3s against the solution; keep them fast')
  const names = new Set<string>()
  for (const r of sol.results) {
    if (names.has(r.name)) report.err(where, `duplicate test name "${r.name}"`)
    names.add(r.name)
  }

  // Starters only need to fail; don't wait out the full timeout on each test.
  const st = await run(starterJs, 300)
  if (st.loadError) report.err(where, `starter must load and define ${exportsList} (stub bodies are fine): ${st.loadError}`)
  else if (st.results.every((r) => r.status === 'pass')) report.err(where, 'starter passes every test; it should fail until implemented')
  if (report.errors.length > errorsBefore) return null

  return {
    slug,
    category,
    title: fm.title,
    difficulty: fm.difficulty,
    order: fm.order,
    tags: fm.tags ?? [],
    frequency: fm.frequency,
    exports: exportsList as string[],
    dom: fm.dom === true,
    hints: fm.hints,
    statementHtml: await renderMarkdown(body),
    editorialHtml: await renderMarkdown(files.editorial!),
    starter: { ts: files.starter!.trim() + '\n', js: starterJs },
    solution: { ts: files.solution!.trim() + '\n', js: solutionJs, tsHtml: await highlight(files.solution!.trim(), 'ts'), jsHtml: await highlight(solutionJs.trim(), 'js') },
    tests: files.tests!,
    testsHtml: await highlight(files.tests!.trim(), 'js'),
    testNames: sol.results.map((r) => r.name),
  }
}

// ---------- Output prediction ----------

function logValue(v: unknown): string | null {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v)
  if (typeof v === 'bigint') return `${v}n`
  if (typeof v === 'boolean' || v === undefined || v === null || typeof v === 'symbol') return String(v)
  return null // objects, arrays and functions print differently across consoles
}

export async function runSnippet(code: string): Promise<{ lines: string[]; error?: string }> {
  const lines: string[] = []
  let error: string | undefined
  const fail = (m: string) => (error ??= m)
  const timers = new Map<unknown, 'timeout' | 'interval'>()
  const log = (...args: unknown[]) => {
    const parts = args.map(logValue)
    if (parts.some((p) => p === null)) fail(`console.log was given an object, array or function (${args.map((a) => typeof a).join(', ')}); log primitives or JSON.stringify(...) so the output is the same in every console`)
    lines.push(parts.join(' '))
  }
  const sandbox: Record<string, unknown> = {
    console: { log, info: log, warn: () => fail('use console.log only'), error: () => fail('use console.log only') },
    setTimeout: (cb: () => void, ms?: number, ...a: unknown[]) => {
      const id = realSetTimeout(() => {
        timers.delete(id)
        try {
          cb(...(a as []))
        } catch (e) {
          fail(`a timer callback threw (${(e as Error)?.message}); catch errors and log them instead`)
        }
      }, ms)
      timers.set(id, 'timeout')
      return id
    },
    clearTimeout: (id: unknown) => {
      timers.delete(id)
      realClearTimeout(id as never)
    },
    setInterval: () => fail('setInterval is not allowed in output questions'),
    queueMicrotask,
    structuredClone,
  }
  const context = vm.createContext(sandbox)
  sandbox.window = vm.runInContext('this', context)
  const onRejection = (reason: unknown) => fail(`unhandled promise rejection (${(reason as Error)?.message ?? String(reason)}); catch it and log instead`)
  process.on('unhandledRejection', onRejection)
  try {
    if (/\b(require|process|setImmediate|import\s*\(|document|fetch|alert)\b/.test(code)) fail('snippet uses something unavailable in a plain browser script (require, process, setImmediate, document, fetch…)')
    new vm.Script(code, { filename: 'snippet.js' }).runInContext(context, { timeout: 1000 })
  } catch (e) {
    fail(`snippet threw: ${(e as Error)?.name}: ${(e as Error)?.message}; catch errors and log them instead`)
  }
  // Wait until no timers are pending and the microtask queue has drained.
  const deadline = Date.now() + 3000
  let quiet = 0
  while (Date.now() < deadline && quiet < 3) {
    await new Promise((r) => realSetTimeout(r, 5))
    quiet = timers.size === 0 ? quiet + 1 : 0
  }
  if (timers.size) fail('timers still pending after 3s; keep delays short')
  await new Promise((r) => realSetTimeout(r, 5))
  process.off('unhandledRejection', onRejection)
  return { lines, error }
}

const normalizeLines = (text: string) => {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, ''))
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}

async function buildOutput(root: string, report: Problems, scope: Scope) {
  const cats = loadCategories(join(root, 'content', 'output'), root, report, scope)
  const out: OutputQuestionData[] = []
  const categories: FeCategory[] = []
  for (const cat of cats) {
    const before = out.length
    for (const file of readdirSync(cat.dir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort()) {
      const slug = file.replace(/\.md$/, '')
      const where = relative(root, join(cat.dir, file))
      if (!scope(where)) continue
      const errorsBefore = report.errors.length
      if (!SLUG_RE.test(slug)) report.err(where, 'file name must be kebab-case')
      const { data: fm, content } = parseFrontmatter(readFileSync(join(cat.dir, file), 'utf8'), where, report)
      checkCommon(where, fm, report)
      if (typeof fm.expected !== 'string') report.err(where, 'expected (the console output you worked out by hand, one log per line) is required; use a YAML block: expected: |')
      const fence = content.match(/```js\n([\s\S]*?)```/)
      const explIdx = content.search(/^##\s+Explanation/m)
      if (!fence) report.err(where, 'needs one ```js code block with the snippet')
      if (explIdx === -1) report.err(where, 'needs a "## Explanation" section after the snippet')
      if (report.errors.length > errorsBefore) continue
      const code = fence![1]
      const lines = code.split('\n').length
      if (lines > 40) report.warn(where, `snippet is ${lines} lines; interview snippets are usually under 30`)
      const run = await runSnippet(code)
      if (run.error) report.err(where, run.error)
      const expected = normalizeLines(fm.expected)
      if (!run.error && JSON.stringify(expected) !== JSON.stringify(run.lines))
        report.err(where, `hand-written expected differs from the real output.\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(run.lines)}`)
      if (!run.error && run.lines.length === 0) report.err(where, 'snippet logs nothing')
      if (report.errors.length > errorsBefore) continue
      out.push({
        slug,
        category: cat.id,
        title: fm.title,
        difficulty: fm.difficulty,
        order: fm.order,
        tags: fm.tags ?? [],
        frequency: fm.frequency,
        code,
        codeHtml: await highlight(code.trimEnd(), 'js'),
        expected: run.lines,
        explanationHtml: await renderMarkdown(content.slice(explIdx).replace(/^##\s+Explanation\s*\n/, '')),
      })
    }
    categories.push({ id: cat.id, title: cat.title, order: cat.order, summary: cat.summary, count: out.length - before })
  }
  return { categories, questions: out }
}

// ---------- React hooks (behaviour checked by scripts/content/check-hooks.ts) ----------

async function buildHooks(root: string, report: Problems, scope: Scope) {
  const out: HookQuestionData[] = []
  for (const slug of subdirs(join(root, 'content', 'hooks'))) {
    const dir = join(root, 'content', 'hooks', slug)
    const where = relative(root, dir)
    if (!scope(where)) continue
    const errorsBefore = report.errors.length
    const files = { problem: readIf(join(dir, 'problem.md')), editorial: readIf(join(dir, 'editorial.md')), starter: readIf(join(dir, 'starter.js')), solution: readIf(join(dir, 'solution.js')), tests: readIf(join(dir, 'tests.js')) }
    for (const [name, content] of Object.entries(files)) if (!content?.trim()) report.err(where, `missing ${name}`)
    if (report.errors.length > errorsBefore) continue
    const { data: fm, content: body } = parseFrontmatter(files.problem!, where, report)
    checkCommon(where, fm, report)
    checkHints(where, fm.hints, report)
    if (typeof fm.hook !== 'string' || !/^use[A-Z]\w*$/.test(fm.hook)) report.err(where, 'hook must be the hook name, e.g. useDebounce')
    const hook = fm.hook as string
    if (files.starter && !new RegExp(`export\\s+(function\\s+${hook}\\b|const\\s+${hook}\\b|\\{[^}]*\\b${hook}\\b)`).test(files.starter)) report.err(where, `starter.js must export ${hook}`)
    if (files.tests && !files.tests.includes(`from './${hook}'`)) report.err(where, `tests.js must import { ${hook} } from './${hook}'`)
    if (report.errors.length > errorsBefore) continue
    out.push({
      slug,
      title: fm.title,
      difficulty: fm.difficulty,
      order: fm.order,
      tags: fm.tags ?? [],
      frequency: fm.frequency,
      hook,
      hints: fm.hints,
      statementHtml: await renderMarkdown(body),
      editorialHtml: await renderMarkdown(files.editorial!),
      starter: files.starter!,
      solution: files.solution!,
      solutionHtml: await highlight(files.solution!.trim(), 'jsx'),
      tests: files.tests!,
    })
  }
  return out.sort((a, b) => a.order - b.order)
}

// ---------- Machine-coding (UI) questions (behaviour checked by scripts/content/check-ui.ts) ----------

const UI_FILES = {
  problem: 'problem.md',
  editorial: 'editorial.md',
  reactStarter: 'react.starter.jsx',
  reactSolution: 'react.solution.jsx',
  reactTests: 'react.test.jsx',
  vanillaStarter: 'vanilla.starter.html',
  vanillaSolution: 'vanilla.solution.html',
  vanillaTests: 'vanilla.test.js',
} as const

async function buildUi(root: string, report: Problems, scope: Scope) {
  const out: UiQuestionData[] = []
  for (const slug of subdirs(join(root, 'content', 'ui'))) {
    const dir = join(root, 'content', 'ui', slug)
    const where = relative(root, dir)
    if (!scope(where)) continue
    const errorsBefore = report.errors.length
    if (!SLUG_RE.test(slug)) report.err(where, 'folder name must be kebab-case')
    const f = Object.fromEntries(Object.entries(UI_FILES).map(([k, file]) => [k, readIf(join(dir, file))])) as Record<keyof typeof UI_FILES, string | undefined>
    for (const [k, file] of Object.entries(UI_FILES)) if (!f[k as keyof typeof UI_FILES]?.trim()) report.err(where, `missing ${file}`)
    if (report.errors.length > errorsBefore) continue
    const { data: fm, content: body } = parseFrontmatter(f.problem!, where, report)
    checkCommon(where, fm, report)
    checkHints(where, fm.hints, report)
    if (typeof fm.category !== 'string' || !fm.category.trim()) report.err(where, 'category is required (a short label such as "State & lists")')
    for (const k of ['reactStarter', 'reactSolution'] as const) if (!/export\s+default\b/.test(f[k]!)) report.err(where, `${UI_FILES[k]} must \`export default\` the App component`)
    if (!/from\s+["']\.\/App["']/.test(f.reactTests!)) report.err(where, 'react.test.jsx must import App from "./App"')
    for (const k of ['vanillaStarter', 'vanillaSolution'] as const) if (!/<html[\s>]/i.test(f[k]!)) report.err(where, `${UI_FILES[k]} must be a whole HTML document`)
    if (/^\s*import\s/m.test(f.vanillaTests!)) report.err(where, 'vanilla.test.js runs with globals (render, screen, fireEvent, …); it must not import anything')
    if (report.errors.length > errorsBefore) continue
    out.push({
      id: slug,
      title: fm.title,
      difficulty: fm.difficulty,
      category: fm.category,
      order: fm.order,
      tags: fm.tags ?? [],
      frequency: fm.frequency,
      hints: fm.hints,
      statementHtml: await renderMarkdown(body),
      editorialHtml: await renderMarkdown(f.editorial!),
      react: { starter: f.reactStarter!, solution: f.reactSolution!, solutionHtml: await highlight(f.reactSolution!.trim(), 'jsx'), tests: f.reactTests! },
      vanilla: { starter: f.vanillaStarter!, solution: f.vanillaSolution!, solutionHtml: await highlight(f.vanillaSolution!.trim(), 'html'), tests: f.vanillaTests! },
    })
  }
  return out.sort((a, b) => a.order - b.order)
}

// ---------- TypeScript type challenges ----------


export function typeCheck(user: string, tests: string): { userErrors: string[]; testErrors: string[] } {
  const header = TYPE_TEST_HELPERS + '\n'
  const userStart = header.length
  const source = header + user + '\n\n' + tests + '\nexport {};\n'
  const testsStart = userStart + user.length + 2
  const fileName = '/challenge.ts'
  const options: ts.CompilerOptions = { strict: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts'], noEmit: true, skipLibCheck: true, noUnusedLocals: false }
  const host = ts.createCompilerHost(options)
  const original = host.getSourceFile.bind(host)
  host.getSourceFile = (name, lang, onErr, create) => (name === fileName ? ts.createSourceFile(fileName, source, lang) : original(name, lang, onErr, create))
  const program = ts.createProgram([fileName], options, host)
  const diags = [...program.getSyntacticDiagnostics(), ...program.getSemanticDiagnostics()].filter((d) => d.file?.fileName === fileName)
  const msg = (d: ts.Diagnostic) => {
    const { line } = d.file!.getLineAndCharacterOfPosition(d.start ?? 0)
    return `line ${line + 1}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`
  }
  return {
    userErrors: diags.filter((d) => (d.start ?? 0) < testsStart).map(msg),
    testErrors: diags.filter((d) => (d.start ?? 0) >= testsStart).map(msg),
  }
}

async function buildTypes(root: string, report: Problems, scope: Scope) {
  const out: TypeChallengeData[] = []
  for (const slug of subdirs(join(root, 'content', 'types'))) {
    const dir = join(root, 'content', 'types', slug)
    const where = relative(root, dir)
    if (!scope(where)) continue
    const errorsBefore = report.errors.length
    const files = { problem: readIf(join(dir, 'problem.md')), editorial: readIf(join(dir, 'editorial.md')), starter: readIf(join(dir, 'starter.ts')), solution: readIf(join(dir, 'solution.ts')), tests: readIf(join(dir, 'tests.ts')) }
    for (const [name, content] of Object.entries(files)) if (!content?.trim()) report.err(where, `missing ${name}`)
    if (report.errors.length > errorsBefore) continue
    const { data: fm, content: body } = parseFrontmatter(files.problem!, where, report)
    checkCommon(where, fm, report)
    checkHints(where, fm.hints, report)
    if ((files.tests!.match(/Expect<|ExpectFalse<|@ts-expect-error/g) ?? []).length < 4) report.err(where, 'tests.ts needs at least 4 assertions (Expect<Equal<…>>, ExpectFalse<…> or // @ts-expect-error cases)')
    const sol = typeCheck(files.solution!, files.tests!)
    if (sol.userErrors.length) report.err(where, `solution.ts has type errors: ${sol.userErrors.join('; ')}`)
    if (sol.testErrors.length) report.err(where, `solution fails tests: ${sol.testErrors.join('; ')}`)
    const st = typeCheck(files.starter!, files.tests!)
    if (st.userErrors.length) report.err(where, `starter.ts must type-check on its own: ${st.userErrors.join('; ')}`)
    if (st.testErrors.length === 0) report.err(where, 'starter passes every assertion; it should fail until implemented')
    if (report.errors.length > errorsBefore) continue
    out.push({
      slug,
      title: fm.title,
      difficulty: fm.difficulty,
      order: fm.order,
      tags: fm.tags ?? [],
      frequency: fm.frequency,
      hints: fm.hints,
      statementHtml: await renderMarkdown(body),
      editorialHtml: await renderMarkdown(files.editorial!),
      starter: files.starter!,
      solution: files.solution!,
      solutionHtml: await highlight(files.solution!.trim(), 'ts'),
      tests: files.tests!,
    })
  }
  return out.sort((a, b) => a.order - b.order)
}

// ---------- Plans, lists and worksheets ----------

const PLAN_KINDS = ['read', 'js', 'output', 'deck', 'hook', 'type', 'ui', 'problem', 'java'] as const

async function buildPlans(root: string, report: Problems, scope: Scope, known: Record<(typeof PLAN_KINDS)[number], Set<string>>, complete: boolean) {
  const dir = join(root, 'content', 'plans')
  const plans: Plan[] = []
  if (!existsSync(dir)) return plans
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const id = file.replace(/\.md$/, '')
    const where = `content/plans/${file}`
    if (!scope(where) && !scope('content/plans')) continue
    const { data, content } = parseFrontmatter(readFileSync(join(dir, file), 'utf8'), where, report)
    if (typeof data.title !== 'string' || typeof data.summary !== 'string' || typeof data.order !== 'number') report.err(where, 'needs title, summary, order (number)')
    if (!['plan', 'list', 'worksheet'].includes(data.kind)) report.err(where, 'kind must be plan, list or worksheet')
    const section = data.section ?? 'frontend'
    if (!['dsa', 'frontend', 'java'].includes(section)) report.err(where, 'section must be dsa, frontend or java')
    if (!Array.isArray(data.sections) || data.sections.length === 0) {
      report.err(where, 'sections must be a list of { title, items }')
      continue
    }
    const sections: Plan['sections'] = []
    for (const [si, sec] of (data.sections as { title?: unknown; items?: unknown }[]).entries()) {
      if (typeof sec?.title !== 'string') report.err(where, `section ${si}: title is required`)
      const items: PlanItem[] = []
      for (const [ii, raw] of ((sec?.items as Record<string, unknown>[]) ?? []).entries()) {
        const keys = Object.keys(raw ?? {})
        const kind = keys[0] as (typeof PLAN_KINDS)[number]
        if (keys.length !== 1 || !PLAN_KINDS.includes(kind) || typeof raw[kind] !== 'string') {
          report.err(where, `section ${si} item ${ii}: must be one of ${PLAN_KINDS.map((k) => `{${k}: slug}`).join(', ')}`)
          continue
        }
        const ref = raw[kind] as string
        // References are only checkable when all content is in scope.
        if (complete && !known[kind].has(ref)) report.err(where, `section ${si} item ${ii}: unknown ${kind} "${ref}"`)
        items.push({ kind, ref } as PlanItem)
      }
      if (!items.length) report.err(where, `section ${si}: needs at least one item`)
      sections.push({ title: String(sec?.title ?? ''), items })
    }
    plans.push({ id, title: data.title, summary: data.summary, order: data.order, kind: data.kind, section, introHtml: await renderMarkdown(content), sections })
  }
  return plans.sort((a, b) => a.order - b.order)
}

// ---------- Entry ----------

export async function buildFrontend(
  root: string,
  report: Problems,
  scope: Scope,
  context: { articles: Set<string>; decks: Set<string>; problems: Set<string>; javaExercises: Set<string>; complete: boolean },
): Promise<FrontendBuild> {
  // Starters routinely leave rejected promises unhandled; Node would treat
  // that as fatal during `vite build`. Output snippets install their own
  // listener on top of this one, so their checks still see rejections.
  const swallow = () => {}
  process.on('unhandledRejection', swallow)
  let js: Awaited<ReturnType<typeof buildJs>>
  let output: Awaited<ReturnType<typeof buildOutput>>
  try {
    js = await buildJs(root, report, scope)
    output = await buildOutput(root, report, scope)
  } finally {
    process.off('unhandledRejection', swallow)
  }
  const hooks = await buildHooks(root, report, scope)
  const types = await buildTypes(root, report, scope)
  const ui = await buildUi(root, report, scope)

  const dupes = (kind: string, slugs: string[]) => {
    const seen = new Set<string>()
    for (const s of slugs) {
      if (seen.has(s)) report.err(`content/${kind}`, `duplicate slug ${s}`)
      seen.add(s)
    }
  }
  dupes('js', js.questions.map((q) => q.slug))
  dupes('output', output.questions.map((q) => q.slug))

  const plans = await buildPlans(
    root,
    report,
    scope,
    {
      read: context.articles,
      js: new Set(js.questions.map((q) => q.slug)),
      output: new Set(output.questions.map((q) => q.slug)),
      deck: context.decks,
      hook: new Set(hooks.map((h) => h.slug)),
      type: new Set(types.map((t) => t.slug)),
      ui: new Set(ui.map((q) => q.id)),
      problem: context.problems,
      java: context.javaExercises,
    },
    context.complete,
  )

  const meta = <T extends { slug: string; title: string; difficulty: string; order: number; tags: string[]; frequency: string }>(x: T) => ({
    slug: x.slug,
    title: x.title,
    difficulty: x.difficulty,
    order: x.order,
    tags: x.tags,
    frequency: x.frequency,
  })
  const byCat = (cats: FeCategory[]) => (a: { category: string; order: number }, b: { category: string; order: number }) =>
    cats.findIndex((c) => c.id === a.category) - cats.findIndex((c) => c.id === b.category) || a.order - b.order
  js.questions.sort(byCat(js.categories))
  output.questions.sort(byCat(output.categories))

  return {
    manifest: {
      jsCategories: js.categories,
      jsQuestions: js.questions.map((q) => ({ ...meta(q), category: q.category })) as FrontendManifest['jsQuestions'],
      outputCategories: output.categories,
      outputQuestions: output.questions.map((q) => ({ ...meta(q), category: q.category })) as FrontendManifest['outputQuestions'],
      hooks: hooks.map((h) => ({ ...meta(h), hook: h.hook })) as FrontendManifest['hooks'],
      typeChallenges: types.map(meta) as FrontendManifest['typeChallenges'],
      plans,
    },
    js: js.questions,
    output: output.questions,
    hooks,
    types,
    ui,
  }
}
