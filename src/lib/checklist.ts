import { queuePush, registerStore } from './sync'

const STORAGE_KEY = 'prepbench-checklist'

type ChecklistMap = Record<string, string[]>

let cache: ChecklistMap | null = null

function readAll(): ChecklistMap {
  if (cache) return cache
  if (typeof localStorage === 'undefined') return {}
  try {
    cache = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as ChecklistMap
  } catch {
    cache = {}
  }
  return cache!
}

function writeAll(map: ChecklistMap) {
  cache = map
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

registerStore({
  kind: 'checklist',
  snapshot: () => readAll(),
  applyRemote: (rows) => writeAll({ ...readAll(), ...(rows as ChecklistMap) }),
  clear: () => writeAll({}),
})

export function getChecked(questionId: string): Set<string> {
  return new Set(readAll()[questionId] ?? [])
}

export function toggleChecked(questionId: string, itemKey: string) {
  const all = { ...readAll() }
  const current = new Set(all[questionId] ?? [])
  if (current.has(itemKey)) {
    current.delete(itemKey)
  } else {
    current.add(itemKey)
  }
  all[questionId] = Array.from(current)
  writeAll(all)
  queuePush('checklist', questionId, all[questionId])
  return current
}
