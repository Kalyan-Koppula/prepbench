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

export interface Exercise {
  id: string
  module: string // track id
  title: string
  path: string // file in the companion repo
  test: string // command to grade it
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
  exercises: Exercise[]
}
