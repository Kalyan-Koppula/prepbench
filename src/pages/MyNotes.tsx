// Notes, Obsidian-style: free-form notes in folders (notes/… in your repo)
// plus the notes you wrote on problems and questions. Edits stay in this
// browser until you press Save; [[links]] connect notes and problems, and
// each note lists the notes that link to it.
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Button, cx } from '../components/ui'
import { NoteEditor } from '../items/NoteEditor'
import { ConnectLink, ConnectSteps } from '../items/NotesPane'
import { useAllNotes } from '../items/notes'
import { getItem, KIND_LABEL, type Section } from '../items/registry'
import { useOnline } from '../lib/network'
import { backlinks, createFreeNote, freeNoteKeys, noteHref, noteTitle } from '../lib/noteLinks'
import { checkNoteName, deleteNote, FREE, freeNoteName, isFreeNote, notePath, renameNote, saveAllToGitHub, syncNotes, useNotesConnection, useUnsavedNotes } from '../lib/notesRepo'
import { toast } from '../lib/toast'

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'dsa', label: 'DSA' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'java', label: 'Java' },
  { id: 'read', label: 'Reading' },
]

interface Folder {
  name: string
  path: string
  folders: Folder[]
  notes: string[]
}

function buildTree(keys: string[]): Folder {
  const root: Folder = { name: '', path: '', folders: [], notes: [] }
  for (const key of keys) {
    const parts = freeNoteName(key).split('/')
    let dir = root
    for (const part of parts.slice(0, -1)) {
      let next = dir.folders.find((f) => f.name === part)
      if (!next) {
        next = { name: part, path: dir.path ? `${dir.path}/${part}` : part, folders: [], notes: [] }
        dir.folders.push(next)
      }
      dir = next
    }
    dir.notes.push(key)
  }
  const sort = (f: Folder) => {
    f.folders.sort((a, b) => a.name.localeCompare(b.name))
    f.notes.sort((a, b) => noteTitle(a).localeCompare(noteTitle(b)))
    f.folders.forEach(sort)
  }
  sort(root)
  return root
}

function NoteLink({ noteKey, current, unsaved }: { noteKey: string; current?: string; unsaved: boolean }) {
  return (
    <Link
      to="/notes"
      search={{ n: noteKey }}
      aria-current={current === noteKey ? 'page' : undefined}
      className={cx('flex items-center gap-1.5 truncate rounded px-1.5 py-0.5', current === noteKey ? 'bg-accent-soft text-accent' : 'text-graphite hover:bg-sunken hover:text-ink')}
    >
      <span className="truncate">{noteTitle(noteKey)}</span>
      {unsaved && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-mark" aria-label="not saved to GitHub" />}
    </Link>
  )
}

function FolderView({ folder, current, unsaved, onNew }: { folder: Folder; current?: string; unsaved: Set<string>; onNew: (prefix: string) => void }) {
  return (
    <>
      {folder.folders.map((f) => (
        <details key={f.path} open className="group">
          <summary className="flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-graphite select-none hover:bg-sunken">
            <span className="text-faint group-open:rotate-90">›</span>
            <span className="truncate">{f.name}</span>
            <button type="button" title={`New note in ${f.path}`} onClick={(e) => (e.preventDefault(), onNew(`${f.path}/`))} className="ml-auto hidden px-1 text-faint group-hover:block hover:text-ink">
              +
            </button>
          </summary>
          <div className="ml-3 border-l border-rule pl-1">
            <FolderView folder={f} current={current} unsaved={unsaved} onNew={onNew} />
          </div>
        </details>
      ))}
      {folder.notes.map((k) => (
        <NoteLink key={k} noteKey={k} current={current} unsaved={unsaved.has(k)} />
      ))}
    </>
  )
}

function Title({ noteKey }: { noteKey: string }) {
  const navigate = useNavigate()
  const online = useOnline()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(freeNoteName(noteKey))
  useEffect(() => setName(freeNoteName(noteKey)), [noteKey])

  if (!isFreeNote(noteKey)) {
    const item = getItem(noteKey)
    return (
      <div className="min-w-0">
        <h1 className="truncate text-xl font-bold tracking-tight">{noteTitle(noteKey)}</h1>
        <p className="text-sm text-graphite">
          {item ? KIND_LABEL[item.kind] : 'Item'} note ·{' '}
          <a href={noteHref(noteKey)} className="text-accent hover:underline">
            Open {item ? 'the problem' : 'item'} →
          </a>
        </p>
      </div>
    )
  }

  const commit = async () => {
    setEditing(false)
    const checked = checkNoteName(name, freeNoteKeys(), noteKey)
    if ('error' in checked) {
      if (name.trim() !== freeNoteName(noteKey)) toast("Couldn't rename", { tone: 'warn', detail: checked.error })
      setName(freeNoteName(noteKey))
      return
    }
    if (checked.name === freeNoteName(noteKey)) return
    try {
      const to = `${FREE}:${checked.name}`
      await renameNote(noteKey, to)
      void navigate({ to: '/notes', search: { n: to }, replace: true })
    } catch (e) {
      toast("Couldn't rename", { tone: 'warn', detail: (e as Error).message })
      setName(freeNoteName(noteKey))
    }
  }

  return (
    <div className="min-w-0 flex-1">
      {editing ? (
        <input
          autoFocus
          value={name}
          aria-label="Note name (use / for folders)"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void commit()
            if (e.key === 'Escape') {
              setName(freeNoteName(noteKey))
              setEditing(false)
            }
          }}
          className="h-8 w-full rounded-md border border-accent bg-raised px-2 text-lg font-bold"
        />
      ) : (
        <button type="button" onClick={() => setEditing(true)} disabled={!online} title="Rename or move (use / for folders)" className="max-w-full truncate text-left text-xl font-bold tracking-tight hover:text-accent">
          {noteTitle(noteKey)}
        </button>
      )}
      <p className="truncate text-sm text-graphite">notes/{freeNoteName(noteKey)}.md</p>
    </div>
  )
}

export default function MyNotes({ selected }: { selected?: string }) {
  const navigate = useNavigate()
  const online = useOnline()
  const conn = useNotesConnection()
  const connected = !!conn?.repo && !conn.problem
  const local = useAllNotes()
  const unsavedList = useUnsavedNotes()
  const unsaved = useMemo(() => new Set(unsavedList), [unsavedList])
  const [query, setQuery] = useState('')
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (!connected || !online) return
    setSyncing(true)
    void syncNotes().finally(() => setSyncing(false))
  }, [connected, online])

  const keys = useMemo(() => [...new Set([...Object.keys(local).filter((k) => local[k]?.trim()), ...unsavedList])], [local, unsavedList])
  const q = query.trim().toLowerCase()
  const match = (k: string) => !q || noteTitle(k).toLowerCase().includes(q) || freeNoteName(k).toLowerCase().includes(q) || (local[k] ?? '').toLowerCase().includes(q)
  const free = keys.filter((k) => isFreeNote(k) && match(k))
  const items = keys.filter((k) => !isFreeNote(k) && match(k))
  const tree = useMemo(() => buildTree(free), [free.join('\n')])

  const newNote = (prefix = '') => {
    const name = prompt('Note name (use / for folders, e.g. "graphs/Dijkstra"):', prefix)
    if (!name) return
    const made = createFreeNote(name)
    if ('error' in made) toast("Couldn't create the note", { tone: 'warn', detail: made.error })
    else void navigate({ to: '/notes', search: { n: made.key } })
  }

  const remove = async (key: string) => {
    if (!confirm(`Delete "${noteTitle(key)}"${connected ? ' from your GitHub repo' : ''}? Notes that link to it keep the link text.`)) return
    try {
      await deleteNote(key)
      void navigate({ to: '/notes', search: { n: undefined } })
    } catch (e) {
      toast("Couldn't delete", { tone: 'warn', detail: (e as Error).message })
    }
  }

  const current = selected && (keys.includes(selected) || getItem(selected) || isFreeNote(selected)) ? selected : undefined
  const linked = current ? backlinks(current) : []

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-72 shrink-0 flex-col border-r border-rule bg-paper">
        <div className="flex items-center gap-2 border-b border-rule p-3">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="h-8 min-w-0 flex-1 rounded-md border border-rule bg-raised px-2 text-sm" />
          <Button size="sm" variant="primary" onClick={() => newNote()}>
            New
          </Button>
        </div>
        <div className="border-b border-rule px-3 py-2 text-xs text-graphite">
          {connected && conn ? (
            <div className="flex items-center gap-2">
              <a href={`https://github.com/${conn.owner}/${conn.repo}`} target="_blank" rel="noreferrer" className="truncate font-mono hover:text-accent">
                {conn.owner}/{conn.repo}
              </a>
              {syncing && <span className="text-faint">syncing…</span>}
              {unsaved.size > 0 && (
                <button type="button" disabled={!online} onClick={() => void saveAllToGitHub().then((n) => n && toast(`Saved ${n} note${n > 1 ? 's' : ''} to GitHub`, { tone: 'success' }))} className="ml-auto shrink-0 rounded bg-accent px-2 py-0.5 font-semibold text-accent-ink disabled:opacity-50">
                  Save all ({unsaved.size})
                </button>
              )}
            </div>
          ) : conn?.problem ? (
            <span className="text-fail">
              {conn.problem}{' '}
              <ConnectLink mode="authorize" className="font-semibold text-accent underline">
                Reconnect
              </ConnectLink>
            </span>
          ) : (
            'Kept in this browser. Connect GitHub to save them to your own repo.'
          )}
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto p-2 text-sm" aria-label="Notes">
          <div className="mb-1 flex items-center px-1.5 text-xs font-semibold tracking-wide text-faint uppercase">My notes</div>
          {free.length ? <FolderView folder={tree} current={current} unsaved={unsaved} onNew={newNote} /> : <p className="px-1.5 pb-2 text-xs text-faint">{q ? 'No matches.' : 'None yet. Press New.'}</p>}
          {SECTIONS.map((s) => {
            const rows = items.filter((k) => getItem(k)?.section === s.id).sort((a, b) => noteTitle(a).localeCompare(noteTitle(b)))
            if (!rows.length) return null
            return (
              <div key={s.id} className="mt-3">
                <div className="mb-1 px-1.5 text-xs font-semibold tracking-wide text-faint uppercase">{s.label}</div>
                {rows.map((k) => (
                  <NoteLink key={k} noteKey={k} current={current} unsaved={unsaved.has(k)} />
                ))}
              </div>
            )
          })}
        </nav>
      </aside>

      <section className="min-w-0 flex-1 overflow-y-auto">
        {!current ? (
          <div className="mx-auto max-w-xl px-6 py-12">
            <h1 className="text-3xl font-extrabold tracking-tight">Notes</h1>
            <p className="mt-2 text-graphite">
              Free-form notes in folders, plus the notes you write on problems. Type <code>[[</code> in a note to link another note or a problem. Edits stay in this browser until you press <b>Save</b>.
            </p>
            {!connected && !conn?.problem && (
              <div className="mt-6">
                <ConnectSteps />
              </div>
            )}
            <Button variant="primary" className="mt-6" onClick={() => newNote()}>
              New note
            </Button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-6">
            <header className="flex items-start gap-3">
              <Title noteKey={current} />
              <div className="flex shrink-0 items-center gap-3 pt-1 text-sm">
                {connected && conn && (
                  <a href={`https://github.com/${conn.owner}/${conn.repo}/blob/main/${notePath(current)}`} target="_blank" rel="noreferrer" className="text-graphite hover:text-accent">
                    GitHub
                  </a>
                )}
                <button type="button" onClick={() => void remove(current)} className="text-graphite hover:text-fail">
                  Delete
                </button>
              </div>
            </header>
            <NoteEditor noteKey={current} className="min-h-[50vh]" />
            <section aria-labelledby="backlinks-h" className="border-t border-rule pt-3">
              <h2 id="backlinks-h" className="text-xs font-semibold tracking-wide text-faint uppercase">
                Linked from {linked.length ? `· ${linked.length}` : ''}
              </h2>
              {linked.length ? (
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {linked.map((k) => (
                    <li key={k}>
                      <Link to="/notes" search={{ n: k }} className="inline-block rounded bg-sunken px-2 py-0.5 text-sm hover:text-accent">
                        {noteTitle(k)}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-faint">No other note links here yet.</p>
              )}
            </section>
          </div>
        )}
      </section>
    </div>
  )
}
