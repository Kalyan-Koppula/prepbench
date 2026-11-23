// Notes live in the user's own GitHub repo, never on PrepBench's servers.
// The browser holds a GitHub App user token (scoped by the app to the repo the
// user picked) and reads/writes Markdown files through api.github.com. The
// Worker is only involved to connect and to refresh the short-lived token.
//
// Offline or before connecting, notes stay in this browser (src/items/notes.ts)
// and are pushed on the next chance.
import { useSyncExternalStore } from 'react'
import { getNote, listNotes, setNoteLocal } from '../items/notes'
import { isOnline, subscribeOnline } from './network'
import { toast } from './toast'

const API = 'https://api.github.com'
const AUTH_KEY = 'prepbench-notes-github'
const DIRTY_KEY = 'prepbench-notes-dirty'
const SHAS_KEY = 'prepbench-notes-shas'

export interface NotesConnection {
  token: string
  refreshToken: string | null
  expiresAt: number | null
  refreshExpiresAt: number | null
  owner: string
  repo: string
  // Set when the GitHub repo couldn't be found yet (e.g. installed with no repo).
  problem?: string
}

const isBrowser = typeof window !== 'undefined'
let connection: NotesConnection | null = null
let loaded = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function load() {
  if (loaded || !isBrowser) return
  loaded = true
  try {
    connection = JSON.parse(localStorage.getItem(AUTH_KEY) ?? 'null')
  } catch {
    connection = null
  }
}

function persist(next: NotesConnection | null) {
  connection = next
  try {
    if (next) localStorage.setItem(AUTH_KEY, JSON.stringify(next))
    else localStorage.removeItem(AUTH_KEY)
  } catch {
    // Without storage the connection lasts for this tab.
  }
  emit()
}

export function useNotesConnection(): NotesConnection | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => {
      load()
      return connection
    },
    () => null,
  )
}

export function disconnectNotes() {
  persist(null)
  try {
    localStorage.removeItem(SHAS_KEY)
  } catch {
    // ignore
  }
}

export const notesConnectUrl = (mode: 'install' | 'authorize') =>
  `/auth/notes/start?mode=${mode}${typeof location === 'undefined' ? '' : `&next=${encodeURIComponent(location.pathname + location.search)}`}`

// A PrepBench notes repo for the user to create (copies our template).
export const NEW_REPO_URL =
  'https://github.com/new?template_owner=Kalyan-Koppula&template_name=prepbench-notes-template&name=prepbench-notes&visibility=private&description=' +
  encodeURIComponent('My interview-prep notes from PrepBench')

// ---------- Item keys → files ----------

export function notePath(itemKey: string) {
  const [kind, ...rest] = itemKey.split(':')
  const slug = rest.join('-').replace(/[^a-zA-Z0-9._-]/g, '-')
  return `${kind.replace(/[^a-z0-9-]/g, '')}/${slug}.md`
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

function shas(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SHAS_KEY) ?? '{}')
  } catch {
    return {}
  }
}
function setSha(path: string, sha: string | null) {
  const all = shas()
  if (sha) all[path] = sha
  else delete all[path]
  try {
    localStorage.setItem(SHAS_KEY, JSON.stringify(all))
  } catch {
    // ignore
  }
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

// ---------- Reading and writing ----------

export type NoteSyncState = 'local' | 'saving' | 'saved' | 'offline' | 'error'
const syncState = new Map<string, NoteSyncState>()
const stateListeners = new Set<() => void>()
const setState = (key: string, s: NoteSyncState) => {
  syncState.set(key, s)
  stateListeners.forEach((l) => l())
}

export function useNoteSyncState(key: string): NoteSyncState {
  return useSyncExternalStore(
    (l) => {
      stateListeners.add(l)
      return () => stateListeners.delete(l)
    },
    () => syncState.get(key) ?? (connection ? 'saved' : 'local'),
    () => 'local',
  )
}

function dirtyKeys(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DIRTY_KEY) ?? '[]')
  } catch {
    return []
  }
}
function markDirty(key: string, dirty: boolean) {
  const set = new Set(dirtyKeys())
  if (dirty) set.add(key)
  else set.delete(key)
  try {
    localStorage.setItem(DIRTY_KEY, JSON.stringify([...set]))
  } catch {
    // ignore
  }
}

// Latest version from GitHub, cached locally. Unsaved local edits win.
export async function pullNote(key: string): Promise<string | null> {
  load()
  if (!connection || !isOnline() || dirtyKeys().includes(key)) return null
  const path = notePath(key)
  try {
    const res = await api(`/repos/${connection.owner}/${connection.repo}/contents/${path}`)
    if (res.status === 404) {
      setSha(path, null)
      return null
    }
    if (!res.ok) return null
    const file = (await res.json()) as { content: string; sha: string }
    setSha(path, file.sha)
    const text = b64decode(file.content)
    setNoteLocal(key, text)
    return text
  } catch (e) {
    if (e instanceof NeedsReconnect) persist({ ...connection!, problem: 'Reconnect GitHub to keep saving notes.' })
    return null
  }
}

async function pushNote(key: string): Promise<boolean> {
  load()
  const c = connection
  if (!c || c.problem) return false
  if (!isOnline()) {
    setState(key, 'offline')
    return false
  }
  const path = notePath(key)
  const text = getNote(key) ?? ''
  setState(key, 'saving')
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const sha = shas()[path]
      let res: Response
      if (!text.trim()) {
        if (!sha) break
        res = await api(`/repos/${c.owner}/${c.repo}/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Clear notes: ${key}`, sha }) })
      } else {
        res = await api(`/repos/${c.owner}/${c.repo}/contents/${path}`, {
          method: 'PUT',
          body: JSON.stringify({ message: `Notes: ${key}`, content: b64encode(text), ...(sha ? { sha } : {}) }),
        })
      }
      if (res.ok) {
        const body = res.status === 200 || res.status === 201 ? ((await res.json()) as { content?: { sha: string } | null }) : null
        setSha(path, body?.content?.sha ?? null)
        markDirty(key, false)
        setState(key, 'saved')
        return true
      }
      // The file changed on GitHub (or our sha is stale): take its sha and
      // write ours on top. Notes are single-author; last write wins.
      if (res.status === 409 || res.status === 422) {
        const cur = await api(`/repos/${c.owner}/${c.repo}/contents/${path}`)
        setSha(path, cur.ok ? ((await cur.json()) as { sha: string }).sha : null)
        continue
      }
      if (res.status === 404 || res.status === 403) {
        persist({ ...c, problem: `PrepBench can't write to ${c.owner}/${c.repo} any more. Reconnect and pick your notes repo.` })
      }
      break
    }
  } catch (e) {
    if (e instanceof NeedsReconnect) persist({ ...c, problem: 'Your GitHub connection expired. Reconnect to keep saving notes.' })
    else if (!isOnline()) {
      setState(key, 'offline')
      return false
    }
  }
  setState(key, 'error')
  return false
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()

// Saves locally right away and to GitHub after a pause in typing.
export function saveNote(key: string, text: string) {
  setNoteLocal(key, text)
  markDirty(key, true)
  load()
  if (!connection) {
    setState(key, 'local')
    return
  }
  clearTimeout(timers.get(key))
  setState(key, isOnline() ? 'saving' : 'offline')
  timers.set(
    key,
    setTimeout(() => void pushNote(key), 1500),
  )
}

async function flushDirty() {
  for (const key of dirtyKeys()) await pushNote(key)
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
      state: 'That link expired. Start connecting again from the Notes tab.',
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
  // Notes written before connecting go up now.
  for (const key of Object.keys(listNotes())) markDirty(key, true)
  toast(`Notes connected to ${repo.owner}/${repo.repo}`, { tone: 'success', detail: 'Every note you write is saved there as a Markdown file.' })
  void flushDirty()
}

if (isBrowser) {
  subscribeOnline(() => {
    if (isOnline()) void flushDirty()
  })
}

// ---------- Listing ----------

export function keyFromPath(path: string): string | null {
  const m = path.match(/^([a-z0-9-]+)\/(.+)\.md$/)
  return m ? `${m[1]}:${m[2]}` : null
}

// Item keys with a note file in the connected repo (all devices), or null
// when not connected or unreachable.
export async function listRemoteNotes(): Promise<string[] | null> {
  load()
  const c = connection
  if (!c?.repo || c.problem || !isOnline()) return null
  try {
    const res = await api(`/repos/${c.owner}/${c.repo}/git/trees/HEAD?recursive=1`)
    if (!res.ok) return null
    const { tree } = (await res.json()) as { tree: { path: string; type: string }[] }
    return tree.filter((t) => t.type === 'blob' && t.path !== 'README.md').map((t) => keyFromPath(t.path)).filter((k): k is string => !!k)
  } catch {
    return null
  }
}

export function unsavedNoteKeys(): string[] {
  return isBrowser ? dirtyKeys() : []
}
