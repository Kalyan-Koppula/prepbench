// One request for everything the browser has waiting to go up: progress rows
// and activity events (src/lib/outbox.ts). Replaces separate pushProgress,
// logEvents and getStats calls with one Worker request and two D1 round trips:
// the event lookups, then one batch with every write followed by the stats
// reads, so the stats already include this request's events.
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'
import { authed, cleanRows, progressStatements, type ProgressRow } from './fns'
import { buildStats, cleanEvents, cleanStatsQuery, eventStatements, statsStatements, type Awarded, type ClientEvent, type Stats, type StatsQuery } from './gamification'

export interface OutboxResult {
  awarded: Awarded[]
  // Present when the request asked for it (it does whenever it carries events).
  stats: Stats | null
}

export const sendOutbox = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { rows?: ProgressRow[]; events?: ClientEvent[]; stats?: StatsQuery }) => ({
    rows: cleanRows(d?.rows ?? []),
    events: cleanEvents(d?.events ?? []),
    stats: d?.stats ? cleanStatsQuery(d.stats) : null,
  }))
  .handler(async ({ data, context }): Promise<OutboxResult> => {
    const userId = context.user.id
    const { statements, awarded } = await eventStatements(env.DB, userId, data.events)
    const writes = [...progressStatements(env.DB, userId, data.rows), ...statements]
    const reads = data.stats ? statsStatements(env.DB, userId, data.stats) : []
    if (!writes.length && !reads.length) return { awarded, stats: null }
    const results = await env.DB.batch<Record<string, unknown>>([...writes, ...reads])
    return { awarded, stats: data.stats ? buildStats(results.slice(writes.length), data.stats) : null }
  })
