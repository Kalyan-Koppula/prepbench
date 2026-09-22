const STORAGE_KEY = 'prepbench-checklist'

type ChecklistMap = Record<string, string[]>

function readAll(): ChecklistMap {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as ChecklistMap
  } catch {
    return {}
  }
}

export function getChecked(questionId: string): Set<string> {
  return new Set(readAll()[questionId] ?? [])
}

export function toggleChecked(questionId: string, itemKey: string) {
  const all = readAll()
  const current = new Set(all[questionId] ?? [])
  if (current.has(itemKey)) {
    current.delete(itemKey)
  } else {
    current.add(itemKey)
  }
  all[questionId] = Array.from(current)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  return current
}
