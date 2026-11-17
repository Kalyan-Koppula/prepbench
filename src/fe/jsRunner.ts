import type { JsTestResult } from './jsHarness'
import type { JsRunMessage, JsRunRequest } from './jsRunner.worker'

// Each test can wait up to 2s on promises inside the harness; a test that
// sends nothing for this long is stuck in synchronous code.
const STALL_MS = 5000

export interface JsRunState {
  running: boolean
  loadError?: string
  timedOut?: { index: number }
  results: (JsTestResult | null)[]
}

export function runJsInWorker(req: JsRunRequest, testCount: number, onUpdate: (s: JsRunState) => void) {
  const worker = new Worker(new URL('./jsRunner.worker.ts', import.meta.url), { type: 'module' })
  const state: JsRunState = { running: true, results: Array.from({ length: testCount }, () => null) }
  let timer: ReturnType<typeof setTimeout> | undefined
  let finished = false
  let settle!: (s: JsRunState) => void
  const done = new Promise<JsRunState>((r) => (settle = r))

  const finish = () => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    worker.terminate()
    state.running = false
    onUpdate({ ...state })
    settle({ ...state })
  }
  const arm = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      const index = state.results.findIndex((r) => r === null)
      state.timedOut = { index: Math.max(0, index) }
      finish()
    }, STALL_MS)
  }

  worker.onmessage = (e: MessageEvent<JsRunMessage>) => {
    const msg = e.data
    if (msg.type === 'load-error') state.loadError = msg.message
    else if (msg.type === 'start') {
      if (msg.total !== state.results.length) state.results = Array.from({ length: msg.total }, () => null)
    } else if (msg.type === 'result') {
      state.results[msg.index] = msg.result
      arm()
    } else if (msg.type === 'done') return finish()
    onUpdate({ ...state, results: [...state.results] })
  }
  worker.onerror = (e) => {
    e.preventDefault()
    state.loadError = e.message || 'The runner crashed.'
    finish()
  }
  arm()
  worker.postMessage(req)
  return { cancel: finish, done }
}
