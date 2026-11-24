// Service worker registration, update prompts and the desktop install prompt.
// The worker itself is generated at build time (scripts/pwa/build-sw.ts), so
// none of this runs in dev.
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
    toast('PrepBench is installed', { tone: 'success', detail: 'Open it from your dock or start menu. It works offline.' })
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const hadController = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      toast('Ready to use offline', {
        tone: 'success',
        detail: 'Problems, articles and decks are saved on this device.',
      })
      return
    }
    if (reloading) return
    reloading = true
    window.location.reload()
  })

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

// Approved accounts: ask the worker to save every locked item's full version
// (/_c/) for offline use. It only fetches what it doesn't have yet, and starts
// a little after load so it doesn't compete with the page itself.
export function cacheFullContent() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  setTimeout(() => {
    void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: 'CACHE_FULL' })).catch(() => {})
  }, 10_000)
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
