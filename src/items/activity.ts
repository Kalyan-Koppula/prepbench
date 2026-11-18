// Practice activity that gamification cares about. Pages report here; the
// events client (XP, streaks) subscribes via setActivitySink.
import type { Difficulty } from '../lib/contentTypes'
import type { Rating } from './review'

export interface ActivityEvent {
  type: 'solve' | 'review' | 'reveal' | 'cards' | 'mock' | 'read'
  itemKey?: string
  difficulty?: Difficulty
  rating?: Rating
  onTime?: boolean
  count?: number
  score?: number
}

let sink: ((e: ActivityEvent) => void) | null = null
const pending: ActivityEvent[] = []

export function setActivitySink(fn: (e: ActivityEvent) => void) {
  sink = fn
  for (const e of pending.splice(0)) fn(e)
}

export function emitActivity(e: ActivityEvent) {
  if (sink) sink(e)
  else if (pending.length < 200) pending.push(e)
}
