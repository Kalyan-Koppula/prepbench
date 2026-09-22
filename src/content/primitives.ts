export interface Primitive {
  id: string
  name: string
  definition: string
  reactSnippet: string
  vanillaSnippet: string
  whyItMatters: string
}

export const primitives: Primitive[] = [
  {
    id: 'state',
    name: 'State',
    definition: "The data that, when it changes, must change what's on screen.",
    reactSnippet: `const [count, setCount] = useState(0);
<button onClick={() => setCount(c => c + 1)}>{count}</button>`,
    vanillaSnippet: `let count = 0;
const btn = document.querySelector('button');
function render() { btn.textContent = count; }
btn.addEventListener('click', () => { count++; render(); });
render();`,
    whyItMatters:
      "In vanilla there is no framework watching your variable — every state change must be paired with an explicit call that updates the DOM.",
  },
  {
    id: 'side-effects',
    name: 'Side Effects & Lifecycle',
    definition: 'Code that runs in response to mount, update, or unmount rather than a render.',
    reactSnippet: `useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id); // cleanup
}, []);`,
    vanillaSnippet: `const id = setInterval(tick, 1000);
// on teardown (e.g. when removing the component's root node):
function destroy() { clearInterval(id); }`,
    whyItMatters:
      "useEffect's cleanup function has no automatic vanilla equivalent — you must track every subscription/timer yourself and expose a destroy()/unmount() that undoes it.",
  },
  {
    id: 'event-delegation',
    name: 'Event Delegation',
    definition:
      'Attaching one listener on a parent instead of one per child, using event.target to identify what was clicked.',
    reactSnippet: `// React: React attaches one listener per event type at the root
// automatically — this is why you never think about it.`,
    vanillaSnippet: `list.addEventListener('click', (e) => {
  const item = e.target.closest('[data-id]');
  if (!item) return;
  handleSelect(item.dataset.id);
});`,
    whyItMatters:
      "Attaching a listener inside a .map()-style loop over N items is a common vanilla mistake — it doesn't scale and breaks when items are re-added. One delegated listener on the container is the correct pattern.",
  },
  {
    id: 'external-stores',
    name: 'External Stores (state shared outside one component)',
    definition: 'State that lives outside a single component tree and is read/written from multiple places.',
    reactSnippet: `// React: Context + useReducer, or a library like Zustand;
// components subscribe via a hook.`,
    vanillaSnippet: `function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set: (next) => { state = next; listeners.forEach(fn => fn(state)); },
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }
  };
}`,
    whyItMatters:
      "This pub-sub object is what useContext/Redux does under the hood — build one from scratch once and every \"shared state\" vanilla question becomes mechanical.",
  },
  {
    id: 'data-fetching',
    name: 'Data Fetching (+ cleanup / race conditions)',
    definition: 'Loading async data and safely handling a component/section being torn down or re-triggered mid-request.',
    reactSnippet: `useEffect(() => {
  let cancelled = false;
  fetch(url).then(r => r.json()).then(data => { if (!cancelled) setData(data); });
  return () => { cancelled = true; };
}, [url]);`,
    vanillaSnippet: `let requestId = 0;
async function load(url) {
  const thisRequest = ++requestId;
  const data = await fetch(url).then(r => r.json());
  if (thisRequest !== requestId) return; // a newer request superseded this one
  render(data);
}`,
    whyItMatters:
      'The "cancelled" flag / request-id trick is the single most-forgotten piece in debounced search and autocomplete questions — stale responses arriving out of order silently overwrite fresh ones.',
  },
  {
    id: 'list-rendering',
    name: 'List Rendering',
    definition: 'Turning an array of data into DOM nodes, and updating that list efficiently when the array changes.',
    reactSnippet: `{items.map(item => <li key={item.id}>{item.label}</li>)}`,
    vanillaSnippet: `function render(items) {
  container.innerHTML = items.map(item =>
    \`<li data-id="\${item.id}">\${item.label}</li>\`
  ).join('');
}`,
    whyItMatters:
      "React's key prop drives a diffing algorithm that vanilla doesn't have for free — the interview-safe default is to fully rebuild the list on every change (via innerHTML) rather than hand-writing a diff, unless the question specifically asks for fine-grained DOM patching.",
  },
]
