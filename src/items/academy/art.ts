// Pixel art for the quest map: the Academy of Practice. Original designs; see
// docs in the design spec. Grids are rows of palette letters, '.' is transparent.
export type Pal = Record<string, string>
export type HeroId = 'algomancer' | 'pixelsmith' | 'knight'
// Draft art data for the quest map spec. Validated + previewed by render.mjs.
export const SPRITE_PAL: Pal = {
  o: '#1a1328', s: '#f2c29b', S: '#d39a72', k: '#4a2f22', y: '#f7c948', Y: '#c98f1d',
  w: '#9a5b2c', W: '#6b3b1a', x: '#fff8e7',
  // Algomancer
  h: '#6b4ce6', H: '#4a2fb3', c: '#5ff2e6', C: '#e6fffb',
  // Pixelsmith
  r: '#e5603b', R: '#b23f24', t: '#1fa38e', T: '#13756a', l: '#8b5a2b', n: '#3b3355',
  // Knight
  m: '#d5dde8', M: '#8d9bb0', g: '#7ad35b', G: '#2f9a46', b: '#eef4ff',
}

export const HEROES: Record<HeroId, { A: string[]; B: Record<string, string> }> = {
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
    B: { 2: '.....ohhho..oco.', 3: '....ohhyhho.oCo.', 15: '....okkokko..w..' },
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
    B: { 5: '...orRsssssSo..y', 6: '...orRtttttTo.yC', 13: '.....onnnno.....', 14: '.....okkkko.....', 15: '....okkkkkko....' },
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
    B: { 1: '......oGGoggo...', 13: '..oo...ommmmo...', 14: '.......ommmmo...', 15: '......okkkkko...' },
  },
}

export const LANTERN: { pal: Pal; A: string[]; B: Record<string, string> } = {
  pal: { o: '#1a1328', Y: '#3b3550', a: '#ffd36b', f: '#ff8a2b', F: '#fff4c2', w: '#9a5b2c', W: '#6b3b1a' },
  A: ['..oo..', '.oYYo.', 'oaffao', 'oaFFao', 'oaffao', '.oYYo.', '..oo..', '..ww..', '..ww..', '.oWWo.'],
  B: { 2: 'oaFFao', 3: 'oaffao', 4: 'oaFFao' },
}

export const BLOCK: string[] = [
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

export const BLOCK_STATES: Record<string, Pal> = {
  upcomingDay: { o: '#2a2433', l: '#f3ecdc', L: '#cfc6b0', f: '#d9d0ba', d: '#a39a85', n: '#4a4338' },
  upcomingNight: { o: '#0b0910', l: '#77738c', L: '#5d5a72', f: '#5d5a72', d: '#3f3c52', n: '#e4e0f5' },
  current: { o: '#2a1a00', l: '#fff3b0', L: '#ffd84a', f: '#ffd84a', d: '#d39b1c', n: '#3d2800' },
  fogDay: { o: '#6e6982', l: '#cfcadb', L: '#bdb8cc', f: '#bdb8cc', d: '#a29db3', n: '#8a85a0' },
  fogNight: { o: '#0b0910', l: '#3f3c52', L: '#35324a', f: '#35324a', d: '#2a2840', n: '#6f6a88' },
  clearedDsa: { o: '#1a1328', l: '#b3a2ff', L: '#7457f0', f: '#7457f0', d: '#4a2fb3', n: '#ffffff' },
  clearedFrontend: { o: '#1a1328', l: '#ffb595', L: '#e5603b', f: '#e5603b', d: '#a8371c', n: '#ffffff' },
  clearedJava: { o: '#1a1328', l: '#a8ec8f', L: '#3f9d3a', f: '#3f9d3a', d: '#256b25', n: '#ffffff' },
}

export const DIGITS: Record<string, string[]> = {
  0: ['nnn', 'n.n', 'n.n', 'n.n', 'nnn'],
  1: ['.n.', 'nn.', '.n.', '.n.', 'nnn'],
  2: ['nnn', '..n', 'nnn', 'n..', 'nnn'],
  3: ['nnn', '..n', '.nn', '..n', 'nnn'],
  4: ['n.n', 'n.n', 'nnn', '..n', '..n'],
  5: ['nnn', 'n..', 'nnn', '..n', 'nnn'],
  6: ['nnn', 'n..', 'nnn', 'n.n', 'nnn'],
  7: ['nnn', '..n', '..n', '.n.', '.n.'],
  8: ['nnn', 'n.n', 'nnn', 'n.n', 'nnn'],
  9: ['nnn', 'n.n', 'nnn', '..n', 'nnn'],
  L: ['n..', 'n..', 'n..', 'n..', 'nnn'],
  V: ['n.n', 'n.n', 'n.n', 'n.n', '.n.'],
  x: ['...', 'n.n', '.n.', 'n.n', '...'],
  '/': ['..n', '..n', '.n.', 'n..', 'n..'],
}

export const STAR: { grid: string[]; full: Pal; empty: Pal } = {
  grid: ['....o....', '...oyo...', 'oooyyyooo', 'oyyyxyyyo', '.oyyyyyo.', '..oyyyo..', '.oyyoyyo.', '.oyo.oyo.', '.oo...oo.'],
  full: { o: '#5a3a00', x: '#fff6c8', y: '#ffc933' },
  empty: { o: '#8a85a0', x: '#00000000', y: '#00000000' },
}

export const CLOUD: { pal: Pal; grid: string[] } = {
  pal: { x: '#ffffff', b: '#d7ecff' },
  grid: ['.....xxxx.......', '..xxxxxxxxx.xx..', '.xxxxxxxxxxxxxx.', 'xxxxxxxxxxxxxxxx', '.bbxxbbbxxxbbbb.'],
}

export const MOON: { pal: Pal; grid: string[] } = {
  pal: { m: '#fff3c4', M: '#e8cf7a' },
  grid: ['..mmmm..', '.mmmM...', 'mmmM....', 'mmM.....', 'mmM.....', 'mmmM....', '.mmmM...', '..mmmm..'],
}

export const TILES: Record<string, string[]> = {
  wild: ['TTTTTTTT', 'TUTTTUTT', 'UBUUBUUU', 'BBBBBBBB', 'BBDBBBBB', 'BBBBBDBB', 'BBBBBBBB', 'DBBBBBBB'],
  road: ['TUTTTUTT', 'QQQQQQQQ', 'PPPQPPPP', 'PPPQPPPP', 'QQQQQQQQ', 'PQPPPPQP', 'PQPPPPQP', 'QQQQQQQQ'],
  flagstone: ['TTTTTTTT', 'UUUUUUUU', 'BBBDBBBB', 'BBBDBBBB', 'DDDDDDDD', 'BBBBBBDB', 'BBBBBBDB', 'DDDDDDDD'],
  ladder: ['.W....W.', '.WwwwwW.', '.W....W.', '.W....W.', '.W....W.', '.WwwwwW.', '.W....W.', '.W....W.'],
}
export const ROAD_PAL: { day: Pal; night: Pal } = {
  day: { P: '#e9cf8f', Q: '#b08f52' },
  night: { P: '#8f7d57', Q: '#5e4f35' },
}

// Props: slots o outline, w/W wood, f/F foliage, s/S stone, c/C accent
export const PROPS: Record<string, string[]> = {
  crate: ['oooooooo', 'owwwwwWo', 'oWoooowo', 'owWwwWwo', 'owwWWwwo', 'owoooWWo', 'oWwwwwWo', 'oooooooo'],
  sign: ['oooooooo', 'owwwwwwo', 'owWWWWwo', 'owwwwwwo', 'oooWWooo', '...Wo...', '...Wo...', '...Wo...', '..oWWo..', '.ffFFff.'],
  fence: ['.o....o.', 'oWo..oWo', 'owoooowo', 'owwwwwwo', 'oWoooWWo', 'owo..owo'],
  pine: ['...oo...', '..oFfo..', '..oFfo..', '.oFFffo.', '.oFfffo.', 'oFFffffo', '.oFFffo.', 'oFFfffFo', 'oFfffffo', 'oFFFfffo', 'oooWWooo', '...Wo...', '...Wo...', '..oWWo..'],
  stump: ['.oooooo.', 'owWwwWwo', 'oWwWWwWo', '.oWwwWo.', '.oWwwWo.', 'ooWWWWoo'],
  fern: ['..f..f..', '.fFf.Ff.', 'f.FfFf.f', '.ffFFff.', 'fFfFFfFf', '.FFFFFF.'],
  crystal: ['..oo....', '.oCco...', '.oCco.oo', '.oCcooCo', 'ooCcooCo', 'oCCccoco', 'oCccccco', 'oooooooo'],
  torch: ['.c..', 'cCc.', 'cCCc', '.cc.', 'oSSo', '.Wo.', '.Wo.', '.Wo.', '.Wo.', 'oWWo'],
  gear: ['..oSSo..', '.oSssSo.', 'oSsooSSo', 'Ssso.sSS', 'SSso.sSs', 'oSsooSSo', '.oSSsSo.', '..oSSo..'],
  banner: ['oo....', 'oWccco', 'oWcCco', 'oWccco', 'oWccco', 'oWcc.o', 'oWc..o', 'oW....', 'oW....', 'oW....', 'oW....', 'oW....', 'oW....', 'oWWo..'],
  rock: ['..oooo..', '.osssSo.', 'ossssSSo', 'osSsssSo', 'oooooooo'],
  reeds: ['.c...c..', '.C.c.C..', '.f.C.f.c', '.f.f.f.C', 'ff.f.ff.', '.fFf.fFf', 'fFfFfFf.', 'FFFFFFFF'],
  barrel: ['.oooo.', 'owWWwo', 'oSSSSo', 'owWWwo', 'owWWwo', 'oSSSSo', 'owWWwo', '.oooo.'],
  blossom: ['..oooooo..', '.occCCcco.', 'occCcccCco', 'occccCccco', 'oCcccccCco', '.occCccco.', '..oocooo..', '....oWo...', '....oWo...', '....oWo...', '...oWWWo..', '..ffFFFff.'],
  anvil: ['oooooooo', 'oSssssSo', '.ooSSoo.', '..oSSo..', '.oSSSSo.', 'oooooooo'],
}
export const WOOD: Pal = { w: '#b0703a', W: '#6b3b1a' }

// ---------- Academy additions ----------
export const DOOR: { pal: Pal; A: string[]; open: Record<string, string> } = {
  pal: { o: '#1a1328', 1: '#b4aec6', 2: '#958fab', 3: '#706a88', D: '#5a3018', d: '#8a5228', k: '#7457f0', K: '#c9b8ff', a: '#4a6fe0', b: '#d0457a', c: '#3fbf9f', y: '#ffd84a', g: '#ffe9a8', G: '#fff8dc' },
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
  // Trial passed: doors swing open, seal gone, warm light spills out.
  open: {
    10: '..o111111oggggo111111o..',
    11: '..o21111oDggggDo11112o..',
    12: '..o1111oDgGGGGgDo1111o..',
    13: '..o1111oDgGGGGgDo1111o..',
    14: '..o1311oDgGGGGgDo1131o..',
    15: '..o1111oDgGGGGgDo1111o..',
    16: '..o1111oDgGGGGgDo1111o..',
    17: '..o1121oDgGGGGgDo1211o..',
    18: '..o1111oDgGGGGgDo1111o..',
    19: '..o1111oDgGGGGgDo1111o..',
    20: '..o3111oDggggggDo1113o..',
    21: '..o1111oDggggggDo1111o..',
  },
}

export const CANDLE: { pal: Pal; lit: string[]; low: string[]; out: string[] } = {
  pal: { o: '#1a1328', a: '#ff9d2e', A: '#fff4c2', x: '#fff3dc', X: '#e0cfa8', s: '#8a85a0' },
  lit: ['..a..', '.aAa.', '..a..', '..o..', 'oxxXo', 'oxxXo', 'oxxXo', 'oxxXo', '.ooo.'],
  low: ['.....', '..a..', '..A..', '..o..', 'oxxXo', 'oxxXo', 'oxxXo', 'oxxXo', '.ooo.'],
  out: ['...s.', '..s..', '.....', '..o..', 'oxxXo', 'oxxXo', 'oxxXo', 'oxxXo', '.ooo.'],
}

export const OWL: { pal: Pal; A: string[]; B: Record<string, string> } = {
  pal: { o: '#1a1328', b: '#b08a68', B: '#6e5440', x: '#efe0c8', y: '#ffd84a', c: '#ff9d2e' },
  A: ['.o....o.', 'oboooobo', 'oxxbbxxo', 'oyoxxoyo', 'oxxccxxo', 'oBbbbbBo', 'oBbBBbBo', '.oBbbBo.', '..cooc..'],
  B: { 3: 'oooxxooo' }, // blink
}

export const CARRIAGE: { pal: Pal; A: string[] } = {
  pal: { o: '#1a1328', k: '#7457f0', K: '#4a2fb3', A: '#ffe08a', y: '#f7c948', W: '#6b3b1a', w: '#b0703a' },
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

export const SKY_LANTERN: { pal: Pal; A: string[] } = { pal: { o: '#5a2a10', a: '#ffb347', A: '#fff1c2' }, A: ['.oo.', 'oaAo', 'oAAo', 'oaao', '.oo.'] }

export const CREST: { pal: Pal; base: string[] } & Record<string, unknown> = {
  // 11x13 shield; e = emblem pixels (house colour E light), f = field, F = field shade
  pal: { o: '#1a1328', f: 'var(house)', F: 'var(houseDark)', e: '#ffd84a', y: '#f7c948' },
  base: ['ooooooooooo', 'oyyyyyyyyyo', 'oyfffffffFo', 'oyfffffffFo', 'oyfffffffFo', 'oyfffffffFo', 'oyfffffffFo', 'oyfffffffFo', '.oyffffffo.', '.oyfffffFo.', '..oyfffFo..', '...oyfFo...', '....ooo....'],
  // emblem overlays as [row, string] painted from col 3 (5 wide)
  vesper: [[3, '..e..'], [4, '.eee.'], [5, 'eeeee'], [6, '.eee.'], [7, '..e..']], // crystal
  lumen: [[3, '.eee.'], [4, 'e.e.e'], [5, 'eeeee'], [6, 'e.e.e'], [7, '.eee.']], // lantern
  thorne: [[3, '...ee'], [4, '..eee'], [5, '.eee.'], [6, 'eee..'], [7, 'e....']], // leaf
}

Object.assign(PROPS, {
  bookshelf: ['oooooooo', 'oWWWWWWo', 'oWcCfcWo', 'oWcCfcWo', 'oWWWWWWo', 'oWfscCWo', 'oWfscCWo', 'oWWWWWWo', 'oWCcfsWo', 'oWCcfsWo', 'oWWWWWWo', 'oooooooo'],
  candle: CANDLE.lit,
  spellbook: ['.oo..oo.', 'oxxooxxo', 'oXxooxXo', 'oxXooXxo', 'occoocco', '.oooooo.'],
  potion: ['..WW..', '..oo..', '.oCco.', 'oCccco', 'occcco', 'occcCo', 'occcco', '.oooo.'],
  cauldron: ['..c..C..', '.C.cc.c.', 'oooooooo', 'oSccccSo', 'oSSSSSSo', 'oSsSSSSo', '.oSSSSo.', '.o.oo.o.'],
  owl: OWL.A,
  letter: ['oooooooo', 'oxXxxXxo', 'oxxXXxxo', 'oxxccxxo', 'oxxxxxxo', 'oooooooo'],
  inkpot: ['....xo', '...xXo', '...xX.', '..xX..', '..X...', 'ooXooo', 'oSXSSo', 'oSSSSo', 'oSsSSo', 'oooooo'],
  telescope: ['......oo', '.....oCo', '....oSSo', '...oSSo.', '..oSSo..', '.oSSo...', '...W....', '...W....', '..W.W...', '.W...W..'],
  herbs: ['.f..f.', 'fFffFf', '.fFFf.', '..FF..', 'oooooo', 'owwwWo', '.owWo.', '.oooo.'],
  window: ['...oo...', '..oyyo..', '.oyyyyo.', 'oeboodyo', 'obeooydo', 'oeboodyo', 'obeooydo', 'oeboodyo', 'obeooydo', 'oeboodyo', 'oooooooo', 'SSSSSSSS'],
})
for (const k of ['fence', 'crate', 'barrel', 'reeds']) if (k === 'barrel' || k === 'crate') delete PROPS[k]
export const PROP_FIXED: Pal = { x: '#fff3dc', X: '#e0cfa8', a: '#ff9d2e', A: '#fff4c2', y: '#ffd84a', b: '#d0457a', d: '#3fbf9f', e: '#4a6fe0' }
