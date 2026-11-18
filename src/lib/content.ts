import type { ArticleData, HookQuestionData, JsQuestionData, Manifest, OutputQuestionData, ProblemData, ProblemMeta, QuizDeckData, TypeChallengeData } from './contentTypes'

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
  plans: [],
}

const problemLoaders = import.meta.glob<ProblemData>('../generated/problems/*.json', { import: 'default' })
const articleLoaders = import.meta.glob<ArticleData>('../generated/articles/*.json', { import: 'default' })
const quizLoaders = import.meta.glob<QuizDeckData>('../generated/quiz/*.json', { import: 'default' })
const patternLoaders = import.meta.glob<{ id: string; html: string }>('../generated/patterns/*.json', { import: 'default' })

export function loadProblem(slug: string): Promise<ProblemData | null> {
  const load = problemLoaders[`../generated/problems/${slug}.json`]
  return load ? load() : Promise.resolve(null)
}

export function loadArticle(slug: string): Promise<ArticleData | null> {
  const load = articleLoaders[`../generated/articles/${slug}.json`]
  return load ? load() : Promise.resolve(null)
}

export function loadQuizDeck(id: string): Promise<QuizDeckData | null> {
  const load = quizLoaders[`../generated/quiz/${id}.json`]
  return load ? load() : Promise.resolve(null)
}

const jsLoaders = import.meta.glob<JsQuestionData>('../generated/js/*.json', { import: 'default' })
const outputLoaders = import.meta.glob<OutputQuestionData>('../generated/output/*.json', { import: 'default' })
const hookLoaders = import.meta.glob<HookQuestionData>('../generated/hooks/*.json', { import: 'default' })
const typeLoaders = import.meta.glob<TypeChallengeData>('../generated/types/*.json', { import: 'default' })

const loader = <T,>(map: Record<string, () => Promise<T>>, dir: string) => (slug: string): Promise<T | null> => {
  const load = map[`../generated/${dir}/${slug}.json`]
  return load ? load() : Promise.resolve(null)
}
export const loadJsQuestion = loader(jsLoaders, 'js')
export const loadOutputQuestion = loader(outputLoaders, 'output')
export const loadHookQuestion = loader(hookLoaders, 'hooks')
export const loadTypeChallenge = loader(typeLoaders, 'types')

export function loadPatternSheet(id: string): Promise<string | null> {
  const load = patternLoaders[`../generated/patterns/${id}.json`]
  return load ? load().then((m) => m.html) : Promise.resolve(null)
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
