import { useState, type FormEvent } from 'react'
import Backup from '../components/Backup'
import { Button } from '../components/ui'
import { useSession } from '../lib/session'
import { changePassword } from '../server/fns'

export default function Account() {
  const { user } = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next !== confirm) {
      setMessage({ ok: false, text: "The new passwords don't match." })
      return
    }
    setBusy(true)
    try {
      const r = await changePassword({ data: { current, next } })
      setMessage(r.ok ? { ok: true, text: 'Password changed. Other devices were signed out.' } : { ok: false, text: r.error ?? 'Something went wrong.' })
      if (r.ok) {
        setCurrent('')
        setNext('')
        setConfirm('')
      }
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 h-10 w-full rounded-md border border-rule bg-raised px-3 outline-none focus:border-accent'

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Account</h1>
        {user && (
          <p className="mt-1 text-graphite">
            {user.name} · {user.email} · {user.role}
          </p>
        )}
      </header>

      <div className="grid gap-12 md:grid-cols-2">
        <form onSubmit={submit}>
          <h2 className="font-semibold">Change password</h2>
          <label className="mt-3 block text-sm">
            <span className="text-graphite">Current password</span>
            <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={field} />
          </label>
          <label className="mt-3 block text-sm">
            <span className="text-graphite">New password</span>
            <input type="password" autoComplete="new-password" required minLength={10} value={next} onChange={(e) => setNext(e.target.value)} className={field} />
          </label>
          <label className="mt-3 block text-sm">
            <span className="text-graphite">Confirm new password</span>
            <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} />
          </label>
          {message && (
            <p className={`mt-3 text-sm ${message.ok ? 'text-pass' : 'text-fail'}`} role="status">
              {message.text}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-4" disabled={busy}>
            Change password
          </Button>
        </form>

        <div>
          <Backup />
          <p className="mt-4 text-sm text-graphite">
            Progress is saved to your account as you work, and cached in this browser so pages stay fast. Export is only needed for a copy of your own.
          </p>
        </div>
      </div>
    </div>
  )
}
