// What works without a connection, shown in the offline toast and the header
// badge, and the guard features call before doing something that needs one.
import { isOnline } from './network'
import { toast } from './toast'

export const WORKS_OFFLINE = [
  'DSA problems: editor, run, submit, hints and editorials',
  'Frontend JS, output and TypeScript questions',
  'UI questions in vanilla JS',
  'Articles, pattern sheets and plans',
  'Flashcard decks, review queue and mock interviews',
]

export const NEEDS_CONNECTION: { label: string; note: string }[] = [
  { label: 'Progress sync', note: 'Saved on this device and synced when you reconnect' },
  { label: 'XP, streaks and stats', note: 'Shows the last numbers fetched' },
  { label: 'React sandboxes', note: 'Hook questions and React mode use CodeSandbox' },
  { label: 'Account, sign-in and sign-out', note: 'Password and daily-goal changes too' },
  { label: 'Managing users', note: 'Admin only' },
]

// Returns true when online; otherwise explains why the action is unavailable.
export function requireOnline(what: string): boolean {
  if (isOnline()) return true
  toast(`${what} needs an internet connection`, {
    id: 'offline-blocked',
    tone: 'warn',
    detail: 'Try again once you are back online.',
    duration: 4000,
  })
  return false
}
