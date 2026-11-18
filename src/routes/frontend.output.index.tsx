import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/output/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'What gets logged? · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="output" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Read the snippet, type the exact console output, then read why. Every answer was produced by running the code in two JavaScript engines."}
    />
  ),
})
