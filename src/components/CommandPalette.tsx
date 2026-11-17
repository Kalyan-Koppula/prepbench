import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { questions } from '../content/questions'
import { manifest, patternsById, tracksById } from '../lib/content'
import { cx, DifficultyText } from './ui'
import type { Difficulty } from '../lib/contentTypes'

interface Item {
  id: string
  title: string
  kind: 'Problem' | 'Pattern' | 'Article' | 'Machine coding' | 'Quiz deck' | 'JS coding' | 'Output' | 'React hook' | 'TS types' | 'Plan' | 'Page'
  detail: string
  to: string
  difficulty?: Difficulty
  haystack: string
}

function buildIndex(): Item[] {
  const items: Item[] = [
    { id: 'p:mock', title: 'Start a mock interview', kind: 'Page', detail: 'Timed, no hints', to: '/mock', haystack: 'mock interview timer' },
    { id: 'p:primitives', title: 'Primitives refresher', kind: 'Page', detail: 'Frontend', to: '/frontend/primitives', haystack: 'primitives react vanilla' },
    { id: 'p:phone', title: 'Phone screen (45 min)', kind: 'Page', detail: 'Frontend mock', to: '/frontend/mock', haystack: 'phone screen mock frontend js round' },
    { id: 'p:java', title: 'Java track', kind: 'Page', detail: 'Four-week plan', to: '/java', haystack: 'java spring boot track plan' },
    { id: 'p:exercises', title: 'Java exercises', kind: 'Page', detail: 'Companion repo', to: '/java/exercises', haystack: 'java exercises maven junit' },
  ]
  for (const p of manifest.problems) {
    const pattern = patternsById.get(p.pattern)?.title ?? ''
    items.push({ id: `pr:${p.slug}`, title: p.title, kind: 'Problem', detail: pattern, to: `/problems/${p.slug}`, difficulty: p.difficulty, haystack: `${p.title} ${pattern} ${p.tags.join(' ')}`.toLowerCase() })
  }
  for (const p of manifest.patterns) {
    items.push({ id: `pa:${p.id}`, title: p.title, kind: 'Pattern', detail: `${p.problemCount} problems`, to: `/problems/patterns/${p.id}`, haystack: `${p.title} pattern cheat sheet`.toLowerCase() })
  }
  for (const a of manifest.articles) {
    const track = tracksById.get(a.track)?.title ?? ''
    items.push({ id: `a:${a.slug}`, title: a.title, kind: 'Article', detail: track, to: `/read/${a.slug}`, haystack: `${a.title} ${track} ${a.summary}`.toLowerCase() })
  }
  for (const d of manifest.quizDecks) {
    items.push({ id: `d:${d.id}`, title: d.title, kind: 'Quiz deck', detail: `${d.cardCount} cards`, to: `/quiz/${d.id}`, haystack: `${d.title} quiz flashcards java ${d.summary}`.toLowerCase() })
  }
  const f = manifest.frontend
  for (const q of f.jsQuestions) items.push({ id: `js:${q.slug}`, title: q.title, kind: 'JS coding', detail: f.jsCategories.find((c) => c.id === q.category)?.title ?? '', to: `/frontend/js/${q.slug}`, difficulty: q.difficulty, haystack: `${q.title} ${q.tags.join(' ')} js javascript implement`.toLowerCase() })
  for (const q of f.outputQuestions) items.push({ id: `out:${q.slug}`, title: q.title, kind: 'Output', detail: f.outputCategories.find((c) => c.id === q.category)?.title ?? '', to: `/frontend/output/${q.slug}`, difficulty: q.difficulty, haystack: `${q.title} ${q.tags.join(' ')} output logged`.toLowerCase() })
  for (const q of f.hooks) items.push({ id: `hook:${q.slug}`, title: q.title, kind: 'React hook', detail: q.hook, to: `/frontend/hooks/${q.slug}`, difficulty: q.difficulty, haystack: `${q.title} ${q.hook} react hook`.toLowerCase() })
  for (const q of f.typeChallenges) items.push({ id: `type:${q.slug}`, title: q.title, kind: 'TS types', detail: 'TypeScript', to: `/frontend/types/${q.slug}`, difficulty: q.difficulty, haystack: `${q.title} typescript type`.toLowerCase() })
  for (const p of f.plans) items.push({ id: `plan:${p.id}`, title: p.title, kind: 'Plan', detail: p.summary, to: `/frontend/plans/${p.id}`, haystack: `${p.title} ${p.summary} plan worksheet`.toLowerCase() })
  for (const q of questions) {
    items.push({ id: `q:${q.id}`, title: q.title, kind: 'Machine coding', detail: q.category, to: `/frontend/questions/${q.id}`, difficulty: q.difficulty, haystack: `${q.title} ${q.category} machine coding`.toLowerCase() })
  }
  return items
}

function score(item: Item, terms: string[]) {
  const title = item.title.toLowerCase()
  let s = 0
  for (const t of terms) {
    if (title.startsWith(t)) s += 3
    else if (title.includes(t)) s += 2
    else if (item.haystack.includes(t)) s += 1
    else return -1
  }
  return s
}

export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const index = useMemo(buildIndex, [])
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const router = useRouter()
  const listRef = useRef<HTMLUListElement>(null)

  const results = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) return index.slice(0, 12)
    return index
      .map((item) => ({ item, s: score(item, terms) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((r) => r.item)
  }, [index, query])

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const go = (item: Item | undefined) => {
    if (!item) return
    onClose()
    router.navigate({ href: item.to })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="w-full max-w-xl overflow-hidden rounded-lg border border-rule-strong bg-raised shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              go(results[active])
            } else if (e.key === 'Escape') {
              onClose()
            }
          }}
          placeholder="Search problems, patterns, articles…"
          className="h-12 w-full border-b border-rule bg-transparent px-4 text-[15px] outline-none placeholder:text-faint"
        />
        <ul id="palette-results" role="listbox" ref={listRef} className="max-h-[50vh] overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-graphite">No matches for “{query}”.</li>}
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`palette-${item.id}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(item)}
              className={cx('flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm', i === active && 'bg-sunken')}
            >
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-ink">{item.title}</span>
                <span className="ml-2 text-graphite">{item.detail}</span>
              </span>
              {item.difficulty && <DifficultyText value={item.difficulty} className="text-xs" />}
              <span className="w-28 shrink-0 text-right text-xs text-faint">{item.kind}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
