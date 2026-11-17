import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Button, cx, Kbd } from '../components/ui'
import { manifest } from '../lib/content'
import type { OutputQuestionData } from '../lib/contentTypes'
import { ItemHeader } from './FeLayout'
import { feKey, getFe, recordFeAttempt, useFeProgress } from './progress'

const normalize = (text: string) => {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim())
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}

export function gradeOutput(answer: string, expected: string[]) {
  const got = normalize(answer)
  const rows = Array.from({ length: Math.max(got.length, expected.length) }, (_, i) => ({ got: got[i], want: expected[i], ok: got[i] === expected[i] }))
  return { correct: rows.every((r) => r.ok), rows }
}

export function OutputPanel({ q, mock = false, onAnswered }: { q: OutputQuestionData; mock?: boolean; onAnswered?: (correct: boolean) => void }) {
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<ReturnType<typeof gradeOutput> | null>(null)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    setAnswer(mock ? '' : (getFe('output', q.slug)?.answer ?? ''))
    setResult(null)
    setRevealed(false)
  }, [q.slug, mock])

  const check = () => {
    const r = gradeOutput(answer, q.expected)
    setResult(r)
    recordFeAttempt('output', q.slug, r.correct, { answer })
    onAnswered?.(r.correct)
  }

  return (
    <div>
      <div className="solution-code" dangerouslySetInnerHTML={{ __html: q.codeHtml }} />
      <label className="mt-5 block">
        <span className="text-sm font-medium">What gets logged?</span>
        <span className="block text-xs text-graphite">One console.log per line, exactly as printed (strings without quotes).</span>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              check()
            }
          }}
          rows={Math.max(4, q.expected.length + 1)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="mt-2 w-full rounded-md border border-rule bg-raised px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-accent"
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={check} disabled={!answer.trim()}>
          Check <Kbd>⌘↵</Kbd>
        </Button>
        {!result?.correct && !revealed && !mock && (
          <Button variant="ghost" onClick={() => setRevealed(true)}>
            Show the answer
          </Button>
        )}
      </div>

      {result && (
        <div className="mt-5" aria-live="polite">
          <h3 className={cx('text-lg font-bold', result.correct ? 'text-pass' : 'text-fail')}>{result.correct ? 'Correct' : 'Not quite'}</h3>
          {!result.correct && (
            <table className="mt-2 w-full border-collapse font-mono text-[13px]">
              <thead>
                <tr className="text-left text-xs text-graphite">
                  <th className="w-10 py-1 font-normal">#</th>
                  <th className="py-1 font-normal">You</th>
                  {(revealed || mock) && <th className="py-1 font-normal">Actual</th>}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i} className={cx('border-t border-rule', !r.ok && 'bg-fail/5')}>
                    <td className="py-1 text-graphite">{i + 1}</td>
                    <td className={cx('py-1', !r.ok && 'text-fail')}>{r.got ?? <span className="text-faint">(nothing)</span>}</td>
                    {(revealed || mock) && <td className="py-1">{r.want ?? <span className="text-faint">(nothing)</span>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!result.correct && !revealed && !mock && <p className="mt-2 text-sm text-graphite">Lines in red differ. Try again, or show the answer.</p>}
        </div>
      )}

      {(revealed || result?.correct || (mock && result)) && (
        <section className="mt-6 border-t border-rule pt-5">
          <h3 className="font-semibold">Output</h3>
          <pre className="mt-2 rounded-md border border-rule bg-sunken px-3 py-2 font-mono text-[13px]">{q.expected.join('\n')}</pre>
          {!mock && (
            <>
              <h3 className="mt-5 font-semibold">Why</h3>
              <div className="prose mt-2" dangerouslySetInnerHTML={{ __html: q.explanationHtml }} />
            </>
          )}
        </section>
      )}
    </div>
  )
}

export default function OutputQuestionPage({ q }: { q: OutputQuestionData }) {
  const progress = useFeProgress()
  const list = manifest.frontend.outputQuestions
  const idx = list.findIndex((x) => x.slug === q.slug)
  const prev = list[idx - 1]
  const next = list[idx + 1]
  const cat = manifest.frontend.outputCategories.find((c) => c.id === q.category)
  const done = useMemo(() => list.filter((x) => progress[feKey('output', x.slug)]?.status === 'solved').length, [list, progress])

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <div className="flex items-center justify-between pt-8 text-sm text-graphite">
        <Link to="/frontend/output" className="hover:text-ink">
          Output · {cat?.title}
        </Link>
        <span className="tabular-nums">
          {done}/{list.length} correct
        </span>
      </div>
      <div className="mt-3">
        <ItemHeader title={q.title} difficulty={q.difficulty} frequency={q.frequency} />
      </div>
      <OutputPanel q={q} />
      <nav className="mt-10 flex justify-between gap-4 border-t border-rule pt-4 text-sm" aria-label="Output questions">
        {prev ? (
          <Link to="/frontend/output/$slug" params={{ slug: prev.slug }} className="text-graphite hover:text-accent">
            Previous: {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to="/frontend/output/$slug" params={{ slug: next.slug }} className="text-right text-graphite hover:text-accent">
            Next: {next.title}
          </Link>
        )}
      </nav>
    </div>
  )
}
