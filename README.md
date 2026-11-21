# PrepBench

Personal interview-prep workbench for DSA and frontend rounds. A TanStack Start app on Cloudflare Workers: content pages are rendered to static HTML at build time, a Worker handles sign-in and progress, and D1 stores users and progress.

- **Problems**: about 220 DSA problems in 20 patterns, covering NeetCode 150 plus Striver's sheet. A LeetCode-style workspace with JS or TS, sample and custom test cases, hidden tests on submit, hints, notes and an editorial that unlocks once you solve.
- **Review queue**: after an accepted submission you rate how it went, and the problem returns after 1, 3, 7, 16, 35 or 90 days.
- **Mock**: timed interviews with problems picked for you and no hints or pattern labels.
- **Frontend**: machine-coding questions (React through Sandpack, plain JS through an iframe) and the primitives refresher.
- **Read**: cheat-sheet articles covering JS, the browser, CSS, React 19, performance and accessibility, plus frontend system design. An "AI for engineers" section covers LLM foundations, tool calling, MCP and UTCP, agents, RAG, production concerns and the AI questions now asked in interviews.
- **Java**: a four-week track (language, OOP, collections, concurrency, tooling, Spring core, Spring Boot REST, JPA and security) with 44 articles, flashcard decks with spaced review, and 34 JUnit-graded exercises plus a Spring Boot capstone in `java/`.
- **Offline and desktop app**: installs as a PWA from Chrome or Edge and works without a network: problems, articles, decks and the JS/TS runners. React sandboxes, sync and account changes wait for a connection. See [docs/offline-pwa-plan.md](docs/offline-pwa-plan.md).
- **Accounts**: email and password sign-in. Admins create users at `/admin`; everyone changes their own password at `/account`. Progress syncs to D1 as you work and is cached in the browser.

## Develop

```bash
bun install
bun run db:migrate                                  # create the local D1 schema
bun scripts/admin/create-user.ts --email you@example.com --password '...' --role admin
bun run dev                                         # http://localhost:5173, local D1
bun run content:check                               # validate content, run every reference solution
bun run build && bun run preview                    # production build, prerender, serve through the Worker
```

Content is compiled on start and on every edit in `content/`.

## Deploy

```bash
npx wrangler login                                  # once
bun run db:migrate:remote                           # apply migrations to the production database
bun scripts/admin/create-user.ts --email you@example.com --password '...' --role admin --remote
bun run deploy                                      # content check, build, typecheck, wrangler deploy
```

The D1 database id lives in `wrangler.jsonc`. `wrangler d1 create prepbench` creates a new one if you move accounts.

## How it works

- `content/`: markdown, JSON and TS sources. See [docs/content-guide.md](docs/content-guide.md) for the authoring format.
- `scripts/content/pipeline.ts`: build-time compiler. It validates content, runs `solution.ts` (and `brute.ts` when present) to compute and cross-check expected outputs, renders markdown with Shiki, and writes `src/generated/*.json`, which route loaders read.
- `src/routes/`: TanStack Start file routes. Problem, pattern, article and list pages are prerendered at build time (304 pages). `/admin`, `/account` and `/mock/session` render on demand.
- `src/server.ts`: the Worker entry. It runs before static assets (`run_worker_first`), redirects anyone without a session to `/login`, then serves the prerendered page or hands off to TanStack Start. The build-time prerenderer gets through with a one-off token that only the local build Worker has.
- `src/server/fns.ts`: server functions for sign-in, progress sync and user management. Every data function runs behind the `authed` or `adminOnly` middleware. Passwords are PBKDF2-SHA256; sessions are random tokens stored hashed with a 30-day HttpOnly cookie.
- `src/lib/sync.ts`: the browser stores (`localStorage`) register with the sync layer; each write queues a row that is pushed to D1 in batches, and sign-in pulls the server copy. Signing out clears the local cache.
- `scripts/pwa/`: the service worker template and `build-sw.ts`, which writes `dist/client/sw.js` with the precache list after `vite build`. `src/lib/network.ts`, `src/lib/pwa.ts` and `src/lib/offline.ts` hold the client side.
- `src/dsa/harness.ts` and `src/dsa/runner.worker.ts`: the shared DSA runtime and the per-run Web Worker with a 4-second limit per case.
