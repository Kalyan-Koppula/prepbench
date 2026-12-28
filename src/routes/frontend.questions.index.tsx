import { createFileRoute, Link } from '@tanstack/react-router'
import { ItemList } from '../items/ItemList'
import { validateNavSearch } from '../items/nav'

export const Route = createFileRoute('/frontend/questions/')({
  validateSearch: validateNavSearch,
  head: () => ({ meta: [{ title: 'UI coding · PrepBench' }] }),
  component: () => (
    <ItemList
      listId="ui" header={<Link to="/frontend" className="text-sm text-graphite hover:text-ink">Frontend</Link>}
      intro={"Machine-coding rounds: build a working component in React or plain HTML and JavaScript, see it live in the preview, and submit it against Testing Library tests."}
    />
  ),
})
