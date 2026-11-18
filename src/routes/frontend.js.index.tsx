import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/js/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'JS coding · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="js" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Implement the utilities, polyfills and patterns first rounds ask for. Tests run in your browser with a fake clock, so timer questions are exact."}
    />
  ),
})
