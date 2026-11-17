/// <reference lib="webworker" />
// Runs one JS question's tests against the user's code. The page spawns a
// fresh worker per run and kills it if a test hangs (infinite loops).
import { transform } from 'sucrase'
import { runJsTests, type DomFactory, type JsTestResult } from './jsHarness'

export interface JsRunRequest {
  code: string
  lang: 'js' | 'ts'
  exports: string[]
  tests: string
  dom: boolean
}

export type JsRunMessage =
  | { type: 'load-error'; message: string }
  | { type: 'start'; total: number }
  | { type: 'result'; index: number; result: JsTestResult; total: number }
  | { type: 'done' }

const realSetTimeout = self.setTimeout.bind(self)
const realClearTimeout = self.clearTimeout.bind(self)

onmessage = async (event: MessageEvent<JsRunRequest>) => {
  const req = event.data
  let code: string
  try {
    code = transform(req.code, { transforms: req.lang === 'ts' ? ['typescript'] : [], disableESTransforms: true }).code
  } catch (e) {
    postMessage({ type: 'load-error', message: `SyntaxError: ${(e as Error).message}` } satisfies JsRunMessage)
    return
  }
  let dom: DomFactory | undefined
  if (req.dom) {
    const { parseHTML } = await import('linkedom')
    dom = () => {
      const parsed = parseHTML('<!doctype html><html><head></head><body></body></html>') as unknown as { window: Record<string, unknown>; document: unknown }
      return { window: parsed.window, document: parsed.document }
    }
  }
  let announced = false
  const outcome = await runJsTests({
    userCode: code,
    exports: req.exports,
    testsCode: req.tests,
    realSetTimeout,
    realClearTimeout: (id) => realClearTimeout(id as number),
    dom,
    onResult: (index, result, total) => {
      if (!announced) {
        announced = true
        postMessage({ type: 'start', total } satisfies JsRunMessage)
      }
      postMessage({ type: 'result', index, result, total } satisfies JsRunMessage)
    },
  })
  if (outcome.loadError) postMessage({ type: 'load-error', message: outcome.loadError } satisfies JsRunMessage)
  postMessage({ type: 'done' } satisfies JsRunMessage)
}
