import { useState } from 'react'
import { AppearancePanel } from '../components/AppearancePanel'
import Backup from '../components/Backup'
import OfflineSettings from '../components/OfflineSettings'
import { useOnline } from '../lib/network'
import { ConnectLink } from '../items/NotesPane'
import { disconnectNotes, NEW_REPO_URL, useNotesConnection } from '../lib/notesRepo'
import { useSession } from '../lib/session'
import { setDailyGoal } from '../server/gamification'
import { BadgeGrid, LevelMeter, useBadges } from '../items/gamify'
import { refreshStats, useStats } from '../lib/events'
import { DEFAULT_DAILY_GOAL } from '../lib/xp'
import { confirmDialog } from '../lib/dialog'

function DailyGoal() {
  const stats = useStats()
  const online = useOnline()
  const { approved } = useSession()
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
            disabled={saving || !stats || !online || !approved}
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

function NotesSettings() {
  const { approved } = useSession()
  const conn = useNotesConnection()
  return (
    <section aria-labelledby="notes-h" className="mb-12">
      <h2 id="notes-h" className="font-semibold">
        Notes
      </h2>
      <p className="mt-1 max-w-xl text-sm text-graphite">Your notes are saved to a repo in your own GitHub account, never on PrepBench. Without one, they stay in this browser.</p>
      <div className="mt-3 text-sm">
        {!approved ? (
          <p className="text-graphite">Available once an admin approves your account.</p>
        ) : conn?.repo ? (
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Saving to{' '}
              <a href={`https://github.com/${conn.owner}/${conn.repo}`} target="_blank" rel="noreferrer" className="font-mono text-accent">
                {conn.owner}/{conn.repo}
              </a>
            </span>
            {conn.problem && <span className="text-fail">{conn.problem}</span>}
            <ConnectLink mode="authorize" className="text-graphite underline underline-offset-2 hover:text-ink">
              Reconnect
            </ConnectLink>
            <button
              type="button"
              onClick={() => void confirmDialog({ title: 'Stop saving notes to GitHub on this device?', body: 'Your notes stay in the repo.', confirmLabel: 'Disconnect' }).then((ok) => ok && disconnectNotes())}
              className="text-graphite underline underline-offset-2 hover:text-ink"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <p>
            <a href={NEW_REPO_URL} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
              Create a notes repo
            </a>
            , then{' '}
            <ConnectLink mode="install" className="text-accent underline underline-offset-2">
              give PrepBench access to it
            </ConnectLink>
            . Already set up?{' '}
            <ConnectLink mode="authorize" className="text-accent underline underline-offset-2">
              Reconnect
            </ConnectLink>
            .
          </p>
        )}
      </div>
    </section>
  )
}

const ROLE_LABEL = { superadmin: 'Super admin', admin: 'Admin', user: 'Member' } as const

export default function Account() {
  const { user, approved } = useSession()
  const online = useOnline()
  const stats = useStats()
  const badges = useBadges(stats)

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="flex items-center gap-4 pt-10 pb-8">
        {user?.avatarUrl && <img src={user.avatarUrl} alt="" className="size-14 rounded-full border border-rule" />}
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Account</h1>
          {user && (
            <p className="mt-1 text-graphite">
              {user.name} ·{' '}
              <a href={`https://github.com/${user.login}`} target="_blank" rel="noreferrer" className="hover:text-accent">
                @{user.login}
              </a>{' '}
              · {ROLE_LABEL[user.role]}
            </p>
          )}
        </div>
      </header>

      {user && !approved && (
        <div className="mb-8 rounded-md border border-mark bg-mark/15 px-4 py-3 text-sm" role="status">
          <p className="font-semibold">Waiting for approval</p>
          <p className="mt-1 text-graphite">
            Everything works, but your progress, XP and notes stay in this browser until an admin approves your account. Once approved, it's all uploaded the next time you open PrepBench.
          </p>
        </div>
      )}
      {!online && (
        <p className="mb-8 rounded-md border border-dashed border-rule bg-sunken px-4 py-3 text-sm text-graphite" role="status">
          You're offline. The daily goal can't be changed until you reconnect; level and badges show the last numbers fetched. Export and import still work.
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

      <section aria-labelledby="appearance-h" className="mb-12">
        <h2 id="appearance-h" className="mb-3 font-semibold">
          Appearance
        </h2>
        <p className="mb-4 max-w-xl text-sm text-graphite">Saved on this device. Also in the palette button at the top of every page.</p>
        <div className="max-w-2xl">
          <AppearancePanel />
        </div>
      </section>

      <NotesSettings />

      <OfflineSettings />

      <div className="max-w-md">
        <Backup />
        <p className="mt-4 text-sm text-graphite">
          {approved
            ? 'Progress is saved to your account as you work, and cached in this browser so pages stay fast. Export is only needed for a copy of your own.'
            : 'Until your account is approved, progress lives only in this browser. Export a copy if you want one.'}
        </p>
      </div>
    </div>
  )
}
