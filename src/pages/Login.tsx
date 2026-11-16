import { useSearch } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Wordmark } from '../components/Shell'
import { Button } from '../components/ui'
import { useSession } from '../lib/session'
import { login } from '../server/fns'

export default function Login() {
  const { next } = useSearch({ from: '/login' })
  const { setUser } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await login({ data: { email, password } })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setUser(result.user)
      // A full navigation so the Worker serves the prerendered pages with the new cookie.
      window.location.assign(next ?? '/')
    } catch {
      setError("Couldn't reach the server. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="graph-paper flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-lg border border-rule bg-raised p-6 shadow-sm">
        <Wordmark />
        <h1 className="mt-5 text-xl font-bold tracking-tight">Sign in</h1>
        <label className="mt-5 block text-sm">
          <span className="text-graphite">Email</span>
          <input
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border border-rule bg-paper px-3 outline-none focus:border-accent"
          />
        </label>
        <label className="mt-3 block text-sm">
          <span className="text-graphite">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border border-rule bg-paper px-3 outline-none focus:border-accent"
          />
        </label>
        {error && (
          <p className="mt-3 text-sm text-fail" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" className="mt-5 w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        <p className="mt-4 text-xs text-faint">Accounts are created by an admin. Ask them if you need one or forgot your password.</p>
      </form>
    </div>
  )
}
