import type { CaseResult, RunRequest, WorkerMessage } from './runnerTypes'

export const CASE_TIMEOUT_MS = 4000

export interface RunHandle {
  cancel: () => void
  done: Promise<RunOutcome>
}

export interface RunOutcome {
  compileError?: string
  results: CaseResult[]
  timedOut: boolean
}

// Spawns a worker for one run. `onUpdate` fires as each case finishes so the
// UI can fill results in progressively.
export function runInWorker(req: RunRequest, onUpdate: (results: CaseResult[]) => void): RunHandle {
  const worker = new Worker(new URL('./runner.worker.ts', import.meta.url), { type: 'module' })
  const results: CaseResult[] = req.cases.map(() => ({ status: 'pending' }))
  let current = -1
  let timer: ReturnType<typeof setTimeout> | undefined
  let settle!: (o: RunOutcome) => void
  const done = new Promise<RunOutcome>((resolve) => (settle = resolve))
  let finished = false

  const finish = (outcome: RunOutcome) => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    worker.terminate()
    settle(outcome)
  }

  const armTimer = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      const idx = Math.max(current, 0)
      results[idx] = { status: 'timeout', error: `Time limit exceeded (${CASE_TIMEOUT_MS / 1000}s). Check for an infinite loop or a too-slow approach.` }
      for (let i = idx + 1; i < results.length; i++) results[i] = { status: 'skipped' }
      onUpdate([...results])
      finish({ results, timedOut: true })
    }, CASE_TIMEOUT_MS)
  }

  worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
    const msg = e.data
    if (msg.type === 'compile-error') {
      finish({ compileError: msg.message, results: [], timedOut: false })
    } else if (msg.type === 'start') {
      current = msg.index
      results[msg.index] = { status: 'running' }
      armTimer()
      onUpdate([...results])
    } else if (msg.type === 'case') {
      results[msg.index] = msg.result
      onUpdate([...results])
    } else if (msg.type === 'done') {
      finish({ results, timedOut: false })
    }
  }
  worker.onerror = (e) => {
    e.preventDefault()
    finish({ compileError: e.message || 'The runner crashed.', results: [], timedOut: false })
  }

  armTimer() // covers top-level code in the submission
  worker.postMessage(req)
  return {
    cancel: () => finish({ results, timedOut: false }),
    done,
  }
}
