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
import { confirmDialog, promptDialog } from '../lib/dialog'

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

// The note's name as the document's first line; click to rename or move it.
function InlineTitle({ noteKey }: { noteKey: string }) {
  const navigate = useNavigate()
  const online = useOnline()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(freeNoteName(noteKey))
  useEffect(() => setName(freeNoteName(noteKey)), [noteKey])

  if (!isFreeNote(noteKey)) {
    const item = getItem(noteKey)
    return (
      <div className="mb-6">
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight">{noteTitle(noteKey)}</h1>
        <a href={noteHref(noteKey)} className="mt-1 inline-block text-sm text-accent hover:underline">
          {item ? `${KIND_LABEL[item.kind]} · open it →` : 'Open item →'}
        </a>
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

  return editing ? (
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
      className="mb-6 w-full border-0 border-b border-accent bg-transparent p-0 text-[2rem] leading-tight font-extrabold tracking-tight outline-none"
    />
  ) : (
    <button
      type="button"
      onClick={() => setEditing(true)}
      disabled={!online}
      title="Rename or move (use / for folders)"
      className="mb-6 block w-full truncate text-left text-[2rem] leading-tight font-extrabold tracking-tight"
    >
      {noteTitle(noteKey)}
    </button>
  )
}

// Headings of a note, outside code fences.
function outline(md: string) {
  const out: { level: number; text: string }[] = []
  let fence = false
  for (const line of md.split('\n')) {
    if (/^```/.test(line)) fence = !fence
    const m = !fence && line.match(/^(#{1,4})\s+(.+)/)
    if (m) out.push({ level: m[1].length, text: m[2].replace(/[*_`]/g, '').trim() })
  }
  return out
}

function SidePanel({ noteKey, text }: { noteKey: string; text: string }) {
  const heads = outline(text)
  const linked = backlinks(noteKey)
  return (
    <aside className="hidden w-64 shrink-0 overflow-y-auto border-l border-rule px-4 py-4 text-sm xl:block" aria-label="Note details">
      <h2 className="text-xs font-semibold tracking-wide text-faint uppercase">Outline</h2>
      {heads.length ? (
        <ul className="mt-1.5 space-y-0.5">
          {heads.map((h, i) => (
            <li key={i} style={{ paddingLeft: `${(h.level - 1) * 0.75}rem` }}>
              <button
                type="button"
                onClick={() => [...document.querySelectorAll('.pb-editor-doc h1, .pb-editor-doc h2, .pb-editor-doc h3, .pb-editor-doc h4')].find((el) => el.textContent?.trim() === h.text)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="truncate text-left text-graphite hover:text-accent"
              >
                {h.text}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-faint">Headings show up here.</p>
      )}
      <h2 id="backlinks-h" className="mt-6 text-xs font-semibold tracking-wide text-faint uppercase">
        Linked mentions{linked.length ? ` · ${linked.length}` : ''}
      </h2>
      {linked.length ? (
        <ul className="mt-1.5 space-y-0.5">
          {linked.map((k) => (
            <li key={k}>
              <Link to="/notes" search={{ n: k }} className="block truncate text-graphite hover:text-accent">
                {noteTitle(k)}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-faint">No other note links here yet. Type [[ in a note to link.</p>
      )}
    </aside>
  )
}

const ICON = 'grid size-7 place-items-center rounded text-graphite hover:bg-sunken hover:text-ink'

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
  const [showFiles, setShowFiles] = useState(true)
  const [showPanel, setShowPanel] = useState(true)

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

  const newNote = async (prefix = '') => {
    const name = await promptDialog({
      title: 'New note',
      label: 'Name (use / for folders)',
      placeholder: 'graphs/Dijkstra',
      defaultValue: prefix,
      confirmLabel: 'Create',
      validate: (v) => {
        const checked = checkNoteName(v.replace(/^notes\//i, ''), freeNoteKeys())
        return 'error' in checked ? checked.error : undefined
      },
    })
    if (!name) return
    const made = createFreeNote(name)
    if ('error' in made) toast("Couldn't create the note", { tone: 'warn', detail: made.error })
    else void navigate({ to: '/notes', search: { n: made.key } })
  }

  const remove = async (key: string) => {
    if (!(await confirmDialog({ title: `Delete "${noteTitle(key)}"${connected ? ' from your GitHub repo' : ''}?`, body: 'Notes that link to it keep the link text.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await deleteNote(key)
      void navigate({ to: '/notes', search: { n: undefined } })
    } catch (e) {
      toast("Couldn't delete", { tone: 'warn', detail: (e as Error).message })
    }
  }

  const current = selected && (keys.includes(selected) || getItem(selected) || isFreeNote(selected)) ? selected : undefined
  const text = current ? (local[current] ?? '') : ''
  const words = text.trim() ? text.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length : 0
  const crumbs = current && isFreeNote(current) ? freeNoteName(current).split('/').slice(0, -1) : current ? [getItem(current)?.section ?? 'item'] : []

  return (
    <div className="flex h-full min-h-0">
      {/* Phones show the list or the open note; desktops show both (list can be hidden). */}
      <aside className={cx('w-full shrink-0 flex-col border-rule bg-sunken/40 md:w-72 md:border-r', current ? 'hidden' : 'flex', showFiles ? 'md:flex' : 'md:hidden')}>
        <div className="flex items-center gap-2 border-b border-rule p-3">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="h-8 min-w-0 flex-1 rounded-md border border-rule bg-raised px-2 text-sm" />
          <Button size="sm" variant="primary" onClick={() => newNote()}>
            New
          </Button>
        </div>
        <div className={cx('border-b border-rule px-3 py-2 text-xs text-graphite', !connected && !conn?.problem && 'hidden md:block')}>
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
        {/* Phones show only this list until a note opens, so the setup steps
            (in the empty editor pane on desktop) go here too. */}
        {!connected && !conn?.problem && (
          <div className="border-b border-rule p-3 md:hidden">
            <ConnectSteps compact />
          </div>
        )}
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

      <section className={cx('min-w-0 flex-1 flex-col', current ? 'flex' : 'hidden md:flex')}>
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-rule px-2 text-sm">
          <Link to="/notes" search={{ n: undefined }} className={cx(ICON, 'md:hidden')} aria-label="All notes" title="All notes">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M12 4 6 10l6 6" />
            </svg>
          </Link>
          <button type="button" onClick={() => setShowFiles((v) => !v)} className={cx(ICON, 'hidden md:grid')} aria-pressed={showFiles} title={showFiles ? 'Hide file list' : 'Show file list'}>
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="3" y="4" width="14" height="12" rx="1.5" />
              <path d="M8 4v12" />
            </svg>
          </button>
          {current && (
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 px-1 text-graphite">
              {crumbs.map((c, i) => (
                <span key={i} className="flex shrink-0 items-center gap-1">
                  <span className="capitalize">{c}</span>
                  <span className="text-faint">/</span>
                </span>
              ))}
              <span className="truncate font-medium text-ink">{noteTitle(current)}</span>
            </nav>
          )}
          {current && (
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {connected && conn && (
                <a href={`https://github.com/${conn.owner}/${conn.repo}/blob/main/${notePath(current)}`} target="_blank" rel="noreferrer" className="rounded px-2 py-1 text-graphite hover:bg-sunken hover:text-ink">
                  GitHub
                </a>
              )}
              <button type="button" onClick={() => void remove(current)} className="rounded px-2 py-1 text-graphite hover:bg-sunken hover:text-fail">
                Delete
              </button>
              <button type="button" onClick={() => setShowPanel((v) => !v)} className={cx(ICON, 'hidden xl:grid')} aria-pressed={showPanel} title={showPanel ? 'Hide outline and links' : 'Show outline and links'}>
                <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <rect x="3" y="4" width="14" height="12" rx="1.5" />
                  <path d="M12 4v12" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {!current ? (
          <div className="grid flex-1 place-items-center overflow-y-auto p-6">
            <div className="max-w-md text-center">
              <h1 className="text-2xl font-extrabold tracking-tight">No note open</h1>
              <p className="mt-2 text-graphite">
                Pick a note on the left or start a new one. Type <code>[[</code> in a note to link another note or a problem. Edits stay in this browser until you press <b>Save</b>.
              </p>
              {!connected && !conn?.problem && (
                <div className="mt-6 text-left">
                  <ConnectSteps />
                </div>
              )}
              <Button variant="primary" className="mt-6" onClick={() => newNote()}>
                New note
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex min-h-0 flex-1">
              <div className="min-w-0 flex-1">
                <NoteEditor key={current} noteKey={current} flush header={<InlineTitle noteKey={current} />} placeholder="Start writing. Type [[ to link a note or a problem." />
              </div>
              {showPanel && <SidePanel noteKey={current} text={text} />}
            </div>
            <div className="flex h-7 shrink-0 items-center gap-3 border-t border-rule px-3 text-xs text-faint">
              <span>
                {words} word{words === 1 ? '' : 's'}
              </span>
              <span>{unsaved.has(current) ? (connected ? 'Unsaved changes (kept in this browser)' : 'Kept in this browser') : connected ? 'Saved to GitHub' : 'Kept in this browser'}</span>
              {connected && conn && <span className="ml-auto font-mono">{conn.owner}/{conn.repo}</span>}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
