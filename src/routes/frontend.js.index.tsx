import { createFileRoute } from '@tanstack/react-router'
import { FeList } from '../fe/FeList'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/frontend/js/')({
  head: () => ({ meta: [{ title: 'JS coding · PrepBench' }] }),
  component: () => (
    <FeList
      kind="js"
      title="JS coding"
      intro="Implement the utilities, polyfills and patterns first rounds ask for. Tests run in your browser with a fake clock, so timer questions are exact."
      rows={manifest.frontend.jsQuestions}
      categories={manifest.frontend.jsCategories}
    />
  ),
})
