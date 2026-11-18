import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/java/exercises/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'Java exercises · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="java" header={<Link to="/java" className="text-sm text-graphite hover:text-ink">Java</Link>}
      intro={<>Each one is a starter class with failing tests in the <code className="font-mono text-[0.9em]">java/</code> folder of the repo. Make the tests pass in your IDE, then submit it here. Reference solutions sit in <code className="font-mono text-[0.9em]">java/solutions/</code>.</>}
    />
  ),
})
