export type ProgressStatus = 'not-started' | 'in-progress' | 'solved'

export interface QuestionProgress {
  questionId: string
  status: ProgressStatus
  reactCode?: string
  vanillaCode?: string
  solutionRevealed: boolean
  // Section 11.4 stuck-detection. Optional so entries saved before tests
  // existed still parse; read them through withDefaults().
  failedRunCount?: number
  hintsShown?: number
  lastTestResult?: 'pass' | 'fail' | null
}

// Section 6 names this ExerciseProgress; questions and primitives share the
// shape, keyed by `questionId` so existing saved progress keeps loading.
export type ExerciseProgress = QuestionProgress

type ProgressMap = Record<string, QuestionProgress>

function withDefaults(
  entry: QuestionProgress,
): QuestionProgress & Required<Pick<QuestionProgress, 'failedRunCount' | 'hintsShown' | 'lastTestResult'>> {
  return { failedRunCount: 0, hintsShown: 0, lastTestResult: null, ...entry }
}

export function createProgressStore(storageKey: string) {
  function readAll(): ProgressMap {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '{}') as ProgressMap
    } catch {
      return {}
    }
  }

  function writeAll(map: ProgressMap) {
    localStorage.setItem(storageKey, JSON.stringify(map))
  }

  function blank(id: string): QuestionProgress {
    return { questionId: id, status: 'not-started', solutionRevealed: false }
  }

  return {
    getProgress(id: string) {
      return withDefaults(readAll()[id] ?? blank(id))
    },
    getAllProgress(): ProgressMap {
      return readAll()
    },
    saveProgress(update: Partial<QuestionProgress> & { questionId: string }) {
      const all = readAll()
      all[update.questionId] = { ...(all[update.questionId] ?? blank(update.questionId)), ...update }
      writeAll(all)
    },
  }
}

export type ProgressStore = ReturnType<typeof createProgressStore>

export const questionProgress = createProgressStore('prepbench-progress')
export const primitiveProgress = createProgressStore('prepbench-primitive-progress')

export const getProgress = questionProgress.getProgress
export const getAllProgress = questionProgress.getAllProgress
export const saveProgress = questionProgress.saveProgress

export const REVEAL_SOLUTION_AFTER = 3

// Applies one "Run tests" outcome (Section 11.4/11.5). All tests passing
// auto-solves; each failure escalates hint 1 → hint 2 → prominent reveal.
// hintsShown never goes back down, so a hint stays visible once earned.
export function applyTestRun(
  current: QuestionProgress,
  passed: boolean,
  hintCount: number,
): Partial<QuestionProgress> {
  const progress = withDefaults(current)
  if (passed) {
    return { status: 'solved', lastTestResult: 'pass', failedRunCount: 0 }
  }
  const failedRunCount = progress.failedRunCount + 1
  return {
    status: progress.status === 'solved' ? 'solved' : 'in-progress',
    lastTestResult: 'fail',
    failedRunCount,
    hintsShown: Math.max(progress.hintsShown, Math.min(failedRunCount, hintCount)),
  }
}
