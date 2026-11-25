// Service worker registration, update prompts, the desktop install prompt and
// opt-in offline use. The worker itself is generated at build time
// (scripts/pwa/build-sw.ts), so none of this runs in dev.
import { useSyncExternalStore } from 'react'
import { toast } from './toast'

const OFFLINE_PATH_KEY = 'prepbench-offline-path'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let installEvent: InstallPromptEvent | null = null
const installListeners = new Set<() => void>()
const emitInstall = () => installListeners.forEach((l) => l())

let started = false

export function startPwa() {
  if (started || typeof window === 'undefined') return
  started = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installEvent = e as InstallPromptEvent
    emitInstall()
  })
  window.addEventListener('appinstalled', () => {
    installEvent = null
    emitInstall()
    if (offline.enabled) {
      toast('PrepBench is installed', { tone: 'success', detail: 'Open it from your dock or start menu.' })
      return
    }
    toast('PrepBench is installed', {
      tone: 'success',
      duration: 0,
      detail: `Open it from your dock or start menu. Save it for offline use too? ${offlineSizeLabel(offline, fullAllowed)}`,
      action: { label: 'Save for offline', onClick: () => saveForOffline() },
    })
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  setOffline({ supported: true })
  const hadController = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return void refreshOffline()
    if (reloading) return
    reloading = true
    window.location.reload()
  })

  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: string; done?: number; total?: number; failed?: number } | null
    if (data?.type === 'OFFLINE_PROGRESS') setOffline({ saving: true, done: data.done ?? 0, total: data.total ?? 0 })
    if (data?.type === 'OFFLINE_DONE') {
      void refreshOffline()
      if (!announce) return
      announce = false
      if (data.failed)
        toast('Some files could not be saved for offline use', {
          id: 'offline-save',
          tone: 'warn',
          detail: 'They are saved the next time you open PrepBench online.',
        })
      else
        toast('Saved for offline use', {
          id: 'offline-save',
          tone: 'success',
          detail: 'Problems, articles and decks now work without a connection on this device.',
        })
    }
    if (data?.type === 'OFFLINE_STATE') void refreshOffline()
  })
  void refreshOffline()

  navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then((reg) => {
      const promptUpdate = (worker: ServiceWorker) =>
        toast('A new version of PrepBench is ready', {
          id: 'pwa-update',
          tone: 'info',
          duration: 0,
          action: { label: 'Reload', onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) },
        })
      if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(worker)
        })
      })
      // Long-lived desktop windows: look for a new build now and then.
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
      window.addEventListener('online', () => reg.update().catch(() => {}))
    })
    .catch(() => {})
}

// Offline, an uncached page boots from "/" and leaves the intended path here.
export function takeOfflinePath(): string | null {
  try {
    const path = sessionStorage.getItem(OFFLINE_PATH_KEY)
    sessionStorage.removeItem(OFFLINE_PATH_KEY)
    return path
  } catch {
    return null
  }
}

// --- Offline use (opt-in) ---------------------------------------------------
// Nothing is downloaded for offline use until someone asks: a visitor who
// never goes offline shouldn't pay for the whole app and every locked item.

export interface OfflineState {
  // Production build in a browser with service workers.
  supported: boolean
  // The worker has answered at least once.
  known: boolean
  enabled: boolean
  saving: boolean
  done: number
  total: number
  // App files (assets and the home page) not saved yet.
  missing: number
  // Locked items not saved yet (only saved for approved accounts).
  fullMissing: number
  // Uncompressed download sizes.
  bytes: { app: number; full: number }
}

let offline: OfflineState = {
  supported: false,
  known: false,
  enabled: false,
  saving: false,
  done: 0,
  total: 0,
  missing: 0,
  fullMissing: 0,
  bytes: { app: 0, full: 0 },
}
const offlineListeners = new Set<() => void>()
function setOffline(patch: Partial<OfflineState>) {
  offline = { ...offline, ...patch }
  offlineListeners.forEach((l) => l())
}

// Whether locked items can be saved (approved account); set by the session.
let fullAllowed = false
// The user started a save on this page, so its end gets a toast.
let announce = false

const supported = () => import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator

async function post(message: Record<string, unknown>) {
  const reg = await navigator.serviceWorker.ready
  reg.active?.postMessage(message)
}

export async function refreshOffline() {
  if (!supported()) return
  try {
    const reg = await navigator.serviceWorker.ready
    if (!reg.active) return
    const channel = new MessageChannel()
    const reply = new Promise<Omit<OfflineState, 'supported' | 'known'>>((resolve) => {
      channel.port1.onmessage = (e) => resolve(e.data)
    })
    reg.active.postMessage({ type: 'OFFLINE_STATUS' }, [channel.port2])
    setOffline({ ...(await reply), known: true })
  } catch {
    // No worker yet; the next message or controllerchange refreshes.
  }
}

// Turns offline use on (remembered by the worker) and saves everything:
// the app, the hub pages and, for approved accounts, every locked item.
export function saveForOffline() {
  if (!supported()) return
  announce = true
  setOffline({ enabled: true, saving: true, done: 0, total: 0 })
  void post({ type: 'SAVE_OFFLINE', full: fullAllowed }).catch(() => {})
}

// Turns offline use off and deletes the saved copy (pages and assets already
// opened stay cached like any browser cache).
export function removeOfflineCopy() {
  if (!supported()) return
  announce = false
  setOffline({ enabled: false, saving: false })
  void post({ type: 'REMOVE_OFFLINE' }).catch(() => {})
}

// On each app start: if offline use is on, fetch whatever the saved copy is
// missing (new locked items, files a flaky connection dropped). A no-op when
// it's off. Waits a little so it doesn't compete with the page itself.
export function topUpOffline(full: boolean) {
  fullAllowed = full
  if (!supported()) return
  setTimeout(() => void post({ type: 'TOP_UP_OFFLINE', full }).catch(() => {}), 10_000)
}

export function offlineSizeLabel(state: OfflineState, full: boolean): string {
  const bytes = state.bytes.app + (full ? state.bytes.full : 0)
  if (!bytes) return ''
  return `About ${Math.max(1, Math.round(bytes / 1048576))} MB, once.`
}

export function useOffline(): OfflineState {
  return useSyncExternalStore(
    (l) => {
      offlineListeners.add(l)
      return () => offlineListeners.delete(l)
    },
    () => offline,
    () => offline,
  )
}

// Signing out drops the cached pages and the locked content (the worker keeps
// the public assets).
export async function clearOfflinePages() {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_PAGES' })
    for (const key of await caches.keys()) if (key.startsWith('prepbench-pages-') || key === 'prepbench-full') await caches.delete(key)
  } catch {
    // No Cache API (e.g. insecure context); nothing to clear.
  }
}

export function useInstallPrompt(): (() => Promise<void>) | null {
  const event = useSyncExternalStore(
    (l) => {
      installListeners.add(l)
      return () => installListeners.delete(l)
    },
    () => installEvent,
    () => null,
  )
  if (!event) return null
  return async () => {
    await event.prompt()
    await event.userChoice
    installEvent = null
    emitInstall()
  }
}
