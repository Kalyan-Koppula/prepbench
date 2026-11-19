import { useRouter } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, cx } from '../components/ui'
import { formatFullDate } from '../lib/dates'
import { useSession } from '../lib/session'
import type { Role } from '../server/auth'
import { createUser, deleteUser, updateUser, type AdminUser } from '../server/fns'

const field = 'h-9 w-full rounded-md border border-rule bg-raised px-3 text-sm outline-none focus:border-accent user-invalid:border-fail'

function when(t: number | null) {
  return t ? formatFullDate(t) : 'Never'
}

function CreateUserForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('user')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await createUser({ data: { email, name, password, role } })
      if (!r.ok) {
        setError(r.error ?? 'Something went wrong.')
        return
      }
      setEmail('')
      setName('')
      setPassword('')
      setRole('user')
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-rule bg-raised p-4">
      <h2 className="font-semibold">Add a user</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-graphite">Name</span>
          <input name="new-user-name" autoComplete="off" required value={name} onChange={(e) => setName(e.target.value)} className={cx(field, 'mt-1')} />
        </label>
        <label className="block text-sm">
          <span className="text-graphite">Email</span>
          <input type="email" name="new-user-email" autoComplete="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} className={cx(field, 'mt-1')} />
        </label>
        <label className="block text-sm">
          <span className="text-graphite">Password (10+ characters)</span>
          <input type="text" name="new-user-password" autoComplete="off" spellCheck={false} required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className={cx(field, 'mt-1 font-mono')} />
        </label>
        <label className="block text-sm">
          <span className="text-graphite">Role</span>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={cx(field, 'mt-1')}>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>
      {error && (
        <p className="mt-3 text-sm text-fail" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" className="mt-4" disabled={busy}>
        Create user
      </Button>
      <p className="mt-2 text-xs text-faint">Share the password with them directly; it isn't shown again.</p>
    </form>
  )
}

function UserRow({ u, self, onChanged }: { u: AdminUser; self: boolean; onChanged: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true)
    setError('')
    try {
      const r = await fn()
      if (!r.ok) setError(r.error ?? 'Something went wrong.')
      else onChanged()
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = () => {
    const password = prompt(`New password for ${u.email} (10+ characters):`)
    if (password) run(() => updateUser({ data: { id: u.id, password } }))
  }
  const rename = () => {
    const name = prompt('Name:', u.name)
    if (name && name !== u.name) run(() => updateUser({ data: { id: u.id, name } }))
  }
  const remove = () => {
    if (confirm(`Delete ${u.email} and all their progress? This can't be undone.`)) run(() => deleteUser({ data: { id: u.id } }))
  }

  return (
    <li className={cx('py-3', u.disabled && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium">{u.name}</span>
            {u.role === 'admin' && <span className="rounded border border-rule px-1.5 text-xs leading-5 text-graphite">admin</span>}
            {u.disabled && <span className="rounded bg-sunken px-1.5 text-xs leading-5 text-graphite">disabled</span>}
            {self && <span className="text-xs text-faint">(you)</span>}
          </div>
          <div className="truncate text-sm text-graphite">{u.email}</div>
        </div>
        <div className="text-sm text-graphite">
          <span className="tabular-nums">{u.solved}</span> solved · last sign-in {when(u.last_login_at)}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button size="sm" variant="ghost" disabled={busy} onClick={rename}>
          Rename
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={resetPassword}>
          Reset password
        </Button>
        {!self && (
          <>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => updateUser({ data: { id: u.id, role: u.role === 'admin' ? 'user' : 'admin' } }))}>
              {u.role === 'admin' ? 'Make user' : 'Make admin'}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => updateUser({ data: { id: u.id, disabled: !u.disabled } }))}>
              {u.disabled ? 'Enable' : 'Disable'}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={remove} className="text-fail">
              Delete
            </Button>
          </>
        )}
      </div>
      {error && (
        <p className="mt-1 text-sm text-fail" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

export default function Admin({ users }: { users: AdminUser[] }) {
  const router = useRouter()
  const { user: me } = useSession()
  const refresh = () => router.invalidate()

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Users</h1>
        <p className="mt-1 text-graphite">
          {users.length} {users.length === 1 ? 'account' : 'accounts'}. Only admins can see this page.
        </p>
      </header>
      <CreateUserForm onDone={refresh} />
      <ul className="mt-8 divide-y divide-rule border-y border-rule">
        {users.map((u) => (
          <UserRow key={u.id} u={u} self={u.id === me?.id} onChanged={refresh} />
        ))}
      </ul>
    </div>
  )
}
