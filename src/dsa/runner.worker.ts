/// <reference lib="webworker" />
// Runs a submission against test cases. A fresh worker is spawned per run and
// terminated by the page on timeout, so infinite loops can't hang the tab.
import { transform } from 'sucrase'
import { compareOutput, loadEntry, runCase, type Checker } from './harness'
import type { CaseResult, RunRequest, WorkerMessage } from './runnerTypes'

const MAX_LOG_LINES = 200

let logs: string[] = []
function capture(level: string) {
  return (...args: unknown[]) => {
    if (logs.length >= MAX_LOG_LINES) return
    const line = args
      .map((a) => {
        if (typeof a === 'string') return a
        try {
          return JSON.stringify(a)
        } catch {
          return String(a)
        }
      })
      .join(' ')
    logs.push(level === 'log' ? line : `[${level}] ${line}`)
    if (logs.length === MAX_LOG_LINES) logs.push('… output truncated')
  }
}
for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
  ;(console as unknown as Record<string, unknown>)[level] = capture(level)
}

function post(msg: WorkerMessage) {
  postMessage(msg)
}

export function compile(code: string, lang: 'js' | 'ts') {
  return transform(code, { transforms: lang === 'ts' ? ['typescript'] : [], disableESTransforms: true }).code
}

function describe(e: unknown) {
  if (e instanceof Error) return `${e.name}: ${e.message}`
  return String(e)
}

onmessage = async (event: MessageEvent<RunRequest>) => {
  const req = event.data
  let entry: unknown
  let reference: unknown
  let checker: Checker | undefined
  try {
    entry = loadEntry(compile(req.code, req.lang), req.spec.name)
  } catch (e) {
    post({ type: 'compile-error', message: describe(e) })
    return
  }
  try {
    if (req.reference) reference = loadEntry(req.reference, req.spec.name)
    if (req.checker) checker = loadEntry(req.checker, 'check') as Checker
  } catch (e) {
    post({ type: 'compile-error', message: `Internal: ${describe(e)}` })
    return
  }

  for (let i = 0; i < req.cases.length; i++) {
    const c = req.cases[i]
    post({ type: 'start', index: i })
    logs = []
    let result: CaseResult
    const started = performance.now()
    try {
      const output = await runCase(req.spec, entry, c.test)
      const ms = performance.now() - started
      let expected = c.test.expected
      if (!('expected' in c.test) || expected === undefined) {
        expected = reference ? await runCase(req.spec, reference, c.test) : undefined
      }
      const args = req.spec.kind === 'class' ? [] : (c.test as { args: unknown[] }).args
      const reason = expected === undefined && req.spec.compare !== 'checker' ? null : compareOutput(req.spec.compare, output, expected, args, checker)
      result = { status: reason ? 'fail' : 'pass', output, expected, ms, logs, reason: reason ?? undefined }
    } catch (e) {
      result = { status: 'error', error: describe(e), ms: performance.now() - started, logs }
    }
    post({ type: 'case', index: i, result })
  }
  post({ type: 'done' })
}
