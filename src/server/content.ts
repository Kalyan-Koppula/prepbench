// Admin content editor backend. Reads the prepbench-content repo and publishes
// edits as a pull request with auto-merge on: the repo's "Check content"
// workflow is required, so the PR merges itself only if every check passes,
// and the merge triggers the app deploy. Nothing here touches D1.
import { createServerFn } from '@tanstack/react-start'
import { adminOnly } from './fns'
import { APP_REPO, CONTENT_REPO, gh, ghGraphql } from './githubApp'

export interface ContentTree {
  head: string
  files: { path: string; sha: string; size: number }[]
}

export interface ContentFile {
  path: string
  sha: string
  content: string
}

// Never editable from the app: CI config and repo plumbing.
const LOCKED = /^(\.github\/|\.gitignore$|README\.md$)/

function checkPath(path: string) {
  if (typeof path !== 'string' || !path || path.length > 300 || path.startsWith('/') || path.split('/').some((p) => p === '' || p === '.' || p === '..') || LOCKED.test(path)) {
    throw new Error(`Not an editable path: ${path}`)
  }
  return path
}

export const listContent = createServerFn({ method: 'GET' })
  .middleware([adminOnly])
  .handler(async (): Promise<ContentTree> => {
    const ref = await gh<{ object: { sha: string } }>(CONTENT_REPO, '/git/ref/heads/main')
    const tree = await gh<{ tree: { path: string; type: string; sha: string; size?: number }[] }>(CONTENT_REPO, `/git/trees/${ref.object.sha}?recursive=1`)
    return {
      head: ref.object.sha,
      files: tree.tree.filter((t) => t.type === 'blob' && !LOCKED.test(t.path)).map((t) => ({ path: t.path, sha: t.sha, size: t.size ?? 0 })),
    }
  })

export const readContent = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { files: { path: string; sha: string }[] }) => {
    if (!Array.isArray(d.files) || d.files.length > 30) throw new Error('Bad request')
    return { files: d.files.map((f) => ({ path: String(f.path), sha: String(f.sha) })) }
  })
  .handler(async ({ data }): Promise<ContentFile[]> => {
    // Blobs by sha: exact versions from the listed tree, and cacheable.
    return Promise.all(
      data.files.map(async (f) => {
        const blob = await gh<{ content: string; encoding: string }>(CONTENT_REPO, `/git/blobs/${f.sha}`)
        const bytes = Uint8Array.from(atob(blob.content.replace(/\n/g, '')), (c) => c.charCodeAt(0))
        return { path: f.path, sha: f.sha, content: new TextDecoder().decode(bytes) }
      }),
    )
  })

export interface PublishResult {
  number: number
  url: string
}

export const publishContent = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { message: string; changes: { path: string; content: string | null; baseSha: string | null }[] }) => {
    const message = String(d.message ?? '').trim().slice(0, 200)
    if (!message) throw new Error('Describe the change.')
    if (!Array.isArray(d.changes) || !d.changes.length || d.changes.length > 50) throw new Error('Nothing to publish.')
    const changes = d.changes.map((c) => {
      const content = c.content === null ? null : String(c.content)
      if (content !== null && content.length > 400_000) throw new Error(`${c.path} is too large.`)
      return { path: checkPath(c.path), content, baseSha: c.baseSha ? String(c.baseSha) : null }
    })
    return { message, changes }
  })
  .handler(async ({ data, context }): Promise<PublishResult> => {
    const { user } = context
    const main = (await gh<{ object: { sha: string } }>(CONTENT_REPO, '/git/ref/heads/main')).object.sha
    const commit = await gh<{ tree: { sha: string } }>(CONTENT_REPO, `/git/commits/${main}`)

    // Refuse to overwrite a file someone else changed since it was opened.
    const current = await gh<{ tree: { path: string; sha: string }[] }>(CONTENT_REPO, `/git/trees/${main}?recursive=1`)
    const shaOf = new Map(current.tree.map((t) => [t.path, t.sha]))
    const stale = data.changes.filter((c) => (shaOf.get(c.path) ?? null) !== c.baseSha).map((c) => c.path)
    if (stale.length) throw new Error(`Changed on GitHub since you opened it: ${stale.join(', ')}. Reload and redo your edit.`)

    const tree = await gh<{ sha: string }>(CONTENT_REPO, '/git/trees', {
      method: 'POST',
      body: {
        base_tree: commit.tree.sha,
        tree: data.changes.map((c) => ({ path: c.path, mode: '100644', type: 'blob', ...(c.content === null ? { sha: null } : { content: c.content }) })),
      },
    })
    const author = { name: user.name || user.login, email: `${user.login}@users.noreply.github.com` }
    const created = await gh<{ sha: string }>(CONTENT_REPO, '/git/commits', {
      method: 'POST',
      body: { message: data.message, tree: tree.sha, parents: [main], author },
    })
    const branch = `editor/${user.login}/${Date.now().toString(36)}`
    await gh(CONTENT_REPO, '/git/refs', { method: 'POST', body: { ref: `refs/heads/${branch}`, sha: created.sha } })
    const pr = await gh<{ number: number; html_url: string; node_id: string }>(CONTENT_REPO, '/pulls', {
      method: 'POST',
      body: {
        title: data.message,
        head: branch,
        base: 'main',
        body: `Edited in the PrepBench content editor by @${user.login}.\n\n${data.changes.map((c) => `- ${c.content === null ? 'delete' : c.baseSha ? 'edit' : 'add'} \`${c.path}\``).join('\n')}\n\nMerges itself once **Check content** passes; the site redeploys after the merge.`,
      },
    })
    await ghGraphql(CONTENT_REPO, 'mutation($id: ID!) { enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH }) { clientMutationId } }', { id: pr.node_id })
    return { number: pr.number, url: pr.html_url }
  })

export type PublishState = 'checking' | 'failed' | 'merged' | 'closed' | 'deploying' | 'live' | 'deploy-failed'

export interface PublishStatus {
  state: PublishState
  checksUrl: string | null
  deployUrl: string | null
}

export const publishStatus = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator((d: { number: number }) => ({ number: Number(d.number) }))
  .handler(async ({ data }): Promise<PublishStatus> => {
    const pr = await gh<{ state: string; merged: boolean; merged_at: string | null; head: { sha: string } }>(CONTENT_REPO, `/pulls/${data.number}`)
    const runs = await gh<{ check_runs: { name: string; status: string; conclusion: string | null; html_url: string }[] }>(CONTENT_REPO, `/commits/${pr.head.sha}/check-runs`)
    const check = runs.check_runs.find((r) => r.name === 'check')
    const checksUrl = check?.html_url ?? null
    if (!pr.merged) {
      if (pr.state === 'closed') return { state: 'closed', checksUrl, deployUrl: null }
      const failed = check?.status === 'completed' && check.conclusion !== 'success'
      return { state: failed ? 'failed' : 'checking', checksUrl, deployUrl: null }
    }
    // Merged: follow the app repo's deploy that the merge triggered.
    const deploys = await gh<{ workflow_runs: { status: string; conclusion: string | null; html_url: string; created_at: string }[] }>(
      APP_REPO,
      '/actions/workflows/deploy.yml/runs?event=repository_dispatch&per_page=5',
    )
    const run = deploys.workflow_runs.find((r) => Date.parse(r.created_at) >= Date.parse(pr.merged_at ?? '') - 60_000)
    if (!run) return { state: 'merged', checksUrl, deployUrl: null }
    if (run.status !== 'completed') return { state: 'deploying', checksUrl, deployUrl: run.html_url }
    return { state: run.conclusion === 'success' ? 'live' : 'deploy-failed', checksUrl, deployUrl: run.html_url }
  })
