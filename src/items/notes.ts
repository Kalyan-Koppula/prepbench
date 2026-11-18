import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from '../lib/sync'

// Free-text notes per item ("say it before you code").
const KEY = 'prepbench-notes'
type Store = Record<string, string>
const EMPTY: Store = {}
let cache: Store | null = null
const listeners = new Set<() => void>()

function read(): Store {
  if (cache) return cache
  if (typeof localStorage === 'undefined') return EMPTY
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store
  } catch {
    cache = {}
  }
  return cache!
}

function write(next: Store) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l())
}

registerStore({
  kind: 'notes',
  snapshot: () => read(),
  applyRemote: (rows) => write({ ...read(), ...(rows as Store) }),
  clear: () => write({}),
})

export function getNote(key: string) {
  return read()[key]
}

export function saveNote(key: string, text: string) {
  write({ ...read(), [key]: text })
  queuePush('notes', key, text)
}

export function useNote(key: string) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => read()[key] ?? '',
    () => '',
  )
}
