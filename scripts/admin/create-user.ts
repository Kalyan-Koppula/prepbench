// Creates a user directly in D1. Used to bootstrap the first admin.
//   bun scripts/admin/create-user.ts --email you@example.com --name "You" --password '...' --role admin [--remote]
import { spawnSync } from 'node:child_process'
import { hashPassword, validatePassword } from '../../src/server/password.ts'

const args = new Map<string, string>()
const argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) args.set(argv[i].slice(2), argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? 'true' : argv[++i])
}
const email = args.get('email')
const name = args.get('name') ?? email?.split('@')[0]
const password = args.get('password')
const role = args.get('role') === 'admin' ? 'admin' : 'user'
const remote = args.get('remote') === 'true'

if (!email || !password) {
  console.error('usage: bun scripts/admin/create-user.ts --email <email> --password <password> [--name <name>] [--role admin|user] [--remote]')
  process.exit(1)
}
const problem = validatePassword(password)
if (problem) {
  console.error(problem)
  process.exit(1)
}

const hash = await hashPassword(password)
const esc = (s: string) => s.replace(/'/g, "''")
const sql = `INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES ('${crypto.randomUUID()}', '${esc(email)}', '${esc(name!)}', '${hash}', '${role}', ${Date.now()});`
const result = spawnSync('npx', ['wrangler', 'd1', 'execute', 'prepbench', remote ? '--remote' : '--local', '--command', sql], { stdio: 'inherit' })
process.exit(result.status ?? 1)
