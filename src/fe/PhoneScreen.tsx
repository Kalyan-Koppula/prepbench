import { emitActivity } from '../items/activity'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button, cx, Spinner } from '../components/ui'
import { fullOnly, loadJsQuestion, loadOutputQuestion, loadQuizDeck, manifest } from '../lib/content'
import type { JsQuestionData, OutputQuestionData, QuizCard } from '../lib/contentTypes'
import { rateCard } from '../lib/quiz'
import { sectionOfDeck } from '../pages/Quiz'
import JsWorkspace from './JsWorkspace'
import { OutputPanel } from './OutputQuestion'
import { getFe } from './progress'
import { confirmDialog } from '../lib/dialog'

// A 45-minute JS phone screen: one coding question, five output questions,
// ten theory cards. The session lives in localStorage so a refresh resumes it.

const KEY = 'prepbench-fe-mock'
const MINUTES = 45

interface Session {
  startedAt: number
  js: string
  outputs: string[]
  cards: { deck: string; id: string }[]
  step: 0 | 1 | 2 | 3
  jsSolved: boolean
  outputCorrect: Record<string, boolean>
  cardResults: Record<string, boolean>
  endedAt?: number
}

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

// Unseen first, then attempted-but-unsolved, then anything.
const freshFirst = <T extends { slug: string }>(items: T[], kind: 'js' | 'output') =>
  shuffle(items).sort((a, b) => {
    const rank = (x: T) => {
      const r = getFe(kind, x.slug)
      return !r ? 0 : r.status === 'solved' ? 2 : 1
    }
    return rank(a) - rank(b)
  })

async function createSession(): Promise<Session> {
  const f = manifest.frontend
  const js = freshFirst(f.jsQuestions.filter((q) => q.difficulty === 'Medium' && q.frequency !== 'low'), 'js')[0] ?? f.jsQuestions[0]
  const outputs = freshFirst(f.outputQuestions.filter((q) => q.difficulty !== 'Easy'), 'output').slice(0, 5)
  const decks = manifest.quizDecks.filter((d) => sectionOfDeck(d.id) === 'frontend')
  const loaded = (await Promise.all(decks.map((d) => fullOnly(loadQuizDeck(d.id))))).filter((d) => !!d)
  const cards = shuffle(loaded.flatMap((d) => d!.cards.map((c) => ({ deck: d!.id, id: c.id })))).slice(0, 10)
  return { startedAt: Date.now(), js: js.slug, outputs: outputs.map((o) => o.slug), cards, step: 0, jsSolved: false, outputCorrect: {}, cardResults: {} }
}

function readSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

function Countdown({ session, onExpire }: { session: Session; onExpire: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const left = Math.max(0, session.startedAt + MINUTES * 60_000 - now)
  useEffect(() => {
    if (left === 0 && !session.endedAt) onExpire()
  }, [left, session.endedAt, onExpire])
  const m = Math.floor(left / 60000)
  const s = Math.floor((left % 60000) / 1000)
  return (
    <span className={cx('font-mono text-sm tabular-nums', left < 5 * 60000 ? 'rounded bg-mark px-1.5 text-mark-ink' : '')} role="timer">
      {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  )
}

const STEPS = ['Code', 'Output', 'Theory', 'Summary'] as const

export default function PhoneScreen() {
  const [session, setSessionState] = useState<Session | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [js, setJs] = useState<JsQuestionData | null>(null)
  const [outputs, setOutputs] = useState<OutputQuestionData[]>([])
  const [cards, setCards] = useState<(QuizCard & { deck: string })[]>([])
  const [outIdx, setOutIdx] = useState(0)
  const [cardIdx, setCardIdx] = useState(0)
  const [cardOpen, setCardOpen] = useState(false)

  const setSession = (s: Session | null) => {
    setSessionState(s)
    try {
      if (s) localStorage.setItem(KEY, JSON.stringify(s))
      else localStorage.removeItem(KEY)
    } catch {
      // in-memory only
    }
  }

  useEffect(() => {
    setSessionState(readSession())
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!session) return
    let live = true
    fullOnly(loadJsQuestion(session.js)).then((q) => live && setJs(q))
    Promise.all(session.outputs.map((s) => fullOnly(loadOutputQuestion(s)))).then((qs) => live && setOutputs(qs.filter((q): q is OutputQuestionData => !!q)))
    const deckIds = [...new Set(session.cards.map((c) => c.deck))]
    Promise.all(deckIds.map((id) => fullOnly(loadQuizDeck(id)))).then((ds) => {
      if (!live) return
      const byId = new Map(ds.flatMap((d) => (d ? d.cards.map((c) => [c.id, { ...c, deck: d.id }] as const) : [])))
      setCards(session.cards.map((c) => byId.get(c.id)).filter((c): c is QuizCard & { deck: string } => !!c))
    })
    return () => {
      live = false
    }
    // Load content once per session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.startedAt])

  if (!loaded) return <Spinner />

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-20">
        <header className="pt-10 pb-6">
          <Link to="/frontend" className="text-sm text-graphite hover:text-ink">
            Frontend
          </Link>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Phone screen</h1>
          <p className="mt-2 text-graphite">A timed rehearsal of a typical first round. Hints and solutions stay hidden until the end.</p>
        </header>
        <ol className="space-y-3 text-sm">
          <li>
            <span className="font-semibold">1. Code, ~25 min.</span> One medium JS question you haven't solved yet. Talk through the API and edge cases before typing.
          </li>
          <li>
            <span className="font-semibold">2. Output, ~10 min.</span> Five "what gets logged?" snippets.
          </li>
          <li>
            <span className="font-semibold">3. Theory, ~10 min.</span> Ten rapid-fire questions. Answer out loud, then grade yourself honestly.
          </li>
        </ol>
        <Button variant="primary" className="mt-8" onClick={async () => setSession(await createSession())}>
          Start the 45-minute clock
        </Button>
      </div>
    )
  }

  const go = (step: Session['step']) => setSession({ ...session, step })
  const end = () => {
    if (!session.endedAt) {
      const outs = session.outputs.length ? Object.values(session.outputCorrect).filter(Boolean).length / session.outputs.length : 0
      const theory = session.cards.length ? Object.values(session.cardResults).filter(Boolean).length / session.cards.length : 0
      emitActivity({ type: 'mock', itemKey: 'mock:phone-screen', score: Math.round((session.jsSolved ? 50 : 0) + outs * 25 + theory * 25) })
    }
    setSession({ ...session, step: 3, endedAt: session.endedAt ?? Date.now() })
  }

  const banner = (
    <div className="flex h-11 shrink-0 items-center gap-3 border-b border-rule bg-raised px-4 text-sm">
      <span className="font-semibold">Phone screen</span>
      <nav className="flex gap-1" aria-label="Steps">
        {STEPS.map((label, i) => (
          <button key={label} type="button" onClick={() => go(i as Session['step'])} aria-current={session.step === i} className={cx('h-7 rounded-md px-2.5', session.step === i ? 'bg-sunken font-semibold' : 'text-graphite hover:bg-sunken')}>
            {i + 1}. {label}
          </button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-3">
        {!session.endedAt && <Countdown session={session} onExpire={end} />}
        {!session.endedAt ? (
          <Button size="sm" onClick={() => void confirmDialog({ title: 'End the phone screen now?', body: 'Your answers so far are scored.', confirmLabel: 'End now' }).then((ok) => ok && end())}>
            End
          </Button>
        ) : (
          <Button size="sm" onClick={() => setSession(null)}>
            New session
          </Button>
        )}
      </div>
    </div>
  )

  if (session.step === 0) {
    return (
      <div className="flex h-[calc(100dvh-3rem)] flex-col">
        {js ? <JsWorkspace key={js.slug} q={js} mock banner={banner} onSolved={() => setSession({ ...session, jsSolved: true })} /> : <Spinner />}
      </div>
    )
  }

  const correct = Object.values(session.outputCorrect).filter(Boolean).length
  const got = Object.values(session.cardResults).filter(Boolean).length

  return (
    <div>
      {banner}
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-6">
        {session.step === 1 &&
          (outputs.length ? (
            <div>
              <div className="mb-4 flex items-center justify-between text-sm text-graphite">
                <span>
                  Snippet {outIdx + 1} of {outputs.length}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" disabled={outIdx === 0} onClick={() => setOutIdx(outIdx - 1)}>
                    Previous
                  </Button>
                  {outIdx < outputs.length - 1 ? (
                    <Button size="sm" onClick={() => setOutIdx(outIdx + 1)}>
                      Next snippet
                    </Button>
                  ) : (
                    <Button size="sm" variant="primary" onClick={() => go(2)}>
                      On to theory
                    </Button>
                  )}
                </div>
              </div>
              <OutputPanel key={outputs[outIdx].slug} q={outputs[outIdx]} mock onAnswered={(ok) => setSession({ ...session, outputCorrect: { ...session.outputCorrect, [outputs[outIdx].slug]: ok } })} />
            </div>
          ) : (
            <Spinner />
          ))}

        {session.step === 2 &&
          (cards.length ? (
            cardIdx < cards.length ? (
              <div>
                <p className="mb-3 text-sm text-graphite">
                  Question {cardIdx + 1} of {cards.length}. Answer out loud first.
                </p>
                <div className="rounded-lg border border-rule bg-raised p-6">
                  <p className="text-xl font-semibold leading-snug" dangerouslySetInnerHTML={{ __html: cards[cardIdx].questionHtml }} />
                  {cardOpen ? <div className="prose mt-5 border-t border-rule pt-5 text-[15px]" dangerouslySetInnerHTML={{ __html: cards[cardIdx].answerHtml }} /> : null}
                </div>
                <div className="mt-4 flex gap-2">
                  {!cardOpen ? (
                    <Button variant="primary" onClick={() => setCardOpen(true)}>
                      Show answer
                    </Button>
                  ) : (
                    (
                      [
                        [false, 'Missed it'],
                        [true, 'Got it'],
                      ] as const
                    ).map(([ok, label]) => (
                      <Button
                        key={label}
                        variant={ok ? 'primary' : 'secondary'}
                        onClick={() => {
                          const c = cards[cardIdx]
                          rateCard(c.deck, c.id, ok ? 'good' : 'again')
                          setSession({ ...session, cardResults: { ...session.cardResults, [c.id]: ok } })
                          setCardOpen(false)
                          setCardIdx(cardIdx + 1)
                        }}
                      >
                        {label}
                      </Button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-graphite">All ten done.</p>
                <Button variant="primary" className="mt-3" onClick={end}>
                  See the summary
                </Button>
              </div>
            )
          ) : (
            <Spinner />
          ))}

        {session.step === 3 && (
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{session.endedAt ? 'How it went' : 'Summary so far'}</h1>
            {session.endedAt && <p className="mt-1 text-graphite">You used {Math.min(MINUTES, Math.round((session.endedAt - session.startedAt) / 60000))} of {MINUTES} minutes.</p>}
            <ul className="mt-6 divide-y divide-rule border-y border-rule">
              <li className="flex items-center justify-between gap-3 py-3">
                <span>
                  Coding:{' '}
                  {js && (
                    <Link to="/frontend/js/$slug" params={{ slug: js.slug }} className="font-medium hover:text-accent">
                      {js.title}
                    </Link>
                  )}
                </span>
                <span className={session.jsSolved || getFe('js', session.js)?.status === 'solved' ? 'text-pass' : 'text-fail'}>{session.jsSolved ? 'All tests passed' : 'Not solved'}</span>
              </li>
              <li className="py-3">
                <div className="flex justify-between">
                  <span>Output</span>
                  <span className="tabular-nums">
                    {correct}/{session.outputs.length} correct
                  </span>
                </div>
                <ul className="mt-1 text-sm">
                  {outputs.map((o) => (
                    <li key={o.slug} className="flex gap-2">
                      <span aria-hidden className={cx('mt-2 size-1.5 shrink-0 rounded-full', session.outputCorrect[o.slug] ? 'bg-pass' : 'bg-fail')} />
                      <Link to="/frontend/output/$slug" params={{ slug: o.slug }} className="text-graphite hover:text-accent">
                        {o.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
              <li className="flex justify-between py-3">
                <span>Theory</span>
                <span className="tabular-nums">
                  {got}/{session.cards.length} answered well
                </span>
              </li>
            </ul>
            <p className="mt-4 text-sm text-graphite">Missed cards come back in your review queue within minutes; the editorials and explanations are unlocked from the links above.</p>
            <div className="mt-6 flex gap-2">
              <Button variant="primary" onClick={() => setSession(null)}>
                Start another
              </Button>
              <Link to="/frontend" className="inline-flex h-9 items-center px-2 text-sm text-graphite hover:text-ink">
                Back to Frontend
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

