import { createIsomorphicFn } from '@tanstack/react-start'
import type { Primitive } from '../content/primitives'
import type { Question } from '../content/questions'
import { hasFullAccess } from '../server/auth'
import {
  isLocked,
  type Access,
  type ArticleData,
  type ArticleMeta,
  type Exercise,
  type ExerciseMeta,
  type Gated,
  type HookQuestionData,
  type HookQuestionMeta,
  type JsQuestionData,
  type JsQuestionMeta,
  type Locked,
  type Manifest,
  type OutputQuestionData,
  type OutputQuestionMeta,
  type ProblemData,
  type ProblemMeta,
  type QuizDeckData,
  type QuizDeckMeta,
  type TypeChallengeData,
  type TypeChallengeMeta,
  type UiQuestionMeta,
} from './contentTypes'
import { readProfileCookie } from './profile'

// The manifest is small and eagerly bundled; problems, articles and pattern
// cheat sheets are one lazily-loaded chunk each. Globs (rather than direct
// imports) keep type-checking independent of whether content was generated.
const manifestModule = import.meta.glob<Manifest>('../generated/manifest.json', { eager: true, import: 'default' })
export const manifest: Manifest = Object.values(manifestModule)[0] ?? {
  patterns: [],
  problems: [],
  tracks: [],
  articles: [],
  quizDecks: [],
  exercises: [],
  frontend: { jsCategories: [], jsQuestions: [], outputCategories: [], outputQuestions: [], hooks: [], typeChallenges: [], plans: [] },
  ui: [],
  primitives: [],
  plans: [],
}

// Which items are free and which pages are partly locked (written by the
// content pipeline; see writeGenerated in scripts/content/pipeline.ts).
const accessModule = import.meta.glob<Access>('../generated/access.json', { eager: true, import: 'default' })
export const access: Access = Object.values(accessModule)[0] ?? { free: [] }
export const freeKeys: ReadonlySet<string> = new Set(access.free)

// ---------- Gated loading ----------
// Every item's JSON in the public bundle is either the full item (free) or a
// preview with `locked: true` and the path of its full version under /_c/.
// fetchFull returns that full version when the viewer may read it, else null.
// On the server the Worker's access header decides (prerendering gets full
// access); in the browser the profile cookie does, and the Worker checks the
// session again when /_c/ is fetched.
const fetchFull = createIsomorphicFn()
  .server(async (path: string): Promise<unknown> => (await import('../server/gatedContent')).readGated(path))
  .client(async (path: string): Promise<unknown> => {
    if (!hasFullAccess(readProfileCookie())) return null
    try {
      const res = await fetch(path, { credentials: 'same-origin' })
      return res.ok ? await res.json() : null
    } catch {
      return null
    }
  })

type Loaders = Record<string, () => Promise<unknown>>

function gatedLoader<Full extends object, Meta extends object>(loaders: Loaders, dir: string) {
  return async (id: string): Promise<Gated<Full, Meta> | null> => {
    const load = loaders[`../generated/${dir}/${id}.json`]
    if (!load) return null
    const data = (await load()) as Gated<Full, Meta>
    if (!isLocked(data)) return data
    return ((await fetchFull((data as Locked<Meta>).full)) as Full | null) ?? data
  }
}

// The full item or nothing, for features that need the whole thing (mock
// interviews, mixed review decks).
export async function fullOnly<T extends object>(p: Promise<T | null>): Promise<Exclude<T, { locked: true }> | null> {
  const d = await p
  return d && !isLocked(d) ? (d as Exclude<T, { locked: true }>) : null
}

export const loadProblem = gatedLoader<ProblemData, ProblemMeta>(import.meta.glob('../generated/problems/*.json', { import: 'default' }), 'problems')
export const loadArticle = gatedLoader<ArticleData, ArticleMeta>(import.meta.glob('../generated/articles/*.json', { import: 'default' }), 'articles')
export const loadQuizDeck = gatedLoader<QuizDeckData, QuizDeckMeta>(import.meta.glob('../generated/quiz/*.json', { import: 'default' }), 'quiz')
export const loadPatternSheet = gatedLoader<{ id: string; html: string }, { id: string }>(import.meta.glob('../generated/patterns/*.json', { import: 'default' }), 'patterns')
export const loadJsQuestion = gatedLoader<JsQuestionData, JsQuestionMeta>(import.meta.glob('../generated/js/*.json', { import: 'default' }), 'js')
export const loadOutputQuestion = gatedLoader<OutputQuestionData, OutputQuestionMeta>(import.meta.glob('../generated/output/*.json', { import: 'default' }), 'output')
export const loadHookQuestion = gatedLoader<HookQuestionData, HookQuestionMeta>(import.meta.glob('../generated/hooks/*.json', { import: 'default' }), 'hooks')
export const loadTypeChallenge = gatedLoader<TypeChallengeData, TypeChallengeMeta>(import.meta.glob('../generated/types/*.json', { import: 'default' }), 'types')
export const loadUiQuestion = gatedLoader<Question, UiQuestionMeta>(import.meta.glob('../generated/ui/*.json', { import: 'default' }), 'ui')
export const loadExercise = gatedLoader<Exercise, ExerciseMeta>(import.meta.glob('../generated/java/*.json', { import: 'default' }), 'java')

// A primitive outside the free sample, as the public bundle has it.
export type LockedPrimitive = Pick<Primitive, 'id' | 'name' | 'definition'> & { locked: true }

const primitivesModule = import.meta.glob<{ full: string; items: (Primitive | LockedPrimitive)[] }>('../generated/primitives.json', { import: 'default' })

export async function loadPrimitives(): Promise<(Primitive | LockedPrimitive)[]> {
  const load = Object.values(primitivesModule)[0]
  if (!load) return []
  const data = await load()
  return ((await fetchFull(data.full)) as Primitive[] | null) ?? data.items
}

export const problemsBySlug = new Map(manifest.problems.map((p) => [p.slug, p]))
export const patternsById = new Map(manifest.patterns.map((p) => [p.id, p]))
export const tracksById = new Map(manifest.tracks.map((t) => [t.id, t]))

export function problemsInPattern(id: string): ProblemMeta[] {
  return manifest.problems.filter((p) => p.pattern === id)
}

export const LIST_LABELS: Record<string, string> = {
  neetcode150: 'NeetCode 150',
  striver: 'Striver',
  extra: 'Extra',
}
