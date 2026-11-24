// PrepBench service worker. scripts/pwa/build-sw.ts fills in the manifest and
// writes the result to dist/client/sw.js after `vite build`.
//
// - Install precaches every built asset (JS, CSS, fonts, workers, Monaco) and
//   the hub pages, so the app runs with no network.
// - Pages: network first; the copy is cached for offline. Offline and not
//   cached, the request boots the home page and the client router opens the
//   intended path (content loaders run in the browser, so that works).
// - Locked items' full versions (/_c/, approved accounts only): cache first in
//   a cache that outlives versions (names are content-hashed); CACHE_FULL
//   fetches all of them, and entries the new build no longer lists are pruned.
// - Server functions (/_serverFn/) and everything else go to the network.
/* eslint-disable no-restricted-globals */
const MANIFEST = self.__PB_MANIFEST__
const VERSION = MANIFEST.version
const PRECACHE = `prepbench-precache-${VERSION}`
const PAGES = `prepbench-pages-${VERSION}`
const RUNTIME = `prepbench-runtime-${VERSION}`
const FULL = 'prepbench-full'
const OWN = [PRECACHE, PAGES, RUNTIME, FULL]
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE)
      const previous = (await caches.keys()).filter((k) => k.startsWith('prepbench-precache-') && k !== PRECACHE)
      const old = await Promise.all(previous.map((k) => caches.open(k)))
      // Hashed assets never change, so reuse them from the last version.
      await pool(MANIFEST.assets, 8, async (url) => {
        for (const c of old) {
          const hit = await c.match(url, { ignoreVary: true })
          if (hit) return cache.put(url, hit)
        }
        const res = await fetch(url, { cache: 'no-cache' })
        if (!cacheable(res)) throw new Error(`precache failed: ${url}`)
        await cache.put(url, res)
      })
      // Unhashed public files and pages: best effort. Pages need a session;
      // a redirect to /login means signed out, so skip rather than cache it.
      await pool([...MANIFEST.files, ...MANIFEST.pages], 6, async (url) => {
        try {
          const res = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
          if (cacheable(res)) await cache.put(url, res)
        } catch {
          // Picked up at runtime instead.
        }
      })
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('prepbench-') && !OWN.includes(key)) await caches.delete(key)
      }
      const full = await caches.open(FULL)
      const keep = new Set(MANIFEST.full)
      for (const req of await full.keys()) if (!keep.has(new URL(req.url).pathname)) await full.delete(req)
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (event.data?.type === 'CLEAR_PAGES') event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(FULL)]))
  if (event.data?.type === 'CACHE_FULL') event.waitUntil(cacheFull())
})

const pageKey = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/')

function bootHtml(target) {
  return `<!doctype html><meta charset="utf-8"><title>PrepBench</title><script>try{sessionStorage.setItem(${JSON.stringify(REDIRECT_KEY)},${JSON.stringify(target)})}catch(e){}location.replace('/')</script>`
}

function offlineHtml() {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Offline · PrepBench</title>
<style>body{font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:light-dark(#f7f8fa,#0f1420);color:light-dark(#1b2232,#e6e9f0)}main{max-width:26rem;padding:1.5rem}h1{font-size:1.2rem}button{font:inherit;padding:.4rem .9rem;border-radius:6px;border:1px solid #8a93a5;background:transparent;color:inherit;cursor:pointer}</style>
<main><h1>You're offline</h1><p>PrepBench hasn't finished saving itself for offline use on this device. Connect once and open the app; after that it works without a network.</p><button onclick="location.reload()">Try again</button></main>`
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

// Every locked item for offline use. Stops at the first refusal (signed out
// or not approved) instead of asking for hundreds of files that will fail.
let cachingFull = null
function cacheFull() {
  cachingFull ??= (async () => {
    const cache = await caches.open(FULL)
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
    const missing = MANIFEST.full.filter((u) => !have.has(u))
    let refused = false
    await pool(missing, 4, async (url) => {
      if (refused) return
      try {
        const res = await fetch(url, { credentials: 'same-origin' })
        if (res.status === 401 || res.status === 403) refused = true
        else if (cacheable(res)) await cache.put(url, res)
      } catch {
        // Offline or flaky: the rest are cached when visited.
      }
    })
  })().finally(() => {
    cachingFull = null
  })
  return cachingFull
}

async function fullFirst(request) {
  const cache = await caches.open(FULL)
  const hit = await cache.match(request, { ignoreSearch: true })
  if (hit) return hit
  const res = await fetch(request)
  if (cacheable(res)) await cache.put(request, res.clone())
  return res
}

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
