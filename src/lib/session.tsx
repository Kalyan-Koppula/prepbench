import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { logout as logoutFn } from '../server/fns'
import { decodeProfile, PROFILE_COOKIE, type SessionUser } from '../server/auth'
import { setActivitySink } from '../items/activity'
import { setEventsServerEnabled, track } from './events'
import { isOnline, subscribeOnline } from './network'
import { requireOnline } from './offline'
import { clearOfflinePages } from './pwa'
import { clearLocalProgress, startSync, stopSync } from './sync'

interface Session {
  user: SessionUser | null
  loading: boolean
  // Approved accounts store progress on the server; pending ones keep it in
  // this browser until an admin approves them.
  approved: boolean
  logout: () => Promise<void>
}

const SessionContext = createContext<Session>({ user: null, loading: true, approved: false, logout: async () => {} })

export function readProfileCookie(): SessionUser | null {
  if (typeof document === 'undefined') return null
  const raw = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${PROFILE_COOKIE}=`))
  return decodeProfile(raw ? decodeURIComponent(raw.slice(PROFILE_COOKIE.length + 1)) : undefined)
}

// The Worker gate keeps a readable profile cookie in step with the account
// (src/server.ts), so the page knows who is signed in without asking the
// server. That also works offline.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)
  const approved = user?.status === 'active'

  useEffect(() => {
    const u = readProfileCookie()
    setUser(u)
    setLoading(false)
    if (!u) return
    // Local activity is recorded for everyone; only approved accounts send it.
    setActivitySink(track)
    if (u.status !== 'active') return
    setEventsServerEnabled(true)
    let syncing = false
    const begin = () => {
      if (syncing || !isOnline()) return
      syncing = true
      void startSync(u.id)
    }
    begin()
    const unsubscribe = subscribeOnline(begin)
    return () => {
      unsubscribe()
    }
  }, [])

  const logout = useCallback(async () => {
    if (!requireOnline('Signing out')) return
    try {
      await logoutFn()
    } finally {
      stopSync()
      clearLocalProgress()
      await clearOfflinePages()
      window.location.href = '/login'
    }
  }, [])

  return <SessionContext.Provider value={{ user, loading, approved, logout }}>{children}</SessionContext.Provider>
}

export function useSession() {
  return useContext(SessionContext)
}
