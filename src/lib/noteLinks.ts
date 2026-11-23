// How notes refer to each other and to problems: titles, link targets,
// resolution of [[…]], picker search and backlinks. Works on the notes cached
// in this browser (which mirror the GitHub repo once synced).
import { listNotes } from '../items/notes'
import { allItems, getItem, itemRoute, KIND_LABEL } from '../items/registry'
import type { LinkTarget } from '../editor/WikiLink'
import { linksIn } from '../editor/WikiLink'
import { checkNoteName, FREE, freeNoteName, isFreeNote, notePath, startNote, unsavedKeys } from './notesRepo'

export function noteTitle(key: string) {
  if (isFreeNote(key)) return freeNoteName(key).split('/').pop()!
  return getItem(key)?.title ?? key
}

// What goes inside [[ ]] for a note: its repo path without ".md".
export const targetFor = (key: string) => notePath(key).replace(/\.md$/, '')

export function noteHref(key: string) {
  if (isFreeNote(key)) return `/notes?n=${encodeURIComponent(key)}`
  const item = getItem(key)
  if (!item) return `/notes?n=${encodeURIComponent(key)}`
  const r = itemRoute(item)
  return Object.entries(r.params ?? {}).reduce((path, [k, v]) => path.replace(`$${k}`, encodeURIComponent(String(v))), r.to as string)
}

// Includes new notes that are still empty (listed as unsaved).
export const freeNoteKeys = () => [...new Set([...Object.keys(listNotes()), ...unsavedKeys()])].filter(isFreeNote)

// The note or item a [[target]] points at, or null.
export function keyForTarget(raw: string): string | null {
  const t = raw.trim().replace(/\.md$/i, '')
  const lower = t.toLowerCase()
  const free = freeNoteKeys()
  if (lower.startsWith('notes/')) return `${FREE}:${t.slice(6)}`
  const path = t.match(/^([a-z0-9-]+)\/([^/]+)$/)
  if (path && getItem(`${path[1]}:${path[2]}`)) return `${path[1]}:${path[2]}`
  if (/^[a-z]+:[^/]+$/.test(t) && getItem(t)) return t
  const byName = free.find((k) => freeNoteName(k).toLowerCase() === lower) ?? free.find((k) => noteTitle(k).toLowerCase() === lower)
  if (byName) return byName
  const item = allItems.find((i) => i.title.toLowerCase() === lower)
  return item ? item.key : null
}

export function resolveTarget(target: string): LinkTarget | null {
  const key = keyForTarget(target)
  if (!key) return null
  if (isFreeNote(key)) return freeNoteKeys().includes(key) ? { target, title: noteTitle(key), kind: 'Note' } : null
  const item = getItem(key)
  return item ? { target, title: item.title, kind: KIND_LABEL[item.kind] } : null
}

// Picker entries: your notes first, then problems and questions.
export function searchTargets(query: string): LinkTarget[] {
  const q = query.trim().toLowerCase()
  const notes = freeNoteKeys()
    .filter((k) => !q || freeNoteName(k).toLowerCase().includes(q))
    .map((k) => ({ target: targetFor(k), title: freeNoteName(k), kind: 'Note' }))
  if (!q) return notes.slice(0, 8)
  const items = allItems
    .filter((i) => i.title.toLowerCase().includes(q))
    .slice(0, 12)
    .map((i) => ({ target: targetFor(i.key), title: i.title, kind: KIND_LABEL[i.kind] }))
  return [...notes, ...items]
}

// Notes that link to `key`.
export function backlinks(key: string): string[] {
  return Object.entries(listNotes())
    .filter(([k, text]) => k !== key && linksIn(text).some((t) => keyForTarget(t) === key))
    .map(([k]) => k)
    .sort((a, b) => noteTitle(a).localeCompare(noteTitle(b)))
}

// Creates an empty free note (in this browser; saved to GitHub on Save).
export function createFreeNote(name: string): { key: string } | { error: string } {
  const checked = checkNoteName(name.replace(/^notes\//i, ''), freeNoteKeys())
  if ('error' in checked) return checked
  const key = `${FREE}:${checked.name}`
  startNote(key)
  return { key }
}
