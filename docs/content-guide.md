# Content authoring guide

All content lives in `content/` and is compiled at build time by `scripts/content/pipeline.ts`. Validate with:

```bash
bun scripts/content/check.ts content/dsa/<pattern>      # one pattern
bun scripts/content/check.ts content/articles/<track>   # one track
bun scripts/content/check.ts                            # everything
```

A problem only ships if the check passes with **0 errors**. Fix warnings too unless there is a reason not to.

PrepBench is for **interview preparation**, not teaching from zero. Write tersely for someone who knows the language and wants to recognise patterns fast, explain their approach out loud, and avoid pitfalls. All prose must be **original wording** — never copy problem statements, editorials or examples from LeetCode, GeeksforGeeks, NeetCode, takeUforward or anywhere else. Using a well-known problem *title* and the underlying algorithmic task is fine.

---

## DSA problems

```
content/dsa/<pattern-id>/
  _pattern.md                  # cheat sheet for the pattern
  <problem-slug>/
    problem.md                 # frontmatter + statement (no examples)
    editorial.md               # the write-up shown after solving / on reveal
    solution.ts                # reference solution (TypeScript)
    tests.json                 # sample + hidden tests
    checker.ts                 # only for compare: checker
    brute.ts                   # optional brute-force cross-check (recommended)
```

Copy the shape of the reference examples exactly:

- `content/dsa/arrays-hashing/two-sum/` — function problem, unordered compare, brute cross-check
- `content/dsa/linked-list/reverse-linked-list/` — `ListNode` input/output
- `content/dsa/linked-list/lru-cache/` — class/design problem

### `_pattern.md`

```yaml
---
title: Sliding Window
order: 3                 # position among patterns (given to you)
summary: One line, shown on cards.
---
```

Body sections: `## Recognise it` (signals in the problem text), `## Template` / `## Templates` (short TS code), `## Interview notes`, `## Pitfalls`. Aim for 40–90 lines. Bullets, not essays.

### `problem.md` frontmatter

| Field | Required | Notes |
|---|---|---|
| `title` | yes | Common name of the problem. |
| `difficulty` | yes | `Easy` \| `Medium` \| `Hard` |
| `order` | yes | Number; sort order within the pattern (easy → hard roughly; follow the order you were given). |
| `lists` | yes | Subset of `neetcode150`, `striver`, `extra`. Mark which well-known list(s) the problem belongs to; `extra` for anything in neither. |
| `tags` | yes | Short kebab-case technique tags, e.g. `[hash-map, prefix-sum]`. |
| `leetcode` | when one exists | The LeetCode slug, e.g. `two-sum`. Omit for problems with no LeetCode equivalent. |
| `function` | function problems | Function name (camelCase). |
| `kind: class` + `class` | design problems | Class name plus `methods`. |
| `params` | yes | `[{ name, type }]` — function params, or the constructor params for classes. **Quote** types containing brackets: `"number[]"`. |
| `returns` | function problems | Return type, e.g. `number`, `"number[][]"`, `boolean`, `string`, `ListNode`, `TreeNode`. |
| `methods` | class problems | `[{ name, params: [{name, type}], returns }]`; use `returns: void` for methods returning nothing. |
| `mutates` | in-place problems | Index of the param whose post-call value is the output (function returns `void`). E.g. rotate-image → `mutates: 0`. |
| `compare` | no (default `exact`) | See below. |
| `hints` | yes | 1–3 hints, escalating from a nudge to almost the approach. No code. |
| `complexity` | yes | `{ time: "O(n)", space: "O(1)" }` for the optimal solution. |

#### Types

Types are TypeScript type strings shown in the TS starter code. Values in tests are plain JSON. These special types are converted automatically:

| Type | JSON in tests | Live value passed / returned |
|---|---|---|
| `ListNode` | `[1,2,3]` | head of a `ListNode` list (or `null` for `[]`) |
| `ListNode[]` | `[[1,4],[2,3]]` | array of list heads |
| `CyclicList` (param only) | `[[3,2,0,-4], 1]` | list whose tail links to index 1 (`-1` = no cycle) |
| `TreeNode` | `[3,9,20,null,null,15,7]` | root, LeetCode level-order with `null` gaps (`[]` = `null`) |

Anything else (`number`, `string`, `boolean`, `number[]`, `string[][]`, `(number | null)[]`, …) passes through as JSON.

**Problems that depend on object identity** (copy list with random pointer, clone graph, intersection node, LCA given node references) must be re-phrased with plain values — e.g. "given the root and two values `p` and `q` present in the tree, return the value of their lowest common ancestor". Say so naturally in the statement.

Return types must be JSON-serialisable. Never return `undefined`; return `null` where "nothing" is meaningful.

#### `compare`

| Mode | Use when |
|---|---|
| `exact` | One correct output. Default. |
| `unordered` | Output is an array whose **top-level order** doesn't matter (e.g. list of permutations, indices pair). |
| `unordered-nested` | Order doesn't matter at the top level **or** inside each inner array (subsets, combination sums, group anagrams). |
| `float` | Numeric answers compared with relative tolerance `1e-5`. |
| `checker` | Many valid answers that can't be normalised by sorting (topological order, reorganised string, any valid path). Requires `checker.ts`. |

Prefer making the answer unique in the statement (e.g. "return the pairs sorted ascending") over using `checker`, but don't contort the problem.

#### Statement body

- Original prose. Use `inline code` for identifiers and values. Keep it tight: what's given, what to return, any guarantees.
- **Do not write examples.** They are generated from the `sample` tests (input and computed output). Put any per-example explanation in the test's `explain` field.
- Must contain a `## Constraints` section (bullet list). Optional `**Follow-up:**` line after it.
- For ListNode/TreeNode problems, briefly note how lists/trees are written (`[1,2,3]` is `1 -> 2 -> 3`; trees in level order with `null` for missing children).
- For class problems, add the sentence: "Tests are a sequence of operations: the first creates the object, and the output lists each call's return value (`null` for the constructor and methods that return nothing)."

### `solution.ts`

- Plain TypeScript declaring the function (or class) named in frontmatter. **No `import`/`export`, no `private`/`public`/`readonly`/parameter properties** — declare class fields explicitly.
- `ListNode`, `TreeNode` and `PriorityQueue` are globals. `PriorityQueue<T>(compare?)` is a binary heap: `push`, `pop`, `peek`, `size`, `isEmpty`, `toArray`; min-heap by default, `(a, b) => b - a` for a max-heap. Use it for heap problems rather than hand-rolling one (mention in the editorial that interviewers may ask you to implement it).
- The optimal solution you'd write in an interview: clean, idiomatic, readable variable names, short comments only where the trick isn't obvious. It is shown to users as both TS and auto-stripped JS.
- Deterministic. Expected outputs for hidden tests are computed by running this file — it must be correct.

### `brute.ts` (strongly recommended)

A dead-simple, obviously-correct version (often exponential/quadratic) with the **same name and signature**. The check runs it on every test and fails if it disagrees with `solution.ts`. Write one whenever a brute force is cheap to express and runs fast enough on your tests. This is the main defence against a subtly wrong reference solution.

### `checker.ts`

Declares `function check(args: any[], output: any, expected: any): boolean | string`. `args` are the JSON test args (plain arrays — not ListNode/TreeNode), `output` is the user's JSON output, `expected` is the reference output. Return `true` to accept, or a short string explaining what's wrong.

### `tests.json`

```json
{
  "sample": [
    { "args": [[2, 7, 11, 15], 9], "expected": [0, 1], "explain": "optional one-liner" }
  ],
  "hidden": [
    { "args": [[1, 5], 6] }
  ]
}
```

- Class problems use `{ "ops": ["LRUCache", "put", "get"], "args": [[2], [1, 1], [1]], "expected": [null, null, 1] }`; the first op is the constructor.
- **2–3 sample tests**, each with a hand-computed `expected` (verified against the reference solution by the check — if they disagree, work out which is wrong, don't just copy the solution's output).
- **8–15 hidden tests**, `expected` omitted (computed from `solution.ts`). Cover: smallest inputs, empty where allowed, duplicates, negatives, all-equal, already-sorted / reverse-sorted, boundary values, the classic trap for this problem, and 1–3 **larger** inputs (hundreds to a few thousand elements) that would time out an exponential solution but run in well under a second for the optimal one. Write large inputs out literally; keep each `tests.json` under ~60 KB.
- If `brute.ts` is exponential, keep its tests small or omit `brute.ts` — the check runs it on every test.
- Every test must satisfy the stated constraints.

### `editorial.md`

Interview-focused, ~25–60 lines:

1. First line: `**Key insight:** …` — the one sentence you'd say to the interviewer.
2. `## Approach` — numbered steps or short paragraphs.
3. `## Complexity` — time and space with a one-line justification.
4. `## Alternatives to mention` and/or `## Pitfalls` / `## Follow-ups` — brute force and its cost, trade-offs, edge cases interviewers probe.

Do **not** paste the full solution code: it's appended automatically from `solution.ts`. Short snippets illustrating a single trick are fine.

---

## Articles

```
content/articles/<track-id>/
  _track.md           # title, order, summary
  <article-slug>.md   # title, order, summary + body
```

Article slugs must be unique across all tracks. Frontmatter: `title`, `order` (number), `summary` (one sentence). Use `##` for main sections (they become the table of contents) and `###` below that. Code fences must be tagged (`ts`, `js`, `tsx`, `jsx`, `html`, `css`, `json`, `bash`, `text`).

Articles are **interview cheat sheets**, not tutorials: what interviewers ask, the crisp explanation, the code they expect you to write, trade-offs, and the follow-up questions. Typical shape:

- 1–2 sentence framing (why it comes up).
- Core sections with short explanations, small code samples, and comparison tables where useful.
- `## Common interview questions` — 4–8 questions with 1–3 sentence model answers.
- `## Pitfalls` or `## Gotchas` when relevant.

Length: 120–300 lines of markdown. Accurate and current (React 19, modern browsers, ES2024+).

---

## Java track

The Java track reuses the article format with two extra `_track.md` fields, and adds quiz decks and repo exercises.

### Java article tracks

```yaml
---
title: Collections & Memory
order: 23            # keep Java tracks in the 20s, in week order
summary: One line.
section: java        # required; frontend is the default
week: 2              # which week of the 4-week plan
---
```

Articles follow the normal rules (interview cheat sheets, 120–300 lines, tagged code fences: use `java`, `xml`, `properties`, `yaml`, `sql`, `bash`, `text`). Assume the reader is an experienced frontend engineer who knows HTTP, REST, HLD and JavaScript well: explain Java by contrast with JS where it helps ("`Map` keys are compared with `equals`/`hashCode`, not identity"), and skip anything a working programmer already knows. Target Java 21 and Spring Boot 3.5 (note Boot 4 where it matters). Every article ends with `## Common interview questions` (5–10 Q&As, two-to-four-sentence answers).

### Quiz decks

`content/quiz/<deck-id>.md`, one deck per module, 20–40 cards:

```markdown
---
title: Collections
order: 3
module: java-collections     # the track id this deck belongs to
summary: HashMap internals, ordering, iteration, immutability.
---

## Why must a HashMap key be effectively immutable?

Because the bucket is chosen from `hashCode()` at insertion. If the key's state changes afterwards, the hash
changes, and `get` looks in the wrong bucket, so the entry is unreachable even though it is still in the map.

## What does `ConcurrentModificationException` actually detect?
...
```

- The `## heading` is the question, exactly as you'd be asked in an interview. The body is the model answer: 1–5 sentences, markdown allowed, a short code line if it's the point. Aim for answers you could say out loud in 20 seconds.
- Cards are identified by a hash of the question text, so changing a question resets its review history; changing an answer does not.
- No duplicate questions across decks. Prefer "why/when/what happens if" over definitions.

### Exercises

The companion Maven project lives in `java/`. Each exercise is a starter class with TODOs under `java/src/main/java/prepbench/weekN/`, a JUnit 5 test class with the same name plus `Test` under `java/src/test/java/prepbench/weekN/`, and a reference solution at `java/solutions/prepbench/weekN/<Name>.java` (same package, same file name). Starters must compile and fail their tests; solutions must pass. `java/scripts/check-solutions.sh weekN` verifies both.

Register exercises in `java/exercises/<module>.json`:

```json
[
  {
    "id": "lru-cache-linkedhashmap",
    "module": "java-collections",
    "title": "LRU cache with LinkedHashMap",
    "path": "src/main/java/prepbench/week2/LruCache.java",
    "test": "mvn test -Dtest=LruCacheTest",
    "goal": "Implement get/put with O(1) eviction using access order.",
    "interview": "Design an LRU cache; then: why does LinkedHashMap make this trivial, and what would you do without it?"
  }
]
```

`module` must be a track id; `path` must exist; ids must be unique and kebab-case.

### AI section

Tracks with `section: ai` (no `week`) appear under "AI for engineers" on the Read page, after the frontend tracks. Keep `order` in the 40s. Decks for AI tracks work the same way as Java decks (`module` = the track id) and show up on the Read page next to the track.

---

## Frontend first round

Original questions in the style of the popular frontend prep sites: JS utilities and polyfills, output prediction, React hooks and TypeScript type challenges. Never copy wording, examples or test cases from GreatFrontEnd, BigFrontEnd (BFE.dev), type-challenges or anywhere else; well-known task names ("Implement debounce", "MyPick") are fine.

Validate with:

```bash
bun scripts/content/check.ts content/js/<category>      # JS questions
bun scripts/content/check.ts content/output/<category>  # output questions
bun scripts/content/check.ts content/types              # type challenges
bun scripts/content/check-hooks.ts [slug...]            # React hooks (Vitest + jsdom)
bun scripts/content/check-ui.ts [slug...]               # machine-coding UI questions (React + vanilla)
```

Reference examples to copy the shape of: `content/js/functions/debounce/`, `content/output/event-loop/promise-vs-timeout.md`, `content/hooks/use-debounced-value/`, `content/types/my-pick/`, `content/ui/todo-list/`.

### JS coding questions

```
content/js/<category>/
  _category.md            # title, order, summary
  <slug>/
    problem.md            # frontmatter + statement
    starter.ts            # the API with TODO bodies; must load and FAIL the tests
    solution.ts           # reference solution; must PASS every test
    tests.js              # scenario tests (plain JS)
    editorial.md
```

`problem.md` frontmatter: `title`, `difficulty` (Easy/Medium/Hard), `order`, `tags`, `frequency` (`high` = asked constantly, feeds the Top 50; `medium`; `low`), `exports` (identifiers the user code must define, e.g. `[debounce]`; for polyfills on prototypes export a helper or use the names in the statement), `dom: true` for DOM questions, `hints` (1–3, escalating, no code).

Statement: what to build, a short usage example in a ```js block, then `## Notes` with edge cases and constraints. Users can solve in JS or TS; the starter is shown in both (types are stripped for JS).

`starter.ts` / `solution.ts`: plain TypeScript, no `import`/`export`. Declare everything named in `exports`. Starters keep the full signature with `// TODO` bodies; they must load without throwing.

`tests.js` runs in a sandbox with these globals:

| Name | What it is |
|---|---|
| `test(name, fn)` / `it`, `describe(name, fn)`, `beforeEach(fn)` | registration; tests may be `async` |
| `expect(x)` | `toBe`, `toEqual` (deep, Map/Set/Date aware, ignores undefined keys), `toStrictEqual`, `toBeTruthy/Falsy`, `toBeNull`, `toBeUndefined`, `toBeDefined`, `toBeNaN`, `toBeInstanceOf`, `toContain`, `toContainEqual`, `toHaveLength`, `toHaveProperty(path, value?)`, `toBeGreaterThan(OrEqual)`, `toBeLessThan(OrEqual)`, `toBeCloseTo`, `toMatch`, `toThrow(msg \| RegExp \| Class)`, `toHaveBeenCalled`, `toHaveBeenCalledTimes`, `toHaveBeenCalledWith`, `toHaveBeenLastCalledWith`; `.not`; `await expect(p).resolves.toBe(…)` / `.rejects.toThrow(…)` |
| `fn(impl?)` | spy: `.mock.calls`, `.mock.results`, `.mock.contexts`, `mockImplementation(Once)`, `mockReturnValue(Once)`, `mockResolvedValue`, `mockRejectedValue` |
| `clock` | fake time shared with the user's `setTimeout`/`setInterval`/`Date.now()`/`performance.now()`: `clock.tick(ms)` (sync), `await clock.tickAsync(ms)` (flushes promises between timers), `clock.runAll()`, `await clock.runAllAsync()`, `await clock.flush()` (drain microtasks), `clock.now()`, `clock.pending()` |
| `document`, `window`, `createDocument()` | only with `dom: true`: a fresh [linkedom](https://github.com/WebReflection/linkedom) document per test. No layout (sizes are 0), no CSS computed styles; events, `classList`, `closest`, `matches`, `querySelectorAll` work. Build DOM with `document.body.innerHTML = '…'`. |
| the names in `exports` | the user's implementation, freshly loaded for every test |

Rules for tests:

- 5–12 tests, each named for the behaviour it checks ("waits for the delay before calling", not "test 3"). Names are shown to the user before they run.
- Deterministic: never wait on real time. Timers, `Date` and `performance` in **user code** are fake; advance them with `clock`. Code inside `tests.js` itself sees the real ones, so create dates for the user with `new window.Date(...)` (the user's `Date`), schedule test-side timers with `window.setTimeout` (fake), and only use real `Date.now()` in tests to measure elapsed time. Pre-attach `.catch(() => {})` to promises you expect to reject before advancing the clock. For promise-heavy code, `await clock.tickAsync(ms)` or `await clock.flush()`.
- Cover the edge cases interviewers probe: `this` binding, argument forwarding, errors/rejections, empty inputs, ordering, cleanup.
- Each test must fail against the starter for the right reason (at least one test must fail; most should).
- Keep the whole file under ~150 lines and fast (< 1 s against the solution).

`editorial.md`: `**Key insight:**` line, `## Approach`, `## Pitfalls`, `## Follow-ups interviewers add` (the variations they ask next). Don't paste the full solution; it's shown separately.

### Output prediction questions

```
content/output/<category>/
  _category.md
  <slug>.md
```

```markdown
---
title: Promise callbacks vs setTimeout
difficulty: Easy
order: 1
tags: [microtasks, timers]
frequency: high
expected: |
  1
  4
  3
  2
---

```js
…snippet…
```

## Explanation
…step by step…
```

- The snippet runs as a **classic browser script** (not a module, sloppy mode unless it says `'use strict'`), so top-level `var`/`function` become globals and `this` in a plain call is `window`.
- The build runs the snippet in two engines (JavaScriptCore during `content:check`, V8 during `vite build`) and compares the console output with your hand-written `expected`. Work out `expected` yourself first; a mismatch means one of you is wrong.
- Don't compare `this === window` inside functions (the checker's `window` is only identical to the top-level `this`), and avoid globals named `name` or `status` (they already exist on a browser `window`).
- Log only primitives (`console.log(a, b)` joins with a space). For objects/arrays log `JSON.stringify(x)` or a property; consoles print objects differently.
- No uncaught errors or unhandled rejections: catch and log `e.name` or `e instanceof TypeError`. Never log `e.message` for engine errors (V8 and JavaScriptCore word them differently); messages of errors you throw yourself are fine.
- No `setInterval`, `setImmediate`, `process`, `require`, `document`, `fetch`, dynamic `import()`, or top-level `await`. Keep `setTimeout` delays at 0–100 ms.
- Keep snippets under ~25 lines; each one should test one idea (plus maybe one trap).
- `## Explanation`: walk through the execution in order (for event-loop questions: the sync pass, then the microtask queue, then each task), then one line "Rule to remember".

### React hooks

```
content/hooks/<slug>/
  problem.md     # frontmatter adds `hook: useThing`
  starter.js     # `export function useThing(...)` with TODO; JSX allowed
  solution.js
  tests.js       # Testing Library tests importing { useThing } from './useThing'
  editorial.md
```

- Users edit `/<hook>.js` in a Sandpack (in-browser) React app; tests run with Jest-compatible globals (`test`, `expect`, `jest.fn()`, `jest.spyOn`). The checker runs the same file under Vitest with jsdom, where `jest` is aliased to `vi`.
- Use `renderHook`, `render`, `act`, `waitFor`, `screen`, `fireEvent` from `@testing-library/react`. Use **real timers** with short waits (≤ 100 ms) — no `jest.useFakeTimers()`.
- jsdom has no `matchMedia`, `IntersectionObserver`, `ResizeObserver` or clipboard: tests that need them install a small mock on `window`/`navigator` in the test and restore it after. Real browsers have them, so the mock must be installed unconditionally.
- 4–8 tests. The starter must fail at least one.

### TypeScript type challenges

```
content/types/<slug>/
  problem.md
  starter.ts     # e.g. `type MyPick<T, K> = any` — must type-check on its own
  solution.ts
  tests.ts       # type assertions
  editorial.md
```

- `tests.ts` can use the built-in helpers `Equal<X, Y>`, `NotEqual<X, Y>`, `Expect<T extends true>`, `ExpectFalse<T extends false>`, `IsAny<T>`, `NotAny<T>`, plus `// @ts-expect-error` lines for inputs that must be rejected. At least 4 assertions.
- Checked under `strict` with TypeScript 5.x semantics (the editor's TS). The solution must produce zero errors; the starter must produce at least one error in the tests.
- The statement says which built-in the user must not use (e.g. "without `Pick`").

### Machine-coding (UI) questions

Each question is built twice, once in React and once in plain HTML and JavaScript, and both versions pass the same tests.

```
content/ui/<slug>/
  problem.md              # frontmatter adds `category` (short label, e.g. "Forms & events")
  editorial.md
  react.starter.jsx       # `export default function App()`, renders and has TODOs
  react.solution.jsx
  react.test.jsx          # imports from '@testing-library/react' and `App from './App'`
  vanilla.starter.html    # a full `<!doctype html><html>…` page with an inline <script>
  vanilla.solution.html
  vanilla.test.js         # no imports: Testing Library helpers are globals
```

- **Body of `problem.md`:** a short intro, then `## Requirements`, `## Edge cases` and `## What the tests look for`. The last is a table listing each element the tests query and how they find it (role plus accessible name). This table is the contract, so both versions must follow it.
- **Hints** are 1–3 strings. Quote each one in single quotes: a hint that starts with a backtick or contains `: ` is not valid YAML unquoted.
- **React tests** run in Sandpack in the browser and under Vitest with jsdom in the checker (`jest` is aliased to `vi`). Use `render`, `screen`, `within`, `fireEvent`, `waitFor`.
- **Vanilla tests** run against the page in a same-origin iframe in the browser and in jsdom in the checker. The globals are `render(setup?)`, `screen`, `within`, `fireEvent`, `waitFor`, `wait(ms)`, `act`, `document`, `window`, `expect`, `jest.fn()`, `test`/`it`, `describe` and `beforeEach`. Each test must `await render()`, which loads a fresh copy of the page with an empty `localStorage`. `render((win) => { … })` runs before the page's scripts, so a test can stub a seam there.
- **Write the vanilla tests by copying the React tests.** Drop the imports, replace `render(<App />)` with `await render()`, and make each test `async`. Keep the names and assertions identical.
- **Queries:** find elements by role, label or text. Assert with plain matchers (`toBe`, `toEqual`, `toBeNull`, `toHaveLength`), since jest-dom matchers are not available. To type, use `fireEvent.input(el, { target: { value } })`, which drives both React's `onChange` and a vanilla `input` listener.
- **Seams:** data that a real app would fetch comes from a global the page reads, falling back to a built-in default, e.g. `window.searchCountries`, `window.fetchPosts` or `window.MEMORY_CARDS`. The React test sets it before `render(<App />)`; the vanilla test sets it in the `render((win) => …)` callback.
- **Timers:** use real timers with short waits (≤ 300 ms in total per test). For APIs that jsdom lacks (e.g. `IntersectionObserver`), install a fake on `window` through the seam.
- **Size and rules:** 4–10 tests per mode. Each solution must pass every test, and each starter must fail at least one, in both modes.
- **Preview:** the in-app preview prefixes the page's `localStorage` keys, so a solution that persists state never clashes with the app's own keys.

### Plans, lists and worksheets

`content/plans/<id>.md` with frontmatter `title`, `summary`, `order`, `kind` (`plan` | `list` | `worksheet`) and `sections: [{ title, items: [...] }]`. Each item is one of `{read: article-slug}`, `{js: slug}`, `{output: slug}`, `{deck: deck-id}`, `{hook: slug}`, `{type: slug}`, `{ui: machine-coding-id}`, `{problem: dsa-slug}`. The body is an intro shown above the sections. References are validated on a full check.
