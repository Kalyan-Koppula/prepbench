import type { Question } from '../content/questions'
import { questionProgress } from '../lib/progress'
import ExerciseWorkspace from './ExerciseWorkspace'

export default function QuestionWorkspace({ question }: { question: Question }) {
  return <ExerciseWorkspace exercise={question} store={questionProgress} />
}
