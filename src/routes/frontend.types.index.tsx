import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/types/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'TypeScript types · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="types" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Type-level challenges graded by the TypeScript compiler running in the editor."}
    />
  ),
})
