import { Route, Routes } from 'react-router-dom'
import Nav from './components/Nav'
import Home from './pages/Home'
import Primitives from './pages/Primitives'
import QuestionDetail from './pages/QuestionDetail'
import Questions from './pages/Questions'

function App() {
  return (
    <div className="min-h-screen bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <Nav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/primitives" element={<Primitives />} />
        <Route path="/questions" element={<Questions />} />
        <Route path="/questions/:id" element={<QuestionDetail />} />
      </Routes>
    </div>
  )
}

export default App
