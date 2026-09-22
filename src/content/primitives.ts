export interface Primitive {
  id: string
  name: string
  definition: string
  reactSnippet: string
  vanillaSnippet: string
  whyItMatters: string
  whenToUse: string[]
}

export const primitives: Primitive[] = [
  {
    id: 'state',
    name: 'State',
    definition: "The data that, when it changes, must change what's on screen.",
    reactSnippet: `const [count, setCount] = useState(0);

<button onClick={() => setCount((c) => c + 1)}>
  {count}
</button>`,
    vanillaSnippet: `let count = 0;
const btn = document.querySelector('button');

function render() {
  btn.textContent = count;
}

btn.addEventListener('click', () => {
  count++;
  render();
});
render();`,
    whyItMatters:
      "In vanilla there is no framework watching your variable — every state change must be paired with an explicit call that updates the DOM.",
    whenToUse: [
      'useState for local UI state a component owns; lift it to a parent (or an external store) only once two components genuinely need to read/write the same value.',
      "Don't store a value in state if you can compute it during render — e.g. keep filteredItems as items.filter(...), not a second state variable you re-sync by hand.",
      "useRef for a mutable value that should NOT trigger a re-render when it changes (a timer id, a DOM node, the previous value of a prop) — reach for it when the value only matters imperatively, not what's on screen.",
    ],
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
    whenToUse: [
      "Reach for useEffect only when synchronizing with something outside React (a timer, a subscription, the DOM, localStorage, a fetch). Anything caused directly by a user action — a click, a form submit — belongs in an event handler, not an effect.",
      "An empty dependency array ([]) runs once on mount (like componentDidMount); the returned cleanup function runs on unmount (like componentWillUnmount); omitting the array runs after every render, which is rarely what you want.",
      "In vanilla, 'mount' and 'unmount' just mean the code that runs when you insert or remove a DOM node — model them as explicit init()/destroy() functions rather than a lifecycle hook.",
    ],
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
    whenToUse: [
      'click — the default for buttons and interactive elements; fires after mousedown+mouseup land on the same target.',
      'input vs change — input fires on every keystroke (live search, character counters); change fires only once the value is committed (on blur or Enter) — use it when you don\'t want to react on every keystroke.',
      'keydown vs keyup — keydown for anything that should repeat while held or that needs to run before the character lands (e.g. blocking a key); keyup for "the user finished typing this key" (e.g. committing a single keypress).',
      "focus/blur don't bubble, so delegation on a container needs focusin/focusout instead — use them to catch focus entering/leaving a group of fields.",
      "mouseover/mouseout fire repeatedly as the pointer crosses child elements (they bubble); mouseenter/mouseleave fire once per element boundary and don't bubble — prefer enter/leave for hover UI (tooltips, dropdowns).",
      "submit on the <form>, not click on the submit button — it also fires on Enter for free and is the only reliable way to catch both.",
      'dblclick vs a manual click-count — use dblclick for "double click to edit" style interactions instead of hand-timing two clicks yourself.',
      'contextmenu — right-click / long-press menus; call event.preventDefault() on it to replace the native browser menu with your own.',
      'paste (clipboard) — read event.clipboardData.getData("text") for "paste a code into 6 boxes" style inputs (OTP); it fires before the input\'s value updates, so read from the event, not the input.',
      "wheel — fires on every scroll tick (fine-grained, can fire dozens of times a second); prefer scroll for 'has the user scrolled past X' and reserve wheel for custom scroll/zoom gestures. Add { passive: true } on both unless you call preventDefault(), so the browser doesn't block scrolling to wait for your handler.",
      'dragstart/dragover/drop — the HTML5 drag-and-drop trio: dragstart on the item being picked up (set dataTransfer), dragover on every valid drop target (must call preventDefault() or drop never fires), drop to commit the move.',
      'pointerdown/pointermove/pointerup — a single event family that covers mouse, touch, and pen; prefer it over separate mouse/touch listeners when you need custom drag behavior beyond the native drag-and-drop API.',
      'resize (on window) and the ResizeObserver API — resize only sees the whole window; use ResizeObserver to react to one element changing size (e.g. a responsive chart), and always debounce/throttle resize handlers since they can fire rapidly.',
      "visibilitychange (on document) — pause timers, polling, or animations when document.hidden is true (the tab is backgrounded), and resume when it's visible again.",
      'transitionend/animationend — fires once a CSS transition/animation finishes; use it to remove a temporary class or unmount an element only after its exit animation completes, instead of a guessed setTimeout.',
    ],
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
    set: (next) => {
      state = next;
      listeners.forEach((fn) => fn(state));
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}`,
    whyItMatters:
      "This pub-sub object is what useContext/Redux does under the hood — build one from scratch once and every \"shared state\" vanilla question becomes mechanical.",
    whenToUse: [
      "Reach for an external store only when state is read/written from parts of the tree that don't share a nearby parent (theme, auth session, a shopping cart). For anything more local, passing props down one or two levels is simpler and easier to trace than a store.",
      "In vanilla, this same pub-sub pattern is also how you'd back a router, a toast queue, or any other piece of 'global' UI state.",
    ],
  },
  {
    id: 'data-fetching',
    name: 'Data Fetching (+ cleanup / race conditions)',
    definition: 'Loading async data and safely handling a component/section being torn down or re-triggered mid-request.',
    reactSnippet: `useEffect(() => {
  let cancelled = false;

  fetch(url)
    .then((r) => r.json())
    .then((data) => {
      if (!cancelled) setData(data);
    });

  return () => {
    cancelled = true;
  };
}, [url]);`,
    vanillaSnippet: `let requestId = 0;

async function load(url) {
  const thisRequest = ++requestId;
  const data = await fetch(url).then((r) => r.json());

  // a newer request superseded this one
  if (thisRequest !== requestId) return;

  render(data);
}`,
    whyItMatters:
      'The "cancelled" flag / request-id trick is the single most-forgotten piece in debounced search and autocomplete questions — stale responses arriving out of order silently overwrite fresh ones.',
    whenToUse: [
      "Fetch on mount for data a page needs immediately (useEffect with an empty dependency array). Fetch on a user action — typing in a search box, clicking 'Load more', scrolling near the bottom — for anything triggered by input, and debounce input-triggered fetches (~300ms) so you're not firing one request per keystroke.",
      'Always guard against the response arriving after the component (or that request) has moved on: a cancelled flag or AbortController for a torn-down effect, a request-id check for a superseded request from the same component.',
    ],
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
    whenToUse: [
      'key must be a stable, unique id from your data (not the array index) whenever items can be reordered, inserted, or removed — an index key makes React match the wrong DOM node (and its input/focus state) to the wrong item.',
      'Index-as-key is fine only for a static list that never reorders and is never filtered.',
    ],
  },
]
