import { useSyncExternalStore } from 'react'

// Per-item notes, cached in this browser. They're never sent to PrepBench's
// server: src/lib/notesRepo.ts saves them to the user's own GitHub repo.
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

export function getNote(key: string) {
  return read()[key]
}

export function listNotes(): Store {
  return Object.fromEntries(Object.entries(read()).filter(([, v]) => v.trim()))
}

export function setNoteLocal(key: string, text: string) {
  if (read()[key] === text) return
  write({ ...read(), [key]: text })
}

export function removeNoteLocal(key: string) {
  if (!(key in read())) return
  const next = { ...read() }
  delete next[key]
  write(next)
}

export function clearLocalNotes() {
  write({})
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

// Every note in this browser, re-rendering as any of them changes.
export function useAllNotes(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => read(),
    () => EMPTY,
  )
}
