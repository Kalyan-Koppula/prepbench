// Test harness for frontend JS coding questions ("implement debounce",
// "Promise.all polyfill", "getElementsByClassName"...). Pure JS: runs in the
// browser worker for user submissions and in Node/Bun at build time to verify
// reference solutions and starters. Tests are scenario scripts written with a
// small Jest-like API plus a fake clock, so timer-based questions are exact.

// ---------- Fake clock ----------

interface Timer {
  id: number
  at: number
  interval?: number
  cb: (...args: unknown[]) => void
  args: unknown[]
}

export interface FakeClock {
  now(): number
  tick(ms: number): void
  tickAsync(ms: number): Promise<void>
  runAll(): void
  runAllAsync(): Promise<void>
  flush(): Promise<void>
  pending(): number
  globals: {
    setTimeout: (cb: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => number
    clearTimeout: (id?: number) => void
    setInterval: (cb: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => number
    clearInterval: (id?: number) => void
    Date: DateConstructor
    performance: { now(): number }
  }
}

// Start well above zero so code that treats a timestamp of 0 as "never"
// behaves the same here as in a browser.
const CLOCK_START = 1_700_000_000_000

export function createClock(realSetTimeout: (cb: () => void, ms: number) => unknown): FakeClock {
  let now = CLOCK_START
  let nextId = 1
  const timers = new Map<number, Timer>()

  const add = (cb: Timer['cb'], ms: number | undefined, args: unknown[], interval: boolean) => {
    if (typeof cb !== 'function') throw new TypeError('setTimeout/setInterval callback must be a function')
    const delay = Math.max(0, Number(ms) || 0)
    const id = nextId++
    timers.set(id, { id, at: now + delay, cb, args, ...(interval ? { interval: Math.max(1, delay) } : {}) })
    return id
  }

  const next = (limit: number) => {
    let best: Timer | undefined
    for (const t of timers.values()) {
      if (t.at <= limit && (!best || t.at < best.at || (t.at === best.at && t.id < best.id))) best = t
    }
    return best
  }

  const fire = (t: Timer) => {
    now = Math.max(now, t.at)
    if (t.interval !== undefined) t.at = now + t.interval
    else timers.delete(t.id)
    t.cb(...t.args)
  }

  const flush = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0))

  const RealDate = Date
  class FakeDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(now)
      else super(...(args as [number]))
    }
    static now() {
      return now
    }
  }

  const MAX_STEPS = 100_000
  return {
    now: () => now,
    tick(ms) {
      const target = now + Math.max(0, ms)
      for (let steps = 0; ; steps++) {
        if (steps > MAX_STEPS) throw new Error('clock.tick: too many timers fired (runaway interval?)')
        const t = next(target)
        if (!t) break
        fire(t)
      }
      now = target
    },
    async tickAsync(ms) {
      const target = now + Math.max(0, ms)
      await flush()
      for (let steps = 0; ; steps++) {
        if (steps > MAX_STEPS) throw new Error('clock.tickAsync: too many timers fired (runaway interval?)')
        const t = next(target)
        if (!t) break
        fire(t)
        await flush()
      }
      now = target
    },
    runAll() {
      for (let steps = 0; timers.size; steps++) {
        if (steps > MAX_STEPS) throw new Error('clock.runAll: timers keep rescheduling (an interval never cleared?)')
        fire(next(Infinity)!)
      }
    },
    async runAllAsync() {
      await flush()
      for (let steps = 0; timers.size; steps++) {
        if (steps > MAX_STEPS) throw new Error('clock.runAllAsync: timers keep rescheduling (an interval never cleared?)')
        fire(next(Infinity)!)
        await flush()
      }
    },
    flush,
    pending: () => timers.size,
    globals: {
      setTimeout: (cb, ms, ...args) => add(cb, ms, args, false),
      clearTimeout: (id) => void (id !== undefined && timers.delete(id)),
      setInterval: (cb, ms, ...args) => add(cb, ms, args, true),
      clearInterval: (id) => void (id !== undefined && timers.delete(id)),
      Date: FakeDate as unknown as DateConstructor,
      performance: { now: () => now - CLOCK_START },
    },
  }
}

// ---------- Values: equality and formatting ----------

export function format(v: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (typeof v === 'string') return depth ? JSON.stringify(v) : JSON.stringify(v)
  if (typeof v === 'bigint') return `${v}n`
  if (typeof v === 'symbol') return v.toString()
  if (typeof v === 'function') return `[Function ${v.name || 'anonymous'}]`
  if (v === null || typeof v !== 'object') return Object.is(v, -0) ? '-0' : String(v)
  if (seen.has(v)) return '[Circular]'
  if (depth > 4) return Array.isArray(v) ? '[…]' : '{…}'
  seen.add(v)
  try {
    if (v instanceof Date) return `Date(${isNaN(v.getTime()) ? 'Invalid' : v.toISOString()})`
    if (v instanceof RegExp) return String(v)
    if (v instanceof Error) return `${v.name}: ${v.message}`
    if (v instanceof Map) return `Map {${[...v].map(([k, x]) => `${format(k, depth + 1, seen)} => ${format(x, depth + 1, seen)}`).join(', ')}}`
    if (v instanceof Set) return `Set {${[...v].map((x) => format(x, depth + 1, seen)).join(', ')}}`
    if (typeof (v as { then?: unknown }).then === 'function') return 'Promise {…}'
    if (Array.isArray(v)) return `[${v.map((x) => format(x, depth + 1, seen)).join(', ')}]`
    const tag = (v as { nodeType?: number; nodeName?: string }).nodeType ? `<${(v as { nodeName: string }).nodeName.toLowerCase()}>` : ''
    if (tag) return tag
    const ctor = Object.getPrototypeOf(v)?.constructor?.name
    const body = Object.keys(v)
      .map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${format((v as Record<string, unknown>)[k], depth + 1, seen)}`)
      .join(', ')
    return `${ctor && ctor !== 'Object' ? ctor + ' ' : ''}{${body}}`
  } finally {
    seen.delete(v)
  }
}

export function deepEqual(a: unknown, b: unknown, seen = new Map<object, object>()): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (seen.get(a) === b) return true
  seen.set(a, b)
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  if (a instanceof RegExp || b instanceof RegExp) return String(a) === String(b)
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false
    for (const [k, v] of a) if (!b.has(k) || !deepEqual(v, b.get(k), seen)) return false
    return true
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false
    outer: for (const x of a) {
      if (b.has(x)) continue
      for (const y of b) if (deepEqual(x, y, seen)) continue outer
      return false
    }
    return true
  }
  if (Array.isArray(a)) {
    const bb = b as unknown[]
    if (a.length !== bb.length) return false
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], bb[i], seen)) return false
    return true
  }
  // Like Jest's toEqual: keys whose value is undefined are ignored.
  const keys = (o: object) => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined)
  const ak = keys(a)
  const bk = keys(b)
  if (ak.length !== bk.length) return false
  return ak.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], seen))
}

// ---------- Spies ----------

export interface Spy {
  (...args: unknown[]): unknown
  mock: { calls: unknown[][]; results: { type: 'return' | 'throw'; value: unknown }[]; contexts: unknown[] }
  mockImplementation(impl: (...args: unknown[]) => unknown): Spy
  mockImplementationOnce(impl: (...args: unknown[]) => unknown): Spy
  mockReturnValue(v: unknown): Spy
  mockReturnValueOnce(v: unknown): Spy
  mockResolvedValue(v: unknown): Spy
  mockRejectedValue(v: unknown): Spy
  mockClear(): Spy
  _isSpy: true
}

export function createSpy(impl?: (...args: unknown[]) => unknown): Spy {
  let current = impl
  const once: ((...args: unknown[]) => unknown)[] = []
  const spy = function (this: unknown, ...args: unknown[]) {
    spy.mock.calls.push(args)
    spy.mock.contexts.push(this)
    const f = once.shift() ?? current
    try {
      const value = f ? f.apply(this, args) : undefined
      spy.mock.results.push({ type: 'return', value })
      return value
    } catch (e) {
      spy.mock.results.push({ type: 'throw', value: e })
      throw e
    }
  } as Spy
  spy.mock = { calls: [], results: [], contexts: [] }
  spy._isSpy = true
  spy.mockImplementation = (f) => ((current = f), spy)
  spy.mockImplementationOnce = (f) => (once.push(f), spy)
  spy.mockReturnValue = (v) => ((current = () => v), spy)
  spy.mockReturnValueOnce = (v) => (once.push(() => v), spy)
  spy.mockResolvedValue = (v) => ((current = () => Promise.resolve(v)), spy)
  spy.mockRejectedValue = (v) => ((current = () => Promise.reject(v)), spy)
  spy.mockClear = () => ((spy.mock = { calls: [], results: [], contexts: [] }), spy)
  return spy
}

// ---------- expect ----------

class AssertionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AssertionError'
  }
}

type Matchers = Record<string, (...args: never[]) => void | Promise<void>>

function makeMatchers(actual: unknown, negate: boolean): Matchers {
  const check = (pass: boolean, msg: string, notMsg: string) => {
    if (pass === negate) throw new AssertionError(negate ? notMsg : msg)
  }
  const A = () => format(actual)
  const spyOf = () => {
    if (!actual || !(actual as Spy)._isSpy) throw new AssertionError(`expected a spy created with fn(), got ${A()}`)
    return actual as Spy
  }
  return {
    toBe: (e: unknown) =>
      check(
        Object.is(actual, e),
        typeof e === 'object' && e !== null && format(e) === A() ? `expected the same object (${format(e)}), but received a different one that looks identical` : `expected ${format(e)}, received ${A()}`,
        `expected value not to be ${format(e)}`,
      ),
    toEqual: (e: unknown) => check(deepEqual(actual, e), `expected ${format(e)}\nreceived ${A()}`, `expected value not to equal ${format(e)}`),
    toStrictEqual: (e: unknown) => check(deepEqual(actual, e), `expected ${format(e)}\nreceived ${A()}`, `expected value not to equal ${format(e)}`),
    toBeTruthy: () => check(!!actual, `expected a truthy value, received ${A()}`, `expected a falsy value, received ${A()}`),
    toBeFalsy: () => check(!actual, `expected a falsy value, received ${A()}`, `expected a truthy value, received ${A()}`),
    toBeNull: () => check(actual === null, `expected null, received ${A()}`, 'expected value not to be null'),
    toBeUndefined: () => check(actual === undefined, `expected undefined, received ${A()}`, 'expected value not to be undefined'),
    toBeDefined: () => check(actual !== undefined, 'expected a defined value, received undefined', `expected undefined, received ${A()}`),
    toBeNaN: () => check(Number.isNaN(actual), `expected NaN, received ${A()}`, 'expected value not to be NaN'),
    toBeInstanceOf: (C: new (...a: never[]) => unknown) =>
      check(actual instanceof C, `expected an instance of ${C?.name}, received ${A()}`, `expected value not to be an instance of ${C?.name}`),
    toContain: (item: unknown) => {
      const ok = typeof actual === 'string' ? actual.includes(String(item)) : Array.isArray(actual) || actual instanceof Set ? [...(actual as Iterable<unknown>)].includes(item) : false
      check(ok, `expected ${A()} to contain ${format(item)}`, `expected ${A()} not to contain ${format(item)}`)
    },
    toContainEqual: (item: unknown) => {
      const ok = Array.isArray(actual) && actual.some((x) => deepEqual(x, item))
      check(ok, `expected ${A()} to contain an item equal to ${format(item)}`, `expected ${A()} not to contain ${format(item)}`)
    },
    toHaveLength: (n: number) => {
      const len = (actual as { length?: number } | null)?.length
      check(len === n, `expected length ${n}, received ${format(len)}`, `expected length not to be ${n}`)
    },
    toHaveProperty: (path: string | string[], ...value: unknown[]) => {
      const parts = Array.isArray(path) ? path : path.split('.')
      let cur: unknown = actual
      let has = true
      for (const p of parts) {
        if (cur !== null && cur !== undefined && p in Object(cur)) cur = (cur as Record<string, unknown>)[p]
        else {
          has = false
          break
        }
      }
      const ok = has && (value.length === 0 || deepEqual(cur, value[0]))
      check(ok, `expected ${A()} to have property ${parts.join('.')}${value.length ? ` = ${format(value[0])}` : ''}`, `expected ${A()} not to have property ${parts.join('.')}`)
    },
    toBeGreaterThan: (n: number) => check((actual as number) > n, `expected ${A()} > ${n}`, `expected ${A()} not > ${n}`),
    toBeGreaterThanOrEqual: (n: number) => check((actual as number) >= n, `expected ${A()} >= ${n}`, `expected ${A()} not >= ${n}`),
    toBeLessThan: (n: number) => check((actual as number) < n, `expected ${A()} < ${n}`, `expected ${A()} not < ${n}`),
    toBeLessThanOrEqual: (n: number) => check((actual as number) <= n, `expected ${A()} <= ${n}`, `expected ${A()} not <= ${n}`),
    toBeCloseTo: (n: number, digits = 2) =>
      check(Math.abs((actual as number) - n) < 10 ** -digits / 2, `expected ${A()} to be close to ${n}`, `expected ${A()} not to be close to ${n}`),
    toMatch: (re: RegExp | string) =>
      check(typeof actual === 'string' && (typeof re === 'string' ? actual.includes(re) : re.test(actual)), `expected ${A()} to match ${String(re)}`, `expected ${A()} not to match ${String(re)}`),
    toThrow: (expected?: string | RegExp | (new (...a: never[]) => Error)) => {
      if (typeof actual !== 'function') throw new AssertionError('toThrow expects a function: expect(() => …).toThrow()')
      let thrown: unknown
      let didThrow = false
      try {
        ;(actual as () => unknown)()
      } catch (e) {
        didThrow = true
        thrown = e
      }
      const msg = thrown instanceof Error ? thrown.message : String(thrown)
      const matches =
        didThrow &&
        (expected === undefined ||
          (typeof expected === 'string' && msg.includes(expected)) ||
          (expected instanceof RegExp && expected.test(msg)) ||
          (typeof expected === 'function' && thrown instanceof expected))
      check(
        !!matches,
        didThrow ? `expected the error to match ${String(expected)}, but it threw ${format(thrown)}` : 'expected the function to throw, but it returned normally',
        `expected the function not to throw, but it threw ${format(thrown)}`,
      )
    },
    toHaveBeenCalled: () => {
      const s = spyOf()
      check(s.mock.calls.length > 0, 'expected the spy to have been called', `expected the spy not to be called, but it was called ${s.mock.calls.length} time(s)`)
    },
    toHaveBeenCalledTimes: (n: number) => {
      const s = spyOf()
      check(s.mock.calls.length === n, `expected ${n} call(s), received ${s.mock.calls.length}`, `expected the spy not to be called ${n} time(s)`)
    },
    toHaveBeenCalledWith: (...args: unknown[]) => {
      const s = spyOf()
      check(
        s.mock.calls.some((c) => deepEqual(c, args)),
        `expected a call with ${format(args)}; calls were ${format(s.mock.calls)}`,
        `expected no call with ${format(args)}`,
      )
    },
    toHaveBeenLastCalledWith: (...args: unknown[]) => {
      const s = spyOf()
      const last = s.mock.calls[s.mock.calls.length - 1]
      check(deepEqual(last, args), `expected the last call to be ${format(args)}, received ${format(last)}`, `expected the last call not to be ${format(args)}`)
    },
  }
}

export type Expectation = Matchers & {
  not: Matchers
  resolves: Record<string, (...args: never[]) => Promise<void>>
  rejects: Record<string, (...args: never[]) => Promise<void>>
}

function settle(actual: unknown, want: 'resolve' | 'reject', negate: boolean) {
  return new Proxy({} as Record<string, (...args: never[]) => Promise<void>>, {
    get: (_t, name: string) => async (...args: never[]) => {
      let value: unknown
      let rejected = false
      try {
        value = await actual
      } catch (e) {
        rejected = true
        value = e
      }
      if (want === 'resolve' && rejected) throw new AssertionError(`expected the promise to resolve, but it rejected with ${format(value)}`)
      if (want === 'reject' && !rejected) throw new AssertionError(`expected the promise to reject, but it resolved with ${format(value)}`)
      const target = want === 'reject' && name === 'toThrow' ? () => { throw value } : value
      const m = makeMatchers(target, negate)[name]
      if (!m) throw new AssertionError(`unknown matcher ${name}`)
      await m(...args)
    },
  })
}

export function expect(actual: unknown): Expectation {
  return Object.assign(makeMatchers(actual, false), {
    not: makeMatchers(actual, true),
    resolves: settle(actual, 'resolve', false),
    rejects: settle(actual, 'reject', false),
  }) as Expectation
}

// ---------- Running a question's tests ----------

export interface JsTestResult {
  name: string
  status: 'pass' | 'fail'
  error?: string
  logs: string[]
  ms: number
}

export interface DomFactory {
  // Returns a fresh { window, document } for one test.
  (): { window: Record<string, unknown>; document: unknown }
}

export interface RunOptions {
  userCode: string // plain JS (types already stripped)
  exports: string[] // names the user code must define
  testsCode: string // plain JS
  realSetTimeout: (cb: () => void, ms: number) => unknown
  realClearTimeout?: (id: unknown) => void
  dom?: DomFactory
  testTimeoutMs?: number
  onResult?: (index: number, result: JsTestResult, total: number) => void
}

const IDENT = /^[A-Za-z_$][\w$]*$/

// Tests may `export` nothing and user code may have stray `export` keywords
// from habit; strip them so the code evaluates as a plain script.
export function stripModuleSyntax(code: string) {
  return code.replace(/^(\s*)export\s+default\s+/gm, '$1').replace(/^(\s*)export\s+(?=(async\s+)?(function|class|const|let|var)\b)/gm, '$1')
}

function stringifyLog(args: unknown[]) {
  return args.map((a) => (typeof a === 'string' ? a : format(a))).join(' ')
}

interface Registered {
  name: string
  fn: () => unknown
  hooks: (() => unknown)[]
}

export class LoadError extends Error {}

// Evaluates user code with fake timers and a per-test console, returning the
// requested exports.
function loadUser(opts: RunOptions, clock: FakeClock, env: { window?: Record<string, unknown>; document?: unknown }, logs: string[]) {
  const consoleProxy = {
    log: (...a: unknown[]) => logs.length < 200 && logs.push(stringifyLog(a)),
    info: (...a: unknown[]) => logs.length < 200 && logs.push(stringifyLog(a)),
    warn: (...a: unknown[]) => logs.length < 200 && logs.push('[warn] ' + stringifyLog(a)),
    error: (...a: unknown[]) => logs.length < 200 && logs.push('[error] ' + stringifyLog(a)),
    debug: (...a: unknown[]) => logs.length < 200 && logs.push(stringifyLog(a)),
  }
  const g = clock.globals
  // linkedom's window forwards writes (even inherited ones) to the real global
  // object, so layer our timers and console on a child object with
  // defineProperty, which never consults the prototype chain.
  const win = Object.create(env.window ?? null) as Record<string, unknown>
  const own = { setTimeout: g.setTimeout, clearTimeout: g.clearTimeout, setInterval: g.setInterval, clearInterval: g.clearInterval, Date: g.Date, performance: g.performance, console: consoleProxy, document: env.document }
  for (const [k, v] of Object.entries(own)) Object.defineProperty(win, k, { value: v, writable: true, configurable: true, enumerable: true })
  const names = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance', 'console', 'window', 'document', 'globalThis']
  const values = [g.setTimeout, g.clearTimeout, g.setInterval, g.clearInterval, g.Date, g.performance, consoleProxy, win, env.document, win]
  const ret = `\n;return {${opts.exports.map((e) => `${JSON.stringify(e)}: typeof ${e} !== 'undefined' ? ${e} : undefined`).join(', ')}};`
  let factory: (...args: unknown[]) => Record<string, unknown>
  try {
    factory = new Function(...names, stripModuleSyntax(opts.userCode) + ret) as typeof factory
  } catch (e) {
    throw new LoadError(`${(e as Error).name}: ${(e as Error).message}`)
  }
  let exported: Record<string, unknown>
  try {
    exported = factory(...values)
  } catch (e) {
    throw new LoadError(`Your code threw while loading: ${(e as Error)?.name ?? 'Error'}: ${(e as Error)?.message ?? String(e)}`)
  }
  const missing = opts.exports.filter((e) => exported[e] === undefined)
  if (missing.length) throw new LoadError(`Define ${missing.map((m) => '`' + m + '`').join(' and ')} in your code`)
  return { exported, win, consoleProxy }
}

function register(opts: RunOptions, scope: Record<string, unknown>): Registered[] {
  const tests: Registered[] = []
  const prefix: string[] = []
  const hooks: (() => unknown)[] = []
  const test = (name: string, fn: () => unknown) => tests.push({ name: [...prefix, name].join(' › '), fn, hooks: [...hooks] })
  const describe = (name: string, fn: () => void) => {
    prefix.push(name)
    const before = hooks.length
    try {
      fn()
    } finally {
      prefix.pop()
      hooks.length = before
    }
  }
  const beforeEach = (fn: () => unknown) => hooks.push(fn)
  const full: Record<string, unknown> = { test, it: test, describe, beforeEach, ...scope }
  const keys = Object.keys(full).filter((k) => IDENT.test(k))
  const run = new Function(...keys, stripModuleSyntax(opts.testsCode))
  run(...keys.map((k) => full[k]))
  return tests
}

export async function runJsTests(opts: RunOptions): Promise<{ loadError?: string; results: JsTestResult[] }> {
  const timeout = opts.testTimeoutMs ?? 2000
  const setup = () => {
    const clock = createClock(opts.realSetTimeout)
    const env: { window?: Record<string, unknown>; document?: unknown } = opts.dom ? opts.dom() : {}
    const logs: string[] = []
    const { exported, win } = loadUser(opts, clock, env, logs)
    const scope = { ...exported, expect, fn: createSpy, clock, window: win, document: env.document, ...(opts.dom ? { createDocument: () => opts.dom!().document } : {}) }
    return { clock, logs, tests: register(opts, scope) }
  }

  let count: number
  let names: string[]
  try {
    const first = setup()
    count = first.tests.length
    names = first.tests.map((t) => t.name)
  } catch (e) {
    if (e instanceof LoadError) return { loadError: e.message, results: [] }
    return { loadError: `The tests could not start: ${(e as Error).message}`, results: [] }
  }

  const results: JsTestResult[] = []
  for (let i = 0; i < count; i++) {
    const started = Date.now()
    let result: JsTestResult
    let logs: string[] = []
    try {
      const run = setup()
      logs = run.logs
      const t = run.tests[i]
      let timer: unknown
      const body = (async () => {
        for (const h of t.hooks) await h()
        await t.fn()
      })()
      const guard = new Promise<never>((_, reject) => {
        timer = opts.realSetTimeout(
          () => reject(new Error(`Timed out after ${timeout / 1000}s: a promise never settled. Timers here use a fake clock that the test advances, so check that every path resolves or rejects.`)),
          timeout,
        )
      })
      try {
        await Promise.race([body, guard])
      } finally {
        opts.realClearTimeout?.(timer)
      }
      result = { name: t.name, status: 'pass', logs, ms: Date.now() - started }
    } catch (e) {
      const err = e as Error
      const message = err instanceof AssertionError ? err.message : `${err?.name ?? 'Error'}: ${err?.message ?? String(e)}`
      result = { name: names[i], status: 'fail', error: message, logs, ms: Date.now() - started }
    }
    results.push(result)
    opts.onResult?.(i, result, count)
  }
  return { results }
}
