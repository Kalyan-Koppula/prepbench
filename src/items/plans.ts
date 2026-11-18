import { manifest } from '../lib/content'
import type { Plan, PlanSection } from '../lib/contentTypes'
import { getItem, planItemKey, type Item } from './registry'
import { isDone, type StatusOf } from './status'

export const SECTION_HUB: Record<PlanSection | 'read', { to: string; label: string }> = {
  dsa: { to: '/dsa', label: 'DSA' },
  frontend: { to: '/frontend', label: 'Frontend' },
  java: { to: '/java', label: 'Java' },
  read: { to: '/read', label: 'Read' },
}

export const plansById = new Map(manifest.plans.map((p) => [p.id, p]))
export const plansOf = (section: PlanSection) => manifest.plans.filter((p) => p.section === section).sort((a, b) => a.order - b.order)

export interface PlanDay {
  title: string
  items: Item[]
}

export function planDays(plan: Plan): PlanDay[] {
  return plan.sections.map((s) => ({ title: s.title, items: s.items.map(planItemKey).map(getItem).filter((i): i is Item => !!i) }))
}

export function planProgress(plan: Plan, statusOf: StatusOf) {
  const keys = [...new Set(plan.sections.flatMap((s) => s.items.map(planItemKey)))].filter((k) => getItem(k))
  const done = keys.filter((k) => isDone(statusOf(k)) || statusOf(k) === 'due').length
  return { done, total: keys.length }
}

// The first section with unfinished work, and its first unfinished item.
export function planNext(plan: Plan, statusOf: StatusOf): { dayIndex: number; day?: PlanDay; item?: Item } {
  const days = planDays(plan)
  const finished = (i: Item) => isDone(statusOf(i)) || statusOf(i) === 'due'
  const dayIndex = days.findIndex((d) => d.items.some((i) => !finished(i)))
  if (dayIndex < 0) return { dayIndex }
  const day = days[dayIndex]
  return { dayIndex, day, item: day.items.find((i) => !finished(i)) }
}
