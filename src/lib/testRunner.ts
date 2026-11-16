// Client-side test harness shared by every exercise type (Section 11).
// Vanilla mode runs `testsVanilla` in the parent app against the exercise
// iframe's body; function exercises (function-only primitives, Utility Lab)
// run the same test/expect API with no DOM at all.

export interface TestResult {
  name: string
  pass: boolean
  error?: string
}

type TestFn = () => void | Promise<void>

function format(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

function isDeepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const aKeys = Object.keys(a)
  const bKeys = Object.keys(b)
  if (aKeys.length !== bKeys.length) return false
  return aKeys.every((key) =>
    isDeepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  )
}

export function createTestRunner(container?: HTMLElement) {
  const results: TestResult[] = []
  const queue: { name: string; fn: TestFn }[] = []

  // Tests are registered here and run one at a time by settle(), so async
  // tests that share one iframe never interleave.
  function test(name: string, fn: TestFn) {
    queue.push({ name, fn })
  }

  function expect(actual: unknown) {
    const fail = (message: string) => {
      throw new Error(message)
    }
    return {
      toBe: (expected: unknown) => {
        if (actual !== expected) fail(`expected ${format(expected)}, got ${format(actual)}`)
      },
      toEqual: (expected: unknown) => {
        if (!isDeepEqual(actual, expected)) fail(`expected ${format(expected)}, got ${format(actual)}`)
      },
      toBeTruthy: () => {
        if (!actual) fail(`expected a truthy value, got ${format(actual)}`)
      },
      toBeFalsy: () => {
        if (actual) fail(`expected a falsy value, got ${format(actual)}`)
      },
      toContain: (item: unknown) => {
        const ok =
          typeof actual === 'string'
            ? actual.includes(String(item))
            : Array.isArray(actual) && actual.includes(item)
        if (!ok) fail(`expected ${format(actual)} to contain ${format(item)}`)
      },
      toHaveLength: (length: number) => {
        const got = (actual as { length?: number } | null)?.length
        if (got !== length) fail(`expected length ${length}, got ${format(got)}`)
      },
      toBeGreaterThan: (n: number) => {
        if (!((actual as number) > n)) fail(`expected ${format(actual)} to be greater than ${n}`)
      },
    }
  }

  function query(selector: string): HTMLElement {
    if (!container) throw new Error('no DOM container in this exercise')
    const el = container.querySelector<HTMLElement>(selector)
    if (!el) throw new Error(`no element matches ${selector}`)
    return el
  }

  // Events are built with the iframe's own constructors so they belong to the
  // same realm as the element they're dispatched on.
  function viewOf(el: HTMLElement) {
    return (el.ownerDocument.defaultView ?? window) as typeof window
  }

  function click(selector: string) {
    const el = query(selector)
    el.dispatchEvent(new (viewOf(el).MouseEvent)('click', { bubbles: true }))
  }

  function type(selector: string, text: string) {
    const el = query(selector) as HTMLInputElement
    el.focus()
    el.value = text
    el.dispatchEvent(new (viewOf(el).Event)('input', { bubbles: true }))
  }

  function keydown(selector: string, key: string, init: KeyboardEventInit = {}) {
    const el = query(selector)
    el.dispatchEvent(new (viewOf(el).KeyboardEvent)('keydown', { key, bubbles: true, cancelable: true, ...init }))
  }

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

  async function settle(): Promise<TestResult[]> {
    for (const { name, fn } of queue.splice(0)) {
      try {
        await fn()
        results.push({ name, pass: true })
      } catch (e) {
        results.push({ name, pass: false, error: e instanceof Error ? e.message : String(e) })
      }
    }
    return results
  }

  return { test, expect, click, type, keydown, wait, results, settle }
}

// The names every test string can use. `container` is null for function
// exercises, which assert directly on return values (Section 11.3).
function scopeFor(runner: ReturnType<typeof createTestRunner>, container: HTMLElement | null) {
  return {
    container,
    test: runner.test,
    expect: runner.expect,
    click: runner.click,
    type: runner.type,
    keydown: runner.keydown,
    wait: runner.wait,
  }
}

async function execute(body: string, scope: Record<string, unknown>, runner: ReturnType<typeof createTestRunner>) {
  try {
    const fn = new Function(...Object.keys(scope), `return (async () => {\n${body}\n})()`)
    await fn(...Object.values(scope))
  } catch (e) {
    runner.results.push({
      name: 'Test file',
      pass: false,
      error: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
    })
  }
  return runner.settle()
}

export function runVanillaTests(doc: Document, testsCode: string): Promise<TestResult[]> {
  const runner = createTestRunner(doc.body)
  return execute(testsCode, scopeFor(runner, doc.body), runner)
}

// User code and tests share one scope, so tests call the user's functions by
// name. `loadUserCode(stubs)` re-evaluates the user code with free variables
// like `fetch` or `render` bound to test doubles, returning a lookup by name.
export function runFunctionTests(userCode: string, testsCode: string): Promise<TestResult[]> {
  const runner = createTestRunner()
  function loadUserCode(stubs: Record<string, unknown> = {}) {
    const names = Object.keys(stubs)
    const lookup = new Function(...names, `${userCode}\nreturn (name) => eval(name)`)
    return lookup(...names.map((n) => stubs[n])) as (name: string) => unknown
  }
  const scope = { ...scopeFor(runner, null), loadUserCode }
  return execute(`${userCode}\n;\n${testsCode}`, scope, runner)
}

export function allPassed(results: TestResult[]) {
  return results.length > 0 && results.every((r) => r.pass)
}
