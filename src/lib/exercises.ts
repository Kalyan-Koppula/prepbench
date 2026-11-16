import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from './sync'

export interface ExerciseRecord {
  done: boolean
  at: number
}

const KEY = 'prepbench-exercises'
type Store = Record<string, ExerciseRecord>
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
  kind: 'exercise',
  snapshot: () => read(),
  applyRemote: (rows) => write({ ...read(), ...(rows as Store) }),
  clear: () => write({}),
})

export function useExerciseProgress(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => EMPTY,
  )
}

export function setExerciseDone(id: string, done: boolean) {
  const record = { done, at: Date.now() }
  write({ ...read(), [id]: record })
  queuePush('exercise', id, record, record.at)
}
