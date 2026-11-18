import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { SECTION_HUB } from '../items/plans'
import { allItems, collectionsById, itemRoute, KIND_LABEL, LISTS } from '../items/registry'
import { manifest } from '../lib/content'
import { cx, DifficultyText } from './ui'
import type { Difficulty } from '../lib/contentTypes'

interface Item {
  id: string
  title: string
  kind: string
  detail: string
  to: string
  difficulty?: Difficulty
  haystack: string
}

const href = (r: { to: string; params?: Record<string, string> }) => r.to.replace(/\$(\w+)/g, (_, k: string) => encodeURIComponent(r.params?.[k] ?? ''))

function buildIndex(): Item[] {
  const items: Item[] = [
    { id: 'p:review', title: 'Review queue', kind: 'Page', detail: 'Everything due today', to: '/review', haystack: 'review due spaced repetition flashcards' },
    { id: 'p:mock', title: 'Start a DSA mock interview', kind: 'Page', detail: 'Timed, no hints', to: '/mock', haystack: 'mock interview timer dsa' },
    { id: 'p:primitives', title: 'Primitives refresher', kind: 'Page', detail: 'Frontend', to: '/frontend/primitives', haystack: 'primitives react vanilla' },
    { id: 'p:phone', title: 'Phone screen (45 min)', kind: 'Page', detail: 'Frontend mock', to: '/frontend/mock', haystack: 'phone screen mock frontend js round' },
    { id: 'p:account', title: 'Account and daily goal', kind: 'Page', detail: 'Settings', to: '/account', haystack: 'account password goal settings' },
  ]
  for (const [id, l] of Object.entries(LISTS)) items.push({ id: `l:${id}`, title: l.title, kind: 'List', detail: SECTION_HUB[l.section].label, to: l.route, haystack: `${l.title} list all`.toLowerCase() })
  for (const p of manifest.patterns) {
    items.push({ id: `pa:${p.id}`, title: p.title, kind: 'Pattern', detail: `${p.problemCount} problems`, to: `/problems/patterns/${p.id}`, haystack: `${p.title} pattern cheat sheet`.toLowerCase() })
  }
  for (const p of manifest.plans) items.push({ id: `plan:${p.id}`, title: p.title, kind: 'Plan', detail: SECTION_HUB[p.section].label, to: `/plans/${p.id}`, haystack: `${p.title} ${p.summary} plan worksheet ${p.section}`.toLowerCase() })
  for (const i of allItems) {
    const col = collectionsById.get(i.collection)?.title ?? ''
    items.push({ id: i.key, title: i.title, kind: KIND_LABEL[i.kind], detail: col, to: href(itemRoute(i)), difficulty: i.difficulty, haystack: `${i.title} ${col} ${i.tags.join(' ')} ${KIND_LABEL[i.kind]}`.toLowerCase() })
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
