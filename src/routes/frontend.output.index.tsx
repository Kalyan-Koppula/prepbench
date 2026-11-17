import { createFileRoute } from '@tanstack/react-router'
import { FeList } from '../fe/FeList'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/frontend/output/')({
  head: () => ({ meta: [{ title: 'What gets logged? · PrepBench' }] }),
  component: () => (
    <FeList
      kind="output"
      title="What gets logged?"
      intro="Read the snippet, type the exact console output, then read why. Every answer here was produced by running the code in two JavaScript engines."
      rows={manifest.frontend.outputQuestions}
      categories={manifest.frontend.outputCategories}
    />
  ),
})
