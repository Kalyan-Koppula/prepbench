import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/hooks/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'React hooks · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="hooks" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Implement custom hooks in an in-browser React sandbox; Testing Library tests check timing, cleanup and stale closures."}
    />
  ),
})
