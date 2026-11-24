// Server side of loading a locked item's full version (see fetchFull in
// src/lib/content.ts). Only ever imported dynamically from the server branch,
// so neither `cloudflare:workers` nor this file reaches the browser.
import { getRequest, getRequestHeader } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { ACCESS_HEADER } from './auth'

export async function readGated(path: string): Promise<unknown> {
  if (getRequestHeader(ACCESS_HEADER) !== 'full') return null
  const url = new URL(path, getRequest().url)
  // Dev has no asset store; the Vite dev server serves /_c/ itself.
  const res = import.meta.env.DEV ? await fetch(url) : await env.ASSETS.fetch(url)
  return res.ok ? res.json() : null
}
