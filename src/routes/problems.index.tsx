import { createFileRoute } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'
import { manifest } from '../lib/content'

export const Route = createFileRoute('/problems/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'Problems · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="dsa"
      intro={<>{manifest.problems.length} problems across {manifest.patterns.length} patterns, covering NeetCode 150 and Striver's sheet.</>}
    />
  ),
})
