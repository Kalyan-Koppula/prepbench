# PrepBench

Personal interview-prep workbench for DSA and frontend rounds. It's a static React SPA deployed on Cloudflare Workers static assets, and everything runs in the browser.

- **Problems**: about 200 DSA problems grouped into 20 patterns, covering NeetCode 150 plus Striver's sheet. You solve them in a LeetCode-style workspace with JS or TS, sample and custom test cases, hidden tests on submit, hints, notes and an editorial that unlocks once you solve.
- **Review queue**: after an accepted submission you rate how it went, and the problem returns after 1, 3, 7, 16, 35 or 90 days.
- **Mock**: timed interviews with problems picked for you and no hints or pattern labels.
- **Frontend**: machine-coding questions (React through Sandpack, plain JS through an iframe) and the primitives refresher.
- **Read**: cheat-sheet articles covering JS, the browser, CSS, React, performance and accessibility, plus frontend system design.

## Develop

```bash
bun install
bun run dev              # content is compiled on start and on every edit in content/
bun run content:check    # validate all content and run every reference solution
bun run build            # fails on any content error
bun run deploy           # build + wrangler deploy
```

## How it works

- `content/`: markdown, JSON and TS sources. See [docs/content-guide.md](docs/content-guide.md) for the authoring format.
- `scripts/content/pipeline.ts`: build-time compiler. It validates content, runs `solution.ts` (and `brute.ts` when present) to compute and cross-check expected outputs, renders markdown with Shiki, and writes `src/generated/*.json`, which is gitignored and lazy-loaded per problem or article.
- `src/dsa/harness.ts`: shared runtime used at build time and in the browser. It handles `ListNode`/`TreeNode` conversion, `PriorityQueue`, comparison modes and starter-code generation.
- `src/dsa/runner.worker.ts`: runs a submission in a fresh Web Worker. The page kills the worker after 4 s per case, so infinite loops can't hang the tab. TypeScript is stripped with Sucrase.
- Progress is stored in `localStorage`. Use the Export and Import controls on the Today page to move it between devices.
