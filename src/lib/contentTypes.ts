// Shapes of the JSON the content pipeline writes to src/generated.
// Shared by scripts/content/pipeline.ts (producer) and the app (consumer).
import type { RunSpec, TestCase } from '../dsa/harness.ts'

export type Difficulty = 'Easy' | 'Medium' | 'Hard'

export interface PatternMeta {
  id: string
  title: string
  order: number
  summary: string
  problemCount: number
}

export interface ProblemMeta {
  slug: string
  title: string
  difficulty: Difficulty
  pattern: string
  order: number
  lists: string[]
  tags: string[]
}

export type Section = 'frontend' | 'java' | 'ai'

export interface TrackMeta {
  id: string
  title: string
  order: number
  summary: string
  section: Section
  week?: number // Java modules: which week of the plan
}

export interface QuizDeckMeta {
  id: string
  title: string
  order: number
  module: string // track id
  summary: string
  cardCount: number
}

export interface QuizCard {
  id: string
  question: string // plain text, used for search and ids
  questionHtml: string // inline markdown rendered
  answerHtml: string
}

export interface QuizDeckData extends QuizDeckMeta {
  cards: QuizCard[]
}

export interface ExerciseMeta {
  id: string
  module: string // track id
  title: string
  path: string // file in the companion repo
  test: string // command to grade it
}

export interface Exercise extends ExerciseMeta {
  goal: string
  interview: string // the question this prepares you for
}

export interface ArticleMeta {
  slug: string
  title: string
  track: string
  order: number
  summary: string
  readMinutes: number
}

export interface ProblemData extends ProblemMeta {
  spec: RunSpec
  leetcode?: string
  hints: string[]
  complexity?: { time: string; space: string }
  statementHtml: string
  editorialHtml: string
  solution: { ts: string; js: string; tsHtml: string; jsHtml: string }
  brute?: { tsHtml: string; jsHtml: string } // the slower approach, verified against the same tests
  starter: { ts: string; js: string }
  checker?: string // plain JS source defining `check`
  tests: { sample: TestCase[]; hidden: TestCase[] }
}

export interface ArticleData extends ArticleMeta {
  html: string
  toc: { id: string; text: string }[]
}

export interface Manifest {
  patterns: PatternMeta[]
  problems: ProblemMeta[]
  tracks: TrackMeta[]
  articles: ArticleMeta[]
  quizDecks: QuizDeckMeta[]
  exercises: ExerciseMeta[]
  frontend: FrontendManifest
  ui: UiQuestionMeta[] // machine-coding questions (full data: src/generated/ui/<id>.json, from content/ui)
  primitives: PrimitiveMeta[]
  plans: Plan[] // every plan, authored and generated, across sections
}

export interface PrimitiveMeta {
  id: string
  name: string
}

// ---------- Access ----------
// The free sample is readable by anyone. Everything else ships as a preview
// in the public bundle; the full version lives under /_c/ behind the Worker,
// for approved accounts (src/server.ts).

// What the public bundle holds for a locked item: its list metadata, the
// first paragraph of its statement (for the preview and search engines), and
// where the full version lives.
export type Locked<M> = M & { locked: true; introHtml: string; full: string }

export type Gated<Full, Meta> = Full | Locked<Meta>

export const isLocked = <T extends object>(d: T): d is Extract<T, { locked: true }> => (d as { locked?: unknown }).locked === true

export interface Access {
  free: string[] // item keys anyone can open (`dsa:two-sum`, `pattern:two-pointers`, …)
}

// Pages that render a preview unless the viewer has full access (only the
// Worker reads this: src/generated/locked-pages.json).
export type LockedPages = string[]

export interface UiQuestionMeta {
  id: string
  title: string
  difficulty: Difficulty
  category: string
  order: number
  tags: string[]
  frequency: Frequency
}

// One mode of a machine-coding question: React edits /App.js (tests use
// Testing Library in Sandpack); vanilla edits a whole HTML document (tests
// use src/fe/uiHarness.ts against the preview).
export interface UiModeData {
  starter: string
  solution: string
  solutionHtml: string
  tests: string
}

export interface UiQuestionData extends UiQuestionMeta {
  hints: string[]
  statementHtml: string
  editorialHtml: string
  react: UiModeData
  vanilla: UiModeData
}

// ---------- Frontend first round ----------

export type Frequency = 'high' | 'medium' | 'low'

export interface FeCategory {
  id: string
  title: string
  order: number
  summary: string
  count: number
}

interface FeItemMeta {
  slug: string
  title: string
  difficulty: Difficulty
  order: number
  tags: string[]
  frequency: Frequency
}

export interface JsQuestionMeta extends FeItemMeta {
  category: string
}

export interface JsQuestionData extends JsQuestionMeta {
  exports: string[]
  dom: boolean
  hints: string[]
  statementHtml: string
  editorialHtml: string
  starter: { ts: string; js: string }
  solution: { ts: string; js: string; tsHtml: string; jsHtml: string }
  tests: string // plain JS, run by src/fe/jsHarness.ts
  testsHtml: string
  testNames: string[]
}

export interface OutputQuestionMeta extends FeItemMeta {
  category: string
}

export interface OutputQuestionData extends OutputQuestionMeta {
  code: string
  codeHtml: string
  expected: string[] // console.log lines, computed by running the snippet
  explanationHtml: string
}

export interface HookQuestionMeta extends FeItemMeta {
  hook: string // e.g. useDebounce; the file the learner edits is /<hook>.js
}

export interface HookQuestionData extends HookQuestionMeta {
  hints: string[]
  statementHtml: string
  editorialHtml: string
  starter: string
  solution: string
  solutionHtml: string
  tests: string // Testing Library test file importing ./<hook>
}

export interface TypeChallengeMeta extends FeItemMeta {}

export interface TypeChallengeData extends TypeChallengeMeta {
  hints: string[]
  statementHtml: string
  editorialHtml: string
  starter: string
  solution: string
  solutionHtml: string
  tests: string // type assertions using Expect<Equal<…>>
}

export type PlanItem =
  | { kind: 'read'; ref: string }
  | { kind: 'js'; ref: string }
  | { kind: 'output'; ref: string }
  | { kind: 'deck'; ref: string }
  | { kind: 'hook'; ref: string }
  | { kind: 'type'; ref: string }
  | { kind: 'ui'; ref: string }
  | { kind: 'problem'; ref: string }
  | { kind: 'java'; ref: string }

export type PlanSection = 'dsa' | 'frontend' | 'java'

export interface Plan {
  id: string
  title: string
  summary: string
  order: number
  kind: 'plan' | 'list' | 'worksheet'
  section: PlanSection
  generated?: boolean
  introHtml: string
  sections: { title: string; items: PlanItem[] }[]
}

export interface FrontendManifest {
  jsCategories: FeCategory[]
  jsQuestions: JsQuestionMeta[]
  outputCategories: FeCategory[]
  outputQuestions: OutputQuestionMeta[]
  hooks: HookQuestionMeta[]
  typeChallenges: TypeChallengeMeta[]
  plans: Plan[]
}
