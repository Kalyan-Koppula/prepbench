# Quest Map redesign: "The Academy of Practice"

A design spec for `src/items/QuestMap.tsx`, with a pixel-art magical-academy theme.

Rendered previews of this spec (composited from the exact grids and palettes below):

- Desktop, light theme: `scratchpad/art/mock-desktop-day.png`
- Desktop, dark theme: `scratchpad/art/mock-desktop-night.png`
- Phone (358px), dark and light: `scratchpad/art/mock-mobile-night.png`, `scratchpad/art/mock-mobile-day.png`
- Every sprite, tile and prop at 8×: `scratchpad/art/sheet.png`
- Source data (checked for equal row lengths and palette coverage): `scratchpad/art/art.mjs`, `scratchpad/art/biomes.mjs`

(`scratchpad` = `/private/tmp/claude-502/-Users-kalyan-k-Projects-prepbench/9f1cd65d-9ac7-413b-8cef-84e0a5942df9/scratchpad`)

**IP guardrails, which apply to everything below.** This is a generic fantasy academy. It uses no names, places, characters, crests, sports, spells or film styling from any existing franchise. The heroes have no glasses, scars or striped scarves. Houses, crests and place names are invented. Do not add a "sorting" ceremony, a sport, a numbered train platform, or real-world incantations. The door at the boss stage is a generic examination door.

---

## 1. Concept

Each realm is one college of a pixel-art magic academy, and the hero is a student working through its terms. The map is a **side-on cutaway of the academy**. Every term (act) is a horizontal **floor**: sky or wall, a row of ground tiles, and a strip of earth that holds the labels. Floors stack top to bottom and run in alternating directions. Ladders join them through shafts cut in the earth, so the student walks right, climbs down, walks left, and so on. Classes (stages) are chunky numbered **rune-stones**. Passing a class lights a **lantern** on its stone. The student stands on the current stone inside a pulsing gold selection frame. The realm ends at a stained-glass **Examination Door**, which swings open when the trial is passed. The light theme is daylight: sun-washed halls, clouds and green lawns. The dark theme is the showpiece: candlelit halls, starry skies, lit tower windows, floating lanterns and glowing lanterns along the path.

### Desktop (~1100px)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ ┏━━━━━━┓ [crest] REALM OF ALGORITHMS · HOUSE VESPER          PROGRESS ▮▮▮▮▮▯▯▯▯▯ 50%        │ HUD
│ ┃ hero ┃ ALGOMANCER [ADEPT]                                   MASTERY  ▮▮▯▯▯▯▯▯▯▯ 20%        │ (dark panel,
│ ┗━━━━━━┛ LV 16   ★ 23   ⌂ 9/21   230 PTS                      FRESH    i i i ı ˙  70%         │  both themes)
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ NEXT CLASS · 3                                               ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ Sliding Window · 4/12 done · 4 more to clear                 ┃ ▶ CONTINUE: Longest Subst… ┃ │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ [TERM I · THE GREAT LIBRARY]      ⌂▯⌂     ▣ window         ▣                                 │ floor 0  →
│ ⊏carriage⊐  ⌂      ▤       ⌂     ⌜ 🧙 ⌝        ▤             ⌂                                │ sky 120
│  [1]=====[2]=====[3]      [4]           [5]          [6]                                   │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │ ground 24 (lit path ▓ up to hero)
│  ★★★          ★★☆          ★☆☆         ☆☆☆          ★★☆          ☆☆☆                  ┃H┃  │ band 56
│ Arrays&Hashing Two Pointers Sliding Window Stack     Binary Search Linked List          ┃H┃  │ (ladder shaft)
├──────────────────────────────────────────────────────────────────────────────────────────┨H┠─┤
│                                         [TERM II · THE WHISPERING WOOD]                 ┃H┃  │ floor 1  ←
│        ▲      ▲        ▲      ▲        ▲      ▲        ▲      ▲        ▲      ▲        ┃H┃  │
│   ✿         [10]   ⌂        [9]           [8]   ▲         [7]                            │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
│ ┃H┃          ☆☆☆          ☆☆☆           ☆☆☆           ☆☆☆                                 │
│ ┃H┃        Heap / PQ     Tries      BST          Binary Trees                              │
│ …                                                                                          │
│ [TERM V · THE MOONLIT ISLES]  ~ ~ floating lanterns ~ ~                                      │
│   [17]  ψ  [18]   🔥 ⌂EXAM DOOR⌂ 🔥                                                         │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Phone (358px)

```
┌────────────────────────────────┐
│┏━━━━┓ [crest] HOUSE VESPER     │
│┃hero┃ ALGOMANCER [ADEPT]       │
│┗━━━━┛ LV 16 ★23 ⌂9/21 230 PTS  │
│ PROGRESS ▮▮▮▮▮▯▯▯▯▯ 50%        │
│ MASTERY  ▮▮▯▯▯▯▯▯▯▯ 20%        │
│ FRESH    i i i ı ˙  70%        │
├────────────────────────────────┤
│ NEXT CLASS · 3                 │
│ Sliding Window · 4/12 done…    │
│ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ ┃ ▶ CONTINUE: Longest Subst… ┃ │
├────────────────────────────────┤
│[TERM I · GREAT LIBRARY ▾]      │ expanded (current term)
│  ⌂        ⌂       ⌜🧙⌝          │ floor: 3 slots
│ [1]      [2]      [3]          │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░ │
│ ★★★      ★★☆      ★☆☆      ┃H┃ │
│Arrays&…  Two Ptrs Sliding W┃H┃ │
│ [6]      [5]⌂     [4]     ┃H┃  │ ← next floor, same term
│ …                              │
├────────────────────────────────┤
│ TERM II · WHISPERING WOOD 0/4 ▸│ collapsed strip (59px)
│ TERM III · LABYRINTH BELOW 0/3▸│
└────────────────────────────────┘
```

The map never scrolls sideways. Everything is laid out with percentages and fixed pixel heights, so there is nothing to measure and nothing to scroll into view on desktop. On phones, the term the student is in is expanded and the other terms collapse into one-line strips. That puts the current stage within one screen of the CTA.

---

## 2. Scene composition

### Units

- **P = 3px**: one art pixel = 3 CSS px at every breakpoint. Sprites, tiles, props and blocks all use P=3. Small UI icons (stars, candles, crest and HUD glyphs) use **P=2** on purpose, so they read as "interface" rather than "world".
- **Floor** = `sky 120px` + `ground 24px` + `band 56px` = **200px** high, on desktop and on phones.
- **Slots per floor**: `S = 6` on desktop (≥768px) and `S = 3` on phones.
- **Side margin `M`**: 56px on desktop and 28px on phones. Ladders, shafts and the start carriage live in the margins.
- Column centre of slot `k`: `left: calc(M + (k + 0.5) * (100% - 2*M) / S)`.

### Layers (back to front, inside one floor)

| z | Layer | How |
|---|---|---|
| 0 | Sky or wall gradient | Floor `div` background: `linear-gradient(var(--qm-sky0), var(--qm-sky1))` over the top 120px |
| 1 | Sky decor | Day outdoors: 2 clouds. Night outdoors: 24 twinkle stars, plus a moon on the realm's first floor only. Indoor biomes: stained `window` props. Biomes whose `sky` list names them also get floating `candle` or `skyLantern` sprites. All positions are percentages (see §6). |
| 2 | Far skyline | SVG `<pattern>` from a 32-column heightmap, offset 16 columns, fill `--qm-far`. Night `spires` get lit 1×2 windows. |
| 3 | Near skyline | Same technique, offset 7 (outdoor) or 3 (indoor), fill `--qm-near`. |
| 4 | Props | 3 per biome, standing on the ground line (see §6 placement rule) |
| 5 | Ground row | 24px SVG pattern of the biome tile (`wild` grass or `flagstone`). The **lit path** (`road` tile) overlays it from the entry edge to the hero. |
| 6 | Band | Flat `--qm-band`, with a 3px `rgb(0 0 0/.25)` top shadow line. Holds stars and labels. |
| 7 | Ladders | Entry side: a ladder in the sky from the floor's top to the ground line, on every floor except the first. Exit side: a dark shaft (`rgb(0 0 0/.45)`, 24px wide) with a ladder through the band, on every floor except the last. |
| 8 | Stage nodes | Real links: rune-stone, lantern or hero, stars and label |
| 9 | Term banner | On the first floor of each act, top 6px, on the floor's entry side |

The silhouette heightmaps (values in art px, drawn as 3px-wide columns; `top:true` hangs from the top of the sky, like vaulted ceilings):

```ts
export const SKYLINES = {
  hills: {
    top: false,
    h: [5, 6, 7, 8, 9, 10, 10, 11, 11, 11, 10, 10, 9, 8, 7, 6, 6, 5, 5, 5, 6, 6, 7, 8, 9, 9, 9, 8, 7, 6, 6, 5],
  },
  pines: {
    top: false,
    h: [3, 5, 8, 11, 14, 11, 8, 5, 3, 4, 6, 8, 10, 8, 6, 4, 3, 5, 7, 10, 12, 10, 7, 5, 3, 4, 6, 9, 11, 9, 6, 4],
  },
  spires: {
    top: false,
    h: [5, 5, 6, 6, 6, 5, 5, 9, 9, 12, 15, 12, 9, 9, 7, 7, 7, 7, 8, 8, 11, 14, 17, 14, 11, 8, 8, 6, 6, 6, 5, 5],
  },
  parapet: { top: false, h: [7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7] },
  waves: { top: false, h: [3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3] },
  isles: { top: false, h: [0, 0, 0, 2, 4, 5, 6, 6, 5, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 3, 5, 7, 8, 8, 7, 6, 4, 2, 0, 0, 0, 0] },
  shelves: {
    top: false,
    h: [10, 10, 10, 10, 10, 10, 10, 10, 13, 13, 13, 13, 13, 13, 13, 13, 0, 0, 9, 9, 9, 9, 9, 9, 9, 9, 12, 12, 12, 12, 12, 12],
  },
  tables: { top: false, h: [0, 0, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0, 0, 0, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0] },
  maze: {
    top: false,
    h: [10, 10, 10, 10, 4, 4, 10, 10, 10, 10, 10, 10, 6, 6, 6, 6, 10, 10, 4, 4, 4, 4, 10, 10, 10, 10, 8, 8, 8, 8, 10, 10],
  },
  vault: { top: true, h: [12, 8, 6, 4, 3, 3, 2, 2, 2, 2, 3, 3, 4, 6, 8, 12, 12, 8, 6, 4, 3, 3, 2, 2, 2, 2, 3, 3, 4, 6, 8, 12] },
}
```

### Realms, terms and biomes

Recommended act renames in `quests.ts` (data change only, one line per act). Each name keeps the original CS joke:

| Realm (house) | Act | Old name | New name | Biome | Motifs |
|---|---|---|---|---|---|
| DSA (House Vesper) | I | The Linear Lands | **The Great Library** | `library` (indoor) | vaulted ceiling, bookshelf skyline, stained windows, candles, open spellbooks |
| | II | The Forest of Trees | **The Whispering Wood** | `wood` | layered pines, stumps, ferns; fireflies at night |
| | III | The Maze | **The Labyrinth Below** | `labyrinth` (indoor) | dungeon vault, maze-wall skyline, green arcane torches, cauldron, crystals |
| | IV | The Tower of Subproblems | **The Observatory** | `observatory` | tower-top flagstones, parapet, distant spires with lit windows, telescope, orrery gear, pennants |
| | V | The Outer Isles | **The Moonlit Isles** | `lake` | islands, lake waves, reeds, boathouse pennant, floating lanterns at night |
| Frontend (House Lumen) | I | The Language | **The Scriptorium** | `scriptorium` (indoor) | writing desks, ink pots with quills, spellbooks, stained windows |
| | II | The Async Wilds | **The Owl Tower** | `owlery` | dusk hilltop, owls on perches, sealed letters (messages that arrive later) |
| | III | The Pattern Guild | **The Enchanters' Workshop** | `workshop` (indoor) | jar shelves, cauldrons, potions, gears |
| | IV | The React Citadel | **The Great Hall** | `greathall` (indoor) | long tables, stained windows, floating candles, house banners |
| Java (House Thorne) | W1 | Week 1: The Language | **Week 1: The Gatehouse Road** | `gatehouse` | arrival road, distant castle spires, signposts, fences, start carriage |
| | W2 | Week 2: The Runtime | **Week 2: The Forge** | `forge` (indoor) | chimneys, anvil, cauldron, gears, ember light |
| | W3 | Week 3: The Spring Valley | **Week 3: The Spring Greenhouse** | `greenhouse` (indoor) | glass vault, planter beds, herb pots, blossom trees |
| | W4 | Week 4: The Keep | **Week 4: The Keep** | `keep` | battlements, spires, torches, house banners |

Optional boss retitles: DSA `The Mock Interview` → **The Grand Examination**; Frontend `The Phone Screen` → **The Viva**. Java's last module keeps its own title but gets the Examination Door art.

**Banner text**: for DSA and Frontend, `TERM {roman} · {ACT NAME uppercased}`. For Java, `WEEK {n} · {name after "Week n: "}`. On phones, drop the leading "THE" to save width (`TERM I · GREAT LIBRARY`).

### Biome palettes (exact hex)

`d` = light theme (day), `n` = dark theme (night). `sky` = [top, horizon]; indoor biomes use it as the wall. `far`/`near` = silhouettes. `T`/`U` = ground-top light/shade. `B`/`D` = ground body/specks. `band` = label strip. `text` = label colour. `muted` = fogged label colour. `accent` = banner underline and sky accents. `f F s S c C` = prop slot colours (day only; at night props get a CSS filter, see §6).

All `text` and `muted` values were checked at ≥ 4.5:1 against their `band`, in both themes.

```ts
export const BIOMES = {
  library: {
    title: 'The Great Library',
    indoor: true,
    far: 'vault',
    near: 'shelves',
    ground: 'flagstone',
    props: ['bookshelf', 'candle', 'spellbook'],
    sky: ['window'],
    d: {
      sky: ['#ead5aa', '#f8ecd0'],
      far: '#cfae80',
      near: '#8a5a34',
      T: '#e0c393',
      U: '#b8946a',
      B: '#9a7650',
      D: '#7a5a3a',
      band: '#4a2c1a',
      text: '#fbeedb',
      muted: '#d8bfa0',
      accent: '#b8324a',
      f: '#3f9d5a',
      F: '#256b3a',
      s: '#7d6fb0',
      S: '#4a3f80',
      c: '#b8324a',
      C: '#ffd36b',
    },
    n: {
      sky: ['#1c1426', '#2e2038'],
      far: '#130d1b',
      near: '#3a2418',
      T: '#5a4632',
      U: '#46362a',
      B: '#3a2c22',
      D: '#2a2018',
      band: '#1a100a',
      text: '#f3e3cc',
      muted: '#b8a083',
      accent: '#ff6a80',
    },
  },
  wood: {
    title: 'The Whispering Wood',
    indoor: false,
    far: 'pines',
    near: 'pines',
    ground: 'wild',
    props: ['pine', 'stump', 'fern'],
    sky: [],
    d: {
      sky: ['#9cc9b8', '#e2f2e6'],
      far: '#7aa892',
      near: '#3d6e55',
      T: '#58a860',
      U: '#2f7a42',
      B: '#6a4a30',
      D: '#4c331f',
      band: '#2e2418',
      text: '#f1e6cf',
      muted: '#cbbb9c',
      accent: '#ffcf4a',
      f: '#4fae5a',
      F: '#24683a',
      s: '#a9a49a',
      S: '#6f6a60',
      c: '#ffcf4a',
      C: '#fff1b0',
    },
    n: {
      sky: ['#06140f', '#13352e'],
      far: '#143a2f',
      near: '#0b2219',
      T: '#1f5232',
      U: '#143a24',
      B: '#33241a',
      D: '#241910',
      band: '#140f09',
      text: '#e8dcc2',
      muted: '#a3957c',
      accent: '#e8ff7a',
    },
  },
  labyrinth: {
    title: 'The Labyrinth Below',
    indoor: true,
    far: 'vault',
    near: 'maze',
    ground: 'flagstone',
    props: ['torch', 'cauldron', 'crystal'],
    sky: [],
    d: {
      sky: ['#5c556e', '#7d7690'],
      far: '#4a445c',
      near: '#3a3550',
      T: '#a39db6',
      U: '#7d7790',
      B: '#5e5872',
      D: '#454058',
      band: '#211d2c',
      text: '#ece8f6',
      muted: '#aaa4bf',
      accent: '#3fdc8a',
      f: '#4e8a5a',
      F: '#2f5a3a',
      s: '#8a84a0',
      S: '#5a5470',
      c: '#3fdc8a',
      C: '#d6ffe8',
    },
    n: {
      sky: ['#100d18', '#1e1a2b'],
      far: '#0b0912',
      near: '#16121f',
      T: '#4a4560',
      U: '#3a364c',
      B: '#2c2939',
      D: '#1f1d29',
      band: '#0c0a12',
      text: '#e4e0f0',
      muted: '#9c96b4',
      accent: '#4dffa0',
    },
  },
  observatory: {
    title: 'The Astronomy Tower',
    indoor: false,
    far: 'spires',
    near: 'parapet',
    ground: 'flagstone',
    props: ['telescope', 'gear', 'banner'],
    sky: [],
    d: {
      sky: ['#7fa8ff', '#dfe8ff'],
      far: '#a8b6e0',
      near: '#7a86b0',
      T: '#ccc8dc',
      U: '#a6a2bb',
      B: '#85819c',
      D: '#68647f',
      band: '#262a4a',
      text: '#eef0ff',
      muted: '#b0b6dc',
      accent: '#ffd84a',
      f: '#6fa86a',
      F: '#3f7a4a',
      s: '#c8c4d8',
      S: '#7a7690',
      c: '#3a5bd5',
      C: '#ffd84a',
    },
    n: {
      sky: ['#050816', '#18204a'],
      far: '#1a2148',
      near: '#11163a',
      T: '#4c4a66',
      U: '#3b3a52',
      B: '#2d2c40',
      D: '#222132',
      band: '#0b0d20',
      text: '#e8eaff',
      muted: '#a3a8d4',
      accent: '#ffe27a',
    },
  },
  lake: {
    title: 'The Moonlit Isles',
    indoor: false,
    far: 'isles',
    near: 'waves',
    ground: 'wild',
    props: ['reeds', 'rock', 'banner'],
    sky: ['skyLantern'],
    d: {
      sky: ['#8fd0f0', '#e6f6ff'],
      far: '#7aa6b8',
      near: '#3f8fc0',
      T: '#7cc46a',
      U: '#4e9a4a',
      B: '#8a7a5a',
      D: '#6a5c40',
      band: '#163a52',
      text: '#e6f6ff',
      muted: '#a2c6da',
      accent: '#ffb347',
      f: '#6aa15a',
      F: '#3a6a3e',
      s: '#b8b4a8',
      S: '#7a766a',
      c: '#ffb347',
      C: '#fff1c2',
    },
    n: {
      sky: ['#040c1e', '#0f2a4e'],
      far: '#10263f',
      near: '#0c2f52',
      T: '#2a5a36',
      U: '#1d4228',
      B: '#3a3426',
      D: '#2a261b',
      band: '#06182a',
      text: '#dcefff',
      muted: '#90b0c8',
      accent: '#ffb347',
    },
  },
  scriptorium: {
    title: 'The Scriptorium',
    indoor: true,
    far: 'vault',
    near: 'tables',
    ground: 'flagstone',
    props: ['inkpot', 'spellbook', 'candle'],
    sky: ['window'],
    d: {
      sky: ['#efe2c4', '#fbf4e2'],
      far: '#d8c39a',
      near: '#8a6a44',
      T: '#d4bd94',
      U: '#a8916a',
      B: '#8a744f',
      D: '#6c5a3c',
      band: '#3e2e1c',
      text: '#fff4e2',
      muted: '#d6c3a5',
      accent: '#2f6fd0',
      f: '#5a9a5a',
      F: '#3a6a3a',
      s: '#a99c86',
      S: '#6e624f',
      c: '#2f6fd0',
      C: '#9cc4ff',
    },
    n: {
      sky: ['#17121f', '#2a2131'],
      far: '#100c16',
      near: '#2a2018',
      T: '#4f4232',
      U: '#3e3428',
      B: '#30281f',
      D: '#231d16',
      band: '#140f0a',
      text: '#f4e6d0',
      muted: '#b39f85',
      accent: '#7aa8ff',
    },
  },
  owlery: {
    title: 'The Owlery',
    indoor: false,
    far: 'spires',
    near: 'hills',
    ground: 'wild',
    props: ['owl', 'letter', 'stump'],
    sky: [],
    d: {
      sky: ['#c9b0ff', '#ffe0c4'],
      far: '#9a86c4',
      near: '#6a8a5a',
      T: '#7aa85a',
      U: '#4e7a42',
      B: '#6a5a44',
      D: '#4e4232',
      band: '#2e2620',
      text: '#f8efe0',
      muted: '#cfc0a8',
      accent: '#ffd84a',
      f: '#7aa85a',
      F: '#4e7a42',
      s: '#a7a08a',
      S: '#6e6852',
      c: '#c0392b',
      C: '#ffe39a',
    },
    n: {
      sky: ['#0d0a24', '#2c1d4a'],
      far: '#1e1840',
      near: '#142418',
      T: '#2c4a2a',
      U: '#1f361f',
      B: '#2e271e',
      D: '#211c15',
      band: '#120e0a',
      text: '#efe4d2',
      muted: '#ab9f8a',
      accent: '#ffe27a',
    },
  },
  workshop: {
    title: "The Enchanters' Workshop",
    indoor: true,
    far: 'vault',
    near: 'shelves',
    ground: 'flagstone',
    props: ['cauldron', 'potion', 'gear'],
    sky: [],
    d: {
      sky: ['#d9e4d6', '#eef5ea'],
      far: '#b5c7b0',
      near: '#5e7a5a',
      T: '#c4b394',
      U: '#988769',
      B: '#7a6a4f',
      D: '#5c4f3a',
      band: '#26301f',
      text: '#f2f8ec',
      muted: '#bccab0',
      accent: '#c45ae0',
      f: '#5aa05a',
      F: '#356a3a',
      s: '#8a8a96',
      S: '#55555f',
      c: '#c45ae0',
      C: '#f2c8ff',
    },
    n: {
      sky: ['#0e1712', '#1c2a20'],
      far: '#09110c',
      near: '#16241a',
      T: '#463e30',
      U: '#363026',
      B: '#2a251d',
      D: '#1e1a14',
      band: '#0a0f08',
      text: '#e6f0de',
      muted: '#9fb094',
      accent: '#d27aff',
    },
  },
  greathall: {
    title: 'The Great Hall',
    indoor: true,
    far: 'vault',
    near: 'tables',
    ground: 'flagstone',
    props: ['banner', 'candle', 'spellbook'],
    sky: ['window', 'candle'],
    d: {
      sky: ['#d8c9e8', '#f2ebf8'],
      far: '#b8a4cc',
      near: '#6e5a86',
      T: '#d0bd96',
      U: '#a8946c',
      B: '#8a7650',
      D: '#6a5a3c',
      band: '#2c1f3a',
      text: '#f6f0ff',
      muted: '#c4b6d8',
      accent: '#ffd84a',
      f: '#5a9a5a',
      F: '#3a6a3a',
      s: '#b4aec6',
      S: '#706a88',
      c: '#e5603b',
      C: '#ffd84a',
    },
    n: {
      sky: ['#0d0a1c', '#221a3a'],
      far: '#090716',
      near: '#1a1430',
      T: '#4a4232',
      U: '#3a3428',
      B: '#2c271e',
      D: '#211d16',
      band: '#0c0814',
      text: '#efe8ff',
      muted: '#a99ec4',
      accent: '#ffe27a',
    },
  },
  gatehouse: {
    title: 'The Gatehouse Road',
    indoor: false,
    far: 'spires',
    near: 'hills',
    ground: 'wild',
    props: ['sign', 'fence', 'banner'],
    sky: [],
    d: {
      sky: ['#8cc8ff', '#dff2ff'],
      far: '#9fb2d0',
      near: '#6cb070',
      T: '#74c858',
      U: '#3f9a3e',
      B: '#a87444',
      D: '#7c512c',
      band: '#4a3220',
      text: '#fcf0dc',
      muted: '#d9c2a2',
      accent: '#3f9d3a',
      f: '#5cc05a',
      F: '#2f8a3e',
      s: '#b9b2c8',
      S: '#7d7792',
      c: '#3f9d3a',
      C: '#ffd36b',
    },
    n: {
      sky: ['#0b1430', '#223a6a'],
      far: '#1a2648',
      near: '#163a2a',
      T: '#2c6e36',
      U: '#1e5028',
      B: '#4e3520',
      D: '#3a2717',
      band: '#22160e',
      text: '#f1e2c8',
      muted: '#b6a184',
      accent: '#7ad35b',
    },
  },
  forge: {
    title: 'The Forge',
    indoor: true,
    far: 'vault',
    near: 'spires',
    ground: 'flagstone',
    props: ['anvil', 'cauldron', 'gear'],
    sky: [],
    d: {
      sky: ['#e8b48a', '#f8dcc0'],
      far: '#c98e68',
      near: '#7a4e3c',
      T: '#a89c94',
      U: '#7a6f68',
      B: '#5a504c',
      D: '#433b38',
      band: '#2a1d18',
      text: '#fff0e6',
      muted: '#d8c0b2',
      accent: '#ff6a2a',
      f: '#8a9a5a',
      F: '#5a6a3a',
      s: '#a0948c',
      S: '#5f5550',
      c: '#ff6a2a',
      C: '#ffd36b',
    },
    n: {
      sky: ['#1c0d0a', '#3e1a10'],
      far: '#140806',
      near: '#2a120c',
      T: '#4f4642',
      U: '#3d3532',
      B: '#2e2725',
      D: '#221c1a',
      band: '#120a08',
      text: '#ffe6d6',
      muted: '#c2a596',
      accent: '#ff7a3a',
    },
  },
  greenhouse: {
    title: 'The Spring Greenhouse',
    indoor: true,
    far: 'vault',
    near: 'hills',
    ground: 'wild',
    props: ['herbs', 'blossom', 'fern'],
    sky: [],
    d: {
      sky: ['#bfeaf0', '#f4fbf2'],
      far: '#9cc8b8',
      near: '#6fbf6a',
      T: '#8be06a',
      U: '#5cb84a',
      B: '#a87a4a',
      D: '#7f5733',
      band: '#2f3a22',
      text: '#f6fbec',
      muted: '#c3d0ac',
      accent: '#ff9ec4',
      f: '#6fd35b',
      F: '#3d9a3a',
      s: '#c9c4bd',
      S: '#8a847c',
      c: '#ff9ec4',
      C: '#ffe0ec',
    },
    n: {
      sky: ['#071a1c', '#163a3a'],
      far: '#123230',
      near: '#1a4430',
      T: '#2e6e34',
      U: '#205226',
      B: '#463424',
      D: '#332519',
      band: '#0e140a',
      text: '#ecf4e0',
      muted: '#a2b096',
      accent: '#ffadd0',
    },
  },
  keep: {
    title: 'The Keep',
    indoor: false,
    far: 'spires',
    near: 'parapet',
    ground: 'flagstone',
    props: ['torch', 'banner', 'rock'],
    sky: [],
    d: {
      sky: ['#9bb4d6', '#e1e9f3'],
      far: '#939db0',
      near: '#646c80',
      T: '#b4b4c4',
      U: '#858598',
      B: '#5e5e70',
      D: '#46465a',
      band: '#22222e',
      text: '#f2f2fa',
      muted: '#babace',
      accent: '#3f9d3a',
      f: '#6a9a5a',
      F: '#3d6a3a',
      s: '#ababbb',
      S: '#6e6e82',
      c: '#3f9d3a',
      C: '#ffd36b',
    },
    n: {
      sky: ['#0a0e1c', '#1d2442'],
      far: '#1f2538',
      near: '#141826',
      T: '#4a4a5c',
      U: '#393948',
      B: '#2b2b38',
      D: '#1f1f2a',
      band: '#0e0e16',
      text: '#ececf6',
      muted: '#a6a6bc',
      accent: '#7ad35b',
    },
  },
}

export const ACT_BIOMES = {
  dsa: [
    'library',
    'wood',
    'labyrinth',
    'observatory',
    'lake',
  ],
  frontend: [
    'scriptorium',
    'owlery',
    'workshop',
    'greathall',
  ],
  java: [
    'gatehouse',
    'forge',
    'greenhouse',
    'keep',
  ],
}
```

Houses (invented; each crest is drawn in §5):

```ts
export const HOUSES = {
  dsa: { name: 'House Vesper', crest: 'vesper', color: '#7457f0', dark: '#4a2fb3', light: '#b3a2ff' },
  frontend: { name: 'House Lumen', crest: 'lumen', color: '#e5603b', dark: '#a8371c', light: '#ffb595' },
  java: { name: 'House Thorne', crest: 'thorne', color: '#3f9d3a', dark: '#256b25', light: '#a8ec8f' },
}
```

Theme switching needs no JS. Each floor gets both palettes as custom properties (`--qm-d-sky0`, `--qm-n-sky0`, …). CSS then selects the active set:

```css
.qm-floor { --qm-sky0: var(--qm-d-sky0); --qm-sky1: var(--qm-d-sky1); --qm-far: var(--qm-d-far); /* …every key… */ }
[data-theme='dark'] .qm-floor { --qm-sky0: var(--qm-n-sky0); --qm-sky1: var(--qm-n-sky1); --qm-far: var(--qm-n-far); /* … */ }
```

Day-only decor (clouds) uses `dark:hidden`. Night-only decor (stars, moon, lit windows, floating lanterns, lantern glow) uses `hidden dark:block`.

---

## 3. Stage nodes

Each stage is one `<li>`, absolutely positioned inside its act container (see §9). It contains a single `<Link>` whose aria-label is the same as today's, with the act prefixed on the act's first stage (for example `Term II, The Whispering Wood. Stage 7: Binary Trees. 0 of 9 done. 0 of 3 stars.`). The link is a vertical stack, **width = column width − 8px**, centred on the column:

```
  [hero 48×48 | lantern 18×30]   absolute, bottom: 100% of the stone, pointer-events:none
  [rune-stone 36×36]             bottom edge sits exactly on the ground line
  [24px gap = ground row]
  [8px] [stars 62×18]
  [6px] [label: 2 lines max]
```

### Rune-stone (12×12 art px = 36×36)

The stage number is drawn with the 3×5 pixel digits (§6), centred horizontally (block col 1 to col 9) on rows 3–7, in palette colour `n`.

```ts
export const BLOCK = [
  '.oooooooooo.',
  'olllllllllLo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'olffffffffdo',
  'oddddddddddo',
  '.oooooooooo.',
]
```

| State | Rule | Stone palette | Extras |
|---|---|---|---|
| **Cleared** | `s.cleared` (any position, including ahead of the hero) | `cleared{Realm}` | A **lantern** stands on top (6×10 → 18×30, centred, flicker animation). Night: a 30×30 glow behind it, `radial-gradient(closest-side, rgb(255 207 92/.45), transparent)`. 3-star stages add a 1-art-px sparkle that blinks above the lantern. |
| **Current** | `index === min(current, n-1)` | `current` (gold) | The **hero** stands on it (§4). A **selection frame**: four L-shaped corners, each 9×3 + 3×9px in `#ffd84a`, placed 6px outside the stone and pulsing outward 3px. A 30×3 `rgb(0 0 0/.25)` shadow sits under the hero's feet. The label is weight 700. |
| **Upcoming** | `index - current ∈ [1,2]` and not cleared | `upcomingDay` / `upcomingNight` | none |
| **Fogged** | `index - current > 2` and not cleared | `fogDay` / `fogNight` | Checkerboard dither over the stone: 3×3 squares on alternating cells, fill `--qm-sky1` at 45% opacity. Label and empty stars use `--qm-muted`, which still passes AA, **not** opacity. |
| **Boss** | `s.def.boss` | none | The **Examination Door** (24×24 → 72×72) replaces the stone. Its bottom sits on the ground line and it is centred on the column. Two `torch` props stand 18px outside each door edge, with flames forced to `#ff9d2e` / `#fff4c2`. **Closed** until cleared; the seal (`k`/`K` = house colour/light) pulses. **Open** once cleared (the row overrides below). When the boss is current, the hero stands **left of the door on LTR floors, right on RTL floors**, offset 48px from the door centre, on the ground. When the realm is beaten (`current === n`), the hero stands centred in front of the open door. |

```ts
export const BLOCK_STATES = {
  upcomingDay: { o: '#2a2433', l: '#f3ecdc', L: '#cfc6b0', f: '#d9d0ba', d: '#a39a85', n: '#4a4338' },
  upcomingNight: { o: '#0b0910', l: '#77738c', L: '#5d5a72', f: '#5d5a72', d: '#3f3c52', n: '#e4e0f5' },
  current: { o: '#2a1a00', l: '#fff3b0', L: '#ffd84a', f: '#ffd84a', d: '#d39b1c', n: '#3d2800' },
  fogDay: { o: '#6e6982', l: '#cfcadb', L: '#bdb8cc', f: '#bdb8cc', d: '#a29db3', n: '#8a85a0' },
  fogNight: { o: '#0b0910', l: '#3f3c52', L: '#35324a', f: '#35324a', d: '#2a2840', n: '#6f6a88' },
  clearedDsa: { o: '#1a1328', l: '#b3a2ff', L: '#7457f0', f: '#7457f0', d: '#4a2fb3', n: '#ffffff' },
  clearedFrontend: { o: '#1a1328', l: '#ffb595', L: '#e5603b', f: '#e5603b', d: '#a8371c', n: '#ffffff' },
  clearedJava: { o: '#1a1328', l: '#a8ec8f', L: '#3f9d3a', f: '#3f9d3a', d: '#256b25', n: '#ffffff' },
}
```

Examination Door, where `k`/`K` = the house's `color`/`light` and `a b c y` = stained glass:

```ts
export const DOOR = {
  pal: {
    '1': '#b4aec6',
    '2': '#958fab',
    '3': '#706a88',
    o: '#1a1328',
    D: '#5a3018',
    d: '#8a5228',
    k: 'house.color',
    K: 'house.light',
    a: '#4a6fe0',
    b: '#d0457a',
    c: '#3fbf9f',
    y: '#ffd84a',
    g: '#ffe9a8',
    G: '#fff8dc',
  },
  A: [
    '..........oooo..........',
    '........oo1111oo........',
    '......oo11111111oo......',
    '.....o1111oooo1111o.....',
    '....o1111oabbao1111o....',
    '...o11111ocyyco11111o...',
    '...o11111oabbao11111o...',
    '..o1111111oooo1111111o..',
    '..o122111111111111221o..',
    '..o1111111oooo1111111o..',
    '..o111111oDDDDo111111o..',
    '..o21111oDDdoDDo11112o..',
    '..o1111oDDdooDdDo1111o..',
    '..o1111oDdDooDdDo1111o..',
    '..o1311oDdDooDdDo1131o..',
    '..o1111oDdkkkkdDo1111o..',
    '..o1111oDdkKKkdDo1111o..',
    '..o1121oDdDkkDdDo1211o..',
    '..o1111oDdDooDdDo1111o..',
    '..o1111oDdDooDdDo1111o..',
    '..o3111oDdDooDdDo1113o..',
    '..o1111oDDDooDDDo1111o..',
    '.o222222oooooooo222222o.',
    'oooooooooooooooooooooooo',
  ],
  open: {
    '10': '..o111111oggggo111111o..',
    '11': '..o21111oDggggDo11112o..',
    '12': '..o1111oDgGGGGgDo1111o..',
    '13': '..o1111oDgGGGGgDo1111o..',
    '14': '..o1311oDgGGGGgDo1131o..',
    '15': '..o1111oDgGGGGgDo1111o..',
    '16': '..o1111oDgGGGGgDo1111o..',
    '17': '..o1121oDgGGGGgDo1211o..',
    '18': '..o1111oDgGGGGgDo1111o..',
    '19': '..o1111oDgGGGGgDo1111o..',
    '20': '..o3111oDggggggDo1113o..',
    '21': '..o1111oDggggggDo1111o..',
  },
}
```

### Stars

Each star is a 9×9 grid at **P=2** (18×18). Three stars in a row with a 4px gap = 62px, centred. Full = `STAR.full`. Empty = `STAR.empty`, with `o` replaced by `--qm-muted`.

```ts
export const STAR = {
  grid: [
    '....o....',
    '...oyo...',
    'oooyyyooo',
    'oyyyxyyyo',
    '.oyyyyyo.',
    '..oyyyo..',
    '.oyyoyyo.',
    '.oyo.oyo.',
    '.oo...oo.',
  ],
  full: { o: '#5a3a00', x: '#fff6c8', y: '#ffc933' },
  empty: { o: '#8a85a0', x: '#00000000', y: '#00000000' },
}
```

### Labels

`font-sans`, 11.5px / 13px line height, `line-clamp-2`, centred, width = column − 8px. Colour `--qm-text` (fogged: `--qm-muted`). Weight 500 (current: 700). Labels are `aria-hidden` because the link's aria-label carries the information, but they must still pass AA, and they do.

### Term banner

A `<h3>` positioned at `top: 6px`, inset `M` from the floor's entry side (left on LTR floors, right on RTL floors), `max-width: calc(100% - 2*M)`:

- Height 22px. Padding `0 14px`. Background `--qm-band`. Text `--qm-text`, `font-mono`, 11px, weight 700, `tracking-[1px]`, uppercase.
- A 3px bottom bar in `--qm-accent`. Two 3×16px "ears" in `--qm-band` at x = −3px and x = 100%, y = 3px, which give it a chunky pixel ribbon edge.
- On phones the banner is a `<button aria-expanded>` that toggles the act (§9).

### Hover and focus

- Hover: the stone jumps up 3px (`transform: translateY(-3px)`, no easing).
- `:focus-visible` on the link: the stone gets `outline: 3px solid #1a1328; outline-offset: 2px; box-shadow: 0 0 0 7px #ffd84a`. That gives a dark-then-gold double ring that shows on both day and night skies. The label underlines.

---

## 4. The heroes

Each hero is a 16×16 grid at P=3 (48×48), with a shared palette. Frame **A** is the full grid. Frame **B** replaces only the rows listed. The walk/idle cycle swaps frames A and B every 0.5s.

- **Algomancer**, spellcaster of House Vesper. A violet pointed hat with a gold rune, a violet robe with a gold seam, and a wooden staff with a cyan focus crystal whose glint moves in frame B. Feet alternate.
- **Pixelsmith**, enchanter of House Lumen. A coral hooded mantle over a teal tunic, a leather belt with a gold buckle, and a short wand whose spark hops in frame B. Legs step.
- **Spring Knight**, warden of House Thorne. A silver great-helm with a two-leaf sprout plume (the leaves swap colour in frame B), a gold-rimmed leaf shield, and a raised sword. Legs step.

```ts
export const SPRITE_PAL = {
  o: '#1a1328',
  s: '#f2c29b',
  S: '#d39a72',
  k: '#4a2f22',
  y: '#f7c948',
  Y: '#c98f1d',
  w: '#9a5b2c',
  W: '#6b3b1a',
  x: '#fff8e7',
  h: '#6b4ce6',
  H: '#4a2fb3',
  c: '#5ff2e6',
  C: '#e6fffb',
  r: '#e5603b',
  R: '#b23f24',
  t: '#1fa38e',
  T: '#13756a',
  l: '#8b5a2b',
  n: '#3b3355',
  m: '#d5dde8',
  M: '#8d9bb0',
  g: '#7ad35b',
  G: '#2f9a46',
  b: '#eef4ff',
}

export const HEROES = {
  algomancer: {
    A: [
      '......oo........',
      '.....ohho....o..',
      '.....ohhho..oCo.',
      '....ohhyhho.oco.',
      '....ohhhhhho.o..',
      '...ohhhhhhhhow..',
      '..oHHHHHHHHHow..',
      '....ossssoso.w..',
      '....osssssso.w..',
      '...ohhhhhhhhsw..',
      '..ohhhhhyhhhow..',
      '..oHhhhhyhhhow..',
      '..oHHhhhyhhhow..',
      '.oHHhhhhyhhhow..',
      '.oooooooooooow..',
      '...okko.okko.w..',
    ],
    B: { '2': '.....ohhho..oco.', '3': '....ohhyhho.oCo.', '15': '....okkokko..w..' },
  },
  pixelsmith: {
    A: [
      '......ooooo.....',
      '.....orrrrro....',
      '....orrrrrrro...',
      '...orrRsssssro..',
      '...orRssssoso...',
      '...orRsssssSo.y.',
      '...orRtttttTo..x',
      '..orRRttttttToW.',
      '..orRRttttttTso.',
      '..orRRllyllllo..',
      '..orRRttttttTo..',
      '..oRRRttttttTo..',
      '....onnnonnno...',
      '....onno.onno...',
      '....okko.okko...',
      '...okkko.okkko..',
    ],
    B: {
      '5': '...orRsssssSo..y',
      '6': '...orRtttttTo.yC',
      '13': '.....onnnno.....',
      '14': '.....okkkko.....',
      '15': '....okkkkkko....',
    },
  },
  knight: {
    A: [
      '.......oo.oo....',
      '......oggoGGo...',
      '.......ooGoo....',
      '.....ommmmmmo.b.',
      '....ommbmmmmMobM',
      '....ommmooooMobM',
      '....ommmmmmmMobM',
      '.....oMMMMMMo.bM',
      '.ooo.ommmmmmmobM',
      'oyGyoommGGmmmobM',
      'oyggyommGGmmmyyy',
      'oyGgyommGGmmmsW.',
      '.oyyo.oMMMMMo...',
      '..oo..ommoommo..',
      '......ommoommo..',
      '.....okkkookkko.',
    ],
    B: { '1': '......oGGoggo...', '13': '..oo...ommmmo...', '14': '.......ommmmo...', '15': '......okkkkko...' },
  },
}
```

**Standing on the stone.** The sprite box is 48×48 with `bottom: 100%` of the stone (the feet are on row 15). It is centred horizontally on the stone, `left: -6px` relative to the 36px stone. On RTL floors, mirror it with `transform: scaleX(-1)` on a wrapper, so the hero always faces the direction of travel. The shadow (30×3, `rgb(0 0 0/.25)`) sits on the stone's top edge.

**Portrait use** (HUD and Party): the same sprite at P=3, standing on a row of the current act's ground tiles inside a box tinted with that act's sky.

---

## 5. HUD (character card) and Continue CTA

The HUD is a **dark game panel in both themes**. That gives it guaranteed contrast and a deliberate "status bar" look over either sky.

```ts
const HUD = { panel: '#1d1a33', line: '#0c0a17', hi: '#3a3460', text: '#fff6e0', muted: '#c8bfe0', gold: '#ffd84a', goldInk: '#2a1a00', goldLip: '#c98f1d', goldHi: '#fff1a8' }
// contrast: text/panel 15.6, muted/panel 9.6, gold/panel 12.2, goldInk/gold 12.2, house.light/panel ≥ 7.6
```

**Pixel border utility** (notched corners, no clip-path), used by the section frame, the portrait, the CTA and the Party cards:

```css
.px-box { --px: 3px; --px-c: #0c0a17; margin: var(--px);
  box-shadow: 0 calc(-1 * var(--px)) 0 0 var(--px-c), 0 var(--px) 0 0 var(--px-c),
              calc(-1 * var(--px)) 0 0 0 var(--px-c), var(--px) 0 0 0 var(--px-c); }
```

### Section frame

`<section id="quest" class="px-box overflow-hidden" style="--px-c:#0c0a17">`, with no border radius. The current `rounded-xl border bg-raised` goes away.

### Layout, desktop (md and up)

A grid `[78px] [1fr] [340px]`, padding 16px, gap 20px, background `HUD.panel`, with a 3px top highlight (`HUD.hi`) and a 3px bottom line (`HUD.line`).

1. **Portrait.** A 72×72 `.px-box`. Inside: a background gradient of the current act's `sky`, three ground tiles of that act along the bottom 24px, and the hero at P=3 standing on them, idle-animated.
2. **Identity**, top to bottom:
   - Row 1: the **crest** (11×13 at P=2 = 22×26), then `REALM OF ALGORITHMS · HOUSE VESPER` (mono 11px, 700, tracking 1.5px, `HUD.muted`).
   - Row 2: `<h2>` `ALGOMANCER` (mono 20px, 800, tracking 1px, `HUD.text`), then a **rank chip**: 20px tall, padding 0 10px, background **`house.dark`**, white mono 11px 700. (White on `house.color` fails AA for coral, so the chip uses `dark`.)
   - Row 3 (stats, items 16px apart, mono 13px 700):
     - `LV` in pixel glyphs (P=3, `HUD.gold`) plus the level in pixel digits (P=3, `HUD.text`).
     - A star icon (P=2) plus the total stars.
     - A lantern-head icon (the first 7 rows of `LANTERN`, P=2) plus `cleared/n`.
     - **House points** in `HUD.gold`: `{points} PTS`, where `points = 10 × totalStars + 25 × clearedStages`.
     - A visually hidden sentence repeats all of this for screen readers.
3. **Meters.** Three rows, 22px apart. Each row has a label (mono 11px 700, tracking 1px, `HUD.muted`, 84px column), a meter and a % value (mono 11px 700, `HUD.text`):
   - `PROGRESS`: 10 segments of 15×12px with a 3px gap. Filled = `HUD.gold`, empty = `HUD.hi`. Filled count = `round(progress × 10)`.
   - `MASTERY`: the same, filled with `house.light`.
   - `FRESH`: **5 candles** (5×9 at P=2 = 10×18, 12px gap). Candle *i* is `lit` if `freshness ≥ (i+1)/5`, `low` if `freshness ≥ i/5 + 0.1`, otherwise `out`. Reviews going overdue burn the candles down. This replaces hearts and fits the theme.
   - Each meter is `role="img"` with `aria-label="Progress 50 percent"` and keeps today's `title` hint text.

### Objective strip and CTA

The strip sits below the HUD in the same panel colour, separated by a 3px `HUD.line`, with padding `12px 16px` and flex `items-center gap-4`:

- Left side, two lines:
  - Line 1: `NEXT CLASS · {n}` (mono 11px 700, tracking 1px, `HUD.gold`). For a boss stage: `FINAL TRIAL`. When beaten: `ALL CLASSES PASSED`.
  - Line 2: the stage title (sans 14px 700, `HUD.text`) followed by ` · 4/12 done · 4 more to clear` (400, `HUD.muted`). For a mock boss: `Score 80 or more to pass (best so far 62)`.
- Right side, the **chunky pixel button** (`<ItemLink>` or `<Link>`, as today):

```css
.px-btn { display:inline-flex; align-items:center; gap:8px; height:36px; padding:0 16px; max-width:360px;
  background:#ffd84a; color:#2a1a00; font: 800 13px/1 var(--font-mono); letter-spacing:1px; text-transform:uppercase;
  margin:3px 3px 7px; /* room for border + lip */
  box-shadow: inset 0 3px 0 #fff1a8, 0 4px 0 #c98f1d,                                 /* top highlight, lip */
              0 -3px 0 #0c0a17, 0 7px 0 #0c0a17, -3px 0 0 #0c0a17, 3px 0 0 #0c0a17;  /* pixel border */ }
.px-btn:hover { background:#ffe27a; }
.px-btn:active { transform: translateY(4px); box-shadow: inset 0 3px 0 #fff1a8, 0 -3px 0 #0c0a17, 0 3px 0 #0c0a17, -3px 0 0 #0c0a17, 3px 0 0 #0c0a17; }
.px-btn:focus-visible { outline: 3px solid #fff6e0; outline-offset: 5px; }
```

Button content: `▶ CONTINUE:` then the item title in **normal case**, wrapped in `<span class="truncate normal-case tracking-normal">`. For a boss: `▶ ENTER THE TRIAL`. When beaten, hide the button.

The CTA moves to the **top**, under the HUD, so it stays reachable without scrolling past a 1000px map.

### Layout, phone

Padding 12px. Row 1: portrait (72) + identity, where the realm line shows only `HOUSE VESPER` and the stats row may wrap. Then the meters at full width (value column right-aligned). Then the objective strip with the button at **full width** (`w-full max-w-none`).

### Crest (11×13 at P=2)

Paint the `base` grid, then each emblem pixel `e` at `(row, 3 + col)`. `f`/`F` = `house.color`/`house.dark`.

```ts
export const CREST = {
  pal: { o: '#1a1328', f: 'house.color', F: 'house.dark', e: '#ffd84a', y: '#f7c948' },
  base: [
    'ooooooooooo',
    'oyyyyyyyyyo',
    'oyfffffffFo',
    'oyfffffffFo',
    'oyfffffffFo',
    'oyfffffffFo',
    'oyfffffffFo',
    'oyfffffffFo',
    '.oyffffffo.',
    '.oyfffffFo.',
    '..oyfffFo..',
    '...oyfFo...',
    '....ooo....',
  ],
  vesper: [[3, '..e..'], [4, '.eee.'], [5, 'eeeee'], [6, '.eee.'], [7, '..e..']],
  lumen: [[3, '.eee.'], [4, 'e.e.e'], [5, 'eeeee'], [6, 'e.e.e'], [7, '.eee.']],
  thorne: [[3, '...ee'], [4, '..eee'], [5, '.eee.'], [6, 'eee..'], [7, 'e....']],
}
```

---

## 6. Tiles, props and small sprites

### Ground tiles (8×8, P=3 → 24×24, tiled as an SVG `<pattern>`)

`wild` (outdoor grass) and `flagstone` (indoor and tower tops) take `T U B D` from the biome. `road` is the lit path. It is the same in every biome so its meaning stays consistent ("where you've walked"), and it uses `ROAD_PAL` plus the biome's `T U` for the grass lip. `ladder` repeats vertically with `w`/`W` = wood.

```ts
export const TILES = {
  wild: [
    'TTTTTTTT',
    'TUTTTUTT',
    'UBUUBUUU',
    'BBBBBBBB',
    'BBDBBBBB',
    'BBBBBDBB',
    'BBBBBBBB',
    'DBBBBBBB',
  ],
  road: [
    'TUTTTUTT',
    'QQQQQQQQ',
    'PPPQPPPP',
    'PPPQPPPP',
    'QQQQQQQQ',
    'PQPPPPQP',
    'PQPPPPQP',
    'QQQQQQQQ',
  ],
  flagstone: [
    'TTTTTTTT',
    'UUUUUUUU',
    'BBBDBBBB',
    'BBBDBBBB',
    'DDDDDDDD',
    'BBBBBBDB',
    'BBBBBBDB',
    'DDDDDDDD',
  ],
  ladder: [
    '.W....W.',
    '.WwwwwW.',
    '.W....W.',
    '.W....W.',
    '.W....W.',
    '.WwwwwW.',
    '.W....W.',
    '.W....W.',
  ],
}
export const ROAD_PAL = { day: { P: '#e9cf8f', Q: '#b08f52' }, night: { P: '#8f7d57', Q: '#5e4f35' } }
```

### Lantern (cleared marker, 6×10 → 18×30)

```ts
export const LANTERN = {
  pal: { o: '#1a1328', Y: '#3b3550', a: '#ffd36b', f: '#ff8a2b', F: '#fff4c2', w: '#9a5b2c', W: '#6b3b1a' },
  A: [
    '..oo..',
    '.oYYo.',
    'oaffao',
    'oaFFao',
    'oaffao',
    '.oYYo.',
    '..oo..',
    '..ww..',
    '..ww..',
    '.oWWo.',
  ],
  B: { '2': 'oaFFao', '3': 'oaffao', '4': 'oaFFao' },
}
```

### Props

Each prop is drawn bottom-aligned on the ground line. The palette slots are:

- `o` = `#1a1328` (outline)
- `w`/`W` = `#b0703a`/`#6b3b1a` (wood)
- `f F s S c C` = the biome's day colours
- the fixed letters in `PROP_FIXED`

`candle` uses `CANDLE.lit` with `CANDLE.pal`. `owl` uses `OWL` (2 frames, blink).

```ts
export const WOOD = { w: '#b0703a', W: '#6b3b1a' }
export const PROP_FIXED = { x: '#fff3dc', X: '#e0cfa8', a: '#ff9d2e', A: '#fff4c2', y: '#ffd84a', b: '#d0457a', d: '#3fbf9f', e: '#4a6fe0' }
export const PROPS = {
  sign: [
    'oooooooo',
    'owwwwwwo',
    'owWWWWwo',
    'owwwwwwo',
    'oooWWooo',
    '...Wo...',
    '...Wo...',
    '...Wo...',
    '..oWWo..',
    '.ffFFff.',
  ],
  fence: [
    '.o....o.',
    'oWo..oWo',
    'owoooowo',
    'owwwwwwo',
    'oWoooWWo',
    'owo..owo',
  ],
  pine: [
    '...oo...',
    '..oFfo..',
    '..oFfo..',
    '.oFFffo.',
    '.oFfffo.',
    'oFFffffo',
    '.oFFffo.',
    'oFFfffFo',
    'oFfffffo',
    'oFFFfffo',
    'oooWWooo',
    '...Wo...',
    '...Wo...',
    '..oWWo..',
  ],
  stump: [
    '.oooooo.',
    'owWwwWwo',
    'oWwWWwWo',
    '.oWwwWo.',
    '.oWwwWo.',
    'ooWWWWoo',
  ],
  fern: [
    '..f..f..',
    '.fFf.Ff.',
    'f.FfFf.f',
    '.ffFFff.',
    'fFfFFfFf',
    '.FFFFFF.',
  ],
  crystal: [
    '..oo....',
    '.oCco...',
    '.oCco.oo',
    '.oCcooCo',
    'ooCcooCo',
    'oCCccoco',
    'oCccccco',
    'oooooooo',
  ],
  torch: ['.c..', 'cCc.', 'cCCc', '.cc.', 'oSSo', '.Wo.', '.Wo.', '.Wo.', '.Wo.', 'oWWo'],
  gear: [
    '..oSSo..',
    '.oSssSo.',
    'oSsooSSo',
    'Ssso.sSS',
    'SSso.sSs',
    'oSsooSSo',
    '.oSSsSo.',
    '..oSSo..',
  ],
  banner: [
    'oo....',
    'oWccco',
    'oWcCco',
    'oWccco',
    'oWccco',
    'oWcc.o',
    'oWc..o',
    'oW....',
    'oW....',
    'oW....',
    'oW....',
    'oW....',
    'oW....',
    'oWWo..',
  ],
  rock: [
    '..oooo..',
    '.osssSo.',
    'ossssSSo',
    'osSsssSo',
    'oooooooo',
  ],
  reeds: [
    '.c...c..',
    '.C.c.C..',
    '.f.C.f.c',
    '.f.f.f.C',
    'ff.f.ff.',
    '.fFf.fFf',
    'fFfFfFf.',
    'FFFFFFFF',
  ],
  blossom: [
    '..oooooo..',
    '.occCCcco.',
    'occCcccCco',
    'occccCccco',
    'oCcccccCco',
    '.occCccco.',
    '..oocooo..',
    '....oWo...',
    '....oWo...',
    '....oWo...',
    '...oWWWo..',
    '..ffFFFff.',
  ],
  anvil: [
    'oooooooo',
    'oSssssSo',
    '.ooSSoo.',
    '..oSSo..',
    '.oSSSSo.',
    'oooooooo',
  ],
  bookshelf: [
    'oooooooo',
    'oWWWWWWo',
    'oWcCfcWo',
    'oWcCfcWo',
    'oWWWWWWo',
    'oWfscCWo',
    'oWfscCWo',
    'oWWWWWWo',
    'oWCcfsWo',
    'oWCcfsWo',
    'oWWWWWWo',
    'oooooooo',
  ],
  spellbook: [
    '.oo..oo.',
    'oxxooxxo',
    'oXxooxXo',
    'oxXooXxo',
    'occoocco',
    '.oooooo.',
  ],
  potion: [
    '..WW..',
    '..oo..',
    '.oCco.',
    'oCccco',
    'occcco',
    'occcCo',
    'occcco',
    '.oooo.',
  ],
  cauldron: [
    '..c..C..',
    '.C.cc.c.',
    'oooooooo',
    'oSccccSo',
    'oSSSSSSo',
    'oSsSSSSo',
    '.oSSSSo.',
    '.o.oo.o.',
  ],
  letter: [
    'oooooooo',
    'oxXxxXxo',
    'oxxXXxxo',
    'oxxccxxo',
    'oxxxxxxo',
    'oooooooo',
  ],
  inkpot: [
    '....xo',
    '...xXo',
    '...xX.',
    '..xX..',
    '..X...',
    'ooXooo',
    'oSXSSo',
    'oSSSSo',
    'oSsSSo',
    'oooooo',
  ],
  telescope: [
    '......oo',
    '.....oCo',
    '....oSSo',
    '...oSSo.',
    '..oSSo..',
    '.oSSo...',
    '...W....',
    '...W....',
    '..W.W...',
    '.W...W..',
  ],
  herbs: [
    '.f..f.',
    'fFffFf',
    '.fFFf.',
    '..FF..',
    'oooooo',
    'owwwWo',
    '.owWo.',
    '.oooo.',
  ],
  window: [
    '...oo...',
    '..oyyo..',
    '.oyyyyo.',
    'oeboodyo',
    'obeooydo',
    'oeboodyo',
    'obeooydo',
    'oeboodyo',
    'obeooydo',
    'oeboodyo',
    'oooooooo',
    'SSSSSSSS',
  ],
}
export const CANDLE = {
  pal: { o: '#1a1328', a: '#ff9d2e', A: '#fff4c2', x: '#fff3dc', X: '#e0cfa8', s: '#8a85a0' },
  lit: [
    '..a..',
    '.aAa.',
    '..a..',
    '..o..',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    '.ooo.',
  ],
  low: [
    '.....',
    '..a..',
    '..A..',
    '..o..',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    '.ooo.',
  ],
  out: [
    '...s.',
    '..s..',
    '.....',
    '..o..',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    'oxxXo',
    '.ooo.',
  ],
}
export const OWL = {
  pal: { o: '#1a1328', b: '#b08a68', B: '#6e5440', x: '#efe0c8', y: '#ffd84a', c: '#ff9d2e' },
  A: [
    '.o....o.',
    'oboooobo',
    'oxxbbxxo',
    'oyoxxoyo',
    'oxxccxxo',
    'oBbbbbBo',
    'oBbBBbBo',
    '.oBbbBo.',
    '..cooc..',
  ],
  B: { '3': 'oooxxooo' },
}
```

**Night treatment for props**: `[data-theme='dark'] .qm-prop { filter: brightness(.72) saturate(.85); }`. This one rule replaces a second palette for every prop. It does **not** apply to stones, lanterns, the hero, the door, stars, or the sky decor (candles, windows, lanterns), which should glow at night.

**Placement rule** (deterministic and data-free). On a floor holding `k` stages in `S` slots:

1. **Gap props**: for every other gap between consecutive stages (gaps 0, 2, 4…), centre `props[(gap/2) % 3]` on the midpoint between the two column centres.
2. **Empty-slot props**: every empty slot `j ≥ k` gets `props[j % 3]` at its column centre.
3. Tall props (`pine`, `blossom`, `bookshelf`, `banner`, `window`) in the mobile layout move behind the band edge: still bottom-aligned, but no wider than 30px (all of them already fit).

**Sky decor** (in percent of floor width, with px from the top of the sky):

- `window` (indoor `sky` list): centred at column boundaries 1, 3 and 5 on desktop (1 on phones), top 18px.
- Floating `candle` (`greathall`): 6 instances at `left: [8, 25, 41, 58, 74, 90]%`, `top: [6, 30, 16, 36, 10, 26]px`.
- `skyLantern` (`lake`, night only): 5 instances at `left: [7, 26, 45, 64, 83]%`, `top: [14, 32, 20, 40, 26]px`.
- Clouds (outdoor, day only): `CLOUD` at `left: 18%` / `top: 12px` and `left: 66%` / `top: 24px`, each inside a drifting track.
- Twinkle stars (outdoor, night): 24 dots of 3×3 `#fff6d0` at `left: ((i*37+11) % 100)%`, `top: (6 + (i*53) % 60)px`. Every third dot is at opacity .9, the rest at .55.
- Moon: on the realm's first outdoor floor only, at `right: M + 36px`, `top: 9px`.
- Night `spires`: lit windows of 3×6px `#ffd36b` at `SPIRE_WINDOWS` (column, art px above the sky floor).

```ts
export const SPIRE_WINDOWS = [[10, 9], [10, 5], [22, 12], [22, 7], [4, 3], [16, 4], [27, 3]]
export const CLOUD = {
  pal: { x: '#ffffff', b: '#d7ecff' },
  grid: [
    '.....xxxx.......',
    '..xxxxxxxxx.xx..',
    '.xxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxx',
    '.bbxxbbbxxxbbbb.',
  ],
}
export const MOON = {
  pal: { m: '#fff3c4', M: '#e8cf7a' },
  grid: [
    '..mmmm..',
    '.mmmM...',
    'mmmM....',
    'mmM.....',
    'mmM.....',
    'mmmM....',
    '.mmmM...',
    '..mmmm..',
  ],
}
export const SKY_LANTERN = { pal: { o: '#5a2a10', a: '#ffb347', A: '#fff1c2' }, A: ['.oo.', 'oaAo', 'oAAo', 'oaao', '.oo.'] }
```

**Start carriage** (desktop only). It sits on the realm's first floor in the entry margin: `left: 4px`, bottom on the ground line, body colours `k`/`K` = `house.color`/`house.dark`. It stands for "you arrived here". Phones hide it because the margin is too narrow.

```ts
export const CARRIAGE = {
  pal: { o: '#1a1328', k: 'house.color', K: 'house.dark', A: '#ffe08a', y: '#f7c948', W: '#6b3b1a', w: '#b0703a' },
  A: [
    '...oooooooooo...',
    '..oKKKKKKKKKKo..',
    '..okkkkkkkkkko..',
    '..okoookkoooko..',
    '..okAAAkkAAAko..',
    '..okAAAkkAAAko..',
    '..okoookkoooko..',
    '..oyyyyyyyyyyo..',
    '..oKKKKKKKKKKo..',
    '.oooooooooooooo.',
    '..oWwo....oWwo..',
    '...oo......oo...',
  ],
}
```

### Pixel digits and glyphs (3×5)

Used for stone numbers (P=3) and the HUD `LV` and level (P=3). `n` = ink colour.

```ts
export const DIGITS = {
  '0': ['nnn', 'n.n', 'n.n', 'n.n', 'nnn'],
  '1': ['.n.', 'nn.', '.n.', '.n.', 'nnn'],
  '2': ['nnn', '..n', 'nnn', 'n..', 'nnn'],
  '3': ['nnn', '..n', '.nn', '..n', 'nnn'],
  '4': ['n.n', 'n.n', 'nnn', '..n', '..n'],
  '5': ['nnn', 'n..', 'nnn', '..n', 'nnn'],
  '6': ['nnn', 'n..', 'nnn', 'n.n', 'nnn'],
  '7': ['nnn', '..n', '..n', '.n.', '.n.'],
  '8': ['nnn', 'n.n', 'nnn', 'n.n', 'nnn'],
  '9': ['nnn', 'n.n', 'nnn', '..n', 'nnn'],
  L: ['n..', 'n..', 'n..', 'n..', 'nnn'],
  V: ['n.n', 'n.n', 'n.n', 'n.n', '.n.'],
  x: ['...', 'n.n', '.n.', 'n.n', '...'],
  '/': ['..n', '..n', '.n.', 'n..', 'n..'],
}
```

---

## 7. Motion

All animation is CSS keyframes with `steps()`, so there is no easing on pixels and no JS timers. Two-frame sprites render **both frames** as sibling `<g>`s:

```css
@keyframes qm-fa { 0% { opacity: 1 } 50% { opacity: 0 } }   /* frame A */
@keyframes qm-fb { 0% { opacity: 0 } 50% { opacity: 1 } }   /* frame B */
.qm-fa { animation: qm-fa var(--qm-dur, 1s) steps(1, end) infinite; }
.qm-fb { animation: qm-fb var(--qm-dur, 1s) steps(1, end) infinite; }
```

| Element | Animation | Duration | Notes | Reduced motion |
|---|---|---|---|---|
| Hero (map, HUD, Party) | Frame A/B swap | 1.0s cycle | — | Frame A only (`.qm-fb{display:none}`) |
| Selection frame corners | Corners move out 3px and back, `steps(2)` | 0.8s | — | Static at the inner position |
| Lantern | Flame flicker A/B | 0.8s | Each lantern's `animation-delay: -(index × 0.13)s`, so they don't pulse in lockstep | Frame A |
| 3-star sparkle | A 1-art-px "+" (`#fff6c8`) blinks above the lantern, 1 frame on / 3 off | 1.6s | — | Hidden |
| Door seal | `k`↔`K` swap (glow) | 1.6s | — | Static `k` |
| Door torches | The `torch` flame rows swap `c`/`C` | 0.6s | — | Static |
| Owl prop | Blink frame for the last 5% of the cycle | 4s | — | Frame A |
| Clouds | Track `translateX(-100%) → translateX(100%)`, linear | 80s and 120s | — | No animation, static at the start position |
| Night stars | Opacity .55 ↔ .9, `steps(2)` | 3s | `animation-delay: (i % 5) × -0.6s` | Static |
| Floating candles and sky lanterns | `translateY(0 → -3px)`, `steps(2)` | 2.4s | Staggered delays | Static |
| Stone hover | `translateY(-3px)` | instant (`transition: none`) | — | Same (not motion-heavy) |
| CTA press | `translateY(4px)` with the lip removed | instant | — | Same |

```css
@media (prefers-reduced-motion: reduce) {
  .qm-anim, .qm-anim * { animation: none !important; }
  .qm-fb { display: none; }
  .qm-fa { opacity: 1 !important; }
}
```

Put `.qm-anim` on the map root, the HUD and the Party strip. The existing `.pb-bob` can be deleted once nothing uses it.

---

## 8. Today page: the Party strip

There are three compact cards in `grid gap-3 sm:grid-cols-3`. On phones they stack at full width with the same card layout. Each card is a `<Link to={hub} hash="quest">`, styled `.px-box`, with background `HUD.panel`, height **88px**, padding 4px, `flex gap-3`:

```
┌────────────────────────────────────────────┐
│┏━━━━━━━━┓ [crest] PIXELSMITH  LV 16         │
│┃ sky    ┃ Term II · Class 6/19              │
│┃  hero  ┃ ⌂⌂⌂⌂⌂⌂⌂⌂⌂▫▫▫▫▫▫▫▫▫▫ lantern pips   │
│┗━━━━━━━━┛                                   │
└────────────────────────────────────────────┘
```

- **Scene tile**: 80×80, with no own border (the card is the border). Background: the current act's sky gradient for the active theme (the same CSS variables as the floors). Bottom 24px: that act's ground tiles. The hero at P=3 (48×48) stands on the ground, centred and idle-animated. Outdoor biomes add the night moon or day cloud as decor. This tells you at a glance where each student is in the academy.
- **Text column** (`min-w-0 flex-1 py-1.5`):
  - Line 1: the crest at P=1 (11×13; never scale pixel art by non-integers), then the name (mono 13px 800 uppercase, `HUD.text`, truncate), then `LV {n}` (mono 12px 700, `HUD.gold`).
  - Line 2: `Term II · Class 6/19` (sans 12px, `HUD.muted`, truncate). When the realm is cleared: `All classes passed`.
  - Line 3: **lantern pips**, one per stage, each 6×8px with a 2px gap. Cleared = `#ffcf5c` with a 1px inner top highlight `#fff4c2`. Not cleared = `HUD.hi`. The current stage = `HUD.gold` outline. If `n × 8 > available width`, shrink the pips to 4px wide (DSA has 21 stages = 168px, which fits every card ≥ 200px wide).
- Hover: card `translateY(-2px)` and border colour `house.light` (`--px-c`). Focus-visible: `outline 3px solid #ffd84a; outline-offset 4px`.
- Screen readers: the link's aria-label reads `Pixelsmith, level 16, Adept. Term II, class 6 of 19: Output: this. 9 of 19 cleared.`

---

## 9. Implementation notes

### Files

- `src/items/questArt.ts`: all the data in this spec (grids, palettes, biomes, heightmaps, houses, `ACT_BIOMES`). It is pure data with no React. It is a straight port of `scratchpad/art/art.mjs` and `scratchpad/art/biomes.mjs`.
- `src/items/Pix.tsx`:
  - `<Pix grid pal p={3} flip? className? />` renders the grid as an `<svg width={w*p} height={h*p} viewBox="0 0 w h" shapeRendering="crispEdges">`. It **merges horizontal runs** of the same colour into one `<rect>`, which cuts a 16×16 hero from about 200 rects to about 70. Memoise the rect arrays in a module-level `Map` keyed by `grid id + palette id`.
  - `<Pix2 a b pal />` renders both frames as `<g class="qm-fa">` and `<g class="qm-fb">`.
  - `<Digits value p color />`.
- `src/items/QuestScene.tsx`: `QuestMap`, `ActBlock`, `Floor`, `Skyline`, `GroundRow`, `StageNode`, `TermBanner`, `ExamDoor`.
- `src/items/QuestHud.tsx`: `QuestHud`, `Meter`, `Candles`, `Crest`, `PixelButton`.
- `QuestMap.tsx` keeps its exports (`QuestMap`, `Party`, `Sprite` and `useQuest`). `Sprite` becomes a thin wrapper over the new heroes, so other importers keep working.
- `quests.ts`:
  - Add `stars: number` (total) and `points: number` to `QuestState`. `stars` is already computed inside `questState`.
  - Apply the act renames (optional, recommended).
- `index.css`: add `.px-box`, `.px-btn`, the `.qm-*` animation classes, the reduced-motion block and the theme-variable mapping block.

### Layout algorithm (pure, runs at render, prerender-safe)

```ts
type FloorPlan = { act: number; floorInAct: number; globalFloor: number; dir: 1 | -1;
  stages: { index: number; slot: number }[]; isFirst: boolean; isLast: boolean; heroSlot?: number; paved: 'all' | 'none' | 'toHero' }

function planFloors(state: QuestState, S: number): FloorPlan[] {
  // 1. group stage indices by def.act (already in order)
  // 2. chunk each act into floors of S stages
  // 3. globalFloor counts across acts; dir = globalFloor % 2 ? -1 : 1
  // 4. slot = dir === 1 ? i : S - 1 - i        (i = position within the floor)
  // 5. here = min(state.current, n - 1); the floor containing `here` gets heroSlot and paved:'toHero';
  //    earlier floors paved:'all', later 'none'. If state.current === n (beaten), every floor is 'all'.
}
```

- **The map** is a vertical flow of `ActBlock`s. An `ActBlock` is `<section aria-labelledby={bannerId} class="relative" style={{height: floors * 200}}>` containing:
  1. `aria-hidden` floor art (`Floor` × its floors, each `absolute inset-x-0 h-[200px]` at `top: f * 200`).
  2. The `<h3>` banner.
  3. `<ol start={firstIndex + 1} class="contents">` (or `absolute inset-0`) with one absolutely positioned `<li>` per stage:
     - `left: calc(M + (slot + .5) * (100% - 2*M) / S)`, `-translate-x-1/2`
     - `top: f * 200 + 120 - 36` (the stone's top)
     - `width: calc((100% - 2*M) / S - 8px)`
  4. Hero and lantern are children of their `<li>` (`absolute bottom-full`), so **no global coordinates exist**. The only computed geometry is the paved width on the hero's floor: a ground-row overlay `div` with `width: calc(M + (heroSlot + .5) * (100% - 2*M) / S)`, anchored left on LTR floors and right on RTL floors. It holds an oversized road-pattern SVG (`width: 1200px`) and uses `overflow: hidden`.
- **Patterns, gradients and symbols** need unique ids per instance: `const uid = useId()`. Put one shared defs SVG at the top of the map with `position:absolute; width:0; height:0; overflow:hidden` (**not** `display:none`, which breaks patterns and gradients in Chromium and Firefox). It holds `<pattern>`s for each biome's ground and road tile and skylines, plus `<symbol>`s for each stone state, the lantern frames, the door states, the stars and the props in use. Floors and nodes then reference them with `<use href>` and `fill="url(#…)"`. This keeps the DSA desktop map at roughly 1–1.5k SVG nodes.
- **Two trees, as today.** Desktop (`hidden md:block`, S=6, M=56) and phone (`md:hidden`, S=3, M=28). Both are prerendered, so there is no breakpoint JS. The defs SVG is shared by both trees, so render it outside them.
- **Phone collapse.** `const [open, setOpen] = useState<Set<number>>(() => new Set([hereAct]))`, plus an effect that adds `hereAct` when it changes after hydration (progress comes from local data, so the prerender sees act 0). A collapsed act renders a 59px `<button aria-expanded="false">` strip:
  - 32px of sky gradient with the near skyline
  - 24px of ground tiles
  - a 3px shadow line
  - the banner text on the left, `{cleared}/{count} ⌂  ★{stars}  ▸` on the right (mono 11px 700, `--qm-text` on a `--qm-band` chip)

  An expanded act's banner is the toggle (`▾`). Collapsed acts render no stage links. That is fine because the button announces the act and its counts. Desktop always shows every act.
- **No horizontal scrolling anywhere**, so there is no scroll-into-view logic. If the hub page deep-links to `#quest`, the HUD and CTA are already at the top of the section. Optional: on phones, after hydration, if the current act is not the first, `scrollIntoView({block:'nearest', behavior: reducedMotion ? 'auto' : 'smooth'})` the current stage `li`, but only when the URL hash is `#quest`.
- **Heights.** A desktop map is `Σ acts × floors × 200`: DSA has 5 floors (1000px), Frontend 4–5, and Java 4 (each week has ≤ 6 modules). A phone with one act expanded is about 400px plus 59px per collapsed act.
- **Hydration.** All geometry comes from props, CSS `calc` and fixed heights, with no `ResizeObserver` or `getBoundingClientRect`. The theme switches with `[data-theme]` CSS only. `useId` keeps the SVG ids stable between server and client.
- **Accessibility checklist.**
  - Stage links keep (extended) aria-labels.
  - `<ol>` per act with `start`. `<h3>` banners name the act sections.
  - Meters use `role="img"` with labels. The collapsed-act buttons use `aria-expanded`.
  - All decor is `aria-hidden`. Focus rings are double (dark plus gold).
  - Label text ≥ 4.5:1 in every biome and theme. The HUD is ≥ 7.6:1.
  - Reduced motion removes every animation.
- **Build order** for a single pass:
  1. `questArt.ts` + `Pix`
  2. `planFloors` + `ActBlock` with stones only
  3. ground, road and band
  4. skylines and sky decor
  5. hero, lanterns, selection frame and fog
  6. door
  7. HUD and CTA
  8. phone collapse
  9. Party
  10. motion and reduced motion

  Compare each step against the mock PNGs.
