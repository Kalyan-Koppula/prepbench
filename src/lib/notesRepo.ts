// Notes live in the user's own GitHub repo, never on PrepBench's servers.
// The browser holds a GitHub App user token (limited by the app to the repo the
// user picked) and talks to api.github.com directly. The Worker is only used
// to connect and to refresh the short-lived token.
//
// Every keystroke is kept in this browser (src/items/notes.ts). Nothing goes
// to GitHub until the user presses Save (or ⌘S); a save made offline is
// queued and sent when the connection returns.
//
// Repo layout (an Obsidian-compatible vault):
//   <kind>/<slug>.md      notes on an item (dsa/two-sum.md, js/debounce.md, …)
//                         with front matter `item: <kind>:<slug>`
//   notes/<path>.md       free-form notes, in any folders under notes/
// Free notes can only live under notes/, so they never collide with item
// notes; names are unique per folder, ignoring case.
import { useSyncExternalStore } from 'react'
import { getNote, listNotes, removeNoteLocal, setNoteLocal } from '../items/notes'
import { isOnline, subscribeOnline } from './network'
import { toast } from './toast'

const API = 'https://api.github.com'
const AUTH_KEY = 'prepbench-notes-github'
const UNSAVED_KEY = 'prepbench-notes-dirty'
const QUEUED_KEY = 'prepbench-notes-queued'
const SHAS_KEY = 'prepbench-notes-shas'
const FRONT_KEY = 'prepbench-notes-front'

export interface NotesConnection {
  token: string
  refreshToken: string | null
  expiresAt: number | null
  refreshExpiresAt: number | null
  owner: string
  repo: string
  // Set when PrepBench can't use the connection until the user reconnects.
  problem?: string
}

const isBrowser = typeof window !== 'undefined'

// ---------- Small persisted stores ----------

function readJson<T>(key: string, fallback: T): T {
  if (!isBrowser) return fallback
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
    // In-memory state still works for this tab.
  }
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

let connection: NotesConnection | null = null
let unsaved: string[] = []
let queued: string[] = []
let loaded = false

function load() {
  if (loaded || !isBrowser) return
  loaded = true
  connection = readJson<NotesConnection | null>(AUTH_KEY, null)
  unsaved = readJson<string[]>(UNSAVED_KEY, [])
  queued = readJson<string[]>(QUEUED_KEY, [])
}

function persist(next: NotesConnection | null) {
  connection = next
  if (next) writeJson(AUTH_KEY, next)
  else if (isBrowser) localStorage.removeItem(AUTH_KEY)
  emit()
}

function setFlag(list: 'unsaved' | 'queued', key: string, on: boolean) {
  load()
  const cur = list === 'unsaved' ? unsaved : queued
  if (on === cur.includes(key)) return
  const next = on ? [...cur, key] : cur.filter((k) => k !== key)
  if (list === 'unsaved') {
    unsaved = next
    writeJson(UNSAVED_KEY, next)
  } else {
    queued = next
    writeJson(QUEUED_KEY, next)
  }
  emit()
}

const shas = () => readJson<Record<string, string>>(SHAS_KEY, {})
function setSha(path: string, sha: string | null) {
  const all = shas()
  if (sha) all[path] = sha
  else delete all[path]
  writeJson(SHAS_KEY, all)
}
const fronts = () => readJson<Record<string, string>>(FRONT_KEY, {})
function setFront(key: string, yaml: string | null) {
  const all = fronts()
  if (yaml) all[key] = yaml
  else delete all[key]
  writeJson(FRONT_KEY, all)
}

export function useNotesConnection(): NotesConnection | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      load()
      return connection
    },
    () => null,
  )
}

const EMPTY: string[] = []
export function useUnsavedNotes(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      load()
      return unsaved
    },
    () => EMPTY,
  )
}

export function unsavedKeys(): string[] {
  load()
  return unsaved
}

export function disconnectNotes() {
  persist(null)
  if (isBrowser) for (const k of [SHAS_KEY, QUEUED_KEY]) localStorage.removeItem(k)
  queued = []
  emit()
}

export const notesConnectUrl = (mode: 'install' | 'authorize') =>
  `/auth/notes/start?mode=${mode}${typeof location === 'undefined' ? '' : `&next=${encodeURIComponent(location.pathname + location.search)}`}`

// A PrepBench notes repo for the user to create (copies our template).
export const NEW_REPO_URL =
  'https://github.com/new?template_owner=Kalyan-Koppula&template_name=prepbench-notes-template&name=prepbench-notes&visibility=private&description=' +
  encodeURIComponent('My interview-prep notes from PrepBench')

// ---------- Keys, paths and names ----------

export const FREE = 'note'
export const isFreeNote = (key: string) => key.startsWith(`${FREE}:`)
export const freeNoteName = (key: string) => key.slice(FREE.length + 1)

export function notePath(key: string) {
  const [kind, ...rest] = key.split(':')
  if (kind === FREE) return `notes/${rest.join(':')}.md`
  const slug = rest.join('-').replace(/[^a-zA-Z0-9._-]/g, '-')
  return `${kind.replace(/[^a-z0-9-]/g, '')}/${slug}.md`
}

export function keyFromPath(path: string): string | null {
  if (path.startsWith('notes/') && path.endsWith('.md')) return `${FREE}:${path.slice(6, -3)}`
  const m = path.match(/^([a-z0-9-]+)\/([^/]+)\.md$/)
  return m ? `${m[1]}:${m[2]}` : null
}

const BAD = /[\\:*?"<>|#^[\]]/

// Cleans a free note's path ("graphs/Dijkstra") or explains what's wrong.
export function checkNoteName(raw: string, existing: string[], ignoreKey?: string): { name: string } | { error: string } {
  const parts = raw
    .split('/')
    .map((p) => p.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
  if (!parts.length) return { error: 'Give the note a name.' }
  if (parts.length > 6) return { error: 'Folders can be at most 5 deep.' }
  for (const p of parts) {
    if (p.startsWith('.')) return { error: "Names can't start with a dot." }
    if (BAD.test(p)) return { error: 'Names can\'t contain \\ : * ? " < > | # ^ [ ]' }
    if (p.length > 100) return { error: 'Each name can be at most 100 characters.' }
  }
  const name = parts.join('/').replace(/\.md$/i, '')
  const clash = existing.find((k) => k !== ignoreKey && isFreeNote(k) && freeNoteName(k).toLowerCase() === name.toLowerCase())
  if (clash) return { error: `"${freeNoteName(clash)}" already exists.` }
  return { name }
}

// ---------- Front matter ----------

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

function splitFront(text: string) {
  const m = text.match(FRONT)
  return m ? { yaml: m[1], body: text.slice(m[0].length).replace(/^\r?\n/, '') } : { yaml: '', body: text }
}

// Item notes carry `item: <key>` so they still link back if moved in Obsidian.
function withFront(key: string, body: string) {
  let yaml = fronts()[key] ?? ''
  if (!isFreeNote(key) && !/^item:/m.test(yaml)) yaml = `item: ${key}${yaml ? `\n${yaml}` : ''}`
  return yaml ? `---\n${yaml}\n---\n\n${body}` : body
}

// ---------- GitHub calls ----------

class NeedsReconnect extends Error {}

async function refresh(c: NotesConnection): Promise<NotesConnection> {
  if (!c.refreshToken || (c.refreshExpiresAt && c.refreshExpiresAt < Date.now())) throw new NeedsReconnect('expired')
  const res = await fetch('/auth/notes/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: c.refreshToken }) })
  if (!res.ok) throw new NeedsReconnect('refresh failed')
  const t = (await res.json()) as Pick<NotesConnection, 'token' | 'refreshToken' | 'expiresAt' | 'refreshExpiresAt'>
  const next = { ...c, ...t }
  persist(next)
  return next
}

async function api(path: string, init: RequestInit = {}, retried = false): Promise<Response> {
  load()
  let c = connection
  if (!c) throw new NeedsReconnect('not connected')
  if (c.expiresAt && c.expiresAt - Date.now() < 60_000) c = await refresh(c)
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
  })
  if (res.status === 401 && !retried) {
    await refresh(c)
    return api(path, init, true)
  }
  if (res.status === 401) throw new NeedsReconnect('unauthorized')
  return res
}

const b64encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))
const b64decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)))

const ready = () => {
  load()
  return connection && connection.repo && !connection.problem ? connection : null
}
const repoPath = (c: NotesConnection) => `/repos/${c.owner}/${c.repo}`

function storeRemote(key: string, raw: string, sha: string) {
  const { yaml, body } = splitFront(raw)
  setFront(key, yaml || null)
  setSha(notePath(key), sha)
  setNoteLocal(key, body)
}

function lostAccess(e: unknown) {
  if (e instanceof NeedsReconnect && connection) persist({ ...connection, problem: 'Your GitHub connection expired. Reconnect to keep saving notes.' })
}

// Finds the repo the user gave the app access to (prefers "prepbench-notes").
async function findRepo(installationId?: string | null): Promise<{ owner: string; repo: string } | null> {
  let ids: number[] = []
  if (installationId) ids = [Number(installationId)]
  else {
    const res = await api('/user/installations')
    if (!res.ok) return null
    ids = ((await res.json()) as { installations: { id: number }[] }).installations.map((i) => i.id)
  }
  const repos: { name: string; owner: { login: string } }[] = []
  for (const id of ids) {
    const res = await api(`/user/installations/${id}/repositories?per_page=100`)
    if (res.ok) repos.push(...((await res.json()) as { repositories: typeof repos }).repositories)
  }
  const pick = repos.find((r) => r.name === 'prepbench-notes') ?? repos[0]
  return pick ? { owner: pick.owner.login, repo: pick.name } : null
}

// ---------- Save state ----------

export type NoteSyncState = 'local' | 'unsaved' | 'saving' | 'saved' | 'queued' | 'error'
const saving = new Set<string>()
const failed = new Set<string>()

export function noteSyncState(key: string): NoteSyncState {
  load()
  if (!connection?.repo) return 'local'
  if (saving.has(key)) return 'saving'
  if (queued.includes(key)) return 'queued'
  if (failed.has(key)) return 'error'
  return unsaved.includes(key) ? 'unsaved' : 'saved'
}

export function useNoteSyncState(key: string): NoteSyncState {
  return useSyncExternalStore(subscribe, () => noteSyncState(key), () => 'local')
}

// ---------- Editing (browser only) ----------

// Keeps an edit in this browser and marks it as not saved to GitHub yet.
export function editNote(key: string, text: string) {
  if ((getNote(key) ?? '') === text) return
  setNoteLocal(key, text)
  setFlag('unsaved', key, true)
  failed.delete(key)
}

// A brand-new note: listed (as unsaved) even while it's still empty.
export function startNote(key: string) {
  setNoteLocal(key, getNote(key) ?? '')
  setFlag('unsaved', key, true)
}

// ---------- Save to GitHub ----------

function finish(key: string, ok: boolean) {
  saving.delete(key)
  if (ok) {
    setFlag('unsaved', key, false)
    setFlag('queued', key, false)
  } else failed.add(key)
  emit()
  return ok
}

async function push(key: string): Promise<boolean> {
  const c = ready()
  if (!c) return false
  const path = notePath(key)
  const body = getNote(key) ?? ''
  saving.add(key)
  failed.delete(key)
  emit()
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const sha = shas()[path]
      let res: Response
      if (!body.trim()) {
        if (!sha) return finish(key, true)
        res = await api(`${repoPath(c)}/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Clear ${key}`, sha }) })
      } else {
        res = await api(`${repoPath(c)}/contents/${path}`, {
          method: 'PUT',
          body: JSON.stringify({ message: `${sha ? 'Update' : 'Add'} ${isFreeNote(key) ? freeNoteName(key) : key}`, content: b64encode(withFront(key, body)), ...(sha ? { sha } : {}) }),
        })
      }
      if (res.ok) {
        const out = (await res.json().catch(() => null)) as { content?: { sha: string } | null } | null
        setSha(path, out?.content?.sha ?? null)
        return finish(key, true)
      }
      // Changed on GitHub since we last saw it: take its sha and write ours
      // on top (the user just asked to save this version).
      if (res.status === 409 || res.status === 422) {
        const cur = await api(`${repoPath(c)}/contents/${path}`)
        setSha(path, cur.ok ? ((await cur.json()) as { sha: string }).sha : null)
        continue
      }
      if (res.status === 404 || res.status === 403) persist({ ...c, problem: `PrepBench can't write to ${c.owner}/${c.repo} any more. Reconnect and pick your notes repo.` })
      break
    }
  } catch (e) {
    lostAccess(e)
    if (!isOnline()) {
      saving.delete(key)
      setFlag('queued', key, true)
      return false
    }
  }
  return finish(key, false)
}

// Explicit save. Offline, the save is queued and sent when back online.
export async function saveToGitHub(key: string): Promise<boolean> {
  if (!ready()) return false
  if (!isOnline()) {
    setFlag('queued', key, true)
    toast('Saved in this browser', { id: 'notes-queued', tone: 'info', detail: 'It goes to GitHub when you are back online.' })
    return false
  }
  const ok = await push(key)
  if (!ok && failed.has(key)) toast("Couldn't save to GitHub", { id: 'notes-failed', tone: 'warn', detail: 'Your note is still kept in this browser. Try again.' })
  return ok
}

export async function saveAllToGitHub(): Promise<number> {
  load()
  let n = 0
  for (const key of [...unsaved]) if (await saveToGitHub(key)) n++
  return n
}

// ---------- Reading ----------

// Latest version of one note from GitHub. Unsaved local edits win.
export async function pullNote(key: string): Promise<string | null> {
  const c = ready()
  load()
  if (!c || !isOnline() || unsaved.includes(key)) return null
  const path = notePath(key)
  try {
    const res = await api(`${repoPath(c)}/contents/${path}`)
    if (res.status === 404) {
      setSha(path, null)
      return null
    }
    if (!res.ok) return null
    const file = (await res.json()) as { content: string; sha: string }
    storeRemote(key, b64decode(file.content), file.sha)
    return getNote(key) ?? ''
  } catch (e) {
    lostAccess(e)
    return null
  }
}

// Brings this browser up to date with the repo: downloads notes that are new
// or changed there, and drops ones deleted there (unless edited here).
// Returns every note key in the repo, or null when it can't reach GitHub.
export async function syncNotes(): Promise<string[] | null> {
  const c = ready()
  if (!c || !isOnline()) return null
  try {
    const res = await api(`${repoPath(c)}/git/trees/HEAD?recursive=1`)
    if (!res.ok) return null
    const { tree } = (await res.json()) as { tree: { path: string; type: string; sha: string }[] }
    const files = tree.filter((t) => t.type === 'blob').map((t) => ({ ...t, key: keyFromPath(t.path) })).filter((t): t is typeof t & { key: string } => !!t.key)
    const known = shas()
    const stale = files.filter((f) => known[f.path] !== f.sha && !unsaved.includes(f.key))
    let i = 0
    await Promise.all(
      Array.from({ length: Math.min(6, stale.length) }, async () => {
        while (i < stale.length) {
          const f = stale[i++]
          const blob = await api(`${repoPath(c)}/git/blobs/${f.sha}`)
          if (blob.ok) storeRemote(f.key, b64decode(((await blob.json()) as { content: string }).content), f.sha)
        }
      }),
    )
    const inRepo = new Set(files.map((f) => f.path))
    for (const path of Object.keys(known)) {
      const key = keyFromPath(path)
      if (key && !inRepo.has(path) && !unsaved.includes(key)) {
        setSha(path, null)
        removeNoteLocal(key)
      }
    }
    emit()
    return files.map((f) => f.key)
  } catch (e) {
    lostAccess(e)
    return null
  }
}

// ---------- Rename and delete (free notes) ----------

async function commit(c: NotesConnection, message: string, entries: { path: string; sha: string | null }[]) {
  const repo = (await (await api(repoPath(c))).json()) as { default_branch: string }
  const ref = (await (await api(`${repoPath(c)}/git/ref/heads/${repo.default_branch}`)).json()) as { object: { sha: string } }
  const base = (await (await api(`${repoPath(c)}/git/commits/${ref.object.sha}`)).json()) as { tree: { sha: string } }
  const tree = await api(`${repoPath(c)}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: entries.map((e) => ({ path: e.path, mode: '100644', type: 'blob', sha: e.sha })) }) })
  if (!tree.ok) throw new Error(`GitHub refused the change (${tree.status}).`)
  const created = await api(`${repoPath(c)}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: ((await tree.json()) as { sha: string }).sha, parents: [ref.object.sha] }) })
  if (!created.ok) throw new Error(`GitHub refused the commit (${created.status}).`)
  const update = await api(`${repoPath(c)}/git/refs/heads/${repo.default_branch}`, { method: 'PATCH', body: JSON.stringify({ sha: ((await created.json()) as { sha: string }).sha }) })
  if (!update.ok) throw new Error(`GitHub refused the update (${update.status}).`)
}

function moveLocal(from: string, to: string) {
  setNoteLocal(to, getNote(from) ?? '')
  removeNoteLocal(from)
  const f = fronts()[from]
  setFront(to, f ?? null)
  setFront(from, null)
  if (unsaved.includes(from)) {
    setFlag('unsaved', from, false)
    setFlag('unsaved', to, true)
  }
  if (queued.includes(from)) {
    setFlag('queued', from, false)
    setFlag('queued', to, true)
  }
}

// Moves a free note. On GitHub it's one commit (same file, new path), so the
// saved version moves; unsaved edits stay unsaved.
export async function renameNote(from: string, to: string): Promise<void> {
  const c = ready()
  const oldPath = notePath(from)
  const sha = shas()[oldPath]
  if (c && sha) {
    if (!isOnline()) throw new Error('Renaming a saved note needs a connection.')
    await commit(c, `Rename ${freeNoteName(from)} → ${freeNoteName(to)}`, [
      { path: notePath(to), sha },
      { path: oldPath, sha: null },
    ])
    setSha(notePath(to), sha)
    setSha(oldPath, null)
  }
  moveLocal(from, to)
}

export async function deleteNote(key: string): Promise<void> {
  const c = ready()
  const path = notePath(key)
  const sha = shas()[path]
  if (c && sha) {
    if (!isOnline()) throw new Error('Deleting a saved note needs a connection.')
    const res = await api(`${repoPath(c)}/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Delete ${isFreeNote(key) ? freeNoteName(key) : key}`, sha }) })
    if (!res.ok && res.status !== 404) throw new Error(`GitHub refused the delete (${res.status}).`)
    setSha(path, null)
  }
  removeNoteLocal(key)
  setFront(key, null)
  setFlag('unsaved', key, false)
  setFlag('queued', key, false)
}

export function onGitHub(key: string) {
  return !!shas()[notePath(key)]
}

// ---------- Connect callback ----------

// /auth/notes/callback sends the user back with the token in the fragment.
export async function finishNotesConnect() {
  if (!isBrowser || !location.hash.startsWith('#pb-notes=')) return
  const raw = location.hash.slice('#pb-notes='.length)
  history.replaceState(null, '', location.pathname + location.search)
  let payload: { error?: string; token?: string; refreshToken?: string | null; expiresAt?: number | null; refreshExpiresAt?: number | null; installationId?: string | null }
  try {
    payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
  } catch {
    return
  }
  if (payload.error || !payload.token) {
    const why: Record<string, string> = {
      config: "Notes on GitHub aren't set up on this server yet.",
      requested: 'GitHub sent an install request to the account owner; connect again once it is approved.',
      denied: 'GitHub access was cancelled.',
      state: 'That link expired. Start connecting again from Notes.',
    }
    toast("Couldn't connect GitHub for notes", { tone: 'warn', detail: why[payload.error ?? ''] ?? 'Try again.' })
    return
  }
  persist({ token: payload.token, refreshToken: payload.refreshToken ?? null, expiresAt: payload.expiresAt ?? null, refreshExpiresAt: payload.refreshExpiresAt ?? null, owner: '', repo: '' })
  const repo = await findRepo(payload.installationId).catch(() => null)
  if (!repo) {
    persist({ ...connection!, problem: 'PrepBench has no repo to write to. Install the app on your notes repo.' })
    toast('Pick a repo for your notes', { tone: 'warn', detail: 'Give the PrepBench Notes app access to your notes repo, then connect again.' })
    return
  }
  persist({ ...connection!, ...repo, problem: undefined })
  await syncNotes()
  // Notes written before connecting aren't on GitHub: list them as unsaved.
  for (const key of Object.keys(listNotes())) if (!onGitHub(key)) setFlag('unsaved', key, true)
  const pending = unsaved.length
  toast(`Notes connected to ${repo.owner}/${repo.repo}`, {
    tone: 'success',
    detail: pending ? `${pending} note${pending > 1 ? 's' : ''} from this browser ${pending > 1 ? 'are' : 'is'} not on GitHub yet: save them from the Notes page.` : 'Press Save (or ⌘S) to store a note there.',
  })
}

if (isBrowser) {
  // Saves the user made while offline go out when the connection returns.
  subscribeOnline(() => {
    load()
    if (isOnline()) for (const key of [...queued]) void push(key)
  })
}
