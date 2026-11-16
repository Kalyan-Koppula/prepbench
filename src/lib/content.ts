import type { ArticleData, Manifest, ProblemData, ProblemMeta, QuizDeckData } from './contentTypes'

// The manifest is small and eagerly bundled; problems, articles and pattern
// cheat sheets are one lazily-loaded chunk each. Globs (rather than direct
// imports) keep type-checking independent of whether content was generated.
const manifestModule = import.meta.glob<Manifest>('../generated/manifest.json', { eager: true, import: 'default' })
export const manifest: Manifest = Object.values(manifestModule)[0] ?? { patterns: [], problems: [], tracks: [], articles: [], quizDecks: [], exercises: [] }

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
