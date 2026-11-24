import { emitActivity } from '../items/activity'
import { celebrate } from '../lib/celebrate'
import { ItemNavBar } from '../items/ItemNav'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Button, cx, Kbd, Spinner } from '../components/ui'
import { fullOnly, loadQuizDeck, manifest } from '../lib/content'
import type { QuizCard, QuizDeckData } from '../lib/contentTypes'
import { CARD_LADDER, getCard, isLearned, rateCard, useQuizProgress, type CardRating } from '../lib/quiz'

interface SessionCard extends QuizCard {
  deck: string
  deckTitle: string
}

function gapText(rating: CardRating, id: string) {
  const prev = getCard(id)
  if (rating === 'again') return '10 min'
  const rung = rating === 'hard' ? Math.max(0, prev?.rung ?? 0) : Math.min((prev?.rung ?? -1) + 1, CARD_LADDER.length - 1)
  const d = CARD_LADDER[rung]
  return d === 1 ? '1 day' : `${d} days`
}

// One flashcard session: due cards first, then unseen ones, up to `limit`.
export function QuizSession({ cards, title, backTo }: { cards: SessionCard[]; title: string; backTo: { to: string; label: string } }) {
  const [queue, setQueue] = useState<SessionCard[]>([])
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [tally, setTally] = useState({ again: 0, hard: 0, good: 0 })
  const started = queue.length > 0
  const progress = useQuizProgress()

  const buildQueue = useCallback(
    (limit: number) => {
      const now = Date.now()
      const due = cards.filter((c) => progress[c.id] && progress[c.id].dueAt <= now)
      const fresh = cards.filter((c) => !progress[c.id])
      const rest = cards.filter((c) => progress[c.id] && progress[c.id].dueAt > now)
      return [...due, ...fresh, ...rest].slice(0, limit)
    },
    [cards, progress],
  )

  const current = queue[index]
  const unreported = useRef(0)
  const report = useCallback(() => {
    if (unreported.current) emitActivity({ type: 'cards', count: unreported.current })
    unreported.current = 0
  }, [])
  useEffect(() => report, [report])
  useEffect(() => {
    if (started && !current) {
      report()
      celebrate({ big: true })
    }
  }, [started, current, report])
  const rate = (rating: CardRating) => {
    if (!current) return
    rateCard(current.deck, current.id, rating)
    unreported.current++
    setTally((t) => ({ ...t, [rating]: t[rating] + 1 }))
    setRevealed(false)
    // "Again" cards come back at the end of this session.
    setQueue((q) => (rating === 'again' ? [...q, current] : q))
    setIndex((i) => i + 1)
  }

  useEffect(() => {
    if (!current) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement | null)?.isContentEditable) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (!revealed) setRevealed(true)
      } else if (revealed && e.key === '1') rate('again')
      else if (revealed && e.key === '2') rate('hard')
      else if (revealed && e.key === '3') rate('good')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!started) {
    const now = Date.now()
    const due = cards.filter((c) => progress[c.id] && progress[c.id].dueAt <= now).length
    const fresh = cards.filter((c) => !progress[c.id]).length
    const learned = cards.filter((c) => isLearned(progress[c.id])).length
    return (
      <div className="mx-auto max-w-2xl px-4 pb-20">
        <header className="pt-10 pb-6">
          <Link to={backTo.to} className="text-sm text-graphite hover:text-ink">
            {backTo.label}
          </Link>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-2 text-graphite">
            {cards.length} cards · {learned} learned · {due} due · {fresh} new
          </p>
        </header>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setQueue(buildQueue(20))} disabled={cards.length === 0}>
            Review {Math.min(20, cards.length)} cards
          </Button>
          <Button onClick={() => setQueue(buildQueue(cards.length))} disabled={cards.length === 0}>
            Review all {cards.length}
          </Button>
        </div>
        <p className="mt-6 text-sm text-graphite">
          Say the answer out loud before revealing it. Then rate honestly: <strong>Again</strong> brings it back in 10 minutes, <strong>Hard</strong> keeps the same gap, <strong>Good</strong> moves it to the next gap (1, 3, 7, 14, 30, 60 days).
        </p>
      </div>
    )
  }

  if (!current) {
    const total = tally.again + tally.hard + tally.good
    return (
      <div className="mx-auto max-w-2xl px-4 pb-20">
        <header className="pt-10 pb-6">
          <h1 className="text-3xl font-extrabold tracking-tight">Session done.</h1>
          <p className="mt-2 text-graphite">
            {total} {total === 1 ? 'card' : 'cards'}: {tally.good} good, {tally.hard} hard, {tally.again} again.
          </p>
        </header>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setQueue(buildQueue(20))
              setIndex(0)
              setTally({ again: 0, hard: 0, good: 0 })
            }}
          >
            Another round
          </Button>
          <Link to={backTo.to} className="inline-flex h-9 items-center px-2 text-sm text-graphite hover:text-ink">
            {backTo.label}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-20">
      <div className="flex items-center justify-between pt-6 text-sm text-graphite">
        <span>
          {index + 1} / {queue.length} · {current.deckTitle}
        </span>
        <Link to={backTo.to} className="hover:text-ink">
          Stop
        </Link>
      </div>
      <div key={current.id} className={cx('pb-card mt-4 rounded-lg border border-rule bg-raised p-6 shadow-sm', revealed && 'pb-turn')}>
        <p className="text-xl font-semibold leading-snug [&_code]:rounded [&_code]:bg-sunken [&_code]:px-1 [&_code]:text-[0.85em] [&_code]:font-normal" dangerouslySetInnerHTML={{ __html: current.questionHtml }} />
        {revealed ? (
          <div className="pb-enter prose mt-5 border-t border-rule pt-5 text-[15px]" dangerouslySetInnerHTML={{ __html: current.answerHtml }} />
        ) : (
          <Button variant="primary" className="mt-6" onClick={() => setRevealed(true)}>
            Show answer <Kbd>space</Kbd>
          </Button>
        )}
      </div>
      {revealed && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(
            [
              ['again', 'Again', 'bg-raised border-fail/40 hover:border-fail'],
              ['hard', 'Hard', 'bg-raised border-rule-strong hover:border-graphite'],
              ['good', 'Good', 'border-accent bg-accent-soft hover:brightness-95'],
            ] as const
          ).map(([r, label, cls], i) => (
            <button key={r} type="button" onClick={() => rate(r)} style={{ '--i': i + 1 } as CSSProperties} className={cx('pb-enter pb-press rounded-md border px-3 py-2.5 text-left', cls)}>
              <span className="flex items-center justify-between font-medium">
                {label} <Kbd>{i + 1}</Kbd>
              </span>
              <span className="block text-xs text-graphite">{gapText(r, current.id)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export type QuizSection = 'frontend' | 'java' | 'ai'

const SECTION_HOME: Record<QuizSection, { to: string; label: string }> = {
  frontend: { to: '/frontend', label: 'Frontend' },
  java: { to: '/java', label: 'Java' },
  ai: { to: '/read', label: 'Read' },
}

export const sectionOfDeck = (deckId: string): QuizSection => {
  const module = manifest.quizDecks.find((d) => d.id === deckId)?.module
  return (manifest.tracks.find((t) => t.id === module)?.section as QuizSection) ?? 'frontend'
}

export function DeckPage({ deck }: { deck: QuizDeckData }) {
  const cards = useMemo(() => deck.cards.map((c) => ({ ...c, deck: deck.id, deckTitle: deck.title })), [deck])
  return (
    <>
      <ItemNavBar itemKey={`deck:${deck.id}`} />
      <QuizSession cards={cards} title={deck.title} backTo={SECTION_HOME[sectionOfDeck(deck.id)]} />
    </>
  )
}

// Every due card across all decks, loaded on the client.
export function ReviewAllPage({ section }: { section?: QuizSection }) {
  const progress = useQuizProgress()
  const [decks, setDecks] = useState<QuizDeckData[] | null>(null)
  useEffect(() => {
    let live = true
    const wanted = manifest.quizDecks.filter((d) => !section || sectionOfDeck(d.id) === section)
    Promise.all(wanted.map((d) => fullOnly(loadQuizDeck(d.id)))).then((ds) => live && setDecks(ds.filter((d): d is QuizDeckData => !!d)))
    return () => {
      live = false
    }
  }, [section])
  const cards = useMemo(() => {
    if (!decks) return []
    const now = Date.now()
    const all = decks.flatMap((d) => d.cards.map((c) => ({ ...c, deck: d.id, deckTitle: d.title })))
    const due = all.filter((c) => progress[c.id] && progress[c.id].dueAt <= now)
    // With nothing due, offer new cards in module order.
    return due.length ? due : all.filter((c) => !progress[c.id])
    // Intentionally computed once per load so rating a card doesn't reshuffle the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks])
  if (!decks) return <Spinner label="Loading cards" />
  return <QuizSession cards={cards} title={section ? `Flashcards: ${SECTION_HOME[section].label}` : 'Flashcards'} backTo={section ? SECTION_HOME[section] : { to: '/', label: 'Today' }} />
}
