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
  testsReact?: string // Testing-Library-style test file, run via SandpackTests (Section 11.2)
  testsVanilla?: string // runs in the parent against the preview iframe (Section 11.1)
}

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
    solutionReact: `import { useRef, useState } from "react";

const TABS = [
  { id: "one", label: "One", content: "Panel one" },
  { id: "two", label: "Two", content: "Panel two" },
  { id: "three", label: "Three", content: "Panel three" },
];

export default function App() {
  const [active, setActive] = useState(TABS[0].id);
  const tabRefs = useRef([]);

  function onKeyDown(e, index) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    setActive(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  const activeTab = TABS.find((t) => t.id === active);

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      <div role="tablist" style={{ display: "flex", gap: 8 }}>
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => (tabRefs.current[index] = el)}
            role="tab"
            aria-selected={tab.id === active}
            tabIndex={tab.id === active ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={(e) => onKeyDown(e, index)}
            style={{ fontWeight: tab.id === active ? "bold" : "normal" }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div style={{ padding: 16, border: "1px solid #ccc" }}>{activeTab.content}</div>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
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
      <button role="tab" data-id="one" aria-selected="true" tabindex="0">One</button>
      <button role="tab" data-id="two" aria-selected="false" tabindex="-1">Two</button>
      <button role="tab" data-id="three" aria-selected="false" tabindex="-1">Three</button>
    </div>
    <div class="panel" id="panel">Panel one</div>
    <script>
      const panels = { one: "Panel one", two: "Panel two", three: "Panel three" };
      const tabsEl = document.getElementById("tabs");
      const tabs = Array.from(tabsEl.querySelectorAll('[role="tab"]'));
      const panel = document.getElementById("panel");

      tabsEl.addEventListener("click", (e) => {
        const tab = e.target.closest('[role="tab"]');
        if (!tab) return;
        activate(tab);
      });
      tabsEl.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const index = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
        const delta = e.key === "ArrowRight" ? 1 : -1;
        const next = tabs[(index + delta + tabs.length) % tabs.length];
        activate(next);
        next.focus();
      });

      function activate(tab) {
        tabs.forEach((t) => {
          const isActive = t === tab;
          t.setAttribute("aria-selected", String(isActive));
          t.tabIndex = isActive ? 0 : -1;
        });
        panel.textContent = panels[tab.dataset.id];
      }
    </script>
  </body>
</html>
`,
  },
  {
    id: 'accordion',
    title: 'Accordion',
    difficulty: 'Easy',
    category: 'Conditional rendering',
    problem: 'Build a vertically stacked accordion of 4+ items where clicking a header expands/collapses its body.',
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
    solutionReact: `import { useState } from "react";

const ITEMS = [
  { id: "a", title: "Item A", body: "Content for A" },
  { id: "b", title: "Item B", body: "Content for B. A little longer to prove variable height works." },
  { id: "c", title: "Item C", body: "Content for C" },
  { id: "d", title: "Item D", body: "Content for D" },
];

const MODE = "singleOpen"; // or "multiOpen"

export default function App() {
  const [openIds, setOpenIds] = useState([]);

  function toggle(id) {
    setOpenIds((prev) => {
      const isOpen = prev.includes(id);
      if (MODE === "singleOpen") return isOpen ? [] : [id];
      return isOpen ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      {ITEMS.map((item) => {
        const isOpen = openIds.includes(item.id);
        return (
          <div key={item.id} style={{ borderBottom: "1px solid #ccc" }}>
            <button
              onClick={() => toggle(item.id)}
              aria-expanded={isOpen}
              style={{ width: "100%", textAlign: "left", padding: "8px 0" }}
            >
              {item.title}
            </button>
            <div style={{ maxHeight: isOpen ? 200 : 0, overflow: "hidden", transition: "max-height 0.2s ease" }}>
              <p style={{ padding: "0 0 8px" }}>{item.body}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 400px; margin: 24px auto; }
      .item { border-bottom: 1px solid #ccc; }
      .header { width: 100%; text-align: left; padding: 8px 0; background: none; border: none; font: inherit; cursor: pointer; }
      .body { overflow: hidden; max-height: 0; transition: max-height 0.2s ease; }
      .body p { padding: 0 0 8px; margin: 0; }
    </style>
  </head>
  <body id="accordion"></body>
  <script>
    const items = [
      { id: "a", title: "Item A", body: "Content for A" },
      { id: "b", title: "Item B", body: "Content for B. A little longer to prove variable height works." },
      { id: "c", title: "Item C", body: "Content for C" },
      { id: "d", title: "Item D", body: "Content for D" },
    ];
    const mode = "singleOpen"; // or "multiOpen"
    let openIds = [];

    const root = document.getElementById("accordion");
    root.innerHTML = items
      .map(
        (item) => \`<div class="item" data-id="\${item.id}">
          <button class="header" aria-expanded="false">\${item.title}</button>
          <div class="body"><p>\${item.body}</p></div>
        </div>\`
      )
      .join("");

    root.addEventListener("click", (e) => {
      const header = e.target.closest(".header");
      if (!header) return;
      const id = header.closest("[data-id]").dataset.id;
      const isOpen = openIds.includes(id);
      openIds =
        mode === "singleOpen"
          ? isOpen
            ? []
            : [id]
          : isOpen
            ? openIds.filter((x) => x !== id)
            : [...openIds, id];
      render();
    });

    function render() {
      root.querySelectorAll("[data-id]").forEach((el) => {
        const isOpen = openIds.includes(el.dataset.id);
        const header = el.querySelector(".header");
        const body = el.querySelector(".body");
        header.setAttribute("aria-expanded", String(isOpen));
        body.style.maxHeight = isOpen ? body.scrollHeight + "px" : "0px";
      });
    }
  </script>
</html>
`,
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
    solutionReact: `import { useState } from "react";

export default function App() {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const displayed = hovered || rating;

  function commit(value) {
    setRating(Math.max(0, Math.min(5, value)));
  }

  function onKeyDown(e) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      commit(rating + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      commit(rating - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commit(hovered || rating);
    }
  }

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <div
        role="slider"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={rating}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            onMouseEnter={() => setHovered(n)}
            onClick={() => commit(n)}
            style={{ fontSize: 28, cursor: "pointer", color: n <= displayed ? "#f5a623" : "#ccc" }}
          >
            {n <= displayed ? "★" : "☆"}
          </span>
        ))}
      </div>
      <p>Rating: {rating}</p>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      .star { font-size: 28px; cursor: pointer; color: #ccc; }
      .star.filled { color: #f5a623; }
    </style>
  </head>
  <body>
    <div id="stars" role="slider" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0" tabindex="0"></div>
    <p id="rating">Rating: 0</p>
    <script>
      let rating = 0;
      let hovered = 0;
      const starsEl = document.getElementById("stars");
      const ratingEl = document.getElementById("rating");

      starsEl.innerHTML = [1, 2, 3, 4, 5].map((n) => \`<span class="star" data-n="\${n}">☆</span>\`).join("");
      const stars = Array.from(starsEl.querySelectorAll(".star"));

      starsEl.addEventListener("mouseover", (e) => {
        const star = e.target.closest(".star");
        if (!star) return;
        hovered = Number(star.dataset.n);
        render();
      });
      starsEl.addEventListener("mouseleave", () => {
        hovered = 0;
        render();
      });
      starsEl.addEventListener("click", (e) => {
        const star = e.target.closest(".star");
        if (!star) return;
        commit(Number(star.dataset.n));
      });
      starsEl.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          commit(rating + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          commit(rating - 1);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          commit(hovered || rating);
        }
      });

      function commit(value) {
        rating = Math.max(0, Math.min(5, value));
        starsEl.setAttribute("aria-valuenow", String(rating));
        render();
      }
      function render() {
        const displayed = hovered || rating;
        stars.forEach((s) => {
          const n = Number(s.dataset.n);
          s.classList.toggle("filled", n <= displayed);
          s.textContent = n <= displayed ? "★" : "☆";
        });
        ratingEl.textContent = \`Rating: \${rating}\`;
      }
      render();
    </script>
  </body>
</html>
`,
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
    solutionReact: `import { useEffect, useRef, useState } from "react";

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
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const requestId = useRef(0);
  const debounceRef = useRef();

  useEffect(() => {
    window.clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      const thisRequest = ++requestId.current;
      setLoading(true);
      const data = await mockFetch(query);
      if (thisRequest !== requestId.current) return; // stale response
      setResults(data);
      setLoading(false);
      setOpen(true);
      setHighlighted(-1);
    }, 300);
    return () => window.clearTimeout(debounceRef.current);
  }, [query]);

  function select(value) {
    setQuery(value);
    setOpen(false);
  }

  function onKeyDown(e) {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && highlighted >= 0) {
      e.preventDefault();
      select(results[highlighted]);
    }
  }

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 320, margin: "24px auto" }}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search fruit"
        style={{ width: "100%", boxSizing: "border-box" }}
      />
      {loading && <p>Loading…</p>}
      {open && !loading && results.length === 0 && <p>No results</p>}
      {open && !loading && results.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, border: "1px solid #ccc" }}>
          {results.map((r, i) => (
            <li
              key={r}
              onMouseDown={() => select(r)}
              style={{ padding: 4, background: i === highlighted ? "#eee" : "transparent", cursor: "pointer" }}
            >
              {r}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 320px; margin: 24px auto; }
      ul { list-style: none; padding: 0; border: 1px solid #ccc; margin: 0; }
      li { padding: 4px; cursor: pointer; }
      li.highlighted { background: #eee; }
      input { width: 100%; box-sizing: border-box; }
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

      const input = document.getElementById("query");
      const status = document.getElementById("status");
      const list = document.getElementById("results");

      let results = [];
      let highlighted = -1;
      let requestId = 0;
      let debounceId;

      input.addEventListener("input", () => {
        const query = input.value;
        window.clearTimeout(debounceId);
        if (!query.trim()) {
          results = [];
          status.textContent = "";
          render();
          return;
        }
        debounceId = window.setTimeout(async () => {
          const thisRequest = ++requestId;
          status.textContent = "Loading…";
          const data = await mockFetch(query);
          if (thisRequest !== requestId) return; // stale response
          results = data;
          highlighted = -1;
          status.textContent = results.length === 0 ? "No results" : "";
          render();
        }, 300);
      });

      input.addEventListener("keydown", (e) => {
        if (results.length === 0) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          highlighted = (highlighted + 1) % results.length;
          render();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          highlighted = (highlighted - 1 + results.length) % results.length;
          render();
        } else if (e.key === "Enter" && highlighted >= 0) {
          e.preventDefault();
          select(results[highlighted]);
        }
      });

      list.addEventListener("mousedown", (e) => {
        const li = e.target.closest("[data-value]");
        if (li) select(li.dataset.value);
      });

      function select(value) {
        input.value = value;
        results = [];
        render();
      }
      function render() {
        list.innerHTML = results
          .map((r, i) => \`<li data-value="\${r}" class="\${i === highlighted ? "highlighted" : ""}">\${r}</li>\`)
          .join("");
      }
    </script>
  </body>
</html>
`,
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
    solutionReact: `import { useEffect, useRef, useState } from "react";

const TOTAL_PAGES = 5;

function mockFetchPage(page) {
  return new Promise((resolve) =>
    setTimeout(() => resolve(Array.from({ length: 10 }, (_, i) => \`Item \${(page - 1) * 10 + i + 1}\`)), 400)
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef(null);
  const loadingRef = useRef(false);

  async function loadNextPage() {
    if (loadingRef.current || page >= TOTAL_PAGES) return;
    loadingRef.current = true;
    setLoading(true);
    const nextPage = page + 1;
    const data = await mockFetchPage(nextPage);
    setItems((prev) => [...prev, ...data]);
    setPage(nextPage);
    setLoading(false);
    loadingRef.current = false;
  }

  useEffect(() => {
    loadNextPage();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) loadNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line
  }, [page]);

  return (
    <div
      style={{ fontFamily: "sans-serif", maxWidth: 320, margin: "24px auto", height: 300, overflow: "auto", border: "1px solid #ccc" }}
    >
      <ul style={{ listStyle: "none", padding: 8, margin: 0 }}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {loading && <p style={{ textAlign: "center" }}>Loading…</p>}
      {page >= TOTAL_PAGES && <p style={{ textAlign: "center", color: "#888" }}>No more items</p>}
      <div ref={sentinelRef} style={{ height: 1 }} />
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 320px; margin: 24px auto; }
      #list { list-style: none; padding: 8px; margin: 0; height: 300px; overflow: auto; border: 1px solid #ccc; }
      #status { text-align: center; color: #888; }
    </style>
  </head>
  <body>
    <ul id="list">
      <li id="sentinel" style="height: 1px; padding: 0;"></li>
    </ul>
    <p id="status"></p>
    <script>
      const TOTAL_PAGES = 5;
      function mockFetchPage(page) {
        return new Promise((resolve) =>
          setTimeout(() => resolve(Array.from({ length: 10 }, (_, i) => \`Item \${(page - 1) * 10 + i + 1}\`)), 400)
        );
      }

      const list = document.getElementById("list");
      const status = document.getElementById("status");
      const sentinel = document.getElementById("sentinel");

      let page = 0;
      let loading = false;

      async function loadNextPage() {
        if (loading || page >= TOTAL_PAGES) return;
        loading = true;
        status.textContent = "Loading…";
        const data = await mockFetchPage(page + 1);
        page += 1;
        const fragment = document.createDocumentFragment();
        data.forEach((item) => {
          const li = document.createElement("li");
          li.textContent = item;
          fragment.appendChild(li);
        });
        list.insertBefore(fragment, sentinel);
        loading = false;
        status.textContent = page >= TOTAL_PAGES ? "No more items" : "";
        if (page >= TOTAL_PAGES) observer.disconnect();
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) loadNextPage();
        },
        { root: list }
      );
      observer.observe(sentinel);

      loadNextPage();

      // on teardown (e.g. removing this widget from the page):
      function destroy() {
        observer.disconnect();
      }
    </script>
  </body>
</html>
`,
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
    solutionReact: `import { useMemo, useState } from "react";

const ROWS = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  name: \`Person \${i + 1}\`,
  age: 20 + ((i * 7) % 40),
}));
const PAGE_SIZE = 5;
const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "age", label: "Age" },
];

export default function App() {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(null); // { key, direction: 'asc' | 'desc' }

  function onHeaderClick(key) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return null;
    });
    setPage(1);
  }

  const sorted = useMemo(() => {
    if (!sort) return ROWS;
    const copy = [...ROWS];
    copy.sort((a, b) => {
      const result = a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0;
      return sort.direction === "asc" ? result : -result;
    });
    return copy;
  }, [sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 400, margin: "24px auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                onClick={() => onHeaderClick(col.key)}
                style={{ cursor: "pointer", textAlign: "left", borderBottom: "1px solid #ccc" }}
              >
                {col.label}
                {sort?.key === col.key ? (sort.direction === "asc" ? " ▲" : " ▼") : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pageRows.length === 0 ? (
            <tr>
              <td colSpan={COLUMNS.length}>No data</td>
            </tr>
          ) : (
            pageRows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.age}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          Prev
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; max-width: 400px; margin: 24px auto; }
      table { width: 100%; border-collapse: collapse; }
      th { cursor: pointer; text-align: left; border-bottom: 1px solid #ccc; }
      #pager { display: flex; justify-content: space-between; margin-top: 8px; }
    </style>
  </head>
  <body>
    <table>
      <thead>
        <tr>
          <th data-key="name">Name</th>
          <th data-key="age">Age</th>
        </tr>
      </thead>
      <tbody id="rows"></tbody>
    </table>
    <div id="pager">
      <button id="prev">Prev</button>
      <span id="pageInfo"></span>
      <button id="next">Next</button>
    </div>
    <script>
      const ROWS = Array.from({ length: 23 }, (_, i) => ({
        id: i + 1,
        name: \`Person \${i + 1}\`,
        age: 20 + ((i * 7) % 40),
      }));
      const PAGE_SIZE = 5;

      let page = 1;
      let sort = null; // { key, direction }

      document.querySelector("thead").addEventListener("click", (e) => {
        const th = e.target.closest("th");
        if (!th) return;
        const key = th.dataset.key;
        if (!sort || sort.key !== key) sort = { key, direction: "asc" };
        else if (sort.direction === "asc") sort = { key, direction: "desc" };
        else sort = null;
        page = 1;
        render();
      });
      document.getElementById("prev").addEventListener("click", () => {
        page -= 1;
        render();
      });
      document.getElementById("next").addEventListener("click", () => {
        page += 1;
        render();
      });

      function getSorted() {
        if (!sort) return ROWS;
        const copy = [...ROWS];
        copy.sort((a, b) => {
          const result = a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0;
          return sort.direction === "asc" ? result : -result;
        });
        return copy;
      }

      function render() {
        const sorted = getSorted();
        const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
        page = Math.min(page, totalPages);
        const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

        document.getElementById("rows").innerHTML =
          pageRows.length === 0
            ? \`<tr><td colspan="2">No data</td></tr>\`
            : pageRows.map((r) => \`<tr><td>\${r.name}</td><td>\${r.age}</td></tr>\`).join("");

        document.querySelectorAll("th").forEach((th) => {
          const key = th.dataset.key;
          const arrow = sort?.key === key ? (sort.direction === "asc" ? " ▲" : " ▼") : "";
          th.textContent = (key === "name" ? "Name" : "Age") + arrow;
        });

        document.getElementById("pageInfo").textContent = \`Page \${page} of \${totalPages}\`;
        document.getElementById("prev").disabled = page === 1;
        document.getElementById("next").disabled = page === totalPages;
      }
      render();
    </script>
  </body>
</html>
`,
  },
  {
    id: 'modal-focus-trap',
    title: 'Modal Dialog with Focus Trap',
    difficulty: 'Medium',
    category: 'Side effects + accessibility',
    problem: 'Build a modal that opens from a button, traps keyboard focus while open, and closes on Escape, backdrop click, or a close button.',
    requirements: [
      'Focus moves into the modal on open and returns to the trigger button on close.',
      "Tab/Shift+Tab cycle only within the modal's focusable elements.",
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
    solutionReact: `import { useEffect, useRef, useState } from "react";

export default function App() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const modalRef = useRef(null);

  function closeModal() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;

    const modal = modalRef.current;
    const focusable = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable[0]?.focus();

    document.body.style.overflow = "hidden";

    function onKeyDown(e) {
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (e.key !== "Tab") return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <button ref={triggerRef} onClick={() => setOpen(true)}>
        Open modal
      </button>
      {open && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)" }}
          onClick={(e) => e.target === e.currentTarget && closeModal()}
        >
          <div ref={modalRef} role="dialog" aria-modal="true" style={{ background: "white", padding: 24, margin: "80px auto", maxWidth: 300 }}>
            <h2>Modal</h2>
            <input placeholder="Focusable field" />
            <div style={{ marginTop: 12 }}>
              <button onClick={closeModal}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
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
      <div class="modal" role="dialog" aria-modal="true" id="modal">
        <h2>Modal</h2>
        <input placeholder="Focusable field" />
        <div style="margin-top: 12px">
          <button id="close">Close</button>
        </div>
      </div>
    </div>
    <script>
      const trigger = document.getElementById("trigger");
      const backdrop = document.getElementById("backdrop");
      const modal = document.getElementById("modal");
      let lastFocused = null;

      trigger.addEventListener("click", openModal);
      document.getElementById("close").addEventListener("click", closeModal);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
      });
      document.addEventListener("keydown", onKeyDown);

      function openModal() {
        lastFocused = document.activeElement;
        backdrop.classList.add("open");
        document.body.style.overflow = "hidden";
        getFocusable()[0]?.focus();
      }
      function closeModal() {
        backdrop.classList.remove("open");
        document.body.style.overflow = "";
        lastFocused?.focus();
      }
      function getFocusable() {
        return Array.from(modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'));
      }
      function onKeyDown(e) {
        if (!backdrop.classList.contains("open")) return;
        if (e.key === "Escape") {
          closeModal();
          return;
        }
        if (e.key !== "Tab") return;
        const focusable = getFocusable();
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    </script>
  </body>
</html>
`,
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
        <input key={i} defaultValue={d} maxLength={1} style={{ width: 32, textAlign: "center" }} />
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
    solutionReact: `import { useRef, useState } from "react";

export default function App() {
  const [digits, setDigits] = useState(Array(6).fill(""));
  const inputRefs = useRef([]);

  function setDigit(index, value) {
    if (value && !/^[0-9]$/.test(value)) return;
    const next = [...digits];
    next[index] = value;
    setDigits(next);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function onKeyDown(e, index) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    }
  }

  function onPaste(e) {
    const text = e.clipboardData.getData("text").replace(/\\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = Array(6).fill("");
    for (let i = 0; i < text.length; i++) next[i] = text[i];
    setDigits(next);
    inputRefs.current[Math.min(text.length, 5)]?.focus();
  }

  const code = digits.join("");

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <div style={{ display: "flex", gap: 8 }}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => (inputRefs.current[i] = el)}
            value={d}
            maxLength={1}
            inputMode="numeric"
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            onPaste={onPaste}
            style={{ width: 32, height: 40, textAlign: "center", fontSize: 18 }}
          />
        ))}
      </div>
      <p>Code: {code || "—"}</p>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      #otp { display: flex; gap: 8px; }
      #otp input { width: 32px; height: 40px; text-align: center; font-size: 18px; }
    </style>
  </head>
  <body>
    <div id="otp"></div>
    <p id="code">Code: —</p>
    <script>
      const otp = document.getElementById("otp");
      const codeEl = document.getElementById("code");
      const digits = Array(6).fill("");

      otp.innerHTML = digits.map((_, i) => \`<input data-i="\${i}" maxlength="1" inputmode="numeric" />\`).join("");
      const inputs = Array.from(otp.querySelectorAll("input"));

      otp.addEventListener("input", (e) => {
        const input = e.target;
        const i = Number(input.dataset.i);
        const value = input.value;
        if (value && !/^[0-9]$/.test(value)) {
          input.value = digits[i];
          return;
        }
        digits[i] = value;
        updateCode();
        if (value && i < 5) inputs[i + 1].focus();
      });

      otp.addEventListener("keydown", (e) => {
        const i = Number(e.target.dataset.i);
        if (e.key === "Backspace" && !digits[i] && i > 0) {
          digits[i - 1] = "";
          inputs[i - 1].value = "";
          inputs[i - 1].focus();
          updateCode();
        }
      });

      otp.addEventListener("paste", (e) => {
        const text = e.clipboardData.getData("text").replace(/\\D/g, "").slice(0, 6);
        if (!text) return;
        e.preventDefault();
        for (let i = 0; i < 6; i++) {
          digits[i] = text[i] || "";
          inputs[i].value = digits[i];
        }
        inputs[Math.min(text.length, 5)].focus();
        updateCode();
      });

      function updateCode() {
        const code = digits.join("");
        codeEl.textContent = \`Code: \${code || "—"}\`;
      }
    </script>
  </body>
</html>
`,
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
    solutionReact: `import { useState } from "react";

let idCounter = 100;
const INITIAL = [
  {
    id: 1,
    text: "First comment",
    collapsed: false,
    deleted: false,
    children: [{ id: 2, text: "A reply", collapsed: false, deleted: false, children: [] }],
  },
];
const MAX_INDENT = 6;

function addReply(tree, targetId, text) {
  return tree.map((node) => {
    if (node.id === targetId) {
      return { ...node, children: [...node.children, { id: ++idCounter, text, collapsed: false, deleted: false, children: [] }] };
    }
    return { ...node, children: addReply(node.children, targetId, text) };
  });
}

function toggleCollapse(tree, targetId) {
  return tree.map((node) => {
    if (node.id === targetId) return { ...node, collapsed: !node.collapsed };
    return { ...node, children: toggleCollapse(node.children, targetId) };
  });
}

// Deleting a comment keeps its children but replaces its own text — the
// simplest well-defined behavior that doesn't silently orphan a whole subtree.
function deleteComment(tree, targetId) {
  return tree.map((node) => {
    if (node.id === targetId) return { ...node, text: "[deleted]", deleted: true };
    return { ...node, children: deleteComment(node.children, targetId) };
  });
}

function Comment({ node, depth, onReply, onToggle, onDelete }) {
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState("");
  const indent = Math.min(depth, MAX_INDENT) * 16;

  return (
    <div style={{ marginLeft: indent, borderLeft: "1px solid #ccc", paddingLeft: 8, marginTop: 8 }}>
      <p style={{ margin: 0, fontStyle: node.deleted ? "italic" : "normal", color: node.deleted ? "#999" : "inherit" }}>
        {node.text}
      </p>
      <div style={{ display: "flex", gap: 8, fontSize: 12 }}>
        {node.children.length > 0 && (
          <button onClick={() => onToggle(node.id)}>
            {node.collapsed ? \`Show \${node.children.length} replies\` : "Collapse"}
          </button>
        )}
        {!node.deleted && <button onClick={() => setReplying((r) => !r)}>Reply</button>}
        {!node.deleted && <button onClick={() => onDelete(node.id)}>Delete</button>}
      </div>
      {replying && (
        <div style={{ marginTop: 4 }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a reply" />
          <button
            onClick={() => {
              if (!draft.trim()) return;
              onReply(node.id, draft.trim());
              setDraft("");
              setReplying(false);
            }}
          >
            Post
          </button>
        </div>
      )}
      {!node.collapsed &&
        node.children.map((child) => (
          <Comment key={child.id} node={child} depth={depth + 1} onReply={onReply} onToggle={onToggle} onDelete={onDelete} />
        ))}
    </div>
  );
}

export default function App() {
  const [tree, setTree] = useState(INITIAL);

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px", maxHeight: 400, overflow: "auto" }}>
      {tree.map((node) => (
        <Comment
          key={node.id}
          node={node}
          depth={0}
          onReply={(id, text) => setTree((t) => addReply(t, id, text))}
          onToggle={(id) => setTree((t) => toggleCollapse(t, id))}
          onDelete={(id) => setTree((t) => deleteComment(t, id))}
        />
      ))}
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
      .comment { border-left: 1px solid #ccc; padding-left: 8px; margin-top: 8px; }
      .actions { display: flex; gap: 8px; font-size: 12px; }
      .deleted { font-style: italic; color: #999; }
      #thread { max-height: 400px; overflow: auto; }
    </style>
  </head>
  <body>
    <div id="thread"></div>
    <script>
      let idCounter = 100;
      const MAX_INDENT = 6;
      // Deleting keeps children but replaces the comment's own text — one
      // clear, well-defined behavior instead of silently orphaning a subtree.
      const store = {
        tree: [
          {
            id: 1,
            text: "First comment",
            collapsed: false,
            deleted: false,
            children: [{ id: 2, text: "A reply", collapsed: false, deleted: false, children: [] }],
          },
        ],
      };

      function findNode(nodes, id) {
        for (const node of nodes) {
          if (node.id === id) return node;
          const found = findNode(node.children, id);
          if (found) return found;
        }
        return null;
      }

      const root = document.getElementById("thread");

      function renderNode(node, depth) {
        const indent = Math.min(depth, MAX_INDENT) * 16;
        const childrenHtml = node.collapsed ? "" : node.children.map((c) => renderNode(c, depth + 1)).join("");
        return \`<div class="comment" data-id="\${node.id}" style="margin-left:\${indent}px">
          <p class="\${node.deleted ? "deleted" : ""}">\${node.text}</p>
          <div class="actions">
            \${node.children.length ? \`<button data-action="toggle">\${node.collapsed ? \`Show \${node.children.length} replies\` : "Collapse"}</button>\` : ""}
            \${!node.deleted ? '<button data-action="reply">Reply</button>' : ""}
            \${!node.deleted ? '<button data-action="delete">Delete</button>' : ""}
          </div>
          <div class="reply-form" data-for="\${node.id}" style="display:none; margin-top:4px;">
            <input type="text" placeholder="Write a reply" />
            <button data-action="post">Post</button>
          </div>
          \${childrenHtml}
        </div>\`;
      }

      function render() {
        root.innerHTML = store.tree.map((n) => renderNode(n, 0)).join("");
      }

      root.addEventListener("click", (e) => {
        const commentEl = e.target.closest(".comment");
        if (!commentEl) return;
        const id = Number(commentEl.dataset.id);
        const action = e.target.dataset.action;
        const node = findNode(store.tree, id);
        if (action === "toggle") {
          node.collapsed = !node.collapsed;
          render();
        } else if (action === "delete") {
          node.deleted = true;
          node.text = "[deleted]";
          render();
        } else if (action === "reply") {
          const form = commentEl.querySelector(\`.reply-form[data-for="\${id}"]\`);
          form.style.display = form.style.display === "none" ? "block" : "none";
        } else if (action === "post") {
          const form = e.target.closest(".reply-form");
          const input = form.querySelector("input");
          const text = input.value.trim();
          if (!text) return;
          node.children.push({ id: ++idCounter, text, collapsed: false, deleted: false, children: [] });
          render();
        }
      });

      render();
    </script>
  </body>
</html>
`,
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
    solutionReact: `import { useState } from "react";

const INITIAL = {
  todo: [{ id: "1", text: "Task 1" }, { id: "2", text: "Task 2" }],
  doing: [{ id: "3", text: "Task 3" }],
  done: [],
};

export default function App() {
  const [columns, setColumns] = useState(INITIAL);
  const [dropTarget, setDropTarget] = useState(null); // { col, index } — visual indicator only

  // The dragged card's identity travels on the DragEvent itself (dataTransfer),
  // not through component state: onDrop can fire before a prior setState from
  // dragstart/dragover has flushed (React batches updates across native drag
  // events), so reading "what's being dragged" back out of state at drop time
  // is unreliable. dataTransfer has no such timing dependency.
  function moveCard(sourceId, sourceCol, toCol, toIndex) {
    setColumns((prev) => {
      const fromCards = [...prev[sourceCol]];
      const cardIndex = fromCards.findIndex((c) => c.id === sourceId);
      if (cardIndex === -1) return prev;
      const [card] = fromCards.splice(cardIndex, 1);
      const toCards = sourceCol === toCol ? fromCards : [...prev[toCol]];
      const insertAt = Math.min(toIndex, toCards.length);
      toCards.splice(insertAt, 0, card);
      return {
        ...prev,
        [sourceCol]: sourceCol === toCol ? toCards : fromCards,
        [toCol]: toCards,
      };
    });
    setDropTarget(null);
  }

  function onDrop(e, toCol, toIndex) {
    e.preventDefault();
    e.stopPropagation();
    const data = JSON.parse(e.dataTransfer.getData("text/plain") || "null");
    if (!data) return;
    moveCard(data.id, data.from, toCol, toIndex);
  }

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px", display: "flex", gap: 16 }}>
      {Object.entries(columns).map(([key, cards]) => (
        <div
          key={key}
          onDragOver={(e) => {
            e.preventDefault();
            setDropTarget((d) => (d && d.col === key ? d : { col: key, index: cards.length }));
          }}
          onDrop={(e) => onDrop(e, key, cards.length)}
          style={{
            width: 140,
            minHeight: 60,
            border: "1px solid #ccc",
            padding: 8,
            background: dropTarget?.col === key ? "#f0f0f0" : "transparent",
          }}
        >
          <h3 style={{ textTransform: "capitalize" }}>{key}</h3>
          {cards.map((card, index) => (
            <div
              key={card.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify({ id: card.id, from: key }))}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDropTarget({ col: key, index });
              }}
              onDrop={(e) => onDrop(e, key, index)}
              onDragEnd={() => setDropTarget(null)}
              style={{
                border: dropTarget?.col === key && dropTarget.index === index ? "2px solid #4a90d9" : "1px solid #ddd",
                padding: 4,
                marginBottom: 4,
                cursor: "grab",
              }}
            >
              {card.text}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; display: flex; gap: 16px; }
      .column { width: 140px; min-height: 60px; border: 1px solid #ccc; padding: 8px; }
      .column.drag-over { background: #f0f0f0; }
      .card { border: 1px solid #ddd; padding: 4px; margin-bottom: 4px; cursor: grab; }
      .card.drop-before { border-top: 2px solid #4a90d9; }
    </style>
  </head>
  <body id="board"></body>
  <script>
    const columns = {
      todo: [{ id: "1", text: "Task 1" }, { id: "2", text: "Task 2" }],
      doing: [{ id: "3", text: "Task 3" }],
      done: [],
    };
    let dragging = null; // { id, from }
    let dropTarget = null; // { col, index }

    const board = document.getElementById("board");

    function render() {
      board.innerHTML = Object.entries(columns)
        .map(
          ([key, cards]) => \`<div class="column" data-col="\${key}">
            <h3 style="text-transform:capitalize">\${key}</h3>
            \${cards
              .map(
                (card, index) =>
                  \`<div class="card" draggable="true" data-id="\${card.id}" data-col="\${key}" data-index="\${index}">\${card.text}</div>\`
              )
              .join("")}
          </div>\`
        )
        .join("");
    }

    board.addEventListener("dragstart", (e) => {
      const card = e.target.closest(".card");
      if (!card) return;
      dragging = { id: card.dataset.id, from: card.dataset.col };
    });

    board.addEventListener("dragover", (e) => {
      e.preventDefault();
      const column = e.target.closest(".column");
      if (!column) return;
      const card = e.target.closest(".card");
      const col = column.dataset.col;
      const index = card ? Number(card.dataset.index) : columns[col].length;
      dropTarget = { col, index };
      document.querySelectorAll(".column").forEach((c) => c.classList.toggle("drag-over", c === column));
      document.querySelectorAll(".card").forEach((c) => c.classList.remove("drop-before"));
      if (card) card.classList.add("drop-before");
    });

    board.addEventListener("dragend", () => {
      dragging = null;
      dropTarget = null;
      document.querySelectorAll(".column").forEach((c) => c.classList.remove("drag-over"));
    });

    board.addEventListener("drop", (e) => {
      e.preventDefault();
      if (!dragging || !dropTarget) return;
      const fromCards = columns[dragging.from];
      const cardIndex = fromCards.findIndex((c) => c.id === dragging.id);
      const [card] = fromCards.splice(cardIndex, 1);
      const toCards = columns[dropTarget.col];
      const insertAt = Math.min(dropTarget.index, toCards.length);
      toCards.splice(insertAt, 0, card);
      dragging = null;
      dropTarget = null;
      render();
    });

    render();
  </script>
</html>
`,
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
    solutionReact: `import { useEffect, useState } from "react";

const COUNTDOWN_START = 10;

function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return \`\${m}:\${s}\`;
}

export default function App() {
  const [mode, setMode] = useState("stopwatch");
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds((s) => {
        if (mode === "countdown") {
          if (s <= 1) {
            setRunning(false);
            return 0;
          }
          return s - 1;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(id); // guards against duplicate intervals on rapid start/pause
  }, [running, mode]);

  function switchMode(next) {
    setRunning(false);
    setMode(next);
    setSeconds(next === "countdown" ? COUNTDOWN_START : 0);
  }

  function reset() {
    setRunning(false);
    setSeconds(mode === "countdown" ? COUNTDOWN_START : 0);
  }

  return (
    <div style={{ fontFamily: "sans-serif", margin: "24px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button onClick={() => switchMode("stopwatch")} style={{ fontWeight: mode === "stopwatch" ? "bold" : "normal" }}>
          Stopwatch
        </button>
        <button onClick={() => switchMode("countdown")} style={{ fontWeight: mode === "countdown" ? "bold" : "normal" }}>
          Countdown
        </button>
      </div>
      <h1>{formatTime(seconds)}</h1>
      {mode === "countdown" && seconds === 0 && <p>Time's up!</p>}
      <button onClick={() => setRunning(true)} disabled={running}>
        Start
      </button>
      <button onClick={() => setRunning(false)} disabled={!running}>
        Pause
      </button>
      <button onClick={reset}>Reset</button>
    </div>
  );
}
`,
    solutionVanilla: `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: sans-serif; margin: 24px; }
    </style>
  </head>
  <body>
    <div>
      <button id="modeStopwatch">Stopwatch</button>
      <button id="modeCountdown">Countdown</button>
    </div>
    <h1 id="display">00:00</h1>
    <p id="message"></p>
    <button id="start">Start</button>
    <button id="pause">Pause</button>
    <button id="reset">Reset</button>
    <script>
      const COUNTDOWN_START = 10;
      let mode = "stopwatch";
      let seconds = 0;
      let intervalId = null;

      const display = document.getElementById("display");
      const message = document.getElementById("message");
      const startBtn = document.getElementById("start");
      const pauseBtn = document.getElementById("pause");

      document.getElementById("modeStopwatch").addEventListener("click", () => switchMode("stopwatch"));
      document.getElementById("modeCountdown").addEventListener("click", () => switchMode("countdown"));
      startBtn.addEventListener("click", start);
      pauseBtn.addEventListener("click", pause);
      document.getElementById("reset").addEventListener("click", reset);

      function switchMode(next) {
        pause();
        mode = next;
        seconds = mode === "countdown" ? COUNTDOWN_START : 0;
        render();
      }

      function start() {
        if (intervalId) return; // guard against duplicate intervals
        intervalId = setInterval(tick, 1000);
        render();
      }

      function pause() {
        clearInterval(intervalId);
        intervalId = null;
        render();
      }

      function reset() {
        pause();
        seconds = mode === "countdown" ? COUNTDOWN_START : 0;
        render();
      }

      function tick() {
        if (mode === "countdown") {
          if (seconds <= 1) {
            seconds = 0;
            pause();
            render();
            return;
          }
          seconds -= 1;
        } else {
          seconds += 1;
        }
        render();
      }

      function render() {
        const m = String(Math.floor(seconds / 60)).padStart(2, "0");
        const s = String(seconds % 60).padStart(2, "0");
        display.textContent = \`\${m}:\${s}\`;
        message.textContent = mode === "countdown" && seconds === 0 ? "Time's up!" : "";
        startBtn.disabled = Boolean(intervalId);
        pauseBtn.disabled = !intervalId;
      }

      render();
    </script>
  </body>
</html>
`,
  },
]
