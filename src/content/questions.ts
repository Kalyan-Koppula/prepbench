export type Difficulty = 'Easy' | 'Medium' | 'Hard'

export interface Question {
  id: string
  title: string
  difficulty: Difficulty
  category: string
  problem: string
  requirements: string[]
  edgeCases: string[]
  starterReact: string
  starterVanilla: string
  solutionReact: string
  solutionVanilla: string
}

const PLACEHOLDER_SOLUTION_REACT = `// Solution not written yet — scheduled for a later content pass.
export default function App() {
  return <p>Solution coming soon.</p>;
}
`

const PLACEHOLDER_SOLUTION_VANILLA = `<!doctype html>
<html>
  <body style="font-family: sans-serif;">
    <p>Solution coming soon.</p>
  </body>
</html>
`

export const questions: Question[] = [
  {
    id: 'todo-list',
    title: 'Todo List',
    difficulty: 'Easy',
    category: 'State & lists',
    problem:
      'Build a todo list where a user can add a task, mark it complete, delete it, and filter by All / Active / Completed.',
    requirements: [
      'Input + "Add" (or Enter key) creates a todo.',
      'Checkbox toggles complete with a strikethrough style.',
      'Delete removes it.',
      'Filter buttons change which subset is shown.',
      'Show a live count of remaining active todos.',
    ],
    edgeCases: [
      'Empty input should not add a todo.',
      'Whitespace-only input rejected.',
      'List persists across a page refresh (localStorage).',
    ],
    starterReact: `import { useState } from "react";

export default function App() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState("");

  // TODO: add, toggle, delete, filter, persist to localStorage

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 360, margin: "24px auto" }}>
      <h1>Todo List</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task" />
        <button>Add</button>
      </div>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {todos.map((todo) => (
          <li key={todo.id}>{todo.text}</li>
        ))}
      </ul>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 360px; margin: 24px auto; }
      ul { list-style: none; padding: 0; }
      li { display: flex; gap: 8px; align-items: center; }
      .done { text-decoration: line-through; }
    </style>
  </head>
  <body>
    <h1>Todo List</h1>
    <div>
      <input id="input" placeholder="Add a task" />
      <button id="add">Add</button>
    </div>
    <div id="filters">
      <button data-filter="all">all</button>
      <button data-filter="active">active</button>
      <button data-filter="completed">completed</button>
    </div>
    <ul id="list"></ul>
    <p id="count"></p>
    <script>
      let todos = [];
      let filter = "all";

      // TODO: add, toggle, delete, filter, persist to localStorage, render()

      function render() {}
      render();
    </script>
  </body>
</html>
`,
    solutionReact: `import { useEffect, useState } from "react";

const STORAGE_KEY = "todo-list-todos";

export default function App() {
  const [todos, setTodos] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  });
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

  function addTodo() {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTodos((t) => [...t, { id: Date.now(), text: trimmed, done: false }]);
    setText("");
  }

  function toggleTodo(id) {
    setTodos((t) => t.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo)));
  }

  function deleteTodo(id) {
    setTodos((t) => t.filter((todo) => todo.id !== id));
  }

  const visible = todos.filter((t) => {
    if (filter === "active") return !t.done;
    if (filter === "completed") return t.done;
    return true;
  });
  const remaining = todos.filter((t) => !t.done).length;

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 360, margin: "24px auto" }}>
      <h1>Todo List</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addTodo()}
          placeholder="Add a task"
        />
        <button onClick={addTodo}>Add</button>
      </div>
      <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
        {["all", "active", "completed"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} style={{ fontWeight: filter === f ? "bold" : "normal" }}>
            {f}
          </button>
        ))}
      </div>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {visible.map((todo) => (
          <li key={todo.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={todo.done} onChange={() => toggleTodo(todo.id)} />
            <span style={{ textDecoration: todo.done ? "line-through" : "none", flex: 1 }}>{todo.text}</span>
            <button onClick={() => deleteTodo(todo.id)}>x</button>
          </li>
        ))}
      </ul>
      <p>{remaining} remaining</p>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 360px; margin: 24px auto; }
      ul { list-style: none; padding: 0; }
      li { display: flex; gap: 8px; align-items: center; }
      .done { text-decoration: line-through; }
      button.active { font-weight: bold; }
    </style>
  </head>
  <body>
    <h1>Todo List</h1>
    <div>
      <input id="input" placeholder="Add a task" />
      <button id="add">Add</button>
    </div>
    <div id="filters">
      <button data-filter="all" class="active">all</button>
      <button data-filter="active">active</button>
      <button data-filter="completed">completed</button>
    </div>
    <ul id="list"></ul>
    <p id="count"></p>
    <script>
      const STORAGE_KEY = "todo-list-todos";
      let todos = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      let filter = "all";

      const input = document.getElementById("input");
      const list = document.getElementById("list");
      const count = document.getElementById("count");

      document.getElementById("add").addEventListener("click", addTodo);
      input.addEventListener("keydown", (e) => e.key === "Enter" && addTodo());
      document.getElementById("filters").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-filter]");
        if (!btn) return;
        filter = btn.dataset.filter;
        render();
      });
      list.addEventListener("click", (e) => {
        const li = e.target.closest("[data-id]");
        if (!li) return;
        const id = Number(li.dataset.id);
        if (e.target.matches("input[type=checkbox]")) toggle(id);
        if (e.target.matches("button")) remove(id);
      });

      function addTodo() {
        const text = input.value.trim();
        if (!text) return;
        todos.push({ id: Date.now(), text, done: false });
        input.value = "";
        save();
      }
      function toggle(id) {
        todos = todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
        save();
      }
      function remove(id) {
        todos = todos.filter((t) => t.id !== id);
        save();
      }
      function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
        render();
      }
      function render() {
        const visible = todos.filter((t) =>
          filter === "active" ? !t.done : filter === "completed" ? t.done : true
        );
        list.innerHTML = visible
          .map(
            (t) => \`<li data-id="\${t.id}">
              <input type="checkbox" \${t.done ? "checked" : ""} />
              <span class="\${t.done ? "done" : ""}" style="flex:1">\${t.text}</span>
              <button>x</button>
            </li>\`
          )
          .join("");
        count.textContent = \`\${todos.filter((t) => !t.done).length} remaining\`;
        document.querySelectorAll("[data-filter]").forEach((b) => {
          b.classList.toggle("active", b.dataset.filter === filter);
        });
      }
      render();
    </script>
  </body>
</html>
`,
  },
  {
    id: 'tabs',
    title: 'Tabs',
    difficulty: 'Easy',
    category: 'Conditional rendering',
    problem: "Build a tab strip where clicking a tab shows only that tab's panel.",
    requirements: [
      'Exactly one tab active at a time.',
      'Active tab visually distinct.',
      'Content panels swap without a page reload.',
      'Keyboard arrow-left/right moves focus between tabs (a11y).',
    ],
    edgeCases: ['First tab active by default.', 'Clicking the already-active tab is a no-op.'],
    starterReact: `import { useState } from "react";

const TABS = [
  { id: "one", label: "One", content: "Panel one" },
  { id: "two", label: "Two", content: "Panel two" },
  { id: "three", label: "Three", content: "Panel three" },
];

export default function App() {
  const [active, setActive] = useState(TABS[0].id);

  // TODO: swap panel on click, keyboard arrow-key navigation between tabs

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      <div role="tablist" style={{ display: "flex", gap: 8 }}>
        {TABS.map((tab) => (
          <button key={tab.id} role="tab">
            {tab.label}
          </button>
        ))}
      </div>
      <div style={{ padding: 16, border: "1px solid #ccc" }}>{TABS[0].content}</div>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 400px; margin: 24px auto; }
      [role="tablist"] { display: flex; gap: 8px; }
      .panel { padding: 16px; border: 1px solid #ccc; }
      [aria-selected="true"] { font-weight: bold; }
    </style>
  </head>
  <body>
    <div role="tablist" id="tabs">
      <button role="tab" data-id="one" aria-selected="true">One</button>
      <button role="tab" data-id="two">Two</button>
      <button role="tab" data-id="three">Three</button>
    </div>
    <div class="panel" id="panel">Panel one</div>
    <script>
      const panels = { one: "Panel one", two: "Panel two", three: "Panel three" };
      // TODO: click + keyboard arrow-key navigation, swap active tab/panel
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'accordion',
    title: 'Accordion',
    difficulty: 'Easy',
    category: 'Conditional rendering',
    problem: "Build a vertically stacked accordion of 4+ items where clicking a header expands/collapses its body.",
    requirements: [
      'Support a singleOpen mode (opening one closes the others) and a multiOpen mode (independent) — toggle should be configurable.',
      'Smooth expand/collapse (height transition, not just show/hide).',
    ],
    edgeCases: [
      "Clicking an already-open item's header closes it.",
      'Works with items of varying content length.',
    ],
    starterReact: `import { useState } from "react";

const ITEMS = [
  { id: "a", title: "Item A", body: "Content for A" },
  { id: "b", title: "Item B", body: "Content for B" },
  { id: "c", title: "Item C", body: "Content for C" },
  { id: "d", title: "Item D", body: "Content for D" },
];

export default function App() {
  const [openIds, setOpenIds] = useState([]);

  // TODO: toggle open/closed, singleOpen vs multiOpen mode, height transition

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      {ITEMS.map((item) => (
        <div key={item.id} style={{ borderBottom: "1px solid #ccc" }}>
          <button style={{ width: "100%", textAlign: "left" }}>{item.title}</button>
        </div>
      ))}
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 400px; margin: 24px auto; }
      .item { border-bottom: 1px solid #ccc; }
      .header { width: 100%; text-align: left; }
      .body { overflow: hidden; height: 0; transition: height 0.2s; }
    </style>
  </head>
  <body id="accordion"></body>
  <script>
    const items = [
      { id: "a", title: "Item A", body: "Content for A" },
      { id: "b", title: "Item B", body: "Content for B" },
      { id: "c", title: "Item C", body: "Content for C" },
      { id: "d", title: "Item D", body: "Content for D" },
    ];
    const mode = "singleOpen"; // or "multiOpen"

    // TODO: render items, toggle open/closed per mode, height transition
  </script>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'star-rating',
    title: 'Star Rating',
    difficulty: 'Easy',
    category: 'Event handling',
    problem: 'Build a 5-star rating widget: hover previews the rating, click commits it.',
    requirements: [
      'Hovering star N highlights stars 1..N.',
      'Moving the mouse away without clicking reverts to the last committed rating.',
      'Clicking commits and persists the rating.',
      'Display the current numeric rating as text.',
    ],
    edgeCases: ['Keyboard accessible (arrow keys to change, Enter/Space to commit).', 'Half-star not required.'],
    starterReact: `import { useState } from "react";

export default function App() {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);

  // TODO: hover preview, click to commit, keyboard support

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} style={{ fontSize: 28, cursor: "pointer" }}>
          {n <= rating ? "★" : "☆"}
        </span>
      ))}
      <p>Rating: {rating}</p>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      .star { font-size: 28px; cursor: pointer; }
    </style>
  </head>
  <body>
    <div id="stars"></div>
    <p id="rating">Rating: 0</p>
    <script>
      let rating = 0;
      // TODO: hover preview, click to commit, keyboard support, render()
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'debounced-autocomplete',
    title: 'Debounced Autocomplete',
    difficulty: 'Medium',
    category: 'Data fetching + timing',
    problem: 'Build a search input that fetches and shows suggestions as the user types, without firing a request on every keystroke.',
    requirements: [
      'Debounce input by ~300ms before fetching.',
      'Show a loading state while a request is in flight.',
      'Clicking a suggestion fills the input and closes the list.',
      'Keyboard up/down navigates suggestions, Enter selects.',
    ],
    edgeCases: [
      'A stale response from an earlier keystroke must never overwrite a newer one (race condition — see Primitives 3.5).',
      'Empty query clears the list.',
      'No results shows an explicit "No results" state.',
    ],
    starterReact: `import { useState } from "react";

const FRUITS = ["apple", "apricot", "banana", "blueberry", "cherry", "cranberry", "grape", "mango"];

function mockFetch(query) {
  return new Promise((resolve) =>
    setTimeout(() => resolve(FRUITS.filter((f) => f.includes(query.toLowerCase()))), 400)
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // TODO: debounce ~300ms, guard stale responses, keyboard nav, no-results state

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 320, margin: "24px auto" }}>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search fruit" />
      {loading && <p>Loading…</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 320px; margin: 24px auto; }
      ul { list-style: none; padding: 0; }
    </style>
  </head>
  <body>
    <input id="query" placeholder="Search fruit" />
    <p id="status"></p>
    <ul id="results"></ul>
    <script>
      const FRUITS = ["apple", "apricot", "banana", "blueberry", "cherry", "cranberry", "grape", "mango"];
      function mockFetch(query) {
        return new Promise((resolve) =>
          setTimeout(() => resolve(FRUITS.filter((f) => f.includes(query.toLowerCase()))), 400)
        );
      }
      // TODO: debounce ~300ms, guard stale responses, keyboard nav, no-results state
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'infinite-scroll',
    title: 'Infinite Scroll',
    difficulty: 'Medium',
    category: 'Data fetching + DOM events',
    problem: 'Build a list that loads the next page of items automatically as the user scrolls near the bottom.',
    requirements: [
      'Use an IntersectionObserver (or scroll-position check) on a sentinel element.',
      'Show a loading indicator while fetching the next page.',
      'Stop requesting once all pages are exhausted.',
    ],
    edgeCases: [
      'Rapid scrolling must not fire duplicate requests for the same page.',
      'Component/page teardown must disconnect the observer (cleanup).',
    ],
    starterReact: `import { useState } from "react";

const TOTAL_PAGES = 5;

function mockFetchPage(page) {
  return new Promise((resolve) =>
    setTimeout(() => resolve(Array.from({ length: 10 }, (_, i) => \`Item \${(page - 1) * 10 + i + 1}\`)), 400)
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // TODO: IntersectionObserver on a sentinel, load next page, stop at TOTAL_PAGES, cleanup

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 320, margin: "24px auto", height: 300, overflow: "auto" }}>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {loading && <p>Loading…</p>}
      <div id="sentinel" style={{ height: 1 }} />
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 320px; margin: 24px auto; }
      #list { list-style: none; padding: 0; height: 300px; overflow: auto; }
    </style>
  </head>
  <body>
    <ul id="list"></ul>
    <p id="status"></p>
    <script>
      const TOTAL_PAGES = 5;
      function mockFetchPage(page) {
        return new Promise((resolve) =>
          setTimeout(() => resolve(Array.from({ length: 10 }, (_, i) => \`Item \${(page - 1) * 10 + i + 1}\`)), 400)
        );
      }
      // TODO: IntersectionObserver on a sentinel row, load next page, stop at TOTAL_PAGES, cleanup
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'paginated-sortable-table',
    title: 'Paginated & Sortable Table',
    difficulty: 'Medium',
    category: 'Lists + derived state',
    problem: 'Build a data table (10+ rows of mock data) with column-header sorting and page-size-based pagination.',
    requirements: [
      'Clicking a column header sorts ascending, clicking again sorts descending, a third click clears the sort.',
      'Page controls (prev/next + page numbers) navigate pages.',
      'Sorting applies before pagination.',
    ],
    edgeCases: ['Sorting resets the current page to 1.', 'Empty dataset shows an explicit empty state.'],
    starterReact: `import { useState } from "react";

const ROWS = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  name: \`Person \${i + 1}\`,
  age: 20 + ((i * 7) % 40),
}));
const PAGE_SIZE = 5;

export default function App() {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(null); // { key, direction }

  // TODO: sort on header click (asc -> desc -> none), paginate, reset page on sort

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Age</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.slice(0, PAGE_SIZE).map((row) => (
            <tr key={row.id}>
              <td>{row.name}</td>
              <td>{row.age}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 400px; margin: 24px auto; }
      table { width: 100%; border-collapse: collapse; }
      th { cursor: pointer; }
    </style>
  </head>
  <body>
    <table>
      <thead>
        <tr><th data-key="name">Name</th><th data-key="age">Age</th></tr>
      </thead>
      <tbody id="rows"></tbody>
    </table>
    <div id="pager"></div>
    <script>
      const ROWS = Array.from({ length: 23 }, (_, i) => ({
        id: i + 1,
        name: \`Person \${i + 1}\`,
        age: 20 + ((i * 7) % 40),
      }));
      const PAGE_SIZE = 5;
      // TODO: sort on header click (asc -> desc -> none), paginate, reset page on sort
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'modal-focus-trap',
    title: 'Modal Dialog with Focus Trap',
    difficulty: 'Medium',
    category: 'Side effects + accessibility',
    problem: 'Build a modal that opens from a button, traps keyboard focus while open, and closes on Escape, backdrop click, or a close button.',
    requirements: [
      "Focus moves into the modal on open and returns to the trigger button on close.",
      'Tab/Shift+Tab cycle only within the modal\'s focusable elements.',
      'Background content is inert (non-interactive) while open.',
    ],
    edgeCases: ['Escape key closes even if focus is deep inside the modal.', 'Scroll on the page body is locked while the modal is open.'],
    starterReact: `import { useState } from "react";

export default function App() {
  const [open, setOpen] = useState(false);

  // TODO: focus trap, return focus to trigger, Escape/backdrop close, lock body scroll

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <button onClick={() => setOpen(true)}>Open modal</button>
      {open && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)" }}>
          <div style={{ background: "white", padding: 24, margin: "80px auto", maxWidth: 300 }}>
            <h2>Modal</h2>
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: none; }
      .backdrop.open { display: block; }
      .modal { background: white; padding: 24px; margin: 80px auto; max-width: 300px; }
    </style>
  </head>
  <body>
    <button id="trigger">Open modal</button>
    <div class="backdrop" id="backdrop">
      <div class="modal" role="dialog">
        <h2>Modal</h2>
        <button id="close">Close</button>
      </div>
    </div>
    <script>
      // TODO: focus trap, return focus to trigger, Escape/backdrop close, lock body scroll
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'otp-input',
    title: 'OTP / PIN Input',
    difficulty: 'Medium',
    category: 'Event handling + refs',
    problem: 'Build a 6-box OTP input where typing a digit auto-advances to the next box.',
    requirements: [
      'Only single digits accepted per box.',
      'Typing auto-focuses the next box.',
      'Backspace on an empty box moves focus to and clears the previous box.',
      'Pasting a 6-digit string fills all boxes at once.',
    ],
    edgeCases: ['Non-numeric input rejected.', 'Final state exposes the full 6-digit code as one string for submission.'],
    starterReact: `import { useState } from "react";

export default function App() {
  const [digits, setDigits] = useState(Array(6).fill(""));

  // TODO: single-digit input, auto-advance, backspace navigation, paste handling

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px", display: "flex", gap: 8 }}>
      {digits.map((d, i) => (
        <input key={i} value={d} maxLength={1} style={{ width: 32, textAlign: "center" }} />
      ))}
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      #otp { display: flex; gap: 8px; }
      #otp input { width: 32px; text-align: center; }
    </style>
  </head>
  <body>
    <div id="otp"></div>
    <script>
      // TODO: render 6 boxes, single-digit input, auto-advance, backspace navigation, paste handling
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'nested-comments',
    title: 'Nested Comments Tree',
    difficulty: 'Hard',
    category: 'Recursion + external store',
    problem: 'Build a recursive comment thread (comments can have replies, which can have replies) with add-reply and collapse/expand per node.',
    requirements: [
      'Render arbitrarily deep nesting from a tree-shaped data structure.',
      'Each comment can be replied to inline.',
      'Each node can collapse its children.',
      'A shared store holds the whole tree so any node can mutate it.',
    ],
    edgeCases: [
      'Deleting a comment with children — define and implement one clear behavior (e.g. delete children too, or replace with "[deleted]").',
      'Very deep nesting should not break layout (indent cap or scroll).',
    ],
    starterReact: `import { useState } from "react";

const INITIAL = [
  { id: 1, text: "First comment", children: [{ id: 2, text: "A reply", children: [] }] },
];

function Comment({ node }) {
  // TODO: reply, collapse/expand, delete
  return (
    <div style={{ marginLeft: 16, borderLeft: "1px solid #ccc", paddingLeft: 8 }}>
      <p>{node.text}</p>
      {node.children.map((child) => (
        <Comment key={child.id} node={child} />
      ))}
    </div>
  );
}

export default function App() {
  const [tree] = useState(INITIAL);
  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      {tree.map((node) => (
        <Comment key={node.id} node={node} />
      ))}
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      .comment { margin-left: 16px; border-left: 1px solid #ccc; padding-left: 8px; }
    </style>
  </head>
  <body>
    <div id="thread"></div>
    <script>
      const store = {
        tree: [{ id: 1, text: "First comment", children: [{ id: 2, text: "A reply", children: [] }] }],
      };
      // TODO: recursive render, reply, collapse/expand, delete (define behavior for children)
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'kanban-dnd',
    title: 'Drag-and-Drop List (Kanban-style)',
    difficulty: 'Hard',
    category: 'Event handling + state',
    problem: 'Build 2–3 columns of cards that can be reordered within a column and moved between columns via drag-and-drop.',
    requirements: [
      'Visual indicator of the drop target while dragging.',
      'Drop reorders/moves the card.',
      'Underlying data model updates to match the new visual order.',
    ],
    edgeCases: [
      'Dropping outside any valid target is a no-op (card returns to origin).',
      'Works with the HTML5 drag-and-drop API (no external DnD library required).',
    ],
    starterReact: `import { useState } from "react";

const INITIAL = {
  todo: [{ id: "1", text: "Task 1" }, { id: "2", text: "Task 2" }],
  doing: [{ id: "3", text: "Task 3" }],
  done: [],
};

export default function App() {
  const [columns, setColumns] = useState(INITIAL);

  // TODO: draggable cards, dragover drop-target indicator, drop reorders/moves between columns

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px", display: "flex", gap: 16 }}>
      {Object.entries(columns).map(([key, cards]) => (
        <div key={key} style={{ width: 140, border: "1px solid #ccc", padding: 8 }}>
          <h3>{key}</h3>
          {cards.map((card) => (
            <div key={card.id} style={{ border: "1px solid #ddd", padding: 4, marginBottom: 4 }}>
              {card.text}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; display: flex; gap: 16px; }
      .column { width: 140px; border: 1px solid #ccc; padding: 8px; }
      .card { border: 1px solid #ddd; padding: 4px; margin-bottom: 4px; cursor: grab; }
      .column.drag-over { background: #f0f0f0; }
    </style>
  </head>
  <body id="board"></body>
  <script>
    const columns = {
      todo: [{ id: "1", text: "Task 1" }, { id: "2", text: "Task 2" }],
      doing: [{ id: "3", text: "Task 3" }],
      done: [],
    };
    // TODO: render columns, draggable cards, dragover indicator, drop reorders/moves
  </script>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
  {
    id: 'stopwatch-timer',
    title: 'Stopwatch / Countdown Timer',
    difficulty: 'Easy',
    category: 'Side effects + cleanup',
    problem:
      'Build a timer with Start, Pause, and Reset controls, displaying elapsed (stopwatch) or remaining (countdown — pick one, or support both via a mode toggle) time as mm:ss.',
    requirements: [
      'Start begins/resumes ticking every second.',
      'Pause halts ticking without resetting the value.',
      'Reset returns to 0 (or the configured countdown duration).',
    ],
    edgeCases: [
      'Rapid Start/Pause clicks must not create duplicate intervals (a classic cleanup bug).',
      'Countdown mode must stop and signal at 0, not go negative.',
    ],
    starterReact: `import { useState } from "react";

function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return \`\${m}:\${s}\`;
}

export default function App() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  // TODO: interval tick while running, cleanup on pause/unmount, reset

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <h1>{formatTime(seconds)}</h1>
      <button>Start</button>
      <button>Pause</button>
      <button>Reset</button>
    </div>
  );
}
`,
    starterVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
    </style>
  </head>
  <body>
    <h1 id="display">00:00</h1>
    <button id="start">Start</button>
    <button id="pause">Pause</button>
    <button id="reset">Reset</button>
    <script>
      let seconds = 0;
      let intervalId = null;
      // TODO: start/pause/reset, guard against duplicate intervals, format mm:ss
    </script>
  </body>
</html>
`,
    solutionReact: PLACEHOLDER_SOLUTION_REACT,
    solutionVanilla: PLACEHOLDER_SOLUTION_VANILLA,
  },
]
