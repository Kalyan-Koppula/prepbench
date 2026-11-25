import { Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, cx } from '../components/ui'
import { formatFullDate } from '../lib/dates'
import { useSession } from '../lib/session'
import type { SessionUser, Status } from '../server/auth'
import { deleteUser, setUserRole, setUserStatus, type AdminUser } from '../server/fns'
import { confirmDialog } from '../lib/dialog'

const TABS: { status: Status; label: string; empty: string }[] = [
  { status: 'pending', label: 'Waiting', empty: 'Nobody is waiting for approval.' },
  { status: 'active', label: 'Approved', empty: 'No approved accounts yet.' },
  { status: 'blocked', label: 'Blocked', empty: 'Nobody is blocked.' },
]

const ROLE_LABEL = { superadmin: 'super admin', admin: 'admin', user: '' } as const

const when = (t: number | null) => (t ? formatFullDate(t) : 'never')

// Mirrors the server rules in src/server/fns.ts so buttons only show when they'd work.
function canManage(me: SessionUser | null, u: AdminUser) {
  if (!me || u.id === me.id || u.role === 'superadmin') return false
  return u.role === 'user' || me.role === 'superadmin'
}

function UserRow({ u, me, onChanged }: { u: AdminUser; me: SessionUser | null; onChanged: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const manage = canManage(me, u)
  const isSuper = me?.role === 'superadmin'

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true)
    setError('')
    try {
      const r = await fn()
      if (!r.ok) setError(r.error ?? 'Something went wrong.')
      else onChanged()
    } catch {
      setError("Couldn't reach the server.")
    } finally {
      setBusy(false)
    }
  }
  const status = (s: Status) => run(() => setUserStatus({ data: { id: u.id, status: s } }))
  const remove = async () => {
    if (await confirmDialog({ title: `Delete @${u.login} and all their progress?`, body: 'They can sign in again later as a new, pending account.', confirmLabel: 'Delete user', danger: true })) run(() => deleteUser({ data: { id: u.id } }))
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="size-9 rounded-full border border-rule" loading="lazy" /> : <span className="size-9 rounded-full bg-sunken" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{u.name}</span>
          {ROLE_LABEL[u.role] && <span className="rounded border border-rule px-1.5 text-xs leading-5 text-graphite">{ROLE_LABEL[u.role]}</span>}
          {u.id === me?.id && <span className="text-xs text-faint">(you)</span>}
        </div>
        <div className="truncate text-sm text-graphite">
          <a href={`https://github.com/${u.login}`} target="_blank" rel="noreferrer" className="hover:text-accent">
            @{u.login}
          </a>
          {' · '}
          {u.status === 'active' ? (
            <>
              <span className="tabular-nums">{u.solved}</span> solved · last sign-in {when(u.lastLoginAt)}
              {u.approvedBy && ` · approved by @${u.approvedBy}`}
            </>
          ) : (
            <>signed up {when(u.createdAt)}</>
          )}
        </div>
        {error && (
          <p className="mt-1 text-sm text-fail" role="alert">
            {error}
          </p>
        )}
      </div>
      {manage && (
        <div className="flex flex-wrap gap-1.5">
          {u.status === 'pending' && (
            <Button size="sm" variant="primary" disabled={busy} onClick={() => status('active')}>
              Approve
            </Button>
          )}
          {u.status === 'blocked' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => status('active')}>
              Unblock
            </Button>
          )}
          {isSuper && u.status === 'active' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => setUserRole({ data: { id: u.id, role: u.role === 'admin' ? 'user' : 'admin' } }))}>
              {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
            </Button>
          )}
          {u.status !== 'blocked' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => status('blocked')}>
              Block
            </Button>
          )}
          <Button size="sm" variant="ghost" disabled={busy} onClick={remove} className="text-fail">
            Delete
          </Button>
        </div>
      )}
    </li>
  )
}

export default function Admin({ users }: { users: AdminUser[] }) {
  const router = useRouter()
  const { user: me } = useSession()
  const counts = Object.fromEntries(TABS.map((t) => [t.status, users.filter((u) => u.status === t.status).length])) as Record<Status, number>
  const [tab, setTab] = useState<Status>(counts.pending ? 'pending' : 'active')
  const shown = users.filter((u) => u.status === tab)
  const current = TABS.find((t) => t.status === tab)!

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight">Users</h1>
          <Link to="/admin/content" search={{ item: undefined }} className="rounded-md border border-rule bg-raised px-3 py-1.5 text-sm font-medium hover:border-rule-strong">
            Edit content →
          </Link>
        </div>
        <p className="mt-1 text-graphite">
          Anyone can sign in with GitHub. Approved accounts save progress to the server; waiting ones keep it in their browser.
          {me?.role === 'superadmin' ? ' As super admin you also choose who is an admin.' : ' Only the super admin can change who is an admin.'}
        </p>
      </header>
      <div className="flex gap-1 border-b border-rule" role="tablist" aria-label="Accounts by status">
        {TABS.map((t) => (
          <button
            key={t.status}
            type="button"
            role="tab"
            aria-selected={tab === t.status}
            onClick={() => setTab(t.status)}
            className={cx('-mb-px border-b-2 px-3 py-2 text-sm', tab === t.status ? 'border-accent font-semibold text-ink' : 'border-transparent text-graphite hover:text-ink')}
          >
            {t.label}
            <span className={cx('ml-1.5 rounded-sm px-1 text-[11px] tabular-nums', t.status === 'pending' && counts.pending ? 'bg-mark text-mark-ink' : 'bg-sunken')}>{counts[t.status]}</span>
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="divide-y divide-rule border-b border-rule" role="tabpanel">
          {shown.map((u) => (
            <UserRow key={u.id} u={u} me={me} onChanged={() => router.invalidate()} />
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-graphite" role="tabpanel">
          {current.empty}
        </p>
      )}
    </div>
  )
}
