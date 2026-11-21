// Connectivity as the app sees it: the browser says it's online and the last
// call to our Worker didn't fail at the network level. navigator.onLine alone
// stays true on a network with no route out, so failed server calls count too.
import { useSyncExternalStore } from 'react'

const isBrowser = typeof window !== 'undefined'
let browserOnline = isBrowser ? navigator.onLine : true
let serverReachable = true
let probe: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function isOnline() {
  return browserOnline && serverReachable
}

// A fetch that never reached the server rejects with a TypeError.
export function isNetworkError(err: unknown) {
  return err instanceof TypeError || (isBrowser && !navigator.onLine)
}

export function markReachable(ok: boolean) {
  if (serverReachable === ok) return
  serverReachable = ok
  if (ok) {
    clearInterval(probe)
    probe = undefined
  } else if (isBrowser && !probe) {
    // Poll a tiny public file until the Worker answers again.
    probe = setInterval(() => {
      if (!navigator.onLine) return
      fetch(`/favicon.svg?probe=${Date.now()}`, { method: 'HEAD', cache: 'no-store' })
        .then((r) => r.ok && markReachable(true))
        .catch(() => {})
    }, 20_000)
  }
  emit()
}

export function subscribeOnline(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, isOnline, () => true)
}

if (isBrowser) {
  window.addEventListener('online', () => {
    browserOnline = true
    // Assume the server is back too; the next failed call says otherwise.
    serverReachable = true
    emit()
  })
  window.addEventListener('offline', () => {
    browserOnline = false
    emit()
  })
}
