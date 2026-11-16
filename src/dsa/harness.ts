// Shared DSA harness. Pure JS with no DOM, so the same code runs in the
// browser worker (user submissions) and in Node/Bun at build time (computing
// expected outputs from reference solutions). Keep it dependency-free.

export class ListNode {
  val: number
  next: ListNode | null
  constructor(val = 0, next: ListNode | null = null) {
    this.val = val
    this.next = next
  }
}

export class TreeNode {
  val: number
  left: TreeNode | null
  right: TreeNode | null
  constructor(val = 0, left: TreeNode | null = null, right: TreeNode | null = null) {
    this.val = val
    this.left = left
    this.right = right
  }
}

// Binary heap exposed to solutions as a global, like LeetCode's JS runtime.
// `new PriorityQueue((a, b) => a - b)` is a min-heap; flip it for a max-heap.
export class PriorityQueue<T> {
  private heap: T[] = []
  private cmp: (a: T, b: T) => number
  constructor(compare: (a: T, b: T) => number = (a, b) => (a as number) - (b as number)) {
    this.cmp = compare
  }
  size() {
    return this.heap.length
  }
  isEmpty() {
    return this.heap.length === 0
  }
  peek(): T | undefined {
    return this.heap[0]
  }
  push(value: T) {
    const h = this.heap
    h.push(value)
    let i = h.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.cmp(h[i], h[parent]) >= 0) break
      ;[h[i], h[parent]] = [h[parent], h[i]]
      i = parent
    }
  }
  pop(): T | undefined {
    const h = this.heap
    if (h.length === 0) return undefined
    const top = h[0]
    const last = h.pop()!
    if (h.length) {
      h[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < h.length && this.cmp(h[l], h[m]) < 0) m = l
        if (r < h.length && this.cmp(h[r], h[m]) < 0) m = r
        if (m === i) break
        ;[h[i], h[m]] = [h[m], h[i]]
        i = m
      }
    }
    return top
  }
  toArray(): T[] {
    return [...this.heap]
  }
}

// ---------- I/O conversion ----------

// Param/return types that need conversion between JSON and live structures.
// Every other type string (number[], string, boolean, ...) passes through.
export const STRUCT_TYPES = ['ListNode', 'TreeNode', 'ListNode[]', 'CyclicList'] as const

const MAX_NODES = 200_000

export function toList(values: number[] | null | undefined): ListNode | null {
  if (!values || values.length === 0) return null
  const head = new ListNode(values[0])
  let cur = head
  for (let i = 1; i < values.length; i++) {
    cur.next = new ListNode(values[i])
    cur = cur.next
  }
  return head
}

export function fromList(head: ListNode | null | undefined): number[] {
  const out: number[] = []
  const seen = new Set<ListNode>()
  let cur = head ?? null
  while (cur) {
    if (seen.has(cur) || out.length > MAX_NODES) throw new Error('returned list contains a cycle')
    seen.add(cur)
    out.push(cur.val)
    cur = cur.next
  }
  return out
}

// [values, pos]: the tail links back to index `pos` (-1 = no cycle).
export function toCyclicList(input: [number[], number]): ListNode | null {
  const [values, pos] = input
  const head = toList(values)
  if (head && pos >= 0) {
    let tail = head
    let target: ListNode | null = null
    let i = 0
    for (let cur: ListNode | null = head; cur; cur = cur.next, i++) {
      if (i === pos) target = cur
      tail = cur
    }
    tail.next = target
  }
  return head
}

// LeetCode-style level order with nulls for missing children.
export function toTree(values: (number | null)[] | null | undefined): TreeNode | null {
  if (!values || values.length === 0 || values[0] === null) return null
  const root = new TreeNode(values[0])
  const queue: TreeNode[] = [root]
  let i = 1
  for (let q = 0; q < queue.length && i < values.length; q++) {
    const node = queue[q]
    const l = values[i++]
    if (l !== null && l !== undefined) {
      node.left = new TreeNode(l)
      queue.push(node.left)
    }
    if (i >= values.length) break
    const r = values[i++]
    if (r !== null && r !== undefined) {
      node.right = new TreeNode(r)
      queue.push(node.right)
    }
  }
  return root
}

export function fromTree(root: TreeNode | null | undefined): (number | null)[] {
  if (!root) return []
  const out: (number | null)[] = []
  const queue: (TreeNode | null)[] = [root]
  for (let q = 0; q < queue.length; q++) {
    if (queue.length > MAX_NODES) throw new Error('returned tree is too large or contains a cycle')
    const node = queue[q]
    if (node) {
      out.push(node.val)
      queue.push(node.left ?? null, node.right ?? null)
    } else {
      out.push(null)
    }
  }
  while (out.length && out[out.length - 1] === null) out.pop()
  return out
}

export function toValue(type: string, json: unknown): unknown {
  switch (type) {
    case 'ListNode':
      return toList(json as number[])
    case 'TreeNode':
      return toTree(json as (number | null)[])
    case 'ListNode[]':
      return (json as number[][]).map(toList)
    case 'CyclicList':
      return toCyclicList(json as [number[], number])
    default:
      return json
  }
}

export function fromValue(type: string, value: unknown): unknown {
  switch (type) {
    case 'ListNode':
      return fromList(value as ListNode | null)
    case 'TreeNode':
      return fromTree(value as TreeNode | null)
    case 'ListNode[]':
      return (value as (ListNode | null)[]).map(fromList)
    default:
      // Normalise to plain JSON so typed arrays, Sets, -0, etc. compare sanely.
      return value === undefined ? null : JSON.parse(JSON.stringify(value) ?? 'null')
  }
}

// ---------- Problem shape (subset the runner needs) ----------

export interface Param {
  name: string
  type: string
}

export interface MethodSig {
  name: string
  params: Param[]
  returns: string
}

export type CompareMode = 'exact' | 'unordered' | 'unordered-nested' | 'float' | 'checker'

export interface RunSpec {
  kind: 'function' | 'class'
  name: string // function name or class name
  params: Param[] // function params, or constructor params for classes
  returns: string
  methods?: MethodSig[]
  mutates?: number // function returns void; output is params[mutates] after the call
  compare: CompareMode
}

export interface FunctionTest {
  args: unknown[]
  expected?: unknown
  explain?: string
}

export interface ClassTest {
  ops: string[]
  args: unknown[][]
  expected?: unknown[]
  explain?: string
}

export type TestCase = FunctionTest | ClassTest

// ---------- Execution ----------

// Evaluates user (or reference) code and returns the named function/class.
// Code is plain JS here: TypeScript is stripped before it reaches this point.
export function loadEntry(code: string, name: string): unknown {
  const factory = new Function(
    'ListNode',
    'TreeNode',
    'PriorityQueue',
    `${code}\n;return typeof ${name} !== 'undefined' ? ${name} : undefined;`,
  )
  const entry = factory(ListNode, TreeNode, PriorityQueue)
  if (typeof entry !== 'function') {
    throw new Error(`Could not find ${name === capitalised(name) ? 'class' : 'function'} \`${name}\` in your code`)
  }
  return entry
}

function capitalised(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Runs one case and returns its JSON output. Inputs are deep-copied first so a
// solution that mutates its arguments can't corrupt the shared test data.
export async function runCase(spec: RunSpec, entry: unknown, test: TestCase): Promise<unknown> {
  if (spec.kind === 'class') {
    const t = test as ClassTest
    const Ctor = entry as new (...args: unknown[]) => Record<string, (...a: unknown[]) => unknown>
    const out: unknown[] = []
    let instance: Record<string, (...a: unknown[]) => unknown> | null = null
    for (let i = 0; i < t.ops.length; i++) {
      const op = t.ops[i]
      const rawArgs = structuredClone(t.args[i] ?? [])
      if (i === 0) {
        const args = spec.params.map((p, j) => toValue(p.type, rawArgs[j]))
        instance = new Ctor(...args)
        out.push(null)
        continue
      }
      const sig = spec.methods?.find((m) => m.name === op)
      if (!sig) throw new Error(`unknown operation ${op}`)
      if (!instance || typeof instance[op] !== 'function') throw new Error(`method \`${op}\` is not implemented`)
      const args = sig.params.map((p, j) => toValue(p.type, rawArgs[j]))
      const result = await instance[op](...args)
      out.push(sig.returns === 'void' ? null : fromValue(sig.returns, result))
    }
    return out
  }

  const t = test as FunctionTest
  const fn = entry as (...args: unknown[]) => unknown
  const raw = structuredClone(t.args)
  const args = spec.params.map((p, i) => toValue(p.type, raw[i]))
  const result = await fn(...args)
  if (spec.mutates !== undefined) {
    return fromValue(spec.params[spec.mutates].type, args[spec.mutates])
  }
  return fromValue(spec.returns, result)
}

// ---------- Comparison ----------

export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a === 'number' && typeof b === 'number') return a === b
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ak = Object.keys(a)
  const bk = Object.keys(b)
  if (ak.length !== bk.length) return false
  return ak.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

function floatEqual(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b))
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => floatEqual(x, b[i]))
  return deepEqual(a, b)
}

const key = (v: unknown) => JSON.stringify(v)
const sortByKey = (arr: unknown[]) => [...arr].sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0))

export type Checker = (args: unknown[], output: unknown, expected: unknown) => boolean | string

// Returns null when the output is accepted, otherwise a short reason.
export function compareOutput(
  mode: CompareMode,
  output: unknown,
  expected: unknown,
  args: unknown[],
  checker?: Checker,
): string | null {
  switch (mode) {
    case 'unordered':
      if (!Array.isArray(output)) return 'expected an array'
      return Array.isArray(expected) && deepEqual(sortByKey(output), sortByKey(expected)) ? null : 'wrong answer'
    case 'unordered-nested': {
      if (!Array.isArray(output)) return 'expected an array'
      const norm = (arr: unknown[]) => sortByKey(arr.map((x) => (Array.isArray(x) ? sortByKey(x) : x)))
      return Array.isArray(expected) && deepEqual(norm(output), norm(expected)) ? null : 'wrong answer'
    }
    case 'float':
      return floatEqual(output, expected) ? null : 'wrong answer'
    case 'checker': {
      if (!checker) return 'missing checker'
      const verdict = checker(structuredClone(args), output, expected)
      return verdict === true ? null : typeof verdict === 'string' ? verdict : 'wrong answer'
    }
    default:
      return deepEqual(output, expected) ? null : 'wrong answer'
  }
}

// ---------- Display ----------

export function formatValue(v: unknown): string {
  return JSON.stringify(v, (_k, val) => (val === undefined ? null : val)) ?? 'undefined'
}

export function formatArgs(spec: RunSpec, test: TestCase): string {
  if (spec.kind === 'class') {
    const t = test as ClassTest
    return `${formatValue(t.ops)}\n${formatValue(t.args)}`
  }
  const t = test as FunctionTest
  return spec.params.map((p, i) => `${p.name} = ${formatValue(t.args[i])}`).join('\n')
}

// ---------- Starter code ----------

const TS_DISPLAY: Record<string, string> = {
  ListNode: 'ListNode | null',
  TreeNode: 'TreeNode | null',
  'ListNode[]': 'Array<ListNode | null>',
  CyclicList: 'ListNode | null',
}
const tsType = (t: string) => TS_DISPLAY[t] ?? t
const jsDocType = (t: string) => tsType(t).replace(/\s/g, '')

export function starterCode(spec: RunSpec, lang: 'js' | 'ts'): string {
  const sig = (params: Param[], returns: string) =>
    lang === 'ts'
      ? `(${params.map((p) => `${p.name}: ${tsType(p.type)}`).join(', ')}): ${tsType(returns)}`
      : `(${params.map((p) => p.name).join(', ')})`
  const doc = (params: Param[], returns: string, indent = '') =>
    lang === 'ts'
      ? ''
      : `${indent}/**\n${params.map((p) => `${indent} * @param {${jsDocType(p.type)}} ${p.name}\n`).join('')}${indent} * @return {${jsDocType(returns)}}\n${indent} */\n`

  if (spec.kind === 'class') {
    const methods = (spec.methods ?? [])
      .map((m) => `${doc(m.params, m.returns, '  ')}  ${m.name}${sig(m.params, m.returns)} {\n\n  }`)
      .join('\n\n')
    const ctorDoc =
      lang === 'ts' || spec.params.length === 0
        ? ''
        : `  /**\n${spec.params.map((p) => `   * @param {${jsDocType(p.type)}} ${p.name}\n`).join('')}   */\n`
    const ctorSig =
      lang === 'ts'
        ? `(${spec.params.map((p) => `${p.name}: ${tsType(p.type)}`).join(', ')})`
        : `(${spec.params.map((p) => p.name).join(', ')})`
    return `class ${spec.name} {\n${ctorDoc}  constructor${ctorSig} {\n\n  }\n\n${methods}\n}\n`
  }

  const returns = spec.mutates !== undefined ? 'void' : spec.returns
  return `${doc(spec.params, returns)}function ${spec.name}${sig(spec.params, returns)} {\n\n}\n`
}

// Ambient declarations so Monaco's TS service knows the helper classes.
export const HELPER_DECLARATIONS = `declare class ListNode {
  val: number;
  next: ListNode | null;
  constructor(val?: number, next?: ListNode | null);
}
declare class TreeNode {
  val: number;
  left: TreeNode | null;
  right: TreeNode | null;
  constructor(val?: number, left?: TreeNode | null, right?: TreeNode | null);
}
/** Binary heap. Min-heap by default; pass (a, b) => b - a for a max-heap. */
declare class PriorityQueue<T = number> {
  constructor(compare?: (a: T, b: T) => number);
  size(): number;
  isEmpty(): boolean;
  peek(): T | undefined;
  push(value: T): void;
  pop(): T | undefined;
  toArray(): T[];
}
`
