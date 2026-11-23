// Checks the content editor runs in the browser before publishing. They catch
// what would certainly fail the build (bad front matter, broken JSON, syntax
// errors, missing required fields). The repo's CI runs the full pipeline
// (every reference solution against its tests) before anything merges.
import { load } from 'js-yaml'
import { transform } from 'sucrase'

export interface Issue {
  path: string
  message: string
}

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

export function splitFrontMatter(md: string): { yaml: string; body: string; hasFront: boolean } {
  const m = md.match(FRONT)
  if (!m) return { yaml: '', body: md, hasFront: false }
  return { yaml: m[1], body: md.slice(m[0].length).replace(/^\r?\n/, ''), hasFront: true }
}

export function joinFrontMatter(yaml: string, body: string, hasFront: boolean): string {
  if (!hasFront && !yaml.trim()) return body
  return `---\n${yaml.replace(/\s+$/, '')}\n---\n\n${body.replace(/^\s+/, '')}`
}

type Rule = { test: RegExp; required: string[]; body?: (body: string) => string | null }

const RULES: Rule[] = [
  { test: /^dsa\/[^/]+\/_pattern\.md$/, required: ['title', 'order', 'summary'] },
  {
    test: /^dsa\/[^/]+\/[^/]+\/problem\.md$/,
    required: ['title', 'difficulty', 'order', 'lists', 'tags', 'params', 'hints', 'complexity'],
    body: (b) => (/^##\s+Constraints/m.test(b) ? null : 'Needs a "## Constraints" section.'),
  },
  { test: /^articles\/[^/]+\/_track\.md$/, required: ['title', 'order', 'summary'] },
  { test: /^articles\/[^/]+\/[^/]+\.md$/, required: ['title', 'order', 'summary'] },
  { test: /^(js|output)\/[^/]+\/_category\.md$/, required: ['title', 'order'] },
  { test: /^js\/[^/]+\/[^/]+\/problem\.md$/, required: ['title', 'difficulty', 'order', 'tags', 'frequency', 'exports', 'hints'] },
  { test: /^output\/[^/]+\/[^/]+\.md$/, required: ['title', 'difficulty', 'order', 'tags', 'frequency', 'expected'], body: (b) => (/^```js/m.test(b) ? null : 'Needs a ```js snippet.') },
  { test: /^hooks\/[^/]+\/problem\.md$/, required: ['title', 'difficulty', 'order', 'hook'] },
  { test: /^types\/[^/]+\/problem\.md$/, required: ['title', 'difficulty', 'order'] },
  { test: /^quiz\/[^/]+\.md$/, required: ['title', 'order', 'module', 'summary'], body: (b) => (/^##\s+\S/m.test(b) ? null : 'A deck needs at least one "## question" card.') },
  { test: /^plans\/[^/]+\.md$/, required: ['title', 'summary', 'order', 'kind', 'sections'] },
]

function checkMarkdown(path: string, md: string, out: Issue[]) {
  const { yaml, body, hasFront } = splitFrontMatter(md)
  const rule = RULES.find((r) => r.test.test(path))
  let data: Record<string, unknown> = {}
  if (hasFront) {
    try {
      data = (load(yaml) as Record<string, unknown>) ?? {}
      if (typeof data !== 'object' || Array.isArray(data)) throw new Error('front matter must be key: value pairs')
    } catch (e) {
      out.push({ path, message: `Front matter: ${(e as Error).message.split('\n')[0]}` })
      return
    }
  }
  if (!rule) return
  if (rule.required.length && !hasFront) out.push({ path, message: 'Missing front matter (--- … ---).' })
  const missing = rule.required.filter((k) => data[k] === undefined || data[k] === null || data[k] === '')
  if (missing.length) out.push({ path, message: `Front matter is missing: ${missing.join(', ')}.` })
  if (data.difficulty !== undefined && !['Easy', 'Medium', 'Hard'].includes(String(data.difficulty))) out.push({ path, message: 'difficulty must be Easy, Medium or Hard.' })
  if (data.order !== undefined && typeof data.order !== 'number') out.push({ path, message: 'order must be a number.' })
  const bodyIssue = rule.body?.(body)
  if (bodyIssue) out.push({ path, message: bodyIssue })
}

function checkTests(path: string, json: unknown, out: Issue[]) {
  const t = json as { sample?: unknown; hidden?: unknown }
  if (!Array.isArray(t.sample) || !t.sample.length) out.push({ path, message: 'Needs a non-empty "sample" array.' })
  if (t.hidden !== undefined && !Array.isArray(t.hidden)) out.push({ path, message: '"hidden" must be an array.' })
  for (const [i, c] of [...((t.sample as unknown[]) ?? []), ...((t.hidden as unknown[]) ?? [])].entries()) {
    if (!c || typeof c !== 'object' || !Array.isArray((c as { args?: unknown }).args)) {
      out.push({ path, message: `Test ${i + 1} needs an "args" array.` })
      break
    }
  }
}

export function validateFile(path: string, content: string): Issue[] {
  const out: Issue[] = []
  if (path.endsWith('.md')) checkMarkdown(path, content, out)
  else if (path.endsWith('.json')) {
    try {
      const json = JSON.parse(content)
      if (/^dsa\/.+\/tests\.json$/.test(path)) checkTests(path, json, out)
    } catch (e) {
      out.push({ path, message: `JSON: ${(e as Error).message}` })
    }
  } else if (/\.(ts|tsx|js|jsx)$/.test(path)) {
    try {
      transform(content, { transforms: path.endsWith('.ts') || path.endsWith('.tsx') ? ['typescript', 'jsx'] : ['jsx'], disableESTransforms: true, filePath: path })
    } catch (e) {
      out.push({ path, message: `Syntax: ${(e as Error).message.split('\n')[0]}` })
    }
    if (/^dsa\/.+\/(solution|brute)\.ts$/.test(path) && /^\s*(import|export)\s/m.test(content)) out.push({ path, message: 'No import/export in DSA solutions.' })
  }
  return out
}
