import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getMe, logout as logoutFn } from '../server/fns'
import type { SessionUser } from '../server/auth'
import { setActivitySink } from '../items/activity'
import { track } from './events'
import { clearLocalProgress, startSync, stopSync } from './sync'

interface Session {
  user: SessionUser | null
  loading: boolean
  setUser: (u: SessionUser | null) => void
  logout: () => Promise<void>
}

const SessionContext = createContext<Session>({ user: null, loading: true, setUser: () => {}, logout: async () => {} })

// The Worker gate guarantees anyone who can see a page is signed in, but the
// prerendered HTML doesn't know who. The user is fetched once after hydration.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  const setUser = useCallback((u: SessionUser | null) => {
    setUserState(u)
    setLoading(false)
    if (u) {
      startSync(u.id)
      setActivitySink(track)
    } else stopSync()
  }, [])

  useEffect(() => {
    let live = true
    getMe()
      .then((u) => live && setUser(u))
      .catch(() => live && setUser(null))
    return () => {
      live = false
    }
  }, [setUser])

  const logout = useCallback(async () => {
    try {
      await logoutFn()
    } finally {
      stopSync()
      clearLocalProgress()
      window.location.href = '/login'
    }
  }, [])

  return <SessionContext.Provider value={{ user, loading, setUser, logout }}>{children}</SessionContext.Provider>
}

export function useSession() {
  return useContext(SessionContext)
}
