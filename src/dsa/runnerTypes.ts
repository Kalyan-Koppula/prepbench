import type { RunSpec, TestCase } from './harness'

export interface RunRequest {
  code: string
  lang: 'js' | 'ts'
  spec: RunSpec
  cases: { test: TestCase }[]
  reference?: string // JS reference solution, used to compute expected for custom cases
  checker?: string
}

export type CaseStatus = 'pass' | 'fail' | 'error' | 'timeout' | 'skipped' | 'pending' | 'running'

export interface CaseResult {
  status: CaseStatus
  output?: unknown
  expected?: unknown
  reason?: string
  error?: string
  ms?: number
  logs?: string[]
}

export type WorkerMessage =
  | { type: 'compile-error'; message: string }
  | { type: 'start'; index: number }
  | { type: 'case'; index: number; result: CaseResult }
  | { type: 'done' }
