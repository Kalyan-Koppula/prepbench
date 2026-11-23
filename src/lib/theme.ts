import { useSyncExternalStore } from 'react'

// The page follows the system colour scheme unless the user pins one. The pin
// lives in localStorage and is mirrored into <meta name="color-scheme">, which
// CSS maps to `color-scheme` (and so to every light-dark() colour). A pre-paint
// script in the root route applies a stored pin before first render.

export type Theme = 'light' | 'dark'
const KEY = 'prepbench-theme'
const listeners = new Set<() => void>()

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

const systemQuery = () => (typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-color-scheme: dark)'))
const systemTheme = (): Theme => (systemQuery()?.matches ? 'dark' : 'light')

function current(): Theme {
  if (typeof document === 'undefined') return 'light'
  return stored() ?? systemTheme()
}

function applyMeta() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) meta.content = stored() ?? 'light dark'
}

/** Flip what the user sees. Flipping back to the system's scheme removes the pin. */
export function toggleTheme() {
  const target: Theme = current() === 'dark' ? 'light' : 'dark'
  try {
    if (target === systemTheme()) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, target)
  } catch {
    // Storage blocked: the meta below still applies the choice for this page.
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) meta.content = stored() ?? (target === systemTheme() ? 'light dark' : target)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const query = systemQuery()
  const onSystem = () => listener()
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    applyMeta() // another tab changed the pin
    listener()
  }
  query?.addEventListener('change', onSystem)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    query?.removeEventListener('change', onSystem)
    window.removeEventListener('storage', onStorage)
  }
}

export type Mode = 'system' | Theme

/** Settings-panel control: follow the system, or pin light or dark. */
export function setMode(mode: Mode) {
  try {
    if (mode === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, mode)
  } catch {
    // Storage blocked: the meta below still applies the choice for this page.
  }
  applyMeta()
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta && mode !== 'system') meta.content = mode
  listeners.forEach((l) => l())
}

export function useMode(): Mode {
  return useSyncExternalStore(subscribe, () => (typeof document === 'undefined' ? 'system' : (stored() ?? 'system')), () => 'system')
}

/** The scheme actually on screen: the pin if any, else the system's. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => 'light')
}
