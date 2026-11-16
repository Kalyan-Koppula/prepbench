import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import Shell from './components/Shell'
import { Spinner } from './components/ui'
import Today from './pages/Today'

const ProblemList = lazy(() => import('./pages/ProblemList'))
const PatternPage = lazy(() => import('./pages/PatternPage'))
const ProblemPage = lazy(() => import('./pages/ProblemPage'))
const MockSetup = lazy(() => import('./pages/Mock').then((m) => ({ default: m.MockSetup })))
const MockSessionPage = lazy(() => import('./pages/Mock').then((m) => ({ default: m.MockSessionPage })))
const ReadIndex = lazy(() => import('./pages/Read').then((m) => ({ default: m.ReadIndex })))
const ArticlePage = lazy(() => import('./pages/Read').then((m) => ({ default: m.ArticlePage })))
const FrontendHub = lazy(() => import('./pages/FrontendHub'))
const Questions = lazy(() => import('./pages/Questions'))
const QuestionDetail = lazy(() => import('./pages/QuestionDetail'))
const Primitives = lazy(() => import('./pages/Primitives'))

function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-2xl font-bold">Nothing here.</h1>
      <p className="mt-2 text-graphite">
        That page doesn't exist.{' '}
        <Link to="/" className="text-accent underline underline-offset-4">
          Go to today
        </Link>
      </p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Today />} />
        <Route
          path="*"
          element={
            <Suspense fallback={<Spinner />}>
              <Routes>
                <Route path="problems" element={<ProblemList />} />
                <Route path="problems/patterns/:id" element={<PatternPage />} />
                <Route path="problems/:slug" element={<ProblemPage />} />
                <Route path="mock" element={<MockSetup />} />
                <Route path="mock/session" element={<MockSessionPage />} />
                <Route path="read" element={<ReadIndex />} />
                <Route path="read/:slug" element={<ArticlePage />} />
                <Route path="frontend" element={<FrontendHub />} />
                <Route path="frontend/questions" element={<Questions />} />
                <Route path="frontend/questions/:id" element={<QuestionDetail />} />
                <Route path="frontend/primitives" element={<Primitives />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          }
        />
      </Route>
    </Routes>
  )
}
