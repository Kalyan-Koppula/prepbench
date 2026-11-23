# PrepBench

Personal interview-prep workbench for DSA and frontend rounds. A TanStack Start app on Cloudflare Workers: content pages are rendered to static HTML at build time, a Worker handles sign-in and progress, and D1 stores users and progress.

- **Problems**: about 220 DSA problems in 20 patterns, covering NeetCode 150 plus Striver's sheet. A LeetCode-style workspace with JS or TS, sample and custom test cases, hidden tests on submit, hints, notes and an editorial that unlocks once you solve.
- **Review queue**: after an accepted submission you rate how it went, and the problem returns after 1, 3, 7, 16, 35 or 90 days.
- **Mock**: timed interviews with problems picked for you and no hints or pattern labels.
- **Frontend**: machine-coding questions (React through Sandpack, plain JS through an iframe) and the primitives refresher.
- **Read**: cheat-sheet articles covering JS, the browser, CSS, React 19, performance and accessibility, plus frontend system design. An "AI for engineers" section covers LLM foundations, tool calling, MCP and UTCP, agents, RAG, production concerns and the AI questions now asked in interviews.
- **Java**: a four-week track (language, OOP, collections, concurrency, tooling, Spring core, Spring Boot REST, JPA and security) with 44 articles, flashcard decks with spaced review, and 34 JUnit-graded exercises plus a Spring Boot capstone in `java/`.
- **Offline and desktop app**: installs as a PWA from Chrome or Edge and works without a network: problems, articles, decks and the JS/TS runners. React sandboxes, sync and account changes wait for a connection. See [docs/offline-pwa-plan.md](docs/offline-pwa-plan.md).
- **Content editor** (admins, `/admin/content`): WYSIWYG Markdown (TipTap) with code and tests in Monaco. Publishing opens a pull request on prepbench-content that merges itself when CI passes, then the site redeploys.
- **Notes** (`/notes`): Obsidian-style. Free-form notes in folders plus a note on every problem, `[[links]]` between notes and problems with backlinks. Edits stay in the browser until you press Save (⌘S), which writes to the user's own GitHub repo through the PrepBench Notes GitHub App. PrepBench never stores notes. The repo works as an Obsidian vault (`notes/…` for free notes, `<kind>/<slug>.md` for item notes).
- **Accounts**: sign in with GitHub (no passwords). Anyone can sign in; new accounts wait for approval and can use everything, but nothing is stored on the server for them until an admin approves them at `/admin`. The super admin (`SUPER_ADMIN_GITHUB_ID`) is the only one who makes or removes admins. Approved accounts sync progress to D1 as they work.

## Develop

```bash
git clone --recurse-submodules https://github.com/Kalyan-Koppula/prepbench.git
bun run content:pull                                # pull the latest content (published edits merge on GitHub)
bun install
bun run db:migrate                                  # create the local D1 schema
# .env: GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET from a dev OAuth App
# (callback http://localhost:5173/auth/github/callback)
bun run dev                                         # http://localhost:5173, local D1
bun run content:check                               # validate content, run every reference solution
bun run build && bun run preview                    # production build, prerender, serve through the Worker
```

Content is compiled on start and on every edit in `content/`.

## Deploy

```bash
npx wrangler login                                  # once
bun run db:migrate:remote                           # apply migrations to the production database
npx wrangler secret put GITHUB_CLIENT_ID                # prod OAuth App (callback <site>/auth/github/callback)
npx wrangler secret put GITHUB_CLIENT_SECRET
bun run deploy                                      # content check, build, typecheck, wrangler deploy
```

The D1 database id lives in `wrangler.jsonc`. `wrangler d1 create prepbench` creates a new one if you move accounts.

## How it works

- `content/`: a submodule of the public [prepbench-content](https://github.com/Kalyan-Koppula/prepbench-content) repo (markdown, JSON and TS sources; format in [docs/content-guide.md](docs/content-guide.md)). Its CI runs the content checks, and every merge to its `main` triggers this repo's deploy.
- `.github/workflows/deploy.yml`: on push here or a `content-updated` dispatch, builds with the latest content, applies D1 migrations and deploys. Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets.
- `scripts/content/pipeline.ts`: build-time compiler. It validates content, runs `solution.ts` (and `brute.ts` when present) to compute and cross-check expected outputs, renders markdown with Shiki, and writes `src/generated/*.json`, which route loaders read.
- `src/routes/`: TanStack Start file routes. Problem, pattern, article and list pages are prerendered at build time (304 pages). `/admin`, `/account` and `/mock/session` render on demand.
- `src/server.ts`: the Worker entry. It runs before pages but not before hashed assets, icons or the service worker (`run_worker_first` patterns), handles `/auth/github`, redirects anyone without a session to `/login`, then serves the prerendered page or hands off to TanStack Start. The build-time prerenderer gets through with a one-off token that only the local build Worker has.
- `src/server/github.ts`: GitHub OAuth (state + PKCE, no scopes). The GitHub token is used once to read the profile and then revoked. Sessions are random tokens stored hashed with a 30-day HttpOnly cookie; a readable `pb_me` cookie tells the page who is signed in, so it never has to ask.
- `src/server/githubApp.ts`, `src/server/content.ts`: the PrepBench Content GitHub App (JWT → installation token) and the editor's list/read/publish/status functions. `src/editor/`: the shared TipTap editor, node views, browser checks and new-item templates.
- `src/server/notesAuth.ts`, `src/lib/notesRepo.ts`: connecting a user's notes repo (the only Worker calls: connect and token refresh) and reading/writing notes from the browser via api.github.com.
- `scripts/setup/github-apps.ts`: one-time setup that creates both GitHub Apps via the manifest flow and stores their keys in the Worker, the content repo's Actions and `.env`.
- `src/server/fns.ts`: server functions for progress sync and user management, behind `signedIn`, `authed` (approved accounts only) or `adminOnly`.
- `src/lib/sync.ts`: the browser stores (`localStorage`) register with the sync layer; each write queues a row that is pushed to D1 in batches, and sign-in pulls the server copy. Signing out clears the local cache.
- `scripts/pwa/`: the service worker template and `build-sw.ts`, which writes `dist/client/sw.js` with the precache list after `vite build`. `src/lib/network.ts`, `src/lib/pwa.ts` and `src/lib/offline.ts` hold the client side.
- `src/dsa/harness.ts` and `src/dsa/runner.worker.ts`: the shared DSA runtime and the per-run Web Worker with a 4-second limit per case.
