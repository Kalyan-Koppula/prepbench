import { useState, type FormEvent } from 'react'
import Backup from '../components/Backup'
import { Button } from '../components/ui'
import { useSession } from '../lib/session'
import { changePassword } from '../server/fns'
import { setDailyGoal } from '../server/gamification'
import { BadgeGrid, LevelMeter, useBadges } from '../items/gamify'
import { refreshStats, useStats } from '../lib/events'
import { DEFAULT_DAILY_GOAL } from '../lib/xp'

function DailyGoal() {
  const stats = useStats()
  const [saving, setSaving] = useState(false)
  const goal = stats?.goal ?? DEFAULT_DAILY_GOAL
  const save = async (g: number) => {
    setSaving(true)
    try {
      await setDailyGoal({ data: { goal: g } })
      await refreshStats()
    } finally {
      setSaving(false)
    }
  }
  return (
    <div>
      <h2 className="font-semibold">Daily goal</h2>
      <p className="mt-1 text-sm text-graphite">Items a day that keep the streak going: a solve, a review, a finished article, a mock, or ten flashcards.</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Items per day">
        {[1, 2, 3, 4, 5, 6, 8, 10].map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={goal === g}
            disabled={saving || !stats}
            onClick={() => save(g)}
            className={`h-9 min-w-9 rounded-md border px-2 text-sm tabular-nums ${goal === g ? 'border-accent bg-accent-soft font-semibold' : 'border-rule bg-raised hover:border-rule-strong'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-faint">Changing it re-scores past days too, so streaks reflect the goal you hold yourself to now.</p>
    </div>
  )
}

export default function Account() {
  const { user } = useSession()
  const stats = useStats()
  const badges = useBadges(stats)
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

      <div className="mb-12 grid gap-12 md:grid-cols-2">
        <DailyGoal />
        <div>
          <h2 className="font-semibold">Level</h2>
          <div className="mt-3">
            <LevelMeter stats={stats} />
          </div>
        </div>
      </div>

      <section id="badges" aria-labelledby="badges-h" className="mb-12 scroll-mt-20">
        <h2 id="badges-h" className="mb-3 font-semibold">
          Badges · {badges.filter((b) => b.earned).length}/{badges.length}
        </h2>
        <BadgeGrid badges={badges} />
      </section>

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
