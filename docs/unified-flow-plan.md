# Unified flow and gamification plan

> Status (2026-11-18): phases 1–4 implemented. See src/items/ for the shared item model, nav, review, plans, hubs and gamification UI.

Decided 2026-11-18. Goal: every practice area (DSA, Frontend, Java) works the same way, you can move to the next item without going back to a list, filters live in the URL, and progress feels rewarding without encouraging grind.

## Decisions

- Top nav: **Today · DSA · Frontend · Java · Review · Read**. Mock interviews live inside each section hub.
- **Every gradable item** (DSA, JS, output, hooks, types, UI coding, Java exercises) gets the confidence rating and spaced review DSA has today, in one review queue.
- Gamification: **core + extras, no leaderboard** (readiness meters, XP, daily goal, streak with freezes, heatmap, mastery tiers, ~15 badges, weekly quests, mock scorecards).
- Default daily goal: **3 items a day** (solves, on-time reviews, or a flashcard session), editable in Account.

## 1. Item model

Every practice thing is an item `kind:slug` with kinds `dsa | js | output | hook | type | ui | java | article | deck`, plus difficulty, frequency, collection (pattern / category / module) and one status ladder:

New → Attempted → Solved → Due → Mastered (three on-time reviews).

A single registry (`src/items/`) resolves any item's title, route, collection, order and status, so lists, plans, review, search and prev/next all use one source.

## 2. Item page shell

Shared by every kind:

- Breadcrumb: Section › Collection › Item. The list link restores its filters.
- Header: title, difficulty, status square, "Asked often".
- Prev / Next bar (`‹ 12 of 34 ›`), keys `[` and `]`, plus **Next unsolved**.
- Tabs: **Problem · Solution · Notes**, with **Tests** where applicable; active tab in `?tab=`.
- Verbs: **Submit** (⌘⇧↵) is primary everywhere; **Run** (⌘↵) where there are sample tests. Output "Check" becomes Submit.
- Success panel: Solved → rating (Needed help / Struggled / Clean) → big **Next** → solution unlocks.
- Reveal rule: opening the solution before solving counts as "needed help" and schedules review for tomorrow.

Legacy UI-coding pages and Java exercises move into this shell. Java exercises get a detail page (brief, copyable test command, "I passed the tests" with rating, prev/next).

## 3. Navigation context

Item URLs carry where you came from: `?from=list:<section>` (with the list's own filter params), `plan:<id>`, `review`, `mock:<id>`, `collection:<id>`. Prev/next walk that exact sequence; plans and worksheets are cross-kind playlists. Without `from`, fall back to the item's collection order.

## 4. URL state

Filters (difficulty, status, frequency, list, tags, search), sort, group and item tab are search params everywhere; back/forward restore them. Pane sizes and collapsed panels stay in localStorage.

## 5. Information architecture

- **Section hub template** (DSA, Frontend, Java): Continue · Paths (plans/worksheets; DSA gains NeetCode 150, Striver SDE, Top 75 paths) · Collections with progress and mastery · Mock · Cheat sheets.
- **Review**: one queue across all kinds and flashcards, filterable by section, played as a playlist.
- **Today**: due across sections, Continue, daily goal and streak, active plan's next day, readiness meters.

## 6. Gamification

| Layer | Rule |
|---|---|
| Readiness | Per section and per collection: solved-and-not-overdue coverage weighted by frequency. The headline number. |
| XP | Per solve by difficulty; bonus for clean first attempt and on-time review; reduced after reveal; no XP for re-solving the same item the same day. |
| Daily goal and streak | 3 items/day by default. One streak freeze earned per 7-day streak. |
| Heatmap | Year of daily activity squares, styled like the board. |
| Mastery tiers | Bronze / Silver / Gold per collection from coverage, difficulty mix and review health. |
| Weekly quests | Three goals generated from weak spots each week. |
| Mock scorecards | Per-mock score, trend and personal bests. |
| Badges | ~15 meaningful ones (first mock, all Hard event-loop puzzles, category completed, no-hints week, streak 7/30/100…). |

Data: a D1 `events` table (solve, review, reveal, mock, card session) is the source of truth; XP, streaks, quests and badges are derived from it so they agree across devices and can't be replayed locally. Celebrations are subtle and respect reduced motion.

## 7. Phases

| Phase | Scope |
|---|---|
| 1. Foundations | Item registry, URL filters everywhere, navigation context with prev/next/next-unsolved, unified item shell, UI-coding and Java exercise pages migrated |
| 2. Flow | Unified review and rating for all kinds, Review page, Today redesign, section hub template, new nav, DSA paths, plans as playlists, keyboard help overlay |
| 3. Gamification core | Events table + migration, XP, daily goal, streak with freezes, heatmap, readiness meters |
| 4. Gamification extras | Mastery tiers, badges, weekly quests, mock scorecards |

## Success measures

Most sessions start from Today/Continue; Next is used more than back-to-list; due reviews get cleared; streaks pass 7 days; readiness rises week over week.
