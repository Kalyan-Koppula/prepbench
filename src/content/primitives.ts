// A reading subsection shown after a primitive's main content. Text supports
// `code` and *emphasis*; `label` renders as a bold lead-in.
export type PrimitiveNoteBlock =
  | { kind: 'paragraph'; label?: string; text: string }
  | { kind: 'ordered'; items: { label: string; text: string }[] }

export interface PrimitiveNote {
  title: string
  blocks: PrimitiveNoteBlock[]
}

export interface Primitive {
  id: string
  name: string
  definition: string // one sentence; '' where the spec gives none
  reactSnippet: string // also doubles as the exercise's model solution; '' when there's no React side
  vanillaSnippet: string
  whyItMatters: string
  whenToUse?: string[]
  notes?: PrimitiveNote[]
  // Exercise (Section 3/11): concept blanked out. '' hides that mode.
  starterReact: string
  starterVanilla: string
  hints: string[] // shown one at a time, escalating
  testsReact?: string
  testsVanilla?: string
  // 'function' = plain JS tested without a DOM (e.g. debounce); default is an
  // HTML document run in the preview iframe.
  vanillaRunner?: 'iframe' | 'function'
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
    starterReact: `import { useState } from "react";

export default function Counter() {
  // TODO: add state and wire it to the button
  return <button>0</button>;
}
`,
    starterVanilla: `<button id="counter">0</button>

<script>
  // TODO: make clicking the button increment the number shown on it
</script>
`,
    hints: [
      'What value needs to live outside the render/click logic so it survives across clicks?',
      'Updating and displaying are two separate steps in vanilla (mutate the variable, then call render()); in React, setCount does both at once.',
    ],
    testsVanilla: `test('increments on click', () => {
  expect(container.querySelector('#counter').textContent).toBe('0');
  click('#counter');
  expect(container.querySelector('#counter').textContent).toBe('1');
});`,
    testsReact: `test('increments on click', () => {
  render(<App />);
  expect(screen.getByRole('button')).toHaveTextContent('0');
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveTextContent('1');
});`,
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
    starterReact: `import { useState } from "react";

export default function Ticker() {
  const [ticks, setTicks] = useState(0);

  // TODO: on mount, start an interval that increments ticks every second,
  // and clear it on unmount

  return <p>Ticks: {ticks}</p>;
}
`,
    starterVanilla: `<p>Ticks: <span id="ticks">0</span></p>
<button id="stop">Stop</button>

<script>
  let ticks = 0;

  function tick() {
    ticks++;
    document.querySelector('#ticks').textContent = ticks;
  }

  // TODO: call tick() every second, and make destroy() stop it
  function destroy() {}

  document.querySelector('#stop').addEventListener('click', destroy);
</script>
`,
    hints: [
      'Starting the timer is the easy half — you need to keep its id somewhere the teardown code can reach.',
      'Vanilla: const id = setInterval(tick, 1000) and destroy() calls clearInterval(id). React: return () => clearInterval(id) from the effect, with [] as its dependency array.',
    ],
    testsVanilla: `test('ticks once a second', async () => {
  await wait(1200);
  expect(Number(container.querySelector('#ticks').textContent)).toBeGreaterThan(0);
});

test('destroy() stops the timer', async () => {
  click('#stop');
  const stoppedAt = container.querySelector('#ticks').textContent;
  await wait(1200);
  expect(container.querySelector('#ticks').textContent).toBe(stoppedAt);
});`,
    testsReact: `test('ticks once a second', async () => {
  render(<App />);
  expect(await screen.findByText('Ticks: 1', {}, { timeout: 2000 })).toBeInTheDocument();
});

// Sandpack's test \`window\` is a proxy; the component's bare clearInterval
// resolves on globalThis, so that's what gets patched.
test('clears the interval on unmount', () => {
  const original = globalThis.clearInterval;
  let cleared = false;
  globalThis.clearInterval = (id) => {
    cleared = true;
    return original(id);
  };
  try {
    const { unmount } = render(<App />);
    unmount();
    expect(cleared).toBe(true);
  } finally {
    globalThis.clearInterval = original;
  }
});`,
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
    starterReact: '',
    starterVanilla: `<ul id="list">
  <li data-id="apple">Apple</li>
  <li data-id="banana">Banana</li>
  <li data-id="cherry"><strong>Cherry</strong> (nested markup)</li>
</ul>
<button id="add">Add item</button>
<p>Selected: <span id="selected">none</span></p>

<script>
  const list = document.querySelector('#list');

  function handleSelect(id) {
    document.querySelector('#selected').textContent = id;
  }

  document.querySelector('#add').addEventListener('click', () => {
    const li = document.createElement('li');
    li.dataset.id = 'item-' + (list.children.length + 1);
    li.textContent = 'New item';
    list.append(li);
  });

  // TODO: one click listener on #list that calls handleSelect()
  // with the clicked item's data-id
</script>
`,
    hints: [
      'Attach a single listener to #list — every click inside it bubbles up there, including clicks on items added later.',
      "e.target may be the <strong> inside an item; e.target.closest('[data-id]') walks up to the item, or returns null for a click outside one.",
    ],
    testsVanilla: `test('clicking an item selects it', () => {
  click('[data-id="banana"]');
  expect(container.querySelector('#selected').textContent).toBe('banana');
});

test('clicks on nested markup resolve to the item', () => {
  click('[data-id="cherry"] strong');
  expect(container.querySelector('#selected').textContent).toBe('cherry');
});

test('items added later work without new listeners', () => {
  click('#add');
  click('#list li:last-child');
  expect(container.querySelector('#selected').textContent).toBe('item-4');
});

test('a click on the list outside any item is ignored', () => {
  click('#list');
  expect(container.querySelector('#selected').textContent).toBe('item-4');
});`,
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
    starterReact: '',
    starterVanilla: `function createStore(initial) {
  let state = initial;

  // TODO: keep a collection of listeners. set() should replace the state and
  // notify every listener; subscribe() should return an unsubscribe function.
  return {
    get: () => state,
    set: (next) => {},
    subscribe: (fn) => () => {},
  };
}
`,
    vanillaRunner: 'function',
    hints: [
      'Store listeners in a Set: the same function can’t subscribe twice, and removing one is a single call.',
      'subscribe adds fn and returns () => listeners.delete(fn); set assigns the new state, then calls every listener with it.',
    ],
    testsVanilla: `test('get() returns the initial state', () => {
  expect(createStore({ count: 0 }).get()).toEqual({ count: 0 });
});

test('set() replaces the state', () => {
  const store = createStore(1);
  store.set(2);
  expect(store.get()).toBe(2);
});

test('subscribers are called with the new state', () => {
  const store = createStore(0);
  const seen = [];
  store.subscribe((s) => seen.push(s));
  store.set(1);
  store.set(2);
  expect(seen).toEqual([1, 2]);
});

test('unsubscribe stops notifications', () => {
  const store = createStore(0);
  const seen = [];
  const unsubscribe = store.subscribe((s) => seen.push(s));
  store.set(1);
  unsubscribe();
  store.set(2);
  expect(seen).toEqual([1]);
});`,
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
    starterReact: `import { useEffect, useState } from "react";

// The tests pass their own url; the default only feeds the live preview.
export default function Profile({ url = "https://jsonplaceholder.typicode.com/users/1" }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch(url)
      .then((r) => r.json())
      .then((data) => setData(data));
    // TODO: ignore the response if url changed (or the component unmounted)
    // before it arrived
  }, [url]);

  return <p>{data ? data.name : "Loading…"}</p>;
}
`,
    starterVanilla: `let requestId = 0;

// fetch and render are provided by the test harness.
async function load(url) {
  const data = await fetch(url).then((r) => r.json());
  // TODO: if a newer load() started while this one was waiting, drop this response
  render(data);
}
`,
    vanillaRunner: 'function',
    hints: [
      'The response handler needs a way to ask “am I still the latest request?” after the await.',
      'React: let cancelled = false inside the effect, set it to true in the cleanup, and check it before setData. Vanilla: capture ++requestId at the start of load() and compare it to requestId after the await.',
    ],
    testsVanilla: `function fakeFetch(delays) {
  return (url) =>
    new Promise((resolve) =>
      setTimeout(() => resolve({ json: () => Promise.resolve(url) }), delays[url]),
    );
}

test('renders the response', async () => {
  const rendered = [];
  const env = loadUserCode({ fetch: fakeFetch({ '/a': 10 }), render: (d) => rendered.push(d) });
  await env('load')('/a');
  expect(rendered).toEqual(['/a']);
});

test('a stale response never overwrites a newer one', async () => {
  const rendered = [];
  const env = loadUserCode({
    fetch: fakeFetch({ '/slow': 150, '/fast': 10 }),
    render: (d) => rendered.push(d),
  });
  const load = env('load');
  await Promise.all([load('/slow'), load('/fast')]);
  expect(rendered).toEqual(['/fast']);
});`,
    testsReact: `// Sandpack's test \`window\` is a proxy; the component's bare fetch resolves
// on globalThis, so that's what gets mocked.
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function mockFetch(delays) {
  globalThis.fetch = (url) =>
    new Promise((resolve) =>
      setTimeout(() => resolve({ json: () => Promise.resolve({ name: url }) }), delays[url]),
    );
}

test('shows the fetched data', async () => {
  mockFetch({ '/a': 10 });
  render(<App url="/a" />);
  expect(await screen.findByText('/a')).toBeInTheDocument();
});

test('a stale response never overwrites a newer one', async () => {
  mockFetch({ '/slow': 150, '/fast': 10 });
  const { rerender } = render(<App url="/slow" />);
  rerender(<App url="/fast" />);
  expect(await screen.findByText('/fast')).toBeInTheDocument();
  await act(() => new Promise((r) => setTimeout(r, 250)));
  expect(screen.getByText('/fast')).toBeInTheDocument();
});`,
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
    notes: [
      {
        title: 'Render Granularity: regions, not "one render vs many"',
        blocks: [
          {
            kind: 'paragraph',
            text: 'The real split isn\'t "one big render() vs many surgical renders" — it\'s two separate decisions:',
          },
          {
            kind: 'ordered',
            items: [
              {
                label: 'Region granularity',
                text: '(already the right default): one render function per independent part of the page (list, count, filter buttons), called together because each is cheap. Never touch parts that didn\'t change (a header, a static input) just because *something* on the page changed.',
              },
              {
                label: 'Within one region:',
                text: 'full rebuild (`innerHTML = ...`) vs. hand-diffing (map existing nodes by id, reuse/patch/create/remove). This is the actual tradeoff people mean when they ask "one render or many."',
              },
            ],
          },
          {
            kind: 'paragraph',
            label: 'Decision rule:',
            text: 'default to full rebuild per region. Escalate to hand-diffing only when rebuilding would destroy DOM-held state that matters — focus, selection, video/audio playback, an in-progress CSS transition, an input mid-edit — or when the region is large enough that node creation itself is the bottleneck (then prefer virtualizing, 3.13, over hand-diffing).',
          },
          {
            kind: 'paragraph',
            label: 'Historical note:',
            text: 'pre-framework (jQuery-era) code overwhelmingly defaulted to full-region rebuild too. React\'s contribution wasn\'t inventing "re-render everything" — it was making that safe and fast via diffing, which let people stop hand-rolling fragile targeted-patch code.',
          },
          {
            kind: 'paragraph',
            label: 'On `React.memo`/vdom:',
            text: 'memo skips *recomputing and re-diffing* a subtree, not extra DOM writes — the actual DOM patch only ever touches changed nodes either way. Vanilla never pays the recompute/diff cost in the first place, since there\'s no virtual tree to recompute. There\'s no missing "mid-layer" to compensate for; the real vanilla cost to watch is destroyed node identity, not wasted render calls.',
          },
          {
            kind: 'paragraph',
            label: 'For a machine-coding round:',
            text: 'one render function per region, full rebuild inside each, called after every mutation — that\'s the correct default, not a shortcut. Only hand-diff when the prompt forces it (inline editing, "optimize for 10k rows," a drag handle that must survive re-render), and say out loud why you\'re deviating when you do.',
          },
        ],
      },
    ],
    starterReact: `const items = [
  { id: 1, label: "One" },
  { id: 2, label: "Two" },
  { id: 3, label: "Three" },
];

export default function List() {
  // TODO: render one <li> per item, keyed by its id
  return <ul></ul>;
}
`,
    starterVanilla: `<ul id="list"></ul>

<script>
  const container = document.querySelector('#list');

  function render(items) {
    // TODO: replace the list's contents with one <li data-id="…"> per item
  }

  render([
    { id: 1, label: 'One' },
    { id: 2, label: 'Two' },
    { id: 3, label: 'Three' },
  ]);
</script>
`,
    hints: [
      'Build the markup for the whole array, then swap it in one go — don’t patch individual nodes.',
      'Vanilla: container.innerHTML = items.map(...).join(""), with data-id on each <li>. React: items.map(item => <li key={item.id}>{item.label}</li>).',
    ],
    testsVanilla: `const win = container.ownerDocument.defaultView;

test('renders one <li> per item', () => {
  const items = container.querySelectorAll('#list li');
  expect(items.length).toBe(3);
  expect(items[1].textContent).toBe('Two');
  expect(items[1].dataset.id).toBe('2');
});

test('re-rendering replaces the list instead of appending', () => {
  win.render([{ id: 9, label: 'Nine' }]);
  const items = container.querySelectorAll('#list li');
  expect(items.length).toBe(1);
  expect(items[0].textContent).toBe('Nine');
});`,
    testsReact: `test('every item has a key', () => {
  const original = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args.join(' '));
  try {
    render(<App />);
  } finally {
    console.error = original;
  }
  expect(errors.some((e) => e.includes('key'))).toBe(false);
});

test('renders one list item per item', () => {
  render(<App />);
  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveTextContent('Two');
});`,
  },
  {
    id: 'derived-state',
    name: 'Derived State',
    definition: 'A value computed from other state, never stored on its own.',
    reactSnippet: `const activeCount = todos.filter(t => !t.done).length; // no useState needed`,
    vanillaSnippet: `function getActiveCount(todos) {
  return todos.filter(t => !t.done).length; // call inside render(), never cache in \`state\`
}`,
    whyItMatters:
      'Storing a derivable value as its own state field creates a second source of truth that can silently drift out of sync with the data it was derived from.',
    starterReact: `import { useState } from "react";

const initialTodos = [
  { id: 1, text: "Write tests", done: false },
  { id: 2, text: "Ship it", done: false },
  { id: 3, text: "Celebrate", done: true },
];

export default function Todos() {
  const [todos, setTodos] = useState(initialTodos);

  // TODO: derive activeCount from todos — no extra useState
  const activeCount = 0;

  const toggle = (id) =>
    setTodos((ts) => ts.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <div>
      <ul>
        {todos.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.text}
            </label>
          </li>
        ))}
      </ul>
      <p>{activeCount} left</p>
    </div>
  );
}
`,
    starterVanilla: `<ul id="todos"></ul>
<p><span id="active-count"></span> left</p>

<script>
  const state = {
    todos: [
      { id: 1, text: 'Write tests', done: false },
      { id: 2, text: 'Ship it', done: false },
      { id: 3, text: 'Celebrate', done: true },
    ],
  };

  function getActiveCount(todos) {
    // TODO: compute how many todos are not done yet
  }

  function render() {
    document.querySelector('#todos').innerHTML = state.todos
      .map((t) => \`<li><label><input type="checkbox" data-id="\${t.id}" \${t.done ? 'checked' : ''}> \${t.text}</label></li>\`)
      .join('');
    document.querySelector('#active-count').textContent = getActiveCount(state.todos);
  }

  document.querySelector('#todos').addEventListener('change', (e) => {
    const todo = state.todos.find((t) => t.id === Number(e.target.dataset.id));
    todo.done = e.target.checked;
    render();
  });

  render();
</script>
`,
    hints: [
      'The count is fully determined by the todos array — so compute it from that array every time, rather than keeping a counter you update by hand.',
      'todos.filter((t) => !t.done).length, evaluated during render (React) or inside render() (vanilla).',
    ],
    testsVanilla: `test('shows the number of active todos', () => {
  expect(container.querySelector('#active-count').textContent).toBe('2');
});

test('the count follows the data when a todo is toggled', () => {
  click('input[data-id="1"]');
  expect(container.querySelector('#active-count').textContent).toBe('1');
});`,
    testsReact: `test('shows the number of active todos', () => {
  render(<App />);
  expect(screen.getByText('2 left')).toBeInTheDocument();
});

test('the count follows the data when a todo is toggled', () => {
  render(<App />);
  fireEvent.click(screen.getByLabelText('Write tests'));
  expect(screen.getByText('1 left')).toBeInTheDocument();
});`,
  },
  {
    id: 'debounce-throttle',
    name: 'Debounce & Throttle — with cancel/flush',
    definition: '',
    reactSnippet: '',
    vanillaSnippet: `function debounce(fn, delay) {
  let timer;
  function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  }
  debounced.cancel = () => clearTimeout(timer);
  debounced.flush = (...args) => { clearTimeout(timer); fn.apply(this, args); };
  return debounced;
}`,
    whyItMatters:
      '"What if the user presses Enter before the delay fires?" needs flush; "what if the component unmounts mid-wait?" needs cancel, called from your effect\'s cleanup. A debounce without these is an unfinished answer.',
    starterReact: '',
    starterVanilla: `function debounce(fn, delay) {
  // TODO: return a function that waits until calls stop for \`delay\` ms
  // before calling fn, with .cancel() and .flush() attached
}
`,
    vanillaRunner: 'function',
    hints: [
      'Keep one timer id in the closure: every call clears it and starts a new one.',
      'cancel() is just clearTimeout(timer); flush() clears it too, then calls fn right away.',
    ],
    testsVanilla: `test('calls fn once, after calls stop', async () => {
  const calls = [];
  const d = debounce((x) => calls.push(x), 50);
  d(1);
  d(2);
  d(3);
  expect(calls).toEqual([]);
  await wait(80);
  expect(calls).toEqual([3]);
});

test('cancel() drops the pending call', async () => {
  const calls = [];
  const d = debounce((x) => calls.push(x), 50);
  d(1);
  d.cancel();
  await wait(80);
  expect(calls).toEqual([]);
});

test('flush() runs immediately and clears the pending call', async () => {
  const calls = [];
  const d = debounce((x) => calls.push(x), 50);
  d(1);
  d.flush(2);
  expect(calls).toEqual([2]);
  await wait(80);
  expect(calls).toEqual([2]);
});`,
  },
  {
    id: 'async-state-machine',
    name: 'Async State Machine',
    definition:
      'Modeling idle/loading/success/empty/error as one status field, not several booleans that can contradict each other.',
    reactSnippet: `const [state, dispatch] = useReducer(reducer, { status: 'idle', data: null, error: null });`,
    vanillaSnippet: `let state = { status: 'idle', data: null, error: null };
async function load() {
  state = { ...state, status: 'loading' }; render(state);
  try {
    const data = await fetchData();
    state = { status: data.length ? 'success' : 'empty', data, error: null };
  } catch (error) {
    state = { status: 'error', data: null, error };
  }
  render(state);
}`,
    whyItMatters:
      'Separate loading/error/data booleans can end up simultaneously true; one enum field physically can\'t.',
    starterReact: `import { useEffect, useReducer } from "react";

function reducer(state, action) {
  // TODO: handle 'start', 'resolve' (success, or empty for []) and 'reject'
  return state;
}

export default function Loader({ fetchData }) {
  const [state, dispatch] = useReducer(reducer, { status: "idle", data: null, error: null });

  useEffect(() => {
    dispatch({ type: "start" });
    fetchData().then(
      (data) => dispatch({ type: "resolve", data }),
      (error) => dispatch({ type: "reject", error }),
    );
  }, [fetchData]);

  return <p>Status: {state.status}</p>;
}
`,
    starterVanilla: `let state = { status: 'idle', data: null, error: null };

// fetchData and render are provided by the test harness.
async function load() {
  // TODO: move status to 'loading', then to exactly one of
  // 'success' | 'empty' | 'error', calling render(state) after each change
}
`,
    vanillaRunner: 'function',
    hints: [
      'Every transition replaces the whole state object — status, data and error together — so they can never disagree.',
      'Set loading and render, then try/await fetchData(): an empty array is "empty", anything else "success"; the catch branch is "error". Render once more at the end.',
    ],
    testsVanilla: `function run(fetchData) {
  const statuses = [];
  const env = loadUserCode({ fetchData, render: (s) => statuses.push(s.status) });
  return env('load')().then(() => statuses);
}

test('loading, then success', async () => {
  expect(await run(() => Promise.resolve([1, 2]))).toEqual(['loading', 'success']);
});

test('loading, then empty for an empty result', async () => {
  expect(await run(() => Promise.resolve([]))).toEqual(['loading', 'empty']);
});

test('loading, then error when the request fails', async () => {
  expect(await run(() => Promise.reject(new Error('offline')))).toEqual(['loading', 'error']);
});`,
    testsReact: `test('shows loading while waiting', () => {
  render(<App fetchData={() => new Promise(() => {})} />);
  expect(screen.getByText('Status: loading')).toBeInTheDocument();
});

test('success', async () => {
  const fetchData = () => Promise.resolve([1]);
  render(<App fetchData={fetchData} />);
  expect(await screen.findByText('Status: success')).toBeInTheDocument();
});

test('empty for an empty result', async () => {
  const fetchData = () => Promise.resolve([]);
  render(<App fetchData={fetchData} />);
  expect(await screen.findByText('Status: empty')).toBeInTheDocument();
});

test('error when the request fails', async () => {
  const fetchData = () => Promise.reject(new Error('offline'));
  render(<App fetchData={fetchData} />);
  expect(await screen.findByText('Status: error')).toBeInTheDocument();
});`,
  },
  {
    id: 'race-cancellation',
    name: 'Race Cancellation with AbortController',
    definition: '',
    reactSnippet: '',
    vanillaSnippet: `let controller;
async function search(query) {
  controller?.abort();
  controller = new AbortController();
  try {
    const res = await fetch(\`/api/search?q=\${query}\`, { signal: controller.signal });
    render(await res.json());
  } catch (err) {
    if (err.name !== 'AbortError') throw err; // only swallow the expected cancellation
  }
}`,
    whyItMatters:
      'This actually cancels the in-flight network request (saves bandwidth); the request-id trick in 3.5 only ignores the response after it arrives. Know both and be ready to say which you\'d pick and why.',
    starterReact: '',
    starterVanilla: `let controller;

// fetch and render are provided by the test harness.
async function search(query) {
  // TODO: abort the previous request before starting this one,
  // and swallow only the AbortError that cancellation causes
  const res = await fetch(\`/api/search?q=\${query}\`);
  render(await res.json());
}
`,
    vanillaRunner: 'function',
    hints: [
      'Each search needs its own AbortController, and the previous one must be aborted before the new fetch starts.',
      'Pass { signal: controller.signal } to fetch; an aborted fetch rejects with err.name === "AbortError" — catch that one and rethrow anything else.',
    ],
    testsVanilla: `function fakeFetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve({ json: () => Promise.resolve(url) }), 50);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

test('only the latest search renders', async () => {
  const rendered = [];
  const env = loadUserCode({ fetch: fakeFetch, render: (d) => rendered.push(d) });
  const search = env('search');
  await Promise.all([search('a'), search('b')]);
  expect(rendered).toEqual(['/api/search?q=b']);
});

test('the superseded request is actually aborted', async () => {
  const signals = [];
  const spyFetch = (url, opts = {}) => {
    signals.push(opts.signal);
    return fakeFetch(url, opts);
  };
  const env = loadUserCode({ fetch: spyFetch, render: () => {} });
  const search = env('search');
  await Promise.all([search('a'), search('b')]);
  expect(Boolean(signals[0]?.aborted)).toBe(true);
  expect(Boolean(signals[1]?.aborted)).toBe(false);
});

test('real errors are not swallowed', async () => {
  const env = loadUserCode({ fetch: () => Promise.reject(new Error('offline')), render: () => {} });
  let message = null;
  try {
    await env('search')('a');
  } catch (e) {
    message = e.message;
  }
  expect(message).toBe('offline');
});`,
  },
  {
    id: 'recursive-rendering',
    name: 'Recursive Rendering',
    definition: 'For trees: file explorers, nested comments, category menus.',
    reactSnippet: `function TreeNode({ node }) {
  return (
    <li>{node.name}
      {node.children?.map(c => <TreeNode key={c.id} node={c} />)}
    </li>
  );
}`,
    vanillaSnippet: `function renderNode(node) {
  const li = document.createElement('li');
  li.textContent = node.name;
  if (node.children?.length) {
    const ul = document.createElement('ul');
    node.children.forEach(c => ul.append(renderNode(c)));
    li.append(ul);
  }
  return li;
}`,
    whyItMatters:
      'The recursion is identical in both worlds — a unit that renders itself once per child. Internalizing this one template covers file explorers, nested comments, and checkbox trees at once.',
    starterReact: `const tree = {
  id: 1,
  name: "src",
  children: [
    { id: 2, name: "components", children: [{ id: 3, name: "Button.jsx" }, { id: 4, name: "Modal.jsx" }] },
    { id: 5, name: "index.js" },
  ],
};

function TreeNode({ node }) {
  // TODO: render the node's name, then a <TreeNode> for each of its children
  return <li>{node.name}</li>;
}

export default function Tree() {
  return (
    <ul>
      <TreeNode node={tree} />
    </ul>
  );
}
`,
    starterVanilla: `<ul id="tree"></ul>

<script>
  const tree = {
    id: 1,
    name: 'src',
    children: [
      { id: 2, name: 'components', children: [{ id: 3, name: 'Button.jsx' }, { id: 4, name: 'Modal.jsx' }] },
      { id: 5, name: 'index.js' },
    ],
  };

  function renderNode(node) {
    // TODO: return an <li> with the node's name, plus a nested <ul> of its
    // children rendered the same way
  }

  document.querySelector('#tree').append(renderNode(tree));
</script>
`,
    hints: [
      'Write the function for one node only, and let it call itself for each child.',
      'Vanilla: create the <li>, and only if node.children has items, create a <ul>, append renderNode(child) for each, and append the <ul>. React: node.children?.map((c) => <TreeNode key={c.id} node={c} />).',
    ],
    testsVanilla: `const nodeName = (li) => li.firstChild.textContent.trim();

test('renders every node', () => {
  const names = [...container.querySelectorAll('#tree li')].map(nodeName);
  expect(names).toEqual(['src', 'components', 'Button.jsx', 'Modal.jsx', 'index.js']);
});

test('children are nested inside their parent', () => {
  const button = [...container.querySelectorAll('#tree li')].find((li) => li.textContent === 'Button.jsx');
  expect(Boolean(button)).toBe(true);
  expect(nodeName(button.parentElement.closest('li'))).toBe('components');
});

test('leaf nodes get no empty <ul>', () => {
  expect(container.querySelectorAll('#tree ul:empty').length).toBe(0);
});`,
    testsReact: `test('renders every node', () => {
  render(<App />);
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
});

test('children are nested inside their parent', () => {
  render(<App />);
  const button = screen.getByText('Button.jsx');
  expect(button.parentElement.closest('li')).toHaveTextContent(/^components/);
});`,
  },
  {
    id: 'focus-management',
    name: 'Focus Management',
    definition: '',
    reactSnippet: `// React: the same query runs inside a useEffect that fires on open
// and is torn down on close/unmount.`,
    vanillaSnippet: `function trapFocus(container) {
  const focusables = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const first = focusables[0], last = focusables[focusables.length - 1];
  container.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  first?.focus();
}`,
    whyItMatters:
      '"Make it accessible" appears on nearly every overlay question — this is the actual code behind that checklist word, not just the phrase "focus trap."',
    starterReact: '',
    starterVanilla: `<div id="modal" role="dialog" aria-label="Edit name">
  <button id="first">Cancel</button>
  <input id="middle" placeholder="Name" />
  <button id="last">Save</button>
</div>

<script>
  function trapFocus(container) {
    // TODO: focus the first focusable element, and keep Tab / Shift+Tab
    // cycling inside container
  }

  trapFocus(document.querySelector('#modal'));
</script>
`,
    hints: [
      'Query the focusable elements once and remember the first and the last — those are the only two places focus can escape.',
      'On keydown Tab: with Shift on the first element, preventDefault() and focus the last; without Shift on the last element, preventDefault() and focus the first.',
    ],
    testsVanilla: `const doc = container.ownerDocument;

test('focuses the first element on open', () => {
  expect(doc.activeElement?.id).toBe('first');
});

test('Tab on the last element wraps to the first', () => {
  doc.querySelector('#last').focus();
  keydown('#last', 'Tab');
  expect(doc.activeElement?.id).toBe('first');
});

test('Shift+Tab on the first element wraps to the last', () => {
  doc.querySelector('#first').focus();
  keydown('#first', 'Tab', { shiftKey: true });
  expect(doc.activeElement?.id).toBe('last');
});`,
  },
  {
    id: 'windowing',
    name: 'Windowing / Virtualization Skeleton',
    definition:
      'Render only items.slice(start, end), absolutely positioned at offsetY, inside a spacer sized to totalItems * itemHeight.',
    reactSnippet: `// The math is identical in React or vanilla — only the wrapper
// (a scroll listener vs. an onScroll prop) differs.`,
    vanillaSnippet: `function getVisibleRange(scrollTop, viewportHeight, itemHeight, totalItems, overscan = 3) {
  const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const end = Math.min(totalItems, Math.ceil((scrollTop + viewportHeight) / itemHeight) + overscan);
  return { start, end, offsetY: start * itemHeight };
}`,
    whyItMatters:
      'Virtualization is the pattern candidates most often know only by name. Being able to derive start/end from scrollTop on the spot is the actual skill being tested.',
    starterReact: '',
    starterVanilla: `function getVisibleRange(scrollTop, viewportHeight, itemHeight, totalItems, overscan = 3) {
  // TODO: return { start, end, offsetY } — the slice of items to render
  // (plus \`overscan\` extra rows on each side) and where to position it
}
`,
    vanillaRunner: 'function',
    hints: [
      'The first visible row is floor(scrollTop / itemHeight); the row just past the last visible one is ceil((scrollTop + viewportHeight) / itemHeight).',
      'Widen both by overscan, clamp to [0, totalItems], and offsetY is start * itemHeight.',
    ],
    testsVanilla: `test('at the top of the list', () => {
  expect(getVisibleRange(0, 100, 20, 1000)).toEqual({ start: 0, end: 8, offsetY: 0 });
});

test('scrolled into the middle', () => {
  expect(getVisibleRange(400, 100, 20, 1000)).toEqual({ start: 17, end: 28, offsetY: 340 });
});

test('clamped at the bottom', () => {
  expect(getVisibleRange(19900, 100, 20, 1000)).toEqual({ start: 992, end: 1000, offsetY: 19840 });
});

test('overscan is configurable', () => {
  expect(getVisibleRange(400, 100, 20, 1000, 0)).toEqual({ start: 20, end: 25, offsetY: 400 });
});`,
  },
  {
    id: 'persistence',
    name: 'Persistence Sync',
    definition: '',
    reactSnippet: `// React: saveState runs inside a useEffect on every relevant change;
// loadState runs once as the useState initializer.`,
    vanillaSnippet: `function loadState(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveState(key, state) { localStorage.setItem(key, JSON.stringify(state)); }`,
    whyItMatters:
      'The try/catch around JSON.parse is the detail most people skip — corrupted or missing storage should degrade gracefully, never crash the app.',
    starterReact: '',
    starterVanilla: `function loadState(key, fallback) {
  // TODO: read and parse the stored value; return fallback if it's missing or corrupted
}

function saveState(key, state) {
  // TODO: serialize state into localStorage
}
`,
    vanillaRunner: 'function',
    hints: [
      'localStorage only stores strings, so values go through JSON.stringify on the way in and JSON.parse on the way out.',
      'getItem returns null for a missing key (JSON.parse(null) is null, so ?? fallback covers it); wrap the parse in try/catch for corrupted data.',
    ],
    testsVanilla: `const KEY = 'prepbench-exercise-persistence';

test('round-trips a value', () => {
  try {
    saveState(KEY, { theme: 'dark', count: 2 });
    expect(loadState(KEY, null)).toEqual({ theme: 'dark', count: 2 });
  } finally {
    localStorage.removeItem(KEY);
  }
});

test('a missing key returns the fallback', () => {
  localStorage.removeItem(KEY);
  expect(loadState(KEY, { count: 0 })).toEqual({ count: 0 });
});

test('corrupted JSON returns the fallback instead of throwing', () => {
  try {
    localStorage.setItem(KEY, '{not json');
    expect(loadState(KEY, 'fallback')).toBe('fallback');
  } finally {
    localStorage.removeItem(KEY);
  }
});`,
  },
  {
    id: 'concurrency-queue',
    name: 'Concurrency-Limited Queue',
    definition: '',
    reactSnippet: '',
    vanillaSnippet: `function createQueue(concurrency) {
  let active = 0;
  const pending = [];
  function runNext() {
    if (active >= concurrency || pending.length === 0) return;
    active++;
    const { task, resolve, reject } = pending.shift();
    task().then(resolve, reject).finally(() => { active--; runNext(); });
  }
  return function enqueue(task) {
    return new Promise((resolve, reject) => { pending.push({ task, resolve, reject }); runNext(); });
  };
}`,
    whyItMatters:
      'Powers upload managers, image-loading queues, and "at most N requests in flight" — a common senior-level follow-up to autocomplete or infinite scroll.',
    starterReact: '',
    starterVanilla: `function createQueue(concurrency) {
  // TODO: return enqueue(task), where task is () => Promise. enqueue returns a
  // promise for that task's result, and at most \`concurrency\` tasks run at once.
}
`,
    vanillaRunner: 'function',
    hints: [
      'Track how many tasks are running and keep a waiting list; enqueue wraps each task in a new Promise so the caller gets its own result.',
      'A runNext() helper starts the next waiting task only while active < concurrency, and every finished task (success or failure) decrements active and calls runNext() again.',
    ],
    testsVanilla: `function task(value, ms, tracker) {
  return () => {
    tracker.active++;
    tracker.max = Math.max(tracker.max, tracker.active);
    return new Promise((resolve) =>
      setTimeout(() => {
        tracker.active--;
        resolve(value);
      }, ms),
    );
  };
}

test('resolves each task with its own result', async () => {
  const t = { active: 0, max: 0 };
  const enqueue = createQueue(2);
  const results = await Promise.all([enqueue(task('a', 20, t)), enqueue(task('b', 10, t)), enqueue(task('c', 5, t))]);
  expect(results).toEqual(['a', 'b', 'c']);
});

test('never runs more than \`concurrency\` tasks at once', async () => {
  const t = { active: 0, max: 0 };
  const enqueue = createQueue(2);
  await Promise.all([1, 2, 3, 4, 5].map((n) => enqueue(task(n, 15, t))));
  expect(t.max).toBe(2);
});

test('a failing task rejects its own promise and the queue keeps going', async () => {
  const enqueue = createQueue(1);
  let error = null;
  const failed = enqueue(() => Promise.reject(new Error('boom'))).catch((e) => {
    error = e.message;
  });
  const next = enqueue(() => Promise.resolve('ok'));
  expect(await next).toBe('ok');
  await failed;
  expect(error).toBe('boom');
});`,
  },
  {
    id: 'error-boundaries',
    name: 'Error Boundaries (and a note on layout)',
    definition: '',
    reactSnippet: `class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? <p>Something went wrong</p> : this.props.children;
  }
}`,
    vanillaSnippet: `function safeRender() {
  try {
    render();
  } catch (err) {
    root.textContent = 'Something went wrong';
  }
}`,
    whyItMatters:
      "React's error boundary (catching a render error in a subtree) has no clean vanilla equivalent — the nearest analog is a try/catch wrapped around your whole render() call that falls back to an error view; call this out explicitly rather than translating it as if a direct equivalent exists. Separately: Carousel, Kanban, virtualized lists, and Tooltip positioning are won or lost on box-model/flexbox/absolute-positioning fluency as much as on JS — don't neglect CSS layout practice alongside these.",
    starterReact: `import { Component } from "react";

class ErrorBoundary extends Component {
  // TODO: catch render errors in children and show "Something went wrong" instead
  render() {
    return this.props.children;
  }
}

function Profile({ user }) {
  return <h1>Hello, {user.name}</h1>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Profile user={null} />
    </ErrorBoundary>
  );
}
`,
    starterVanilla: `<div id="app"></div>

<script>
  const root = document.querySelector('#app');

  function render() {
    // Simulates a bug deep in your rendering code.
    const user = null;
    root.innerHTML = \`<h1>Hello, \${user.name}</h1>\`;
  }

  function safeRender() {
    // TODO: run render(), and if it throws, show "Something went wrong" in #app instead
    render();
  }

  safeRender();
</script>
`,
    hints: [
      'React only lets class components catch render errors in their children; vanilla has nothing built in, so the catch has to wrap the call to render() itself.',
      'React: add state = { hasError: false } and static getDerivedStateFromError() { return { hasError: true } }, then render the fallback when hasError. Vanilla: try { render() } catch { root.textContent = "Something went wrong" }.',
    ],
    testsVanilla: `test('a render error shows the fallback view', () => {
  expect(container.querySelector('#app').textContent).toContain('Something went wrong');
});`,
    testsReact: `test('a render error shows the fallback view', () => {
  const original = console.error;
  console.error = () => {};
  try {
    render(<App />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  } finally {
    console.error = original;
  }
});`,
  },
]
