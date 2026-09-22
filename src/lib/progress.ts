export type ProgressStatus = 'not-started' | 'in-progress' | 'solved'

export interface QuestionProgress {
  questionId: string
  status: ProgressStatus
  reactCode?: string
  vanillaCode?: string
  solutionRevealed: boolean
}

const STORAGE_KEY = 'prepbench-progress'

type ProgressMap = Record<string, QuestionProgress>

function readAll(): ProgressMap {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as ProgressMap
  } catch {
    return {}
  }
}

function writeAll(map: ProgressMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
}

export function getProgress(questionId: string): QuestionProgress {
  return (
    readAll()[questionId] ?? {
      questionId,
      status: 'not-started',
      solutionRevealed: false,
    }
  )
}

export function getAllProgress(): ProgressMap {
  return readAll()
}

export function saveProgress(update: Partial<QuestionProgress> & { questionId: string }) {
  const all = readAll()
  const current = all[update.questionId] ?? {
    questionId: update.questionId,
    status: 'not-started' as ProgressStatus,
    solutionRevealed: false,
  }
  all[update.questionId] = { ...current, ...update }
  writeAll(all)
}
