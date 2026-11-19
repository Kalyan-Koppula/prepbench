# Content style guide

Rules for everything under `content/`. The reader is a working engineer
preparing for interviews: explain the idea fully, but never pad. All wording is
original; never copy from LeetCode, NeetCode, GreatFrontEnd, BFE or books.

## DSA solutions (`solution.ts`, `brute.ts`)

Write the code the way it would look in Java or C++, so it reads the same in
any language and survives an interviewer asking "what does this line do?".

Do:

- Index loops (`for (let i = 0; i < n; i++)`) and `while` loops. `for (const x of arr)` is fine when the index is not needed.
- Arrays, `Map`, `Set`, small classes for nodes and helpers, plain functions.
- Count arrays for fixed alphabets: `const count = new Array(26).fill(0)` with `s.charCodeAt(i) - 97`.
- Explicit lookups: read into a local and compare with `undefined`. When the key is certainly present (it is in the window), `map.get(k) as number` is fine; it reads like `map.get(k)` in Java.
- Temporary variables for swaps. Build 2-D arrays with a loop.
- Short comments that say *why*, never what.

Don't:

- `reduce`, `map`/`filter` chains, `Array.from({ length }, ...)`, `flatMap`, `every`/`some` for control flow.
- `??`, `?.`, `??=`, non-null assertions (`!`), destructuring swaps (`[a, b] = [b, a]`), spread copies (`[...arr]`, `{ ...obj }`).
- Clever coercion (`+str`, `!!x`, `~~x`, `x | 0`), `for...in`, labelled breaks, generators.
- One-letter names other than loop indices and `n`, `m`.

`brute.ts` is the honest brute force (or the "better" step when the true brute
force is hopeless). It must pass the same tests; the build checks it against
`solution.ts` on every test case.

## DSA editorials (`editorial.md`)

600–900 words (Hard problems up to 1,200). The reference solution and the brute force are shown below the
editorial automatically, so refer to them instead of pasting code. Short
snippets of a key line are fine.

```
**Key idea:** one or two sentences a candidate could say out loud.

## Recognising the pattern
What in the statement points to the approach, and which pattern sheet it
belongs to. One or two sentences on why the obvious approach is too slow.

## Brute force
The idea, why it is correct, its time and space. Keep it short.

## Better / Optimal
Build up to the final idea step by step: what the brute force wastes, what
observation removes that waste, and the invariant the loop maintains. Numbered
steps for the algorithm.

## Walkthrough
A small example traced step by step, as a table (one row per iteration with the
variables that change) or a short list.

## Complexity
Time and space for each approach, each with a one-line reason.

## Edge cases
Bullets: empty or single-element input, duplicates, negatives, all-equal,
no answer, overflow, ties.

## Common mistakes
Bullets of the bugs people actually write.

## In the interview
What to say first, what to clarify, the follow-ups an interviewer is likely to
ask and a one-line answer to each.
```

## Pattern sheets (`_pattern.md`)

The teaching page for a whole pattern, 1,800–2,500 words. A reader who has never
used the pattern should be able to solve the first two problems after reading it.

```
## The idea
The mental model in plain words, with a small picture (ASCII diagram or a
table) of the pattern in motion.

## When to reach for it
Signals in the problem statement, and look-alikes that need a different
pattern (and which one).

## How it works
The invariant, why it is correct, why it is fast. Walk one example end to end.

## Templates
Each variant: the code (same rules as solutions), then a line-by-line note on
the parts people get wrong. Say how to choose between variants.

## Choosing the window/state/structure
How to pick what to track, with the common choices and their costs.

## Worked problems
Three or four problems from this pattern, a paragraph each: what is being
tracked and the one twist. Link order: easiest first.

## Variations and tricks
Named tricks with a short explanation each.

## Complexity
The usual costs and why.

## Pitfalls
The bugs people write, as bullets.

## Practice ladder
Every problem in this pattern in the recommended order, one line each on what
it teaches.
```

## Articles (`content/articles`)

Teach the topic for the interview: what it is, how it works underneath, the
trade-offs, code that demonstrates it, the questions interviewers ask and model
answers. 1,800–3,000 words for core topics. Headings that read as a table of
contents. Code samples run as written. End with "Interview questions" (5–8 with
short model answers) and "Key takeaways".
