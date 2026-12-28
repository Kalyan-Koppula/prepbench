// Test harness for the vanilla side of machine-coding (UI) questions. The
// learner's code is a whole HTML document; every test calls `render()` to load
// a fresh copy of it, then drives it with Testing Library queries and events,
// the same way the React tests drive <App />.
//
// It runs in the browser (each render is a hidden iframe, see mountInIframe)
// and at build time in Node (each render is a jsdom window, see
// scripts/content/check-ui.ts), so it imports nothing browser-only.
import { createEvent, fireEvent as tlFireEvent, waitFor as tlWaitFor, within } from '@testing-library/dom'
import { createSpy, expect, stripModuleSyntax } from './jsHarness'

export interface UiTestResult {
  name: string
  pass: boolean
  error?: string
}

// Testing Library passes the whole init object to the event constructor.
// jsdom accepts a plain object for `dataTransfer` / `clipboardData`, but
// browsers throw ("Failed to convert value to 'DataTransfer'"). Tests stub them
// with plain objects, so build the event without them and attach them after.
const TRANSFER_KEYS = ['dataTransfer', 'clipboardData'] as const
const isRealTransfer = (v: unknown) => Object.prototype.toString.call(v) === '[object DataTransfer]'

type FireEvent = typeof tlFireEvent
type EventName = Exclude<keyof FireEvent, 'prototype'>

export const fireEvent: FireEvent = Object.assign((node: Document | Element | Window | Node, event: Event) => tlFireEvent(node, event), tlFireEvent)
for (const name of Object.keys(tlFireEvent) as EventName[]) {
  ;(fireEvent as unknown as Record<string, unknown>)[name] = (node: Document | Element | Window | Node, init?: Record<string, unknown>) => {
    const stubs = init ? TRANSFER_KEYS.filter((k) => init[k] && typeof init[k] === 'object' && !isRealTransfer(init[k])) : []
    if (!stubs.length) return tlFireEvent[name](node, init)
    const rest = { ...init }
    for (const k of stubs) delete rest[k]
    const event = createEvent[name](node, rest)
    for (const k of stubs) Object.defineProperty(event, k, { value: init![k] })
    return tlFireEvent(node, event)
  }
}

// Loads `html` into a fresh window. `beforeLoad` runs before any of the page's
// own scripts, so tests can stub `fetch`, `IntersectionObserver` and so on.
export type Mount = (html: string, beforeLoad: (win: Window) => void) => Promise<{ window: Window; dispose: () => void }>

interface Registered {
  name: string
  fn: () => unknown
  hooks: (() => unknown)[]
}

const IDENT = /^[A-Za-z_$][\w$]*$/
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

// Forwards every property access to whatever the current render's object is,
// so test files can use `document` / `window` / `screen` as plain globals.
function live<T extends object>(get: () => T | undefined, what: string): T {
  return new Proxy({} as T, {
    get(_t, prop) {
      const target = get()
      if (!target) throw new Error(`call \`await render()\` before using ${what}`)
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
    set(_t, prop, value) {
      const target = get()
      if (!target) throw new Error(`call \`await render()\` before using ${what}`)
      return Reflect.set(target, prop, value, target)
    },
  })
}

export async function runUiTests(opts: { html: string; tests: string; mount: Mount; testTimeoutMs?: number }): Promise<{ loadError?: string; results: UiTestResult[] }> {
  const timeout = opts.testTimeoutMs ?? 5000
  let current: { window: Window; dispose: () => void } | undefined
  let pageErrors: string[] = []
  // One storage per test, shared by every render in it, so persistence can be
  // tested by rendering twice; never the app's own localStorage.
  let storage = memoryStorage()

  const disposeCurrent = () => {
    current?.dispose()
    current = undefined
  }

  async function render(setup?: (win: Window) => void) {
    disposeCurrent()
    pageErrors = []
    current = await opts.mount(opts.html, (win) => {
      Object.defineProperty(win, 'localStorage', { value: storage, configurable: true })
      win.addEventListener('error', (e) => pageErrors.push((e as ErrorEvent).message || 'Script error'))
      win.addEventListener('unhandledrejection', (e) => pageErrors.push(`Unhandled rejection: ${String((e as PromiseRejectionEvent).reason)}`))
      setup?.(win)
    })
    // Let anything the page schedules on load (a first render in a
    // microtask, a resolved promise) settle before the test looks.
    await new Promise((r) => setTimeout(r, 0))
    const win = current.window
    return { window: win, document: win.document, container: win.document.body }
  }

  const doc = () => current?.window.document
  const scope: Record<string, unknown> = {
    render,
    screen: live(() => (doc() ? within(doc()!.body) : undefined), '`screen`'),
    within,
    fireEvent,
    waitFor: (cb: () => unknown, o: { timeout?: number; interval?: number } = {}) => {
      const d = doc()
      if (!d) throw new Error('call `await render()` before `waitFor`')
      return tlWaitFor(cb, { container: d as unknown as HTMLElement, timeout: 2000, ...o })
    },
    wait: (ms: number) => new Promise((r) => setTimeout(r, ms)),
    // No React here; accepted so tests read the same in both modes.
    act: async (fn: () => unknown) => {
      await fn()
    },
    document: live(doc, '`document`'),
    window: live(() => current?.window, '`window`'),
    expect,
    jest: { fn: createSpy },
  }

  let tests: Registered[]
  try {
    tests = register(opts.tests, scope)
  } catch (e) {
    return { loadError: `The tests could not start: ${(e as Error).message}`, results: [] }
  }

  const results: UiTestResult[] = []
  for (const t of tests) {
    let timer: ReturnType<typeof setTimeout> | undefined
    storage = memoryStorage()
    try {
      const body = (async () => {
        for (const h of t.hooks) await h()
        await t.fn()
      })()
      const guard = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out after ${timeout / 1000}s`)), timeout)
      })
      await Promise.race([body, guard])
      results.push({ name: t.name, pass: true })
    } catch (e) {
      const err = e as Error
      let message = err?.name === 'AssertionError' ? err.message : `${err?.name ?? 'Error'}: ${err?.message ?? String(e)}`
      // Testing Library appends the whole DOM to a failed query; keep the gist.
      message = message.replace(ANSI, '').split('\n\nIgnored nodes')[0].slice(0, 1500)
      if (pageErrors.length) message += `\n\nYour page threw: ${pageErrors.slice(0, 3).join('; ')}`
      results.push({ name: t.name, pass: false, error: message })
    } finally {
      clearTimeout(timer)
    }
  }
  disposeCurrent()
  return { results }
}

export function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => (map.has(String(k)) ? map.get(String(k))! : null),
    setItem: (k: string, v: string) => void map.set(String(k), String(v)),
    removeItem: (k: string) => void map.delete(String(k)),
    clear: () => map.clear(),
  }
}

// For the visible preview: the page's localStorage persists across reloads
// but lives under its own prefix, so `localStorage.clear()` in the learner's
// code can't wipe PrepBench's data (the preview shares the app's origin).
export const PREVIEW_STORAGE_SHIM = `(function(){var P='pb-preview:',s=window.localStorage;function ks(){var o=[];for(var i=0;i<s.length;i++){var k=s.key(i);if(k&&k.indexOf(P)===0)o.push(k.slice(P.length))}return o}var m={getItem:function(k){return s.getItem(P+k)},setItem:function(k,v){s.setItem(P+k,String(v))},removeItem:function(k){s.removeItem(P+k)},clear:function(){ks().forEach(function(k){s.removeItem(P+k)})},key:function(i){var a=ks();return i<a.length?a[i]:null}};Object.defineProperty(m,'length',{get:function(){return ks().length}});Object.defineProperty(window,'localStorage',{value:m,configurable:true})})()`

function register(code: string, scope: Record<string, unknown>): Registered[] {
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
  new Function(...keys, stripModuleSyntax(code))(...keys.map((k) => full[k]))
  return tests
}

// The page's own scripts must see `beforeLoad`'s stubs, so a tiny script that
// calls back into the parent goes first in the document (after the doctype,
// which has to stay first to keep the page in standards mode).
export function injectFirst(html: string, script: string) {
  const tag = `<script>${script}</script>`
  const head = html.match(/<head[^>]*>/i)
  if (head) return html.replace(head[0], head[0] + tag)
  const doctype = html.match(/^\s*<!doctype[^>]*>/i)
  if (doctype) return doctype[0] + tag + html.slice(doctype[0].length)
  return tag + html
}

let mountId = 0

// Browser mount: a same-origin iframe kept off screen but laid out (so focus
// works), removed when the next test renders.
export const mountInIframe: Mount = (html, beforeLoad) =>
  new Promise((resolve, reject) => {
    const key = `__pbUiSetup${++mountId}`
    const host = window as unknown as Record<string, unknown>
    host[key] = (win: Window) => {
      delete host[key]
      beforeLoad(win)
    }
    const iframe = document.createElement('iframe')
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.tabIndex = -1
    iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:1024px;height:768px;border:0;opacity:0;pointer-events:none'
    const dispose = () => {
      delete host[key]
      iframe.remove()
    }
    const timer = setTimeout(() => {
      dispose()
      reject(new Error('The page did not finish loading within 5s'))
    }, 5000)
    iframe.onload = () => {
      clearTimeout(timer)
      if (!iframe.contentWindow) return reject(new Error('Cannot access the preview window'))
      resolve({ window: iframe.contentWindow, dispose })
    }
    iframe.srcdoc = injectFirst(html, `window.parent.${key}&&window.parent.${key}(window)`)
    document.body.appendChild(iframe)
  })
