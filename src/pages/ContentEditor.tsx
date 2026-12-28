// Admin content editor. Browses the prepbench-content repo, edits Markdown in
// the WYSIWYG editor (front matter as YAML above it) and code/JSON in Monaco,
// runs the browser checks, and publishes everything changed as one pull
// request that merges itself once CI passes. Unpublished edits are kept as
// drafts in this browser.
import { Link, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
import { Button, cx, Spinner } from '../components/ui'
import { MarkdownEditor } from '../editor/MarkdownEditor'
import { NEW_KINDS, scaffold, type NewKind } from '../editor/templates'
import { joinFrontMatter, splitFrontMatter, validateFile, type Issue } from '../editor/validate'
import { Editor, useMonacoTheme } from '../lib/monaco'
import { useOnline } from '../lib/network'
import { toast } from '../lib/toast'
import { listContent, publishContent, publishStatus, readContent, type ContentTree, type PublishState } from '../server/content'
import { confirmDialog } from '../lib/dialog'

interface Doc {
  path: string
  baseSha: string | null // null: new file
  original: string | null // null: new file
  current: string | null // null: deleted
}

const DRAFTS_KEY = 'prepbench-content-drafts'
const PUBLISHES_KEY = 'prepbench-content-publishes'

interface Publish {
  number: number
  url: string
  message: string
  at: number
  state: PublishState
  checksUrl: string | null
  deployUrl: string | null
}

const FINAL: PublishState[] = ['live', 'failed', 'closed', 'deploy-failed']

const STATE_LABEL: Record<PublishState, string> = {
  checking: 'Checks running',
  failed: 'Checks failed',
  merged: 'Merged',
  closed: 'Closed',
  deploying: 'Deploying',
  live: 'Live',
  'deploy-failed': 'Deploy failed',
}

const SECTIONS: { id: string; label: string }[] = [
  { id: 'dsa', label: 'DSA' },
  { id: 'articles', label: 'Articles' },
  { id: 'js', label: 'JS questions' },
  { id: 'output', label: 'Output questions' },
  { id: 'hooks', label: 'React hooks' },
  { id: 'types', label: 'Type challenges' },
  { id: 'ui', label: 'UI coding' },
  { id: 'quiz', label: 'Flashcard decks' },
  { id: 'plans', label: 'Plans' },
]

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Drafts are a convenience.
  }
}

// Folder items (problem + solution + tests …) open together; everything else is one file.
export function itemRoot(path: string) {
  const p = path.split('/')
  if ((p[0] === 'dsa' || p[0] === 'js') && p.length >= 4) return p.slice(0, 3).join('/')
  if ((p[0] === 'hooks' || p[0] === 'types' || p[0] === 'ui') && p.length >= 3) return p.slice(0, 2).join('/')
  return path
}

const pretty = (s: string) => s.replace(/\.md$/, '').replace(/-/g, ' ')

function itemLabel(root: string) {
  const last = root.split('/').pop()!
  if (last === '_pattern.md') return 'Pattern sheet'
  if (last === '_track.md') return 'Track info'
  if (last === '_category.md') return 'Category info'
  return pretty(last)
}

const FILE_ORDER = ['problem.md', 'editorial.md', 'solution.ts', 'solution.js', 'starter.ts', 'starter.js', 'brute.ts', 'checker.ts', 'tests.json', 'tests.js', 'tests.ts',
  'react.starter.jsx', 'react.solution.jsx', 'react.test.jsx', 'vanilla.starter.html', 'vanilla.solution.html', 'vanilla.test.js']
const sortFiles = (a: string, b: string) => {
  const ia = FILE_ORDER.indexOf(a.split('/').pop()!)
  const ib = FILE_ORDER.indexOf(b.split('/').pop()!)
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b)
}

function monacoLanguage(path: string) {
  if (path.endsWith('.json')) return 'json'
  if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript'
  if (path.endsWith('.js') || path.endsWith('.jsx')) return 'javascript'
  if (path.endsWith('.html')) return 'html'
  return 'plaintext'
}

const isDirty = (d: Doc) => d.current !== d.original

// ---------- Markdown file: front matter + WYSIWYG body ----------

function MarkdownFile({ doc, onChange }: { doc: Doc; onChange: (v: string) => void }) {
  const monacoTheme = useMonacoTheme()
  const text = doc.current ?? ''
  const { yaml, body, hasFront } = useMemo(() => splitFrontMatter(text), [text])
  const latest = useRef({ yaml, body, hasFront })
  latest.current = { yaml, body, hasFront }
  const variant = doc.path.startsWith('quiz/') ? 'quiz' : 'content'
  return (
    <div className="flex flex-col gap-3 p-4">
      {hasFront && (
        <details open className="rounded-md border border-rule bg-raised">
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold select-none">Details (front matter)</summary>
          <div className="h-56 border-t border-rule">
            <Editor
              key={`${doc.path}:yaml`}
              height="100%"
              language="yaml"
              value={yaml}
              theme={monacoTheme}
              onChange={(v) => onChange(joinFrontMatter(v ?? '', latest.current.body, true))}
              options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, tabSize: 2, lineNumbers: 'off', folding: false }}
            />
          </div>
        </details>
      )}
      <MarkdownEditor
        key={doc.path}
        value={body}
        variant={variant}
        label={`${doc.path} content`}
        onChange={(md) => onChange(joinFrontMatter(latest.current.yaml, md, latest.current.hasFront))}
        className="min-h-[60vh]"
      />
    </div>
  )
}

// ---------- New item ----------

function NewItemDialog({ tree, onClose, onCreate }: { tree: ContentTree; onClose: () => void; onCreate: (files: Record<string, string>) => void }) {
  const [kind, setKind] = useState<NewKind>('dsa')
  const [slug, setSlug] = useState('')
  const meta = NEW_KINDS.find((k) => k.kind === kind)!
  const parents = useMemo(() => {
    if (!meta.parent) return []
    const prefix = meta.parent.prefix
    return [...new Set(tree.files.filter((f) => f.path.startsWith(prefix)).map((f) => f.path.slice(prefix.length).split('/')[0]))].filter((p) => !p.includes('.')).sort()
  }, [tree, meta])
  const [parent, setParent] = useState('')
  useEffect(() => setParent(parents[0] ?? ''), [parents])
  const valid = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && (!meta.parent || parent)
  const files = valid ? scaffold(kind, slug, parent) : {}
  const exists = Object.keys(files).some((p) => tree.files.some((f) => f.path === p || f.path.startsWith(`${itemRoot(p)}/`)))
  return (
    <Modal onClose={onClose} labelledBy="new-item-h" className="w-full max-w-md rounded-lg border border-rule bg-raised p-5 text-ink shadow-xl">
      <h2 id="new-item-h" className="font-bold tracking-tight">
        New content
      </h2>
      <div className="mt-4 grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="text-graphite">Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as NewKind)} className="h-9 rounded-md border border-rule bg-paper px-2">
            {NEW_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        {meta.parent && (
          <label className="grid gap-1">
            <span className="text-graphite">{meta.parent.label}</span>
            <select value={parent} onChange={(e) => setParent(e.target.value)} className="h-9 rounded-md border border-rule bg-paper px-2">
              {parents.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid gap-1">
          <span className="text-graphite">Slug (kebab-case, becomes the URL)</span>
          <input data-autofocus value={slug} onChange={(e) => setSlug(e.target.value.trim())} placeholder="two-sum" className="h-9 rounded-md border border-rule bg-paper px-2 font-mono" />
        </label>
        {valid && (
          <p className="text-xs text-graphite">
            Creates {Object.keys(files).length} file{Object.keys(files).length > 1 ? 's' : ''}: {Object.keys(files).map((p) => p.split('/').pop()).join(', ')}
          </p>
        )}
        {exists && <p className="text-xs text-fail">That already exists.</p>}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!valid || exists} onClick={() => onCreate(files)}>
          Create draft
        </Button>
      </div>
    </Modal>
  )
}

// ---------- Publish ----------

function PublishDialog({ docs, issues, onClose, onPublished }: { docs: Doc[]; issues: Issue[]; onClose: () => void; onPublished: (p: Publish, paths: string[]) => void }) {
  const roots = [...new Set(docs.map((d) => itemRoot(d.path)))]
  const [message, setMessage] = useState(roots.length === 1 ? `Edit ${roots[0]}` : `Edit ${roots.length} items`)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const publish = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await publishContent({ data: { message, changes: docs.map((d) => ({ path: d.path, content: d.current, baseSha: d.baseSha })) } })
      onPublished({ ...r, message, at: Date.now(), state: 'checking', checksUrl: null, deployUrl: null }, docs.map((d) => d.path))
    } catch (e) {
      setError((e as Error).message || 'Publishing failed.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal onClose={onClose} labelledBy="publish-h" className="w-full max-w-lg rounded-lg border border-rule bg-raised p-5 text-ink shadow-xl">
      <h2 id="publish-h" className="font-bold tracking-tight">
        Publish {docs.length} change{docs.length > 1 ? 's' : ''}
      </h2>
      <p className="mt-1 text-sm text-graphite">Opens a pull request on prepbench-content. It merges itself when the content checks pass, then the site redeploys. Nobody has to review it.</p>
      <ul className="mt-3 max-h-40 overflow-y-auto rounded-md border border-rule bg-paper p-2 font-mono text-xs">
        {docs.map((d) => (
          <li key={d.path}>
            <span className={cx('inline-block w-12', d.current === null ? 'text-fail' : d.baseSha ? 'text-graphite' : 'text-pass')}>{d.current === null ? 'delete' : d.baseSha ? 'edit' : 'add'}</span>
            {d.path}
          </li>
        ))}
      </ul>
      {issues.length > 0 && (
        <div className="mt-3 rounded-md border border-fail/40 bg-sunken p-3 text-sm" role="alert">
          <p className="font-semibold text-fail">Fix these first; the build would reject them:</p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((i, n) => (
              <li key={n}>
                <span className="font-mono text-xs">{i.path}</span>: {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="mt-4 grid gap-1 text-sm">
        <span className="text-graphite">What changed</span>
        <input data-autofocus value={message} onChange={(e) => setMessage(e.target.value)} className="h-9 rounded-md border border-rule bg-paper px-2" />
      </label>
      {error && (
        <p className="mt-3 text-sm text-fail" role="alert">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || issues.length > 0 || !message.trim()} onClick={publish}>
          {busy ? 'Publishing…' : 'Publish'}
        </Button>
      </div>
    </Modal>
  )
}

function PublishList({ publishes }: { publishes: Publish[] }) {
  if (!publishes.length) return null
  return (
    <div className="border-t border-rule p-3 text-xs">
      <h3 className="mb-1 font-semibold text-graphite">Recent publishes</h3>
      <ul className="space-y-1">
        {publishes.slice(0, 5).map((p) => (
          <li key={p.number} className="flex items-center gap-1.5">
            <span
              className={cx(
                'size-1.5 shrink-0 rounded-full',
                p.state === 'live' ? 'bg-pass' : p.state === 'failed' || p.state === 'deploy-failed' ? 'bg-fail' : p.state === 'closed' ? 'bg-faint' : 'animate-pulse bg-mark',
              )}
              aria-hidden
            />
            <a href={p.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:text-accent" title={p.message}>
              #{p.number} {p.message}
            </a>
            <a href={p.deployUrl ?? p.checksUrl ?? p.url} target="_blank" rel="noreferrer" className="shrink-0 text-graphite hover:text-accent">
              {STATE_LABEL[p.state]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Page ----------

export default function ContentEditor({ item }: { item?: string }) {
  const navigate = useNavigate()
  const monacoTheme = useMonacoTheme()
  const online = useOnline()
  const [tree, setTree] = useState<ContentTree | null>(null)
  const [loadError, setLoadError] = useState('')
  const [docs, setDocs] = useState<Record<string, Doc>>({})
  const [active, setActive] = useState<string | null>(null)
  const [loadingItem, setLoadingItem] = useState(false)
  const [filter, setFilter] = useState('')
  const [dialog, setDialog] = useState<'new' | 'publish' | null>(null)
  const [publishes, setPublishes] = useState<Publish[]>([])

  const loadTree = useCallback(() => {
    setLoadError('')
    listContent()
      .then(setTree)
      .catch((e: Error) => setLoadError(e.message || "Couldn't load the content repo."))
  }, [])

  useEffect(() => {
    loadTree()
    setDocs(readJson<Record<string, Doc>>(DRAFTS_KEY, {}))
    setPublishes(readJson<Publish[]>(PUBLISHES_KEY, []))
  }, [loadTree])

  // Drafts survive reloads; only changed files are kept.
  useEffect(() => {
    const t = setTimeout(() => writeJson(DRAFTS_KEY, Object.fromEntries(Object.entries(docs).filter(([, d]) => isDirty(d)))), 400)
    return () => clearTimeout(t)
  }, [docs])

  const dirty = Object.values(docs).filter(isDirty)

  // ⌘S / Ctrl+S anywhere on the page opens Publish instead of the browser's
  // "Save page" dialog (drafts already save themselves).
  const canPublish = dirty.length > 0 && online
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 's' || e.shiftKey || e.altKey) return
      e.preventDefault()
      if (canPublish) setDialog('publish')
      else toast(online ? 'Nothing to publish' : 'Publishing needs a connection', { id: 'content-save', tone: 'info', detail: 'Drafts are kept in this browser automatically.', duration: 2500 })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canPublish, online])

  useEffect(() => {
    if (!dirty.length) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty.length])

  // Items: everything in the repo plus drafts of new items.
  const items = useMemo(() => {
    const map = new Map<string, { root: string; files: string[] }>()
    const add = (path: string) => {
      const root = itemRoot(path)
      if (!map.has(root)) map.set(root, { root, files: [] })
      const files = map.get(root)!.files
      if (!files.includes(path)) files.push(path)
    }
    tree?.files.forEach((f) => add(f.path))
    Object.values(docs).forEach((d) => add(d.path))
    return map
  }, [tree, docs])

  // Open the selected item: fetch any of its files not already in memory.
  useEffect(() => {
    if (!item || !tree) return
    const entry = items.get(item)
    if (!entry) return
    const files = [...entry.files].sort(sortFiles)
    setActive((a) => (a && files.includes(a) ? a : files[0]))
    const missing = files.filter((p) => !docs[p]).map((p) => tree.files.find((f) => f.path === p)!).filter(Boolean)
    if (!missing.length) return
    let live = true
    setLoadingItem(true)
    readContent({ data: { files: missing.map((f) => ({ path: f.path, sha: f.sha })) } })
      .then((loaded) => {
        if (!live) return
        setDocs((prev) => {
          const next = { ...prev }
          for (const f of loaded) if (!next[f.path]) next[f.path] = { path: f.path, baseSha: f.sha, original: f.content, current: f.content }
          return next
        })
      })
      .catch((e: Error) => toast("Couldn't open that item", { tone: 'warn', detail: e.message }))
      .finally(() => live && setLoadingItem(false))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, tree, items])

  // Follow open pull requests until they're live or failed.
  useEffect(() => {
    const pending = publishes.filter((p) => !FINAL.includes(p.state))
    if (!pending.length || !online) return
    const t = setTimeout(async () => {
      const updates = await Promise.all(pending.map((p) => publishStatus({ data: { number: p.number } }).then((s) => ({ number: p.number, ...s })).catch(() => null)))
      setPublishes((prev) => {
        const next = prev.map((p) => {
          const u = updates.find((x) => x?.number === p.number)
          if (!u || u.state === p.state) return p
          if (u.state === 'live') toast(`Live: ${p.message}`, { tone: 'success', detail: `PR #${p.number} merged and deployed.` })
          if (u.state === 'failed') toast(`Checks failed: ${p.message}`, { tone: 'warn', detail: 'Open the PR to see what broke; fix it and publish again.' })
          if (u.state === 'merged') loadTree()
          return { ...p, state: u.state, checksUrl: u.checksUrl, deployUrl: u.deployUrl }
        })
        writeJson(PUBLISHES_KEY, next.slice(0, 20))
        return next
      })
    }, 15_000)
    return () => clearTimeout(t)
  }, [publishes, online, loadTree])

  const edit = (path: string, value: string) => setDocs((prev) => ({ ...prev, [path]: { ...prev[path], current: value } }))

  const issues = useMemo(() => dirty.filter((d) => d.current !== null).flatMap((d) => validateFile(d.path, d.current!)), [dirty])

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return [...items.values()].filter((i) => !q || i.root.toLowerCase().includes(q)).sort((a, b) => a.root.localeCompare(b.root))
  }, [items, filter])

  const open = (root: string) => navigate({ to: '/admin/content', search: { item: root } })
  const entry = item ? items.get(item) : undefined
  const tabs = entry ? [...entry.files].sort(sortFiles) : []
  const doc = active ? docs[active] : undefined

  return (
    <div className="flex h-full min-h-0">
      <aside className={cx('w-full shrink-0 flex-col border-rule bg-paper md:flex md:w-72 md:border-r', item ? 'hidden' : 'flex')}>
        <div className="flex items-center gap-2 border-b border-rule p-3">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by path" aria-label="Filter content" className="h-8 min-w-0 flex-1 rounded-md border border-rule bg-raised px-2 text-sm" />
          <Button size="sm" variant="primary" disabled={!tree} onClick={() => setDialog('new')}>
            New
          </Button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto py-2 text-sm" aria-label="Content">
          {!tree && !loadError && <Spinner label="Loading content" />}
          {loadError && (
            <div className="p-3 text-sm">
              <p className="text-fail">{loadError}</p>
              <Button size="sm" className="mt-2" onClick={loadTree}>
                Retry
              </Button>
            </div>
          )}
          {tree &&
            SECTIONS.map((s) => {
              const list = filtered.filter((i) => i.root.startsWith(`${s.id}/`))
              if (!list.length) return null
              const groups = new Map<string, typeof list>()
              for (const i of list) {
                const parts = i.root.split('/')
                const g = ['dsa', 'articles', 'js', 'output'].includes(s.id) && parts.length > 2 ? parts[1] : ''
                if (!groups.has(g)) groups.set(g, [])
                groups.get(g)!.push(i)
              }
              return (
                <details key={s.id} open={!!filter || item?.startsWith(`${s.id}/`)} className="px-2">
                  <summary className="cursor-pointer rounded px-1 py-1 font-semibold select-none hover:bg-sunken">
                    {s.label} <span className="font-normal text-faint">{list.length}</span>
                  </summary>
                  {[...groups].map(([g, rows]) => (
                    <div key={g} className="mb-1 ml-2">
                      {g && <div className="mt-1 px-1 text-xs font-semibold tracking-wide text-faint uppercase">{pretty(g)}</div>}
                      {rows.map((i) => {
                        const changed = i.files.some((p) => docs[p] && isDirty(docs[p]))
                        return (
                          <button
                            key={i.root}
                            type="button"
                            onClick={() => open(i.root)}
                            aria-current={item === i.root ? 'page' : undefined}
                            className={cx('flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-left capitalize', item === i.root ? 'bg-accent-soft text-accent' : 'text-graphite hover:bg-sunken hover:text-ink')}
                          >
                            <span className="truncate">{itemLabel(i.root)}</span>
                            {changed && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-mark" aria-label="unpublished changes" />}
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </details>
              )
            })}
        </nav>
        <PublishList publishes={publishes} />
      </aside>

      <section className={cx('min-w-0 flex-1 flex-col', item ? 'flex' : 'hidden md:flex')}>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-rule px-4">
          <Link to="/admin/content" search={{ item: undefined }} className="text-sm text-graphite hover:text-ink md:hidden" aria-label="All content">
            ‹ All
          </Link>
          <Link to="/admin" className="hidden text-sm text-graphite hover:text-ink md:inline">
            Users
          </Link>
          <span className="text-faint">/</span>
          <span className="min-w-0 truncate font-mono text-sm">{item ?? 'Content'}</span>
          <div className="ml-auto flex items-center gap-2">
            {entry && (
              <Button
                size="sm"
                variant="ghost"
                className="text-fail"
                onClick={async () => {
                  if (!(await confirmDialog({ title: `Delete everything in ${item}?`, body: "It's removed when you publish.", confirmLabel: 'Delete', danger: true }))) return
                  setDocs((prev) => {
                    const next = { ...prev }
                    for (const p of entry.files) {
                      const base = tree?.files.find((f) => f.path === p)
                      if (!base) delete next[p]
                      else next[p] = { ...(next[p] ?? { path: p, baseSha: base.sha, original: '', current: '' }), current: null }
                    }
                    return next
                  })
                }}
              >
                Delete item
              </Button>
            )}
            {dirty.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  if (!(await confirmDialog({ title: `Discard ${dirty.length} unpublished change${dirty.length > 1 ? 's' : ''}?`, body: 'Files go back to the published version.', confirmLabel: 'Discard', danger: true }))) return
                  setDocs((prev) => Object.fromEntries(Object.entries(prev).filter(([, d]) => d.original !== null).map(([p, d]) => [p, { ...d, current: d.original }])))
                }}
              >
                Discard
              </Button>
            )}
            <Button size="sm" variant="primary" disabled={!dirty.length || !online} title={online ? undefined : 'Publishing needs a connection'} onClick={() => setDialog('publish')}>
              Publish{dirty.length ? ` ${dirty.length}` : ''}
            </Button>
          </div>
        </div>

        {!item && (
          <div className="grid flex-1 place-items-center p-8 text-center text-sm text-graphite">
            <div className="max-w-sm">
              <p className="font-semibold text-ink">Pick something to edit, or create something new.</p>
              <p className="mt-2">Markdown is edited as it'll look on the site. Code and tests open in the code editor. Publishing opens a pull request that merges itself when the content checks pass.</p>
            </div>
          </div>
        )}

        {entry && (
          <>
            <div className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-rule px-2" role="tablist">
              {tabs.map((p) => {
                const d = docs[p]
                return (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={active === p}
                    onClick={() => setActive(p)}
                    className={cx('-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 font-mono text-[13px] whitespace-nowrap', active === p ? 'border-accent text-ink' : 'border-transparent text-graphite hover:text-ink', d?.current === null && 'line-through')}
                  >
                    {p.slice(entry.root === p ? p.lastIndexOf('/') + 1 : entry.root.length + 1)}
                    {d && isDirty(d) && <span className="size-1.5 rounded-full bg-mark" aria-label="changed" />}
                  </button>
                )
              })}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-paper">
              {loadingItem && !doc && <Spinner label="Opening" />}
              {doc && doc.current === null && <p className="p-6 text-sm text-graphite">Marked for deletion. Discard to keep it.</p>}
              {doc && doc.current !== null && doc.path.endsWith('.md') && <MarkdownFile key={doc.path} doc={doc} onChange={(v) => edit(doc.path, v)} />}
              {doc && doc.current !== null && !doc.path.endsWith('.md') && (
                <div className="h-full min-h-[70vh]">
                  <Editor
                    key={doc.path}
                    path={`content/${doc.path}`}
                    height="100%"
                    language={monacoLanguage(doc.path)}
                    value={doc.current}
                    theme={monacoTheme}
                    onChange={(v) => edit(doc.path, v ?? '')}
                    options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, tabSize: 2, automaticLayout: true }}
                  />
                </div>
              )}
              {doc && doc.current !== null && validateFile(doc.path, doc.current).length > 0 && (
                <div className="sticky bottom-0 border-t border-fail/40 bg-raised px-4 py-2 text-sm text-fail" role="status">
                  {validateFile(doc.path, doc.current).map((i) => i.message).join(' · ')}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {dialog === 'new' && tree && (
        <NewItemDialog
          tree={tree}
          onClose={() => setDialog(null)}
          onCreate={(files) => {
            setDocs((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(files).map(([path, content]) => [path, { path, baseSha: null, original: null, current: content }])) }))
            setDialog(null)
            open(itemRoot(Object.keys(files)[0]))
          }}
        />
      )}
      {dialog === 'publish' && (
        <PublishDialog
          docs={dirty}
          issues={issues}
          onClose={() => setDialog(null)}
          onPublished={(p, paths) => {
            setDialog(null)
            setPublishes((prev) => {
              const next = [p, ...prev].slice(0, 20)
              writeJson(PUBLISHES_KEY, next)
              return next
            })
            // Published files reload from GitHub once the PR merges.
            setDocs((prev) => Object.fromEntries(Object.entries(prev).filter(([path]) => !paths.includes(path))))
            toast(`Published as PR #${p.number}`, { tone: 'success', detail: 'It merges itself when the checks pass (a few minutes), then deploys. The editor shows the old version until then.' })
          }}
        />
      )}
    </div>
  )
}
