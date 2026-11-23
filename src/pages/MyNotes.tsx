// Every note in one place: the ones in this browser plus, when GitHub is
// connected, the ones in the notes repo from other devices. Each opens in
// place for editing and links to its item.
import { Link } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { cx } from '../components/ui'
import { ConnectLink } from '../items/NotesPane'
import { useAllNotes } from '../items/notes'
import { getItem, itemRoute, KIND_LABEL, type Item } from '../items/registry'
import { useOnline } from '../lib/network'
import { listRemoteNotes, NEW_REPO_URL, notePath, pullNote, saveNote, unsavedNoteKeys, useNoteSyncState, useNotesConnection } from '../lib/notesRepo'
import { useSession } from '../lib/session'

const MarkdownEditor = lazy(() => import('../editor/MarkdownEditor').then((m) => ({ default: m.MarkdownEditor })))

const SECTIONS: { id: Item['section']; label: string }[] = [
  { id: 'dsa', label: 'DSA' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'java', label: 'Java' },
  { id: 'read', label: 'Reading' },
]

// First words of a note, without Markdown syntax.
function snippet(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/[#>*_`|~-]+/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180)
}

function NoteEditor({ itemKey, text }: { itemKey: string; text: string }) {
  const [value, setValue] = useState(text)
  useEffect(() => {
    let live = true
    void pullNote(itemKey).then((remote) => live && remote !== null && setValue(remote))
    return () => {
      live = false
    }
  }, [itemKey])
  return (
    <Suspense fallback={<div className="min-h-40 rounded-md border border-rule bg-raised" />}>
      <MarkdownEditor key={itemKey} value={value} variant="notes" label={`Notes for ${itemKey}`} onChange={(md) => saveNote(itemKey, md)} className="min-h-40" />
    </Suspense>
  )
}

function SaveState({ itemKey, connected }: { itemKey: string; connected: boolean }) {
  const state = useNoteSyncState(itemKey)
  if (!connected) return null
  const label = { local: '', saving: 'Saving…', saved: '', offline: 'Saves when online', error: 'Not saved' }[state]
  return label ? <span className={cx('text-xs', state === 'error' ? 'text-fail' : 'text-faint')}>{label}</span> : null
}

export default function MyNotes() {
  const { approved } = useSession()
  const online = useOnline()
  const conn = useNotesConnection()
  const local = useAllNotes()
  const connected = !!conn?.repo && !conn.problem
  const [remote, setRemote] = useState<string[] | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    if (connected && online) void listRemoteNotes().then(setRemote)
  }, [connected, online])

  const unsaved = useMemo(() => new Set(unsavedNoteKeys()), [local])
  const rows = useMemo(() => {
    const keys = new Set([...Object.keys(local).filter((k) => local[k]?.trim()), ...(remote ?? [])])
    const q = query.trim().toLowerCase()
    return [...keys]
      .map((key) => ({ key, item: getItem(key), text: local[key] ?? '', onlyRemote: !local[key]?.trim() }))
      .filter((r) => !q || (r.item?.title ?? r.key).toLowerCase().includes(q) || r.text.toLowerCase().includes(q))
      .sort((a, b) => (a.item?.title ?? a.key).localeCompare(b.item?.title ?? b.key))
  }, [local, remote, query])

  const groups = SECTIONS.map((s) => ({ ...s, rows: rows.filter((r) => r.item?.section === s.id) })).filter((g) => g.rows.length)
  const orphans = rows.filter((r) => !r.item)

  const row = (r: (typeof rows)[number]) => {
    const route = r.item ? itemRoute(r.item) : null
    const expanded = open === r.key
    return (
      <li key={r.key} className="py-3">
        <div className="flex items-start gap-3">
          <button type="button" onClick={() => setOpen(expanded ? null : r.key)} aria-expanded={expanded} className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-2">
              <span className="font-medium text-ink">{r.item?.title ?? r.key}</span>
              {r.item && <span className="text-xs text-faint">{KIND_LABEL[r.item.kind]}</span>}
              {connected && unsaved.has(r.key) && <span className="rounded-sm bg-mark px-1 text-[11px] text-mark-ink">not on GitHub yet</span>}
            </div>
            <p className="mt-0.5 line-clamp-2 text-sm text-graphite">{r.onlyRemote ? 'Saved on GitHub from another device. Open to load it.' : snippet(r.text) || 'Empty'}</p>
          </button>
          <div className="flex shrink-0 items-center gap-3 pt-0.5 text-sm">
            <SaveState itemKey={r.key} connected={connected} />
            {connected && conn && (
              <a href={`https://github.com/${conn.owner}/${conn.repo}/blob/main/${notePath(r.key)}`} target="_blank" rel="noreferrer" className="text-graphite hover:text-accent">
                GitHub
              </a>
            )}
            {route && (
              <Link to={route.to as never} params={route.params as never} search={{ tab: 'notes' } as never} className="text-accent hover:underline">
                Open item
              </Link>
            )}
          </div>
        </div>
        {expanded && (
          <div className="mt-3">
            <NoteEditor itemKey={r.key} text={r.text} />
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">My notes</h1>
        <p className="mt-1 text-graphite">
          {connected && conn ? (
            <>
              Saved to your repo{' '}
              <a href={`https://github.com/${conn.owner}/${conn.repo}`} target="_blank" rel="noreferrer" className="font-mono text-accent">
                {conn.owner}/{conn.repo}
              </a>
              , one Markdown file per item. PrepBench never stores them.
            </>
          ) : (
            'Kept in this browser. Write them in the Notes tab of any problem or question.'
          )}
        </p>
        {!connected && approved && (
          <p className="mt-3 rounded-md border border-rule bg-raised p-3 text-sm">
            Save them to your own GitHub:{' '}
            <a href={NEW_REPO_URL} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-2">
              create a notes repo
            </a>
            , then{' '}
            <ConnectLink mode="install" className="font-semibold text-accent underline underline-offset-2">
              give PrepBench access to it
            </ConnectLink>
            . Already set up?{' '}
            <ConnectLink mode="authorize" className="text-accent underline underline-offset-2">
              Reconnect
            </ConnectLink>
            .
          </p>
        )}
        {conn?.problem && (
          <p className="mt-3 text-sm text-fail" role="alert">
            {conn.problem}{' '}
            <ConnectLink mode="authorize" className="font-semibold text-accent underline underline-offset-2">
              Reconnect
            </ConnectLink>
          </p>
        )}
      </header>

      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="h-9 w-full rounded-md border border-rule bg-raised px-3 text-sm" />

      {!rows.length && (
        <p className="py-16 text-center text-sm text-graphite">{query ? 'No notes match.' : 'No notes yet. Open any problem or question and use its Notes tab: write the idea, the complexity and the edge cases before you code.'}</p>
      )}

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`notes-${g.id}`} className="mt-8">
          <h2 id={`notes-${g.id}`} className="text-sm font-semibold tracking-wide text-faint uppercase">
            {g.label} <span className="font-normal">{g.rows.length}</span>
          </h2>
          <ul className="mt-1 divide-y divide-rule border-y border-rule">{g.rows.map(row)}</ul>
        </section>
      ))}
      {orphans.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold tracking-wide text-faint uppercase">Other</h2>
          <ul className="mt-1 divide-y divide-rule border-y border-rule">{orphans.map(row)}</ul>
        </section>
      )}
    </div>
  )
}
