// PrepBench service worker. scripts/pwa/build-sw.ts fills in the manifest and
// writes the result to dist/client/sw.js after `vite build`.
//
// - Nothing is downloaded up front. Assets and pages the app loads anyway are
//   kept as they're fetched, so what you've opened tends to work offline.
// - Offline use is opt-in (SAVE_OFFLINE, from Account or after installing the
//   app): it saves every built asset (JS, CSS, fonts, workers, Monaco), the
//   hub pages and, for approved accounts, every locked item's full version.
//   The choice is remembered in the settings cache; while it's on, installing
//   a new version saves that version's assets too (reusing unchanged ones),
//   and TOP_UP_OFFLINE on each app start fetches anything still missing.
// - Pages: network first; the copy is cached for offline. Offline and not
//   cached, the request boots the home page and the client router opens the
//   intended path (content loaders run in the browser, so that works).
// - Locked items' full versions (/_c/, approved accounts only): cache first in
//   a cache that outlives versions (names are content-hashed); entries the new
//   build no longer lists are pruned.
// - Server functions (/_serverFn/) and everything else go to the network.
/* eslint-disable no-restricted-globals */
const MANIFEST = self.__PB_MANIFEST__
const VERSION = MANIFEST.version
const PRECACHE = `prepbench-precache-${VERSION}`
const PAGES = `prepbench-pages-${VERSION}`
const RUNTIME = `prepbench-runtime-${VERSION}`
const FULL = 'prepbench-full'
const SETTINGS = 'prepbench-settings'
const OWN = [PRECACHE, PAGES, RUNTIME, FULL, SETTINGS]
// Present in SETTINGS while the user wants PrepBench saved for offline use.
const OPT_IN = '/__pb/offline'
// Pages that render per user or need the server on every load.
const NO_CACHE_PAGES = ['/login', '/account', '/admin']
const REDIRECT_KEY = 'prepbench-offline-path'
const NETWORK_TIMEOUT = 4000

async function pool(items, size, fn) {
  let i = 0
  const run = async () => {
    while (i < items.length) await fn(items[i++])
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, run))
}

function cacheable(res) {
  return res && res.ok && res.type === 'basic' && !res.redirected
}

// caches.match with cacheName doesn't create the cache, so checking costs
// nothing for someone who never opts in.
async function optedIn() {
  return !!(await caches.match(OPT_IN, { cacheName: SETTINGS }))
}

async function broadcast(message) {
  for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage(message)
}

// --- Saving for offline use -------------------------------------------------

let progress = { done: 0, total: 0 }
let lastReport = 0
function report(force) {
  const now = Date.now()
  if (!force && now - lastReport < 250) return
  lastReport = now
  void broadcast({ type: 'OFFLINE_PROGRESS', ...progress })
}

// Bumped by REMOVE_OFFLINE so a save in flight stops early.
let generation = 0

// Saves what's missing: hashed assets are reused from any cache (an older
// version's or the runtime one) before the network; public files and hub
// pages are fetched unless this version already has them. With `full`, also
// every locked item, stopping at the first refusal (signed out or not
// approved). Returns how many assets and other files couldn't be saved.
async function save(full, quiet) {
  const gen = generation
  const cache = await caches.open(PRECACHE)
  const fullCache = await caches.open(FULL)
  const assets = []
  for (const url of MANIFEST.assets) if (!(await cache.match(url, { ignoreVary: true }))) assets.push(url)
  const other = []
  for (const url of [...MANIFEST.files, ...MANIFEST.pages]) if (!(await cache.match(url, { ignoreVary: true }))) other.push(url)
  const have = new Set((await fullCache.keys()).map((r) => new URL(r.url).pathname))
  const locked = full ? MANIFEST.full.filter((u) => !have.has(u)) : []

  progress = { done: 0, total: assets.length + other.length + locked.length }
  if (!quiet) report(true)
  const step = () => {
    progress.done++
    if (!quiet) report(false)
  }
  let assetsFailed = 0
  let otherFailed = 0

  await pool(assets, 8, async (url) => {
    if (gen !== generation) return
    try {
      const hit = await caches.match(url, { ignoreVary: true })
      if (hit) await cache.put(url, hit)
      else {
        const res = await fetch(url, { cache: 'no-cache' })
        if (!cacheable(res)) throw new Error(url)
        await cache.put(url, res)
      }
    } catch {
      assetsFailed++
    }
    step()
  })
  // Pages need a session; a redirect to /login means signed out, so skip it.
  await pool(other, 6, async (url) => {
    if (gen !== generation) return
    try {
      const res = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
      if (cacheable(res)) await cache.put(url, res)
    } catch {
      otherFailed++
    }
    step()
  })
  let refused = false
  await pool(locked, 4, async (url) => {
    if (gen === generation && !refused) {
      try {
        const res = await fetch(url, { credentials: 'same-origin' })
        if (res.status === 401 || res.status === 403) refused = true
        else if (cacheable(res)) await fullCache.put(url, res)
        else otherFailed++
      } catch {
        otherFailed++
      }
    }
    step()
  })
  if (!quiet) report(true)
  return { assetsFailed, failed: assetsFailed + otherFailed }
}

// One save at a time. A request that asks for more (locked items, or a
// visible one) than the running save waits for it, then runs.
let running = null
function saveOffline(full, quiet) {
  const prev = running
  if (prev && (prev.full || !full) && (!prev.quiet || quiet)) return prev.promise
  const promise = (async () => {
    if (prev) await prev.promise.catch(() => {})
    const result = await save(full, quiet)
    if (!quiet) await broadcast({ type: 'OFFLINE_DONE', failed: result.failed })
    return result
  })().finally(() => {
    if (running?.promise === promise) running = null
  })
  running = { full, quiet, promise }
  return promise
}

async function removeOffline() {
  generation++
  await (await caches.open(SETTINGS)).delete(OPT_IN)
  await running?.promise.catch(() => {})
  for (const key of await caches.keys()) if (key.startsWith('prepbench-precache-') || key === FULL) await caches.delete(key)
  await broadcast({ type: 'OFFLINE_STATE' })
}

async function status() {
  const enabled = await optedIn()
  // Assets plus the home page are what the app needs to run; other pages boot
  // from "/" when missing.
  const needed = [...MANIFEST.assets, '/']
  let missing = needed.length
  if (await caches.has(PRECACHE)) {
    const precache = await caches.open(PRECACHE)
    missing = 0
    for (const url of needed) if (!(await precache.match(url, { ignoreVary: true }))) missing++
  }
  const fullCount = (await caches.has(FULL)) ? (await (await caches.open(FULL)).keys()).length : 0
  return {
    enabled,
    saving: !!running && !running.quiet,
    ...progress,
    missing,
    fullMissing: Math.max(0, MANIFEST.full.length - fullCount),
    bytes: MANIFEST.bytes,
  }
}

// --- Lifecycle ----------------------------------------------------------------

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // Opted in: have this version's assets before it takes over, so an
      // update never leaves the app half-saved. Otherwise download nothing.
      if (!(await optedIn())) return
      const { assetsFailed } = await save(false, true)
      if (assetsFailed) throw new Error('precache failed')
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('prepbench-') && !OWN.includes(key)) await caches.delete(key)
      }
      if (await caches.has(FULL)) {
        const full = await caches.open(FULL)
        const keep = new Set(MANIFEST.full)
        for (const req of await full.keys()) if (!keep.has(new URL(req.url).pathname)) await full.delete(req)
      }
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data || {}
  if (data.type === 'SKIP_WAITING') self.skipWaiting()
  if (data.type === 'CLEAR_PAGES') event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(FULL)]))
  if (data.type === 'SAVE_OFFLINE')
    event.waitUntil(
      (async () => {
        await (await caches.open(SETTINGS)).put(OPT_IN, new Response('1'))
        await saveOffline(!!data.full, false)
      })(),
    )
  if (data.type === 'TOP_UP_OFFLINE')
    event.waitUntil(
      (async () => {
        if (await optedIn()) await saveOffline(!!data.full, true)
      })(),
    )
  if (data.type === 'REMOVE_OFFLINE') event.waitUntil(removeOffline())
  if (data.type === 'OFFLINE_STATUS') event.waitUntil(status().then((s) => event.ports[0]?.postMessage(s)))
})

// --- Fetch ----------------------------------------------------------------------

const pageKey = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/')

function bootHtml(target) {
  return `<!doctype html><meta charset="utf-8"><title>PrepBench</title><script>try{sessionStorage.setItem(${JSON.stringify(REDIRECT_KEY)},${JSON.stringify(target)})}catch(e){}location.replace('/')</script>`
}

function offlineHtml() {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Offline · PrepBench</title>
<style>body{font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:light-dark(#f7f8fa,#0f1420);color:light-dark(#1b2232,#e6e9f0)}main{max-width:26rem;padding:1.5rem}h1{font-size:1.2rem}button{font:inherit;padding:.4rem .9rem;border-radius:6px;border:1px solid #8a93a5;background:transparent;color:inherit;cursor:pointer}</style>
<main><h1>You're offline</h1><p>This page isn't saved on this device. To use PrepBench without a connection, turn on offline use in Account while you're online.</p><button onclick="location.reload()">Try again</button></main>`
}

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } })

async function networkWithTimeout(promise, hasFallback) {
  if (!hasFallback) return promise
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT))])
}

async function handleNavigate(event) {
  const url = new URL(event.request.url)
  const key = pageKey(url)
  const skipCache = NO_CACHE_PAGES.some((p) => key === p || key.startsWith(p + '/'))
  const cached = skipCache ? undefined : await caches.match(key, { ignoreSearch: true, ignoreVary: true })
  const network = (async () => (await event.preloadResponse) || fetch(event.request))()
  network.catch(() => {})
  try {
    const res = await networkWithTimeout(network, !!cached)
    if (!skipCache && cacheable(res) && (res.headers.get('content-type') || '').includes('text/html')) {
      const copy = res.clone()
      event.waitUntil(caches.open(PAGES).then((c) => c.put(key, copy)))
    }
    return res
  } catch {
    if (cached) return cached
    if (key !== '/' && (await caches.match('/', { ignoreVary: true }))) return html(bootHtml(url.pathname + url.search + url.hash))
    return html(offlineHtml())
  }
}

// Locked items: kept once fetched, whether or not offline use is on (the
// reader asked for them anyway).
async function fullFirst(request) {
  const cache = await caches.open(FULL)
  const hit = await cache.match(request, { ignoreSearch: true })
  if (hit) return hit
  const res = await fetch(request)
  if (cacheable(res)) await cache.put(request, res.clone())
  return res
}

// Assets the page asked for anyway: keeping a copy costs no extra download.
async function cacheFirst(request) {
  const hit = await caches.match(request, { ignoreSearch: true, ignoreVary: true })
  if (hit) return hit
  const res = await fetch(request)
  if (cacheable(res)) {
    const copy = res.clone()
    caches.open(RUNTIME).then((c) => c.put(request, copy))
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/_serverFn/') || url.searchParams.has('probe')) return
  if (request.mode === 'navigate') return event.respondWith(handleNavigate(event))
  if (url.pathname.startsWith('/_c/')) return event.respondWith(fullFirst(request))
  if (url.pathname.startsWith('/assets/') || MANIFEST.files.includes(url.pathname)) return event.respondWith(cacheFirst(request))
})
