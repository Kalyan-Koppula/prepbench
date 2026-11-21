# Offline mode and desktop PWA

Goal: PrepBench installs as a desktop app and keeps working without a network. You can solve problems and read everything offline. Features that need the server are disabled, and toasts and an "Offline" badge say so.

## What works offline

| Area | Offline | Why |
| --- | --- | --- |
| DSA problems: editor, run, submit, hints, editorials | Yes | Content is in JS chunks, tests run in a Web Worker, and Monaco is bundled |
| Frontend JS, output and TypeScript questions | Yes | Same; the TS checker runs in Monaco's bundled TS worker |
| UI questions in vanilla JS, primitives | Yes | Run in a local iframe or with the function runner |
| Articles, pattern sheets, plans, decks, review queue, mock | Yes | Client-side loaders over precached chunks |
| Progress | Saved locally | localStorage as before. The unsent sync queue is now persisted and pushed on reconnect; rows still waiting win over the server copy |
| XP, streaks, stats | Last values | Events queue up locally and are scored when you reconnect |
| React sandboxes (hook questions, React mode of UI questions) | Disabled | Sandpack bundles in CodeSandbox's cloud. The editor still works and code is saved; the preview and the test button show an offline notice |
| Sign in, sign out, password, daily goal | Disabled | Need the Worker and D1 |
| Managing users | Blocked | Leaving `/admin` offline redirects home with a toast |

## How it works

1. **Self-hosted dependencies.** Monaco used to load from jsDelivr. `src/lib/monacoSetup.ts` now bundles it, with editor, TS, HTML and CSS workers, and `src/lib/monaco.tsx` is the drop-in `Editor`. Fonts come from `@fontsource-variable/*` instead of Google Fonts.
2. **Service worker** (`scripts/pwa/sw.template.js`, written to `dist/client/sw.js` by `scripts/pwa/build-sw.ts` after `vite build`):
   - Install precaches every file in `/assets` (about 47 MB uncompressed, mostly Monaco's TS worker), icons, the manifest and the 20 hub pages. Hashed assets are copied from the previous version's cache instead of downloaded again.
   - Pages are fetched from the network first and cached as you visit them. Offline, a page that isn't cached boots `/` and the client router opens the path you asked for (`takeOfflinePath` in `src/lib/pwa.ts`).
   - `/_serverFn/*`, `/login`, `/account` and `/admin` are never cached. Signing out clears the page cache.
   - The version is a hash of every precached byte plus the template. An update shows a "Reload" toast.
3. **Connectivity** (`src/lib/network.ts`): `navigator.onLine` plus "the last server call didn't fail at the network level". On a network that's connected but can't reach the internet, it polls `/favicon.svg?probe` until the Worker answers.
4. **Session** (`src/lib/session.tsx`): the last user is cached, so the app opens offline as you. When the connection returns, `getMe` runs again and sync starts.
5. **UI**: `src/lib/toast.ts` with `<Toaster/>` (XP toasts moved into it), `OfflineBadge` with a "works / needs a connection" panel, `InstallButton` (Chromium's `beforeinstallprompt`), and `requireOnline(what)` for guarded actions.
6. **Worker gate**: `/sw.js`, `/manifest.webmanifest` and `/icons/*` are public, because the browser fetches them without a session. `public/_headers` serves `sw.js` with `no-cache`.

## Shipping the desktop PWA

- `bun run deploy` now runs `bun run build`, which builds `sw.js`.
- Install from Chrome or Edge: the "Install app" button in the header, or the install icon in the address bar. The app opens in its own window with shortcuts (Today, DSA, Review, Read).
- The first visit after deploy downloads the precache in the background. A "Ready to use offline" toast shows when it's done.

## Verified

Headless Chrome against `bun run preview`: sign in, wait for precache (833 entries), go offline, then:

- Home, a cached problem (editor, Run) and an uncached article and TS challenge (boot-from-`/` path) all render.
- The hook question and the React UI question show offline notices.
- The account page shows offline notices with its controls disabled.
- The offline badge and panel, the blocked-action toast and the "Back online" toast all appear.
- No requests leave the origin.

## Later

- Deletes made offline (`queueDelete`) aren't queued yet. They're rare (resetting notes or progress).
- A "Download all pages" option in Account, if full reloads on uncached pages ever feel slow.
- Self-hosted Sandpack bundler, to make React sandboxes work offline (large; only if needed).
- Window Controls Overlay title bar for the desktop window.
