import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getMe, logout as logoutFn } from '../server/fns'
import type { SessionUser } from '../server/auth'
import { setActivitySink } from '../items/activity'
import { track } from './events'
import { isNetworkError, isOnline, markReachable, subscribeOnline } from './network'
import { requireOnline } from './offline'
import { clearOfflinePages } from './pwa'
import { clearLocalProgress, startSync, stopSync } from './sync'

interface Session {
  user: SessionUser | null
  loading: boolean
  setUser: (u: SessionUser | null) => void
  logout: () => Promise<void>
}

const SessionContext = createContext<Session>({ user: null, loading: true, setUser: () => {}, logout: async () => {} })

// Last signed-in user, so the app still knows who you are when it opens offline.
const USER_CACHE = 'prepbench-session-user'

function cacheUser(u: SessionUser | null) {
  try {
    if (u) localStorage.setItem(USER_CACHE, JSON.stringify(u))
    else localStorage.removeItem(USER_CACHE)
  } catch {
    // ignore
  }
}

function cachedUser(): SessionUser | null {
  try {
    return JSON.parse(localStorage.getItem(USER_CACHE) ?? 'null') as SessionUser | null
  } catch {
    return null
  }
}

// The Worker gate guarantees anyone who can see a page is signed in, but the
// prerendered HTML doesn't know who. The user is fetched once after hydration,
// and again when the connection comes back if that first fetch failed.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  const setUser = useCallback((u: SessionUser | null) => {
    setUserState(u)
    setLoading(false)
    cacheUser(u)
    if (u) {
      startSync(u.id)
      setActivitySink(track)
    } else stopSync()
  }, [])

  useEffect(() => {
    let live = true
    let syncing = false
    const load = () =>
      getMe()
        .then((u) => {
          markReachable(true)
          syncing = true
          if (live) setUser(u)
        })
        .catch((err) => {
          if (!live) return
          if (!isNetworkError(err)) return setUser(null)
          // Offline: carry on as the last user. Progress saves locally and the
          // sync layer pushes it once getMe succeeds again.
          markReachable(false)
          setUserState(cachedUser())
          setLoading(false)
          setActivitySink(track)
        })
    void load()
    const unsubscribe = subscribeOnline(() => {
      if (isOnline() && !syncing) void load()
    })
    return () => {
      live = false
      unsubscribe()
    }
  }, [setUser])

  const logout = useCallback(async () => {
    if (!requireOnline('Signing out')) return
    try {
      await logoutFn()
    } finally {
      stopSync()
      clearLocalProgress()
      cacheUser(null)
      await clearOfflinePages()
      window.location.href = '/login'
    }
  }, [])

  return <SessionContext.Provider value={{ user, loading, setUser, logout }}>{children}</SessionContext.Provider>
}

export function useSession() {
  return useContext(SessionContext)
}
