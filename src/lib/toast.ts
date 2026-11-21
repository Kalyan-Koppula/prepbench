// App-wide toasts. Anything can call toast(); <Toaster/> in the shell renders
// them in one live region. Passing an id replaces the toast with that id, so
// repeated notices (offline, back online) don't stack.
import { useSyncExternalStore } from 'react'

export type ToastTone = 'info' | 'success' | 'warn' | 'xp' | 'xp-strong'

export interface ToastItem {
  id: string
  text: string
  detail?: string
  tone: ToastTone
  action?: { label: string; onClick: () => void }
}

interface Options {
  id?: string
  detail?: string
  tone?: ToastTone
  action?: ToastItem['action']
  // Milliseconds; 0 keeps it until dismissed.
  duration?: number
}

const MAX = 4
let toasts: ToastItem[] = []
let seq = 0
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()
const EMPTY: ToastItem[] = []

function set(next: ToastItem[]) {
  toasts = next
  for (const l of listeners) l()
}

export function dismissToast(id: string) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  if (toasts.some((t) => t.id === id)) set(toasts.filter((t) => t.id !== id))
}

export function toast(text: string, opts: Options = {}): string {
  const id = opts.id ?? `t${++seq}`
  const tone = opts.tone ?? 'info'
  const item: ToastItem = { id, text, tone, detail: opts.detail, action: opts.action }
  clearTimeout(timers.get(id))
  set([...toasts.filter((t) => t.id !== id), item].slice(-MAX))
  const duration = opts.duration ?? (tone === 'warn' ? 6000 : tone === 'xp' ? 2500 : 4000)
  if (duration > 0) timers.set(id, setTimeout(() => dismissToast(id), duration))
  return id
}

export function useToasts(): ToastItem[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => toasts,
    () => EMPTY,
  )
}
