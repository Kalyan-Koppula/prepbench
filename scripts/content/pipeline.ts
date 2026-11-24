// Build-time content pipeline. Reads /content, validates it, runs every
// reference solution to compute expected outputs, renders markdown to HTML
// with Shiki highlighting, and writes JSON the app lazy-loads. Nothing here
// ships to the browser: the client only sees the generated JSON.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import matter from 'gray-matter'

// gray-matter throws on malformed YAML; turn that into a content error.
export function parseFrontmatter(src: string, where: string, report: Problems) {
  try {
    return matter(src)
  } catch (e) {
    report.err(where, `frontmatter is not valid YAML: ${(e as Error).message.split('\n')[0]}`)
    return { data: {} as Record<string, never>, content: '' }
  }
}
import rehypeShiki from '@shikijs/rehype'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { codeToHtml, type BundledLanguage, type BundledTheme } from 'shiki'
import { transform } from 'sucrase'
import { unified } from 'unified'
import {
  compareOutput,
  formatArgs,
  formatValue,
  loadEntry,
  runCase,
  starterCode,
  type Checker,
  type ClassTest,
  type CompareMode,
  type FunctionTest,
  type MethodSig,
  type Param,
  type RunSpec,
  type TestCase,
} from '../../src/dsa/harness.ts'

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const
export const LISTS = ['neetcode150', 'striver', 'extra'] as const
const COMPARE_MODES: CompareMode[] = ['exact', 'unordered', 'unordered-nested', 'float', 'checker']
const SHIKI_THEMES: Record<'light' | 'dark', BundledTheme> = { light: 'github-light', dark: 'github-dark-dimmed' }
const SHIKI_LANGS: BundledLanguage[] = ['js', 'ts', 'jsx', 'tsx', 'html', 'css', 'json', 'bash', 'python', 'java', 'xml', 'yaml', 'sql', 'properties', 'dockerfile']

// ---------- Types written to src/generated ----------

import { createHash } from 'node:crypto'
import { primitives } from '../../src/content/primitives.ts'
import { questions as uiQuestions } from '../../src/content/questions.ts'
import { buildFrontend, type FrontendBuild } from './frontend.ts'
import type { Access, ArticleData, ArticleMeta, Exercise, Manifest, PatternMeta, Plan, ProblemData, QuizDeckData, TrackMeta } from '../../src/lib/contentTypes.ts'
export type { ArticleData, ArticleMeta, Manifest, PatternMeta, ProblemData, TrackMeta }

// ---------- Markdown ----------

let processorPromise: Promise<(md: string) => Promise<string>> | null = null

function markdownRenderer() {
  processorPromise ??= (async () => {
    const processor = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeSlug)
      .use(rehypeShiki, {
        themes: SHIKI_THEMES,
        langs: SHIKI_LANGS,
        defaultLanguage: 'text',
        fallbackLanguage: 'text',
        defaultColor: false,
      })
      .use(rehypeStringify)
    return async (md: string) => String(await processor.process(md))
  })()
  return processorPromise
}

export async function renderMarkdown(md: string) {
  return (await markdownRenderer())(md)
}

export async function highlight(code: string, lang: string) {
  return codeToHtml(code, { lang, themes: SHIKI_THEMES, defaultColor: false })
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ---------- Helpers ----------

export function stripTypes(ts: string): string {
  const js = transform(ts, { transforms: ['typescript'], disableESTransforms: true }).code
  return js.replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

export function readIf(path: string) {
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined
}

export function subdirs(dir: string) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isDirectory())
    .sort()
}

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/

export class Problems {
  errors: string[] = []
  warnings: string[] = []
  err(where: string, msg: string) {
    this.errors.push(`${where}: ${msg}`)
  }
  warn(where: string, msg: string) {
    this.warnings.push(`${where}: ${msg}`)
  }
}

export function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string')
}

function parseParams(where: string, raw: unknown, report: Problems, label: string): Param[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) {
    report.err(where, `${label} must be a list of { name, type }`)
    return []
  }
  return raw.map((p, i) => {
    const name = (p as Param)?.name
    const type = (p as Param)?.type
    if (typeof name !== 'string' || !IDENT_RE.test(name)) report.err(where, `${label}[${i}].name is not a valid identifier`)
    if (typeof type !== 'string' || !type.trim()) report.err(where, `${label}[${i}].type is required (quote it in YAML, e.g. "number[]")`)
    return { name: String(name), type: String(type) }
  })
}

// ---------- Problems ----------

async function buildProblem(dir: string, patternId: string, root: string, report: Problems): Promise<ProblemData | null> {
  const slug = dir.split('/').pop()!
  const where = relative(root, dir)
  const errorsBefore = report.errors.length

  if (!SLUG_RE.test(slug)) report.err(where, 'folder name must be kebab-case')

  const problemMd = readIf(join(dir, 'problem.md'))
  const editorialMd = readIf(join(dir, 'editorial.md'))
  const solutionTs = readIf(join(dir, 'solution.ts'))
  const testsJson = readIf(join(dir, 'tests.json'))
  const checkerTs = readIf(join(dir, 'checker.ts'))
  const bruteTs = readIf(join(dir, 'brute.ts'))
  for (const [file, content] of Object.entries({ 'problem.md': problemMd, 'editorial.md': editorialMd, 'solution.ts': solutionTs, 'tests.json': testsJson })) {
    if (!content?.trim()) report.err(where, `missing ${file}`)
  }
  if (!problemMd || !editorialMd || !solutionTs || !testsJson) return null

  const { data: fm, content: body } = parseFrontmatter(problemMd, where, report)

  if (typeof fm.title !== 'string' || !fm.title.trim()) report.err(where, 'title is required')
  if (!DIFFICULTIES.includes(fm.difficulty)) report.err(where, `difficulty must be one of ${DIFFICULTIES.join(', ')}`)
  if (typeof fm.order !== 'number') report.err(where, 'order (number) is required')
  const lists = fm.lists ?? []
  if (!isStringArray(lists) || lists.some((l) => !(LISTS as readonly string[]).includes(l)))
    report.err(where, `lists must be a subset of ${LISTS.join(', ')}`)
  const tags = fm.tags ?? []
  if (!isStringArray(tags)) report.err(where, 'tags must be a list of strings')
  const hints = fm.hints ?? []
  if (!isStringArray(hints) || hints.length < 1 || hints.length > 3) report.err(where, 'hints must be a list of 1-3 strings')
  if (fm.complexity && (typeof fm.complexity.time !== 'string' || typeof fm.complexity.space !== 'string'))
    report.err(where, 'complexity must be { time, space } strings')
  if (fm.leetcode !== undefined && (typeof fm.leetcode !== 'string' || !SLUG_RE.test(fm.leetcode)))
    report.err(where, 'leetcode must be the kebab-case LeetCode slug')

  const kind = fm.kind ?? 'function'
  if (kind !== 'function' && kind !== 'class') report.err(where, 'kind must be function or class')
  const name = kind === 'class' ? fm.class : fm.function
  if (typeof name !== 'string' || !IDENT_RE.test(name)) report.err(where, kind === 'class' ? 'class name is required' : 'function name is required')

  const compare: CompareMode = fm.compare ?? 'exact'
  if (!COMPARE_MODES.includes(compare)) report.err(where, `compare must be one of ${COMPARE_MODES.join(', ')}`)
  if (compare === 'checker' && !checkerTs) report.err(where, 'compare: checker requires checker.ts')

  const params = parseParams(where, fm.params, report, 'params')
  let methods: MethodSig[] | undefined
  if (kind === 'class') {
    if (!Array.isArray(fm.methods) || fm.methods.length === 0) report.err(where, 'class problems need methods')
    methods = (fm.methods ?? []).map((m: MethodSig, i: number) => {
      if (typeof m?.name !== 'string' || !IDENT_RE.test(m.name)) report.err(where, `methods[${i}].name invalid`)
      if (typeof m?.returns !== 'string') report.err(where, `methods[${i}].returns is required (use "void")`)
      return { name: m?.name, params: parseParams(where, m?.params, report, `methods[${i}].params`), returns: m?.returns ?? 'void' }
    })
  } else if (typeof fm.returns !== 'string' && fm.mutates === undefined) {
    report.err(where, 'returns is required (or mutates: <param index> for in-place problems)')
  }
  if (fm.mutates !== undefined && (typeof fm.mutates !== 'number' || !params[fm.mutates]))
    report.err(where, 'mutates must be the index of a param')

  const spec: RunSpec = {
    kind,
    name,
    params,
    returns: fm.returns ?? 'void',
    ...(methods ? { methods } : {}),
    ...(fm.mutates !== undefined ? { mutates: fm.mutates } : {}),
    compare,
  }

  if (!/##\s+Constraints/i.test(body)) report.err(where, 'problem.md needs a "## Constraints" section')
  if (/###?\s+Example/i.test(body)) report.err(where, 'do not write examples in problem.md; they are generated from sample tests')

  // Tests
  let tests: { sample: TestCase[]; hidden: TestCase[] } = { sample: [], hidden: [] }
  try {
    tests = JSON.parse(testsJson)
  } catch (e) {
    report.err(where, `tests.json is not valid JSON: ${(e as Error).message}`)
  }
  if (!Array.isArray(tests.sample) || tests.sample.length < 2) report.err(where, 'tests.json needs at least 2 sample tests')
  if (!Array.isArray(tests.hidden) || tests.hidden.length < 6) report.err(where, 'tests.json needs at least 6 hidden tests')
  const all = [...(tests.sample ?? []), ...(tests.hidden ?? [])]
  all.forEach((t, i) => {
    if (kind === 'class') {
      const c = t as ClassTest
      if (!isStringArray(c.ops) || !Array.isArray(c.args) || c.ops.length !== c.args.length)
        report.err(where, `test ${i}: class tests need ops[] and args[] of equal length`)
      else if (c.ops[0] !== name) report.err(where, `test ${i}: first op must be the constructor "${name}"`)
    } else {
      const f = t as FunctionTest
      if (!Array.isArray(f.args) || f.args.length !== params.length)
        report.err(where, `test ${i}: args must be an array with one entry per param (${params.length})`)
    }
  })
  ;(tests.sample ?? []).forEach((t, i) => {
    if (!('expected' in t)) report.err(where, `sample ${i}: write the hand-computed "expected" for every sample test`)
  })
  const seen = new Set<string>()
  all.forEach((t, i) => {
    const k = JSON.stringify(kind === 'class' ? [(t as ClassTest).ops, (t as ClassTest).args] : (t as FunctionTest).args)
    if (seen.has(k)) report.warn(where, `test ${i} duplicates an earlier test`)
    seen.add(k)
  })

  if (report.errors.length > errorsBefore) return null

  for (const [file, src] of Object.entries({ 'solution.ts': solutionTs, 'checker.ts': checkerTs, 'brute.ts': bruteTs })) {
    if (src && /\b(private|public|protected|readonly)\s+\w/.test(src))
      report.err(where, `${file}: don't use private/public/protected/readonly — they strip to awkward JS; declare fields explicitly`)
    if (src && /^\s*(export|import)\b/m.test(src)) report.err(where, `${file}: no import/export; just declare the function or class`)
  }
  if (report.errors.length > errorsBefore) return null

  // Run the reference solution to compute expected outputs.
  let solutionJs = ''
  let checker: Checker | undefined
  let checkerJs: string | undefined
  try {
    solutionJs = stripTypes(solutionTs)
    if (checkerTs) {
      checkerJs = stripTypes(checkerTs)
      checker = loadEntry(checkerJs, 'check') as Checker
    }
  } catch (e) {
    report.err(where, `could not compile solution/checker: ${(e as Error).message}`)
    return null
  }
  let entry: unknown
  try {
    entry = loadEntry(solutionJs, name)
  } catch (e) {
    report.err(where, `solution.ts: ${(e as Error).message}`)
    return null
  }
  let brute: unknown
  if (bruteTs) {
    try {
      brute = loadEntry(stripTypes(bruteTs), name)
    } catch (e) {
      report.err(where, `brute.ts: ${(e as Error).message}`)
    }
  }

  const finalize = async (t: TestCase, label: string): Promise<TestCase | null> => {
    const args = kind === 'class' ? [] : (t as FunctionTest).args
    let out: unknown
    const started = performance.now()
    try {
      out = await runCase(spec, entry, t)
    } catch (e) {
      report.err(where, `${label}: reference solution threw: ${(e as Error).message}`)
      return null
    }
    const ms = performance.now() - started
    if (ms > 1500) report.warn(where, `${label}: reference solution took ${Math.round(ms)}ms; keep tests small enough to run in the browser`)

    if ('expected' in t && t.expected !== undefined) {
      const reason = compareOutput(compare, out, t.expected, args, checker)
      if (reason) report.err(where, `${label}: hand-written expected ${formatValue(t.expected)} but solution returned ${formatValue(out)} (${reason})`)
    }
    if (compare === 'checker') {
      const reason = compareOutput('checker', out, undefined, args, checker)
      if (reason) report.err(where, `${label}: checker rejected the reference solution's output: ${reason}`)
      // The hand-written sample is what users see as the example output, so
      // it must be a valid answer in its own right.
      if ('expected' in t && t.expected !== undefined) {
        const sampleReason = compareOutput('checker', t.expected, undefined, args, checker)
        if (sampleReason) report.err(where, `${label}: checker rejected the hand-written expected ${formatValue(t.expected)}: ${sampleReason}`)
      }
    }
    if (brute) {
      try {
        const b = await runCase(spec, brute, t)
        const reason = compareOutput(compare, b, out, args, checker)
        if (reason) report.err(where, `${label}: brute.ts returned ${formatValue(b)} but solution returned ${formatValue(out)}`)
      } catch (e) {
        report.err(where, `${label}: brute.ts threw: ${(e as Error).message}`)
      }
    }
    return { ...t, expected: 'expected' in t && t.expected !== undefined && compare === 'checker' ? t.expected : out } as TestCase
  }

  const sample: TestCase[] = []
  for (const [i, t] of tests.sample.entries()) {
    const r = await finalize(t, `sample ${i}`)
    if (r) sample.push(r)
  }
  const hidden: TestCase[] = []
  for (const [i, t] of tests.hidden.entries()) {
    const r = await finalize(t, `hidden ${i}`)
    if (r) hidden.push(r)
  }
  if (report.errors.length > errorsBefore) return null

  // Render statement with generated examples between description and constraints.
  const [desc, ...rest] = body.split(/(?=^##\s+Constraints)/im)
  const examplesHtml = sample
    .map((t, i) => {
      const lines = `<span class="ex-k">Input</span>\n${escapeHtml(formatArgs(spec, t))}\n<span class="ex-k">Output</span>\n${escapeHtml(formatValue(t.expected))}`
      const explain = t.explain ? `<p class="ex-explain">${escapeHtml(t.explain)}</p>` : ''
      return `<figure class="example"><figcaption>Example ${i + 1}</figcaption><pre>${lines}</pre>${explain}</figure>`
    })
    .join('\n')
  const statementHtml = (await renderMarkdown(desc)) + `\n<div class="examples">${examplesHtml}</div>\n` + (await renderMarkdown(rest.join('')))

  const solutionJsPretty = stripTypes(solutionTs)
  return {
    slug,
    title: fm.title,
    difficulty: fm.difficulty,
    pattern: patternId,
    order: fm.order,
    lists,
    tags,
    spec,
    leetcode: fm.leetcode,
    hints,
    complexity: fm.complexity,
    statementHtml,
    editorialHtml: await renderMarkdown(editorialMd),
    solution: {
      ts: solutionTs.trim() + '\n',
      js: solutionJsPretty,
      tsHtml: await highlight(solutionTs.trim(), 'ts'),
      jsHtml: await highlight(solutionJsPretty.trim(), 'js'),
    },
    ...(bruteTs ? { brute: { tsHtml: await highlight(bruteTs.trim(), 'ts'), jsHtml: await highlight(stripTypes(bruteTs).trim(), 'js') } } : {}),
    starter: { ts: starterCode(spec, 'ts'), js: starterCode(spec, 'js') },
    ...(checkerJs ? { checker: checkerJs } : {}),
    tests: { sample, hidden },
  }
}

// ---------- Articles ----------

function readingMinutes(md: string) {
  return Math.max(1, Math.round(md.split(/\s+/).length / 220))
}

function tocFrom(html: string) {
  return [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => ({ id: m[1], text: m[2].replace(/<[^>]+>/g, '') }))
}

// ---------- Orchestration ----------

export interface BuildResult {
  manifest: Manifest
  exercises: Exercise[]
  patternArticles: Record<string, string> // pattern id -> cheat sheet html
  problems: ProblemData[]
  articles: ArticleData[]
  quizDecks: QuizDeckData[]
  frontend: FrontendBuild
  errors: string[]
  warnings: string[]
}

export async function buildContent(root: string, opts: { only?: string[] } = {}): Promise<BuildResult> {
  const report = new Problems()
  const inScope = (path: string) => !opts.only?.length || opts.only.some((o) => path.startsWith(o) || o.startsWith(path))

  const patterns: PatternMeta[] = []
  const problems: ProblemData[] = []
  const patternArticles: Record<string, string> = {}
  const dsaRoot = join(root, 'content', 'dsa')

  for (const patternId of subdirs(dsaRoot)) {
    const pdir = join(dsaRoot, patternId)
    const where = relative(root, pdir)
    if (!inScope(where)) continue
    const pmd = readIf(join(pdir, '_pattern.md'))
    if (!pmd) {
      report.err(where, 'missing _pattern.md')
      continue
    }
    const { data, content } = parseFrontmatter(pmd, where, report)
    if (typeof data.title !== 'string' || typeof data.order !== 'number' || typeof data.summary !== 'string')
      report.err(where, '_pattern.md needs title, order (number), summary')
    patternArticles[patternId] = await renderMarkdown(content)
    const before = problems.length
    for (const slug of subdirs(pdir)) {
      const dir = join(pdir, slug)
      if (!inScope(relative(root, dir))) continue
      const p = await buildProblem(dir, patternId, root, report)
      if (p) problems.push(p)
    }
    patterns.push({ id: patternId, title: data.title, order: data.order, summary: data.summary, problemCount: problems.length - before })
  }

  const slugCount = new Map<string, number>()
  for (const p of problems) slugCount.set(p.slug, (slugCount.get(p.slug) ?? 0) + 1)
  for (const [slug, n] of slugCount) if (n > 1) report.err('content/dsa', `duplicate problem slug ${slug}`)

  const tracks: TrackMeta[] = []
  const articles: ArticleData[] = []
  const artRoot = join(root, 'content', 'articles')
  for (const trackId of subdirs(artRoot)) {
    const tdir = join(artRoot, trackId)
    const where = relative(root, tdir)
    if (!inScope(where)) continue
    const tmd = readIf(join(tdir, '_track.md'))
    if (!tmd) {
      report.err(where, 'missing _track.md')
      continue
    }
    const { data: td } = parseFrontmatter(tmd, where, report)
    if (typeof td.title !== 'string' || typeof td.order !== 'number' || typeof td.summary !== 'string')
      report.err(where, '_track.md needs title, order (number), summary')
    const section = td.section ?? 'frontend'
    if (!['frontend', 'java', 'ai'].includes(section)) report.err(where, 'section must be frontend, java or ai')
    if (td.week !== undefined && typeof td.week !== 'number') report.err(where, 'week must be a number')
    tracks.push({ id: trackId, title: td.title, order: td.order, summary: td.summary, section, ...(td.week !== undefined ? { week: td.week } : {}) })
    for (const file of readdirSync(tdir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort()) {
      const slug = file.replace(/\.md$/, '')
      const fwhere = `${where}/${file}`
      if (!SLUG_RE.test(slug)) report.err(fwhere, 'file name must be kebab-case')
      const { data, content } = parseFrontmatter(readFileSync(join(tdir, file), 'utf8'), fwhere, report)
      if (typeof data.title !== 'string' || typeof data.order !== 'number' || typeof data.summary !== 'string') {
        report.err(fwhere, 'needs title, order (number), summary')
        continue
      }
      const html = await renderMarkdown(content)
      articles.push({ slug, title: data.title, track: trackId, order: data.order, summary: data.summary, readMinutes: readingMinutes(content), html, toc: tocFrom(html) })
    }
  }

  // Quiz decks: content/quiz/<deck>.md, one "## question" section per card.
  const quizDecks: QuizDeckData[] = []
  const quizRoot = join(root, 'content', 'quiz')
  const trackIds = new Set(tracks.map((t) => t.id))
  if (existsSync(quizRoot)) {
    for (const file of readdirSync(quizRoot).filter((f) => f.endsWith('.md')).sort()) {
      const id = file.replace(/\.md$/, '')
      const where = `content/quiz/${file}`
      if (!inScope(where) && !inScope('content/quiz')) continue
      if (!SLUG_RE.test(id)) report.err(where, 'file name must be kebab-case')
      const { data, content } = parseFrontmatter(readFileSync(join(quizRoot, file), 'utf8'), where, report)
      if (typeof data.title !== 'string' || typeof data.order !== 'number' || typeof data.summary !== 'string' || typeof data.module !== 'string') {
        report.err(where, 'needs title, order (number), module (track id), summary')
        continue
      }
      if (!trackIds.has(data.module)) (opts.only?.length ? report.warn : report.err).call(report, where, `module "${data.module}" is not a track id${opts.only?.length ? ' (in this scope)' : ''}`)
      const sections = content.split(/^## +/m).slice(1)
      if (sections.length < 10) report.err(where, `a deck needs at least 10 cards, found ${sections.length}`)
      const cards = []
      const seenQ = new Set<string>()
      for (const sec of sections) {
        const nl = sec.indexOf('\n')
        const question = (nl === -1 ? sec : sec.slice(0, nl)).trim()
        const answer = nl === -1 ? '' : sec.slice(nl + 1).trim()
        if (!question) report.err(where, 'empty question heading')
        if (answer.length < 20) report.err(where, `answer for "${question.slice(0, 40)}" is too short`)
        if (answer.length > 2500) report.warn(where, `answer for "${question.slice(0, 40)}" is long for a flashcard`)
        if (seenQ.has(question)) report.err(where, `duplicate question "${question.slice(0, 40)}"`)
        seenQ.add(question)
        const cardId = createHash('sha1').update(question).digest('hex').slice(0, 10)
        const questionHtml = (await renderMarkdown(question)).replace(/^<p>|<\/p>\s*$/g, '').trim()
        cards.push({ id: cardId, question, questionHtml, answerHtml: await renderMarkdown(answer) })
      }
      quizDecks.push({ id, title: data.title, order: data.order, module: data.module, summary: data.summary, cardCount: cards.length, cards })
    }
  }
  quizDecks.sort((a, b) => a.order - b.order)
  const seenAcross = new Map<string, string>()
  for (const d of quizDecks) {
    for (const c of d.cards) {
      const k = c.question.toLowerCase()
      if (seenAcross.has(k)) report.err(`content/quiz/${d.id}.md`, `question also in ${seenAcross.get(k)}: "${c.question.slice(0, 50)}"`)
      else seenAcross.set(k, d.id)
    }
  }

  // Exercises: java/exercises/*.json, written alongside the companion repo.
  const exercises: Exercise[] = []
  const exRoot = join(root, 'java', 'exercises')
  if (existsSync(exRoot) && inScope('java/exercises')) {
    const seenIds = new Set<string>()
    for (const file of readdirSync(exRoot).filter((f) => f.endsWith('.json')).sort()) {
      const where = `java/exercises/${file}`
      let list: Exercise[]
      try {
        list = JSON.parse(readFileSync(join(exRoot, file), 'utf8'))
      } catch (e) {
        report.err(where, `invalid JSON: ${(e as Error).message}`)
        continue
      }
      if (!Array.isArray(list)) {
        report.err(where, 'must be a JSON array')
        continue
      }
      list.forEach((e, i) => {
        for (const k of ['id', 'module', 'title', 'path', 'test', 'goal', 'interview'] as const) {
          if (typeof e[k] !== 'string' || !e[k].trim()) report.err(where, `exercise ${i}: ${k} is required`)
        }
        if (!SLUG_RE.test(e.id ?? '')) report.err(where, `exercise ${i}: id must be kebab-case`)
        if (seenIds.has(e.id)) report.err(where, `duplicate exercise id ${e.id}`)
        seenIds.add(e.id)
        if (!trackIds.has(e.module)) (opts.only?.length ? report.warn : report.err).call(report, where, `exercise ${e.id}: module "${e.module}" is not a track id${opts.only?.length ? ' (in this scope)' : ''}`)
        if (e.path && !existsSync(join(root, 'java', e.path))) report.err(where, `exercise ${e.id}: java/${e.path} does not exist`)
        exercises.push({ id: e.id, module: e.module, title: e.title, path: e.path, test: e.test, goal: e.goal, interview: e.interview })
      })
    }
  }

  const articleSlugs = new Set<string>()
  for (const a of articles) {
    if (articleSlugs.has(a.slug)) report.err('content/articles', `duplicate article slug ${a.slug}`)
    articleSlugs.add(a.slug)
  }

  const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order
  patterns.sort(byOrder)
  tracks.sort(byOrder)
  const patternIndex = new Map(patterns.map((p, i) => [p.id, i]))
  problems.sort((a, b) => patternIndex.get(a.pattern)! - patternIndex.get(b.pattern)! || a.order - b.order)
  const trackIndex = new Map(tracks.map((t, i) => [t.id, i]))
  articles.sort((a, b) => trackIndex.get(a.track)! - trackIndex.get(b.track)! || a.order - b.order)

  const frontend = await buildFrontend(root, report, inScope, {
    articles: new Set(articles.map((a) => a.slug)),
    decks: new Set(quizDecks.map((d) => d.id)),
    problems: new Set(problems.map((p) => p.slug)),
    uiQuestions: new Set(uiQuestions.map((q) => q.id)),
    javaExercises: new Set(exercises.map((e) => e.id)),
    complete: !opts.only?.length,
  })

  // Generated paths: DSA lists by pattern and the Java four-week plan.
  const generated: Plan[] = []
  const byPattern = (filter: (p: ProblemData) => boolean) =>
    patterns
      .map((pt) => ({ title: pt.title, items: problems.filter((p) => p.pattern === pt.id && filter(p)).map((p) => ({ kind: 'problem' as const, ref: p.slug })) }))
      .filter((s) => s.items.length)
  const nc = problems.filter((p) => p.lists.includes('neetcode150'))
  if (nc.length) {
    generated.push({ id: 'dsa-neetcode-150', title: 'NeetCode 150', summary: `The ${nc.length} NeetCode 150 problems, pattern by pattern.`, order: 2, kind: 'list', section: 'dsa', generated: true, introHtml: await renderMarkdown('Work through one pattern at a time: read its cheat sheet, then solve its problems in order. Easy ones first is fine; skipping ahead to Hards early is not.'), sections: byPattern((p) => p.lists.includes('neetcode150')) })
    // Essentials: about half of each pattern's NeetCode problems, earliest first.
    const target = 75
    const quota = new Map(patterns.map((pt) => [pt.id, Math.max(2, Math.round((nc.filter((p) => p.pattern === pt.id).length * target) / nc.length))]))
    let picked = patterns.flatMap((pt) => nc.filter((p) => p.pattern === pt.id).sort((a, b) => a.order - b.order).slice(0, quota.get(pt.id)))
    while (picked.length > target) {
      const counts = new Map<string, number>()
      for (const p of picked) counts.set(p.pattern, (counts.get(p.pattern) ?? 0) + 1)
      const biggest = [...counts].sort((a, b) => b[1] - a[1])[0][0]
      const drop = [...picked].reverse().find((p) => p.pattern === biggest)!
      picked = picked.filter((p) => p !== drop)
    }
    const ess = new Set(picked.map((p) => p.slug))
    generated.push({ id: 'dsa-essentials-75', title: `Essentials ${ess.size}`, summary: 'The core of every pattern, for when time is short.', order: 1, kind: 'plan', section: 'dsa', generated: true, introHtml: await renderMarkdown('Roughly half of each pattern, easiest first. If you finish this and keep it reviewed, you have seen every shape an interviewer is likely to draw from.'), sections: byPattern((p) => ess.has(p.slug)) })
  }
  const st = problems.filter((p) => p.lists.includes('striver'))
  if (st.length) generated.push({ id: 'dsa-striver', title: "Striver's SDE sheet", summary: `The ${st.length} problems from Striver's sheet, grouped by pattern.`, order: 3, kind: 'list', section: 'dsa', generated: true, introHtml: '', sections: byPattern((p) => p.lists.includes('striver')) })

  const javaTracks = tracks.filter((t) => t.section === 'java' && t.week).sort((a, b) => a.order - b.order)
  if (javaTracks.length) {
    const weeks = [...new Set(javaTracks.map((t) => t.week!))].sort((a, b) => a - b)
    generated.push({
      id: 'java-four-weeks',
      title: 'Java in four weeks',
      summary: 'Read each module, drill its deck, and make its exercises pass.',
      order: 1,
      kind: 'plan',
      section: 'java',
      generated: true,
      introHtml: await renderMarkdown('About 90 minutes a day. Each module is read, then drilled with its flashcards, then practised in the companion repo (`java/`). Mark an exercise done once its tests pass locally.'),
      sections: weeks.map((w) => ({
        title: `Week ${w}: ${javaTracks.filter((t) => t.week === w).map((t) => t.title).join(', ')}`,
        items: javaTracks
          .filter((t) => t.week === w)
          .flatMap((t) => [
            ...articles.filter((a) => a.track === t.id).map((a) => ({ kind: 'read' as const, ref: a.slug })),
            ...exercises.filter((e) => e.module === t.id).map((e) => ({ kind: 'java' as const, ref: e.id })),
            ...quizDecks.filter((d) => d.module === t.id).map((d) => ({ kind: 'deck' as const, ref: d.id })),
          ]),
      })),
    })
  }
  const allPlans = [...generated, ...frontend.manifest.plans].sort((a, b) => a.section.localeCompare(b.section) || a.order - b.order)

  const manifest: Manifest = {
    patterns,
    problems: problems.map(({ slug, title, difficulty, pattern, order, lists, tags }) => ({ slug, title, difficulty, pattern, order, lists, tags })),
    tracks,
    articles: articles.map(({ slug, title, track, order, summary, readMinutes }) => ({ slug, title, track, order, summary, readMinutes })),
    quizDecks: quizDecks.map(({ cards: _cards, ...meta }) => meta),
    exercises: exercises.map(({ id, module, title, path, test }) => ({ id, module, title, path, test })),
    frontend: frontend.manifest,
    ui: uiQuestions.map(({ id, title, difficulty, category }) => ({ id, title, difficulty, category })),
    primitives: primitives.map(({ id, name }) => ({ id, name })),
    plans: allPlans,
  }
  return { manifest, exercises, patternArticles, problems, articles, quizDecks, frontend, errors: report.errors, warnings: report.warnings }
}

// ---------- Access: the free sample and locked previews ----------
// The first FREE_PER_COLLECTION items of every collection (a DSA pattern, a JS
// or output category, an article track, a Java module, …) are free: their
// full JSON goes in the public bundle and their pages are indexable. Every
// other item gets a preview in the public bundle (list metadata, the first
// paragraph, and the path of its full version) and its full JSON is written
// under _locked/, which the Vite plugin emits to /_c/ behind the Worker.
export const FREE_PER_COLLECTION = 2

function firstOfEach<T>(items: T[], group: (item: T) => string, n = FREE_PER_COLLECTION): T[] {
  const seen = new Map<string, number>()
  return items.filter((item) => {
    const g = group(item)
    const count = seen.get(g) ?? 0
    seen.set(g, count + 1)
    return count < n
  })
}

const firstParagraph = (html: string) => html.match(/<p>[\s\S]*?<\/p>/)?.[0] ?? ''
const textParagraph = (s: string) => (s.trim() ? `<p>${escapeHtml(s.trim())}</p>` : '')

export function freeKeys(result: BuildResult): Set<string> {
  const m = result.manifest
  const f = m.frontend
  const tracks = new Map(m.tracks.map((t) => [t.id, t]))
  return new Set([
    ...firstOfEach(m.problems, (p) => p.pattern).map((p) => `dsa:${p.slug}`),
    ...m.patterns.slice(0, FREE_PER_COLLECTION).map((p) => `pattern:${p.id}`),
    ...firstOfEach(f.jsQuestions, (q) => q.category).map((q) => `js:${q.slug}`),
    ...firstOfEach(f.outputQuestions, (q) => q.category).map((q) => `output:${q.slug}`),
    ...f.hooks.slice(0, FREE_PER_COLLECTION).map((q) => `hook:${q.slug}`),
    ...f.typeChallenges.slice(0, FREE_PER_COLLECTION).map((q) => `type:${q.slug}`),
    ...m.ui.slice(0, FREE_PER_COLLECTION).map((q) => `ui:${q.id}`),
    ...firstOfEach(m.exercises, (e) => e.module).map((e) => `java:${e.id}`),
    ...firstOfEach(
      m.articles.filter((a) => tracks.has(a.track)),
      (a) => a.track,
    ).map((a) => `article:${a.slug}`),
    ...m.quizDecks.slice(0, FREE_PER_COLLECTION).map((d) => `deck:${d.id}`),
    ...m.primitives.slice(0, FREE_PER_COLLECTION).map((p) => `primitive:${p.id}`),
  ])
}

export function writeGenerated(outDir: string, result: BuildResult) {
  rmSync(outDir, { recursive: true, force: true })
  const free = freeKeys(result)
  const lockedPaths: string[] = []
  const write = (path: string, data: unknown) => {
    mkdirSync(join(outDir, path, '..'), { recursive: true })
    writeFileSync(join(outDir, path), JSON.stringify(data))
  }
  // Free: the full item in the public bundle. Locked: a preview there, and
  // the full item under _locked/ with a content hash in its name.
  const item = (key: string, dir: string, id: string, page: string, full: unknown, meta: object, introHtml: string) => {
    if (free.has(key)) return write(`${dir}/${id}.json`, full)
    const json = JSON.stringify(full)
    const file = `${dir}/${id}.${createHash('sha256').update(json).digest('hex').slice(0, 10)}.json`
    write(`_locked/${file}`, full)
    write(`${dir}/${id}.json`, { ...meta, locked: true, introHtml, full: `/_c/${file}` })
    lockedPaths.push(page)
  }

  const m = result.manifest
  const metaOf = <T extends { slug?: string; id?: string }>(list: T[]) => new Map(list.map((x) => [(x.slug ?? x.id)!, x]))
  const problemMeta = metaOf(m.problems)
  for (const p of result.problems) item(`dsa:${p.slug}`, 'problems', p.slug, `/problems/${p.slug}`, p, problemMeta.get(p.slug)!, firstParagraph(p.statementHtml))
  for (const [id, html] of Object.entries(result.patternArticles)) item(`pattern:${id}`, 'patterns', id, `/problems/patterns/${id}`, { id, html }, { id }, firstParagraph(html))
  const articleMeta = metaOf(m.articles)
  for (const a of result.articles) item(`article:${a.slug}`, 'articles', a.slug, `/read/${a.slug}`, a, articleMeta.get(a.slug)!, firstParagraph(a.html))
  for (const d of result.quizDecks) {
    const { cards: _cards, ...meta } = d
    item(`deck:${d.id}`, 'quiz', d.id, `/quiz/${d.id}`, d, meta, '')
  }
  const fe = m.frontend
  const feKinds = [
    ['js', 'js', '/frontend/js', metaOf(fe.jsQuestions)],
    ['output', 'output', '/frontend/output', metaOf(fe.outputQuestions)],
    ['hooks', 'hook', '/frontend/hooks', metaOf(fe.hooks)],
    ['types', 'type', '/frontend/types', metaOf(fe.typeChallenges)],
  ] as const
  for (const [dir, kind, route, meta] of feKinds) {
    for (const q of result.frontend[dir]) {
      const intro = 'statementHtml' in q ? firstParagraph(q.statementHtml) : ''
      item(`${kind}:${q.slug}`, dir, q.slug, `${route}/${q.slug}`, q, meta.get(q.slug)!, intro)
    }
  }
  const uiMeta = metaOf(m.ui)
  for (const q of uiQuestions) item(`ui:${q.id}`, 'ui', q.id, `/frontend/questions/${q.id}`, q, uiMeta.get(q.id)!, textParagraph(q.problem))
  const exMeta = metaOf(m.exercises)
  for (const e of result.exercises) item(`java:${e.id}`, 'java', e.id, `/java/exercises/${e.id}`, e, exMeta.get(e.id)!, textParagraph(e.goal))

  // Primitives are one page: the free ones in full, the rest by name and
  // definition, and the whole set behind /_c/ for approved accounts.
  const all = JSON.stringify(primitives)
  const allFile = `primitives/all.${createHash('sha256').update(all).digest('hex').slice(0, 10)}.json`
  write(`_locked/${allFile}`, primitives)
  write('primitives.json', {
    full: `/_c/${allFile}`,
    items: primitives.map((p) => (free.has(`primitive:${p.id}`) ? p : { id: p.id, name: p.name, definition: p.definition, locked: true })),
  })
  lockedPaths.push('/frontend/primitives')

  write('manifest.json', m)
  const access: Access = { free: [...free].sort() }
  write('access.json', access)
  write('locked-pages.json', lockedPaths.sort())
}
