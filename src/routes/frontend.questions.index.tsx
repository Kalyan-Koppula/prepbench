import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/questions/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'UI coding · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="ui" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Machine-coding rounds: build the component in your own setup against the requirement checklist, then compare notes with the walkthrough."}
    />
  ),
})
