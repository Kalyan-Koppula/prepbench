import { useRef, useState, type FormEvent } from 'react'
import Backup from '../components/Backup'
import { FieldError, fieldClass, PasswordInput, useUserInvalid } from '../components/forms'
import { Button } from '../components/ui'
import { useOnline } from '../lib/network'
import { useSession } from '../lib/session'
import { changePassword } from '../server/fns'
import { setDailyGoal } from '../server/gamification'
import { BadgeGrid, LevelMeter, useBadges } from '../items/gamify'
import { refreshStats, useStats } from '../lib/events'
import { DEFAULT_DAILY_GOAL } from '../lib/xp'

function DailyGoal() {
  const stats = useStats()
  const online = useOnline()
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
            disabled={saving || !stats || !online}
            onClick={() => save(g)}
            className={`h-9 min-w-9 rounded-md border px-2 text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-50 ${goal === g ? 'border-accent bg-accent-soft font-semibold' : 'border-rule bg-raised hover:border-rule-strong'}`}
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
  const online = useOnline()
  const stats = useStats()
  const badges = useBadges(stats)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  useUserInvalid(formRef)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await changePassword({ data: { current, next } })
      setMessage(r.ok ? { ok: true, text: 'Password changed. Other devices were signed out.' } : { ok: false, text: r.error ?? 'Something went wrong.' })
      if (r.ok) {
        setCurrent('')
        setNext('')
      }
    } finally {
      setBusy(false)
    }
  }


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

      {!online && (
        <p className="mb-8 rounded-md border border-dashed border-rule bg-sunken px-4 py-3 text-sm text-graphite" role="status">
          You're offline. The daily goal and password can't be changed until you reconnect; level and badges show the last numbers fetched. Export and import still work.
        </p>
      )}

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
        <form ref={formRef} onSubmit={submit}>
          <fieldset disabled={!online} className="disabled:opacity-60">
          <h2 className="font-semibold">Change password</h2>
          <input type="text" name="username" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
          <label className="mt-3 block text-sm">
            <span className="text-graphite">Current password</span>
            <span className="mt-1 block">
              <PasswordInput id="current-password" name="current-password" autoComplete="current-password" required data-error="current-error" value={current} onChange={(e) => setCurrent(e.target.value)} className={fieldClass} />
            </span>
            <FieldError id="current-error">Enter your current password.</FieldError>
          </label>
          <label className="mt-3 block text-sm">
            <span className="text-graphite">New password</span>
            <span id="new-hint" className="block text-xs text-faint">At least 10 characters. Your browser can suggest a strong one.</span>
            <span className="mt-1 block">
              <PasswordInput id="new-password" name="new-password" autoComplete="new-password" enterKeyHint="done" required minLength={10} aria-describedby="new-hint" data-error="new-error" value={next} onChange={(e) => setNext(e.target.value)} className={fieldClass} />
            </span>
            <FieldError id="new-error">Use at least 10 characters.</FieldError>
          </label>
          {message && (
            <p className={`mt-3 text-sm ${message.ok ? 'text-pass' : 'text-fail'}`} role="status">
              {message.text}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-4" disabled={busy}>
            Change password
          </Button>
          </fieldset>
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
