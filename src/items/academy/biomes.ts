// Scenery for the quest map: skylines, biomes (one per act) and houses.
export interface BiomePal { sky: [string, string]; far: string; near: string; T: string; U: string; B: string; D: string; band: string; text: string; muted: string; accent: string; f?: string; F?: string; s?: string; S?: string; c?: string; C?: string }
export interface Biome { title: string; indoor: boolean; far: string; near: string; ground: string; props: string[]; sky: string[]; d: BiomePal; n: BiomePal }
export interface House { name: string; crest: string; color: string; dark: string; light: string }
// 32-column heightmaps in art px (1 art px = 3 CSS px). Layers marked top:true hang from the top of the sky.
export const SKYLINES: Record<string, { top: boolean; h: number[] }> = {
  hills: { top: false, h: [5, 6, 7, 8, 9, 10, 10, 11, 11, 11, 10, 10, 9, 8, 7, 6, 6, 5, 5, 5, 6, 6, 7, 8, 9, 9, 9, 8, 7, 6, 6, 5] },
  pines: { top: false, h: [3, 5, 8, 11, 14, 11, 8, 5, 3, 4, 6, 8, 10, 8, 6, 4, 3, 5, 7, 10, 12, 10, 7, 5, 3, 4, 6, 9, 11, 9, 6, 4] },
  spires: { top: false, h: [5, 5, 6, 6, 6, 5, 5, 9, 9, 12, 15, 12, 9, 9, 7, 7, 7, 7, 8, 8, 11, 14, 17, 14, 11, 8, 8, 6, 6, 6, 5, 5] },
  parapet: { top: false, h: [7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7, 7, 5, 5, 7, 7] },
  waves: { top: false, h: [3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3] },
  isles: { top: false, h: [0, 0, 0, 2, 4, 5, 6, 6, 5, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 3, 5, 7, 8, 8, 7, 6, 4, 2, 0, 0, 0, 0] },
  shelves: { top: false, h: [10, 10, 10, 10, 10, 10, 10, 10, 13, 13, 13, 13, 13, 13, 13, 13, 0, 0, 9, 9, 9, 9, 9, 9, 9, 9, 12, 12, 12, 12, 12, 12] },
  tables: { top: false, h: [0, 0, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0, 0, 0, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0] },
  maze: { top: false, h: [10, 10, 10, 10, 4, 4, 10, 10, 10, 10, 10, 10, 6, 6, 6, 6, 10, 10, 4, 4, 4, 4, 10, 10, 10, 10, 8, 8, 8, 8, 10, 10] },
  vault: { top: true, h: [12, 8, 6, 4, 3, 3, 2, 2, 2, 2, 3, 3, 4, 6, 8, 12, 12, 8, 6, 4, 3, 3, 2, 2, 2, 2, 3, 3, 4, 6, 8, 12] },
}

// Lit windows on 'spires' at night: [column, art px above the sky floor], 1x2 art px each, colour #ffd36b.
export const SPIRE_WINDOWS: [number, number][] = [[10, 9], [10, 5], [22, 12], [22, 7], [4, 3], [16, 4], [27, 3]]

// d = light theme (day), n = dark theme (night).
// sky: [top, horizon] (indoor biomes: the wall); far/near: silhouette fills; T/U ground top light/shade;
// B/D ground body/specks; band: label strip; text: label text (AA on band); muted: fogged label text (AA on band);
// accent: act banner + prop accent. f/F foliage, s/S stone, c/C prop accent (day; night uses the CSS filter in §6).
export const BIOMES: Record<string, Biome> = {
  // ---------- DSA: Realm of Algorithms ----------
  library: {
    title: 'The Great Library', indoor: true, far: 'vault', near: 'shelves', ground: 'flagstone', props: ['bookshelf', 'candle', 'spellbook'], sky: ['window'],
    d: { sky: ['#ead5aa', '#f8ecd0'], far: '#cfae80', near: '#8a5a34', T: '#e0c393', U: '#b8946a', B: '#9a7650', D: '#7a5a3a', band: '#4a2c1a', text: '#fbeedb', muted: '#d8bfa0', accent: '#b8324a', f: '#3f9d5a', F: '#256b3a', s: '#7d6fb0', S: '#4a3f80', c: '#b8324a', C: '#ffd36b' },
    n: { sky: ['#1c1426', '#2e2038'], far: '#130d1b', near: '#3a2418', T: '#5a4632', U: '#46362a', B: '#3a2c22', D: '#2a2018', band: '#1a100a', text: '#f3e3cc', muted: '#b8a083', accent: '#ff6a80' },
  },
  wood: {
    title: 'The Whispering Wood', indoor: false, far: 'pines', near: 'pines', ground: 'wild', props: ['pine', 'stump', 'fern'], sky: [],
    d: { sky: ['#9cc9b8', '#e2f2e6'], far: '#7aa892', near: '#3d6e55', T: '#58a860', U: '#2f7a42', B: '#6a4a30', D: '#4c331f', band: '#2e2418', text: '#f1e6cf', muted: '#cbbb9c', accent: '#ffcf4a', f: '#4fae5a', F: '#24683a', s: '#a9a49a', S: '#6f6a60', c: '#ffcf4a', C: '#fff1b0' },
    n: { sky: ['#06140f', '#13352e'], far: '#143a2f', near: '#0b2219', T: '#1f5232', U: '#143a24', B: '#33241a', D: '#241910', band: '#140f09', text: '#e8dcc2', muted: '#a3957c', accent: '#e8ff7a' },
  },
  labyrinth: {
    title: 'The Labyrinth Below', indoor: true, far: 'vault', near: 'maze', ground: 'flagstone', props: ['torch', 'cauldron', 'crystal'], sky: [],
    d: { sky: ['#5c556e', '#7d7690'], far: '#4a445c', near: '#3a3550', T: '#a39db6', U: '#7d7790', B: '#5e5872', D: '#454058', band: '#211d2c', text: '#ece8f6', muted: '#aaa4bf', accent: '#3fdc8a', f: '#4e8a5a', F: '#2f5a3a', s: '#8a84a0', S: '#5a5470', c: '#3fdc8a', C: '#d6ffe8' },
    n: { sky: ['#100d18', '#1e1a2b'], far: '#0b0912', near: '#16121f', T: '#4a4560', U: '#3a364c', B: '#2c2939', D: '#1f1d29', band: '#0c0a12', text: '#e4e0f0', muted: '#9c96b4', accent: '#4dffa0' },
  },
  observatory: {
    title: 'The Astronomy Tower', indoor: false, far: 'spires', near: 'parapet', ground: 'flagstone', props: ['telescope', 'gear', 'banner'], sky: [],
    d: { sky: ['#7fa8ff', '#dfe8ff'], far: '#a8b6e0', near: '#7a86b0', T: '#ccc8dc', U: '#a6a2bb', B: '#85819c', D: '#68647f', band: '#262a4a', text: '#eef0ff', muted: '#b0b6dc', accent: '#ffd84a', f: '#6fa86a', F: '#3f7a4a', s: '#c8c4d8', S: '#7a7690', c: '#3a5bd5', C: '#ffd84a' },
    n: { sky: ['#050816', '#18204a'], far: '#1a2148', near: '#11163a', T: '#4c4a66', U: '#3b3a52', B: '#2d2c40', D: '#222132', band: '#0b0d20', text: '#e8eaff', muted: '#a3a8d4', accent: '#ffe27a' },
  },
  lake: {
    title: 'The Moonlit Isles', indoor: false, far: 'isles', near: 'waves', ground: 'wild', props: ['reeds', 'rock', 'banner'], sky: ['skyLantern'],
    d: { sky: ['#8fd0f0', '#e6f6ff'], far: '#7aa6b8', near: '#3f8fc0', T: '#7cc46a', U: '#4e9a4a', B: '#8a7a5a', D: '#6a5c40', band: '#163a52', text: '#e6f6ff', muted: '#a2c6da', accent: '#ffb347', f: '#6aa15a', F: '#3a6a3e', s: '#b8b4a8', S: '#7a766a', c: '#ffb347', C: '#fff1c2' },
    n: { sky: ['#040c1e', '#0f2a4e'], far: '#10263f', near: '#0c2f52', T: '#2a5a36', U: '#1d4228', B: '#3a3426', D: '#2a261b', band: '#06182a', text: '#dcefff', muted: '#90b0c8', accent: '#ffb347' },
  },
  // ---------- Frontend: Realm of the Browser ----------
  scriptorium: {
    title: 'The Scriptorium', indoor: true, far: 'vault', near: 'tables', ground: 'flagstone', props: ['inkpot', 'spellbook', 'candle'], sky: ['window'],
    d: { sky: ['#efe2c4', '#fbf4e2'], far: '#d8c39a', near: '#8a6a44', T: '#d4bd94', U: '#a8916a', B: '#8a744f', D: '#6c5a3c', band: '#3e2e1c', text: '#fff4e2', muted: '#d6c3a5', accent: '#2f6fd0', f: '#5a9a5a', F: '#3a6a3a', s: '#a99c86', S: '#6e624f', c: '#2f6fd0', C: '#9cc4ff' },
    n: { sky: ['#17121f', '#2a2131'], far: '#100c16', near: '#2a2018', T: '#4f4232', U: '#3e3428', B: '#30281f', D: '#231d16', band: '#140f0a', text: '#f4e6d0', muted: '#b39f85', accent: '#7aa8ff' },
  },
  owlery: {
    title: 'The Owlery', indoor: false, far: 'spires', near: 'hills', ground: 'wild', props: ['owl', 'letter', 'stump'], sky: [],
    d: { sky: ['#c9b0ff', '#ffe0c4'], far: '#9a86c4', near: '#6a8a5a', T: '#7aa85a', U: '#4e7a42', B: '#6a5a44', D: '#4e4232', band: '#2e2620', text: '#f8efe0', muted: '#cfc0a8', accent: '#ffd84a', f: '#7aa85a', F: '#4e7a42', s: '#a7a08a', S: '#6e6852', c: '#c0392b', C: '#ffe39a' },
    n: { sky: ['#0d0a24', '#2c1d4a'], far: '#1e1840', near: '#142418', T: '#2c4a2a', U: '#1f361f', B: '#2e271e', D: '#211c15', band: '#120e0a', text: '#efe4d2', muted: '#ab9f8a', accent: '#ffe27a' },
  },
  workshop: {
    title: "The Enchanters' Workshop", indoor: true, far: 'vault', near: 'shelves', ground: 'flagstone', props: ['cauldron', 'potion', 'gear'], sky: [],
    d: { sky: ['#d9e4d6', '#eef5ea'], far: '#b5c7b0', near: '#5e7a5a', T: '#c4b394', U: '#988769', B: '#7a6a4f', D: '#5c4f3a', band: '#26301f', text: '#f2f8ec', muted: '#bccab0', accent: '#c45ae0', f: '#5aa05a', F: '#356a3a', s: '#8a8a96', S: '#55555f', c: '#c45ae0', C: '#f2c8ff' },
    n: { sky: ['#0e1712', '#1c2a20'], far: '#09110c', near: '#16241a', T: '#463e30', U: '#363026', B: '#2a251d', D: '#1e1a14', band: '#0a0f08', text: '#e6f0de', muted: '#9fb094', accent: '#d27aff' },
  },
  greathall: {
    title: 'The Great Hall', indoor: true, far: 'vault', near: 'tables', ground: 'flagstone', props: ['banner', 'candle', 'spellbook'], sky: ['window', 'candle'],
    d: { sky: ['#d8c9e8', '#f2ebf8'], far: '#b8a4cc', near: '#6e5a86', T: '#d0bd96', U: '#a8946c', B: '#8a7650', D: '#6a5a3c', band: '#2c1f3a', text: '#f6f0ff', muted: '#c4b6d8', accent: '#ffd84a', f: '#5a9a5a', F: '#3a6a3a', s: '#b4aec6', S: '#706a88', c: '#e5603b', C: '#ffd84a' },
    n: { sky: ['#0d0a1c', '#221a3a'], far: '#090716', near: '#1a1430', T: '#4a4232', U: '#3a3428', B: '#2c271e', D: '#211d16', band: '#0c0814', text: '#efe8ff', muted: '#a99ec4', accent: '#ffe27a' },
  },
  // ---------- Java: Realm of the JVM ----------
  gatehouse: {
    title: 'The Gatehouse Road', indoor: false, far: 'spires', near: 'hills', ground: 'wild', props: ['sign', 'fence', 'banner'], sky: [],
    d: { sky: ['#8cc8ff', '#dff2ff'], far: '#9fb2d0', near: '#6cb070', T: '#74c858', U: '#3f9a3e', B: '#a87444', D: '#7c512c', band: '#4a3220', text: '#fcf0dc', muted: '#d9c2a2', accent: '#3f9d3a', f: '#5cc05a', F: '#2f8a3e', s: '#b9b2c8', S: '#7d7792', c: '#3f9d3a', C: '#ffd36b' },
    n: { sky: ['#0b1430', '#223a6a'], far: '#1a2648', near: '#163a2a', T: '#2c6e36', U: '#1e5028', B: '#4e3520', D: '#3a2717', band: '#22160e', text: '#f1e2c8', muted: '#b6a184', accent: '#7ad35b' },
  },
  forge: {
    title: 'The Forge', indoor: true, far: 'vault', near: 'spires', ground: 'flagstone', props: ['anvil', 'cauldron', 'gear'], sky: [],
    d: { sky: ['#e8b48a', '#f8dcc0'], far: '#c98e68', near: '#7a4e3c', T: '#a89c94', U: '#7a6f68', B: '#5a504c', D: '#433b38', band: '#2a1d18', text: '#fff0e6', muted: '#d8c0b2', accent: '#ff6a2a', f: '#8a9a5a', F: '#5a6a3a', s: '#a0948c', S: '#5f5550', c: '#ff6a2a', C: '#ffd36b' },
    n: { sky: ['#1c0d0a', '#3e1a10'], far: '#140806', near: '#2a120c', T: '#4f4642', U: '#3d3532', B: '#2e2725', D: '#221c1a', band: '#120a08', text: '#ffe6d6', muted: '#c2a596', accent: '#ff7a3a' },
  },
  greenhouse: {
    title: 'The Spring Greenhouse', indoor: true, far: 'vault', near: 'hills', ground: 'wild', props: ['herbs', 'blossom', 'fern'], sky: [],
    d: { sky: ['#bfeaf0', '#f4fbf2'], far: '#9cc8b8', near: '#6fbf6a', T: '#8be06a', U: '#5cb84a', B: '#a87a4a', D: '#7f5733', band: '#2f3a22', text: '#f6fbec', muted: '#c3d0ac', accent: '#ff9ec4', f: '#6fd35b', F: '#3d9a3a', s: '#c9c4bd', S: '#8a847c', c: '#ff9ec4', C: '#ffe0ec' },
    n: { sky: ['#071a1c', '#163a3a'], far: '#123230', near: '#1a4430', T: '#2e6e34', U: '#205226', B: '#463424', D: '#332519', band: '#0e140a', text: '#ecf4e0', muted: '#a2b096', accent: '#ffadd0' },
  },
  keep: {
    title: 'The Keep', indoor: false, far: 'spires', near: 'parapet', ground: 'flagstone', props: ['torch', 'banner', 'rock'], sky: [],
    d: { sky: ['#9bb4d6', '#e1e9f3'], far: '#939db0', near: '#646c80', T: '#b4b4c4', U: '#858598', B: '#5e5e70', D: '#46465a', band: '#22222e', text: '#f2f2fa', muted: '#babace', accent: '#3f9d3a', f: '#6a9a5a', F: '#3d6a3a', s: '#ababbb', S: '#6e6e82', c: '#3f9d3a', C: '#ffd36b' },
    n: { sky: ['#0a0e1c', '#1d2442'], far: '#1f2538', near: '#141826', T: '#4a4a5c', U: '#393948', B: '#2b2b38', D: '#1f1f2a', band: '#0e0e16', text: '#ececf6', muted: '#a6a6bc', accent: '#7ad35b' },
  },
}

export const ACT_BIOMES: Record<"dsa" | "frontend" | "java", string[]> = {
  dsa: ['library', 'wood', 'labyrinth', 'observatory', 'lake'],
  frontend: ['scriptorium', 'owlery', 'workshop', 'greathall'],
  java: ['gatehouse', 'forge', 'greenhouse', 'keep'],
}

export const HOUSES: Record<"dsa" | "frontend" | "java", House> = {
  dsa: { name: 'House Vesper', crest: 'vesper', color: '#7457f0', dark: '#4a2fb3', light: '#b3a2ff' },
  frontend: { name: 'House Lumen', crest: 'lumen', color: '#e5603b', dark: '#a8371c', light: '#ffb595' },
  java: { name: 'House Thorne', crest: 'thorne', color: '#3f9d3a', dark: '#256b25', light: '#a8ec8f' },
}
