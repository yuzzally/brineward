// BRINEWARD data: the board, the terrain, the wardens, the Rust Choir and
// the three chapters of the tide-gate defence. All names and art are original.

export const W = 10;
export const H = 8;
export const TILE = 74;
export const OX = 36;
export const OY = 104;

// Terrain: cost to enter, and what standing there does for you.
export const TERRAIN = {
  '.': { name: 'Causeway', cost: 1, note: 'Firm stone. No bonus.' },
  '=': { name: 'Tide bridge', cost: 1, note: 'Firm planks over the channel.' },
  '~': { name: 'Shallows', cost: 2, note: 'Wading costs 2 move. Splashes give you away: -10 evasion.' },
  '^': { name: 'Reef crest', cost: 2, note: 'High ground: +1 damage, +10 evasion. Costs 2 move.' },
  '#': { name: 'Gate pillar', cost: 99, note: 'Blocked. Units beside a pillar gain cover: attackers -15 hit.' },
  '+': { name: 'Bell shrine', cost: 1, note: 'Start your turn here to mend 4 HP.' },
};

export const CLASSES = {
  captain: {
    title: 'Tide Captain', hp: 27, atk: 9, def: 3, move: 4, range: [1, 1], speed: 8,
    weapon: 'Gate sword', color: '#ffd166', cloak: '#14666b',
    ability: { name: 'Rallying Bell', cd: 3, kind: 'rally', text: 'Ring the hand-bell: adjacent allies mend 6 HP.' },
    blurb: 'Holds the line and mends the wardens beside her.',
  },
  archer: {
    title: 'Reef Archer', hp: 19, atk: 8, def: 1, move: 4, range: [2, 3], speed: 9,
    weapon: 'Shell bow', color: '#8be3c7', cloak: '#1d7a5f',
    ability: { name: 'Piercing Volley', cd: 3, kind: 'pierce', text: 'One shot at range 2-4 for +4 damage, ignoring DEF.' },
    blurb: 'Shoots over the shallows. Cannot fire at arm\'s length.',
  },
  mage: {
    title: 'Storm Scribe', hp: 17, atk: 10, def: 0, move: 3, range: [2, 2], speed: 6,
    weapon: 'Tide script', color: '#c3a6ff', cloak: '#4b3a8f',
    ability: { name: 'Storm Sigil', cd: 4, kind: 'storm', text: 'A 3x3 squall centred on a foe at range 3: 7 damage to every enemy inside.' },
    blurb: 'Slow feet, ruinous weather. Fragile up close.',
  },
  cleric: {
    title: 'Bell Keeper', hp: 20, atk: 5, def: 2, move: 4, range: [1, 2], speed: 7,
    weapon: 'Chime staff', color: '#ffe9a8', cloak: '#8a6d1f',
    ability: { name: 'Deep Mend', cd: 2, kind: 'mend', text: 'Mend an ally at range 3 for 11 HP.' },
    blurb: 'The reason the wardens are still standing.',
  },
  scout: {
    title: 'Foam Scout', hp: 21, atk: 7, def: 2, move: 6, range: [1, 1], speed: 11,
    weapon: 'Twin daggers', color: '#7fd4ff', cloak: '#205d8a',
    ability: { name: 'Slipstep', cd: 3, kind: 'slip', text: 'Move again, up to 4 more tiles, before or after attacking.' },
    blurb: 'Acts first, crosses the whole causeway, vanishes.',
  },
  husk: {
    title: 'Rust Husk', hp: 19, atk: 7, def: 1, move: 4, range: [1, 1], speed: 5,
    weapon: 'Corroded hook', color: '#e08a5a', cloak: '#6e3520',
    ability: null, blurb: 'A drowned bell-ringer, still pulling at ropes.',
  },
  lancer: {
    title: 'Brine Lancer', hp: 21, atk: 8, def: 2, move: 5, range: [1, 1], speed: 7,
    weapon: 'Harpoon lance', color: '#d95f4b', cloak: '#7a2a1e',
    ability: null, blurb: 'Fast, and hits the wounded first.',
  },
  spitter: {
    title: 'Salt Spitter', hp: 16, atk: 7, def: 0, move: 3, range: [2, 2], speed: 6,
    weapon: 'Salt glands', color: '#b8c95e', cloak: '#55631f',
    ability: null, blurb: 'Keeps its distance and spits brine.',
  },
  acolyte: {
    title: 'Choir Acolyte', hp: 17, atk: 8, def: 1, move: 4, range: [1, 2], speed: 8,
    weapon: 'Rust psalter', color: '#e0b45a', cloak: '#7a541e',
    ability: { name: 'Rust Mend', cd: 3, kind: 'mend', text: 'Mends a wounded ally.' },
    blurb: 'Sings the Choir back onto its feet.',
  },
  warden: {
    title: 'Gate Warden', hp: 30, atk: 8, def: 4, move: 3, range: [1, 1], speed: 4,
    weapon: 'Anchor maul', color: '#9aa7b8', cloak: '#3d4a5c',
    ability: null, blurb: 'A statue that learned to walk. Very slowly.',
  },
  tyrant: {
    title: 'The Brine Tyrant', hp: 40, atk: 11, def: 3, move: 4, range: [1, 2], speed: 8,
    weapon: 'Drowned crown', color: '#ff5a5a', cloak: '#5c1420',
    ability: { name: 'Tide Slam', cd: 3, kind: 'slam', text: 'Slams the tide down: 6 damage to every warden beside the target.' },
    blurb: 'It wants the gate open and the town under water.',
  },
};

export const HEROES = [
  { cls: 'scout', name: 'Pip Quill' },
  { cls: 'archer', name: 'Ilya Thorn' },
  { cls: 'captain', name: 'Mara Vane' },
  { cls: 'cleric', name: 'Noor Bell' },
  { cls: 'mage', name: 'Sef Arcline' },
];

// Each chapter: an 8-row map, hero spawns, enemy spawns, and the stakes.
export const CHAPTERS = [
  {
    name: 'Chapter 1 - The Causeway',
    objective: 'Defeat the Rust Choir on the causeway',
    story: 'Dawn tide. The Choir has come up the causeway to cut the bell ropes. Five wardens stand between them and the gate.',
    map: [
      '....~~....',
      '.^..~~..^.',
      '...#~~#...',
      '..=~~~~=..',
      '..=~~~~=..',
      '...+~~....',
      '.^..~~..^.',
      '....~~....',
    ],
    heroes: [[1, 6], [2, 7], [3, 6], [2, 5], [1, 7]],
    enemies: [
      { cls: 'husk', name: 'Husk of Tam', x: 7, y: 1 },
      { cls: 'spitter', name: 'Saltmaw', x: 8, y: 3 },
      { cls: 'lancer', name: 'Vess the Quick', x: 6, y: 5 },
      { cls: 'husk', name: 'Husk of Ilo', x: 8, y: 6 },
      { cls: 'acolyte', name: 'Sister Rust', x: 9, y: 2 },
      { cls: 'warden', name: 'Old Anchor', x: 7, y: 4 },
    ],
  },
  {
    name: 'Chapter 2 - The Bell Court',
    objective: 'Clear the bell court. The shrines mend whoever holds them',
    story: 'The Choir holds the court where the great bells hang. Take the shrines, break their singer, and keep Noor standing.',
    map: [
      '.^..##..^.',
      '....~~....',
      '.+..~~..+.',
      '...#~~#...',
      '...~~~~...',
      '.+..~~..+.',
      '....~~....',
      '.^..##..^.',
    ],
    heroes: [[1, 3], [0, 5], [1, 4], [0, 3], [0, 6]],
    enemies: [
      { cls: 'lancer', name: 'Vess the Quick', x: 7, y: 2 },
      { cls: 'spitter', name: 'Saltmaw', x: 8, y: 5 },
      { cls: 'acolyte', name: 'Sister Rust', x: 9, y: 3 },
      { cls: 'warden', name: 'Old Anchor', x: 6, y: 4 },
      { cls: 'husk', name: 'Husk of Mara', x: 7, y: 6 },
      { cls: 'lancer', name: 'Corv the Pale', x: 8, y: 1 },
      { cls: 'spitter', name: 'Brinewhistle', x: 9, y: 6 },
    ],
  },
  {
    name: 'Chapter 3 - The Tide Gate',
    objective: 'Defeat the Brine Tyrant and close the gate',
    story: 'The Tyrant itself has come for the gate wheel. Everything the wardens have learned, in one last tide.',
    map: [
      '....##....',
      '.^..~~..^.',
      '...+~~+...',
      '..#~~~~#..',
      '..#~~~~#..',
      '...+~~+...',
      '.^..~~..^.',
      '....##....',
    ],
    heroes: [[2, 6], [1, 7], [3, 6], [2, 5], [1, 6]],
    enemies: [
      { cls: 'tyrant', name: 'The Brine Tyrant', x: 7, y: 3 },
      { cls: 'acolyte', name: 'Sister Rust', x: 9, y: 2 },
      { cls: 'warden', name: 'Old Anchor', x: 6, y: 5 },
      { cls: 'lancer', name: 'Corv the Pale', x: 8, y: 6 },
      { cls: 'spitter', name: 'Brinewhistle', x: 9, y: 5 },
      { cls: 'husk', name: 'Husk of the Gate', x: 6, y: 2 },
    ],
  },
];
