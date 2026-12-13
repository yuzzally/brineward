// Deterministic screenshot staging (?shot=cover|storm|gate|victory&seed=7).
// Each shot is a real battle state reached through the game's own rules:
// units are repositioned and wounded, then the normal renderer draws them.
import { G, newGame, startChapter, byId } from './state.js';

function place(name, x, y, hp = null, acted = false) {
  const u = G.units.find((v) => v.name === name);
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== null) u.hp = hp;
  u.acted = acted;
  return u;
}
function setActive(name, phase = 'move') {
  const u = G.units.find((v) => v.name === name);
  G.activeId = u.id;
  G.turnIdx = G.queue.indexOf(u.id);
  G.phase = phase;
  G.moved = phase !== 'move';
  G.acted = false;
  G.cursor = { x: u.x, y: u.y };
  return u;
}

export function stageShot(name, seed) {
  G.shot = name;
  newGame(seed);
  G.banner = null;
  if (name === 'cover') {
    // Mid-battle on the causeway: Ilya the archer to act, blue move tiles and
    // red attack diamonds both on screen, forecast open on the lancer.
    G.round = 3;
    place('Pip Quill', 5, 5, 15, true);
    place('Ilya Thorn', 3, 3, 19);
    place('Mara Vane', 4, 6, 22);
    place('Noor Bell', 2, 5, 20, true);
    place('Sef Arcline', 2, 2, 14);
    place('Husk of Tam', 6, 2, 11);
    place('Saltmaw', 7, 3, 16);
    place('Vess the Quick', 5, 3, 13);
    place('Husk of Ilo', 7, 6, 19);
    place('Sister Rust', 8, 2, 17);
    place('Old Anchor', 6, 5, 24);
    G.stats.kills = 2; G.stats.damage = 47;
    setActive('Ilya Thorn', 'move');
    G.hover = { x: 5, y: 3 };
    G.log = [
      { text: 'Ilya Thorn to act. Move 4, Shell bow range 2-3.', color: '#8be3c7' },
      { text: 'Pip Quill hits Vess the Quick for 6.', color: '#cfe8e2' },
    ];
  } else if (name === 'storm') {
    // Sef's Storm Sigil targeting: purple 3x3 squall over a Choir cluster.
    G.round = 4;
    place('Pip Quill', 5, 6, 12, true);
    place('Ilya Thorn', 3, 2, 16, true);
    place('Mara Vane', 4, 5, 19);
    place('Noor Bell', 3, 5, 18);
    place('Sef Arcline', 4, 3, 17);
    place('Husk of Tam', 6, 3, 14);
    place('Saltmaw', 7, 4, 16);
    place('Vess the Quick', 6, 4, 15);
    place('Husk of Ilo', 7, 3, 9);
    place('Sister Rust', 8, 2, 12);
    place('Old Anchor', 7, 5, 26);
    G.stats.kills = 3; G.stats.damage = 71;
    const sef = setActive('Sef Arcline', 'ability');
    sef.cd = 0;
    G.abilityFrom = 'storm';
    G.hover = { x: 6, y: 4 };
    G.log = [
      { text: 'Storm Sigil: a 3x3 squall centred on a foe at range 3.', color: '#c3a6ff' },
      { text: 'Noor Bell mends Mara Vane for 8 HP (Deep Mend).', color: '#8be3c7' },
    ];
  } else if (name === 'gate') {
    // Chapter 3: the Brine Tyrant at the gate wheel, wardens closing in.
    startChapter(2);
    G.banner = null;
    G.round = 5;
    place('Pip Quill', 5, 5, 14, true);
    place('Ilya Thorn', 4, 6, 15);
    place('Mara Vane', 6, 4, 18);
    place('Noor Bell', 3, 5, 16, true);
    place('Sef Arcline', 3, 3, 12);
    place('The Brine Tyrant', 6, 3, 27);
    place('Sister Rust', 8, 2, 10);
    place('Old Anchor', 6, 5, 21);
    place('Corv the Pale', 7, 6, 17);
    place('Brinewhistle', 8, 5, 16);
    place('Husk of the Gate', 6, 1, 8);
    G.stats.kills = 11; G.stats.damage = 168;
    setActive('Mara Vane', 'move');
    G.hover = { x: 6, y: 3 };
    G.log = [
      { text: 'Mara Vane to act. The Tyrant is in sword range.', color: '#8be3c7' },
      { text: 'The Brine Tyrant slams the tide down!', color: '#ff8a7a' },
    ];
  } else if (name === 'victory') {
    startChapter(2);
    G.banner = null;
    G.round = 7;
    place('Pip Quill', 5, 4, 11);
    place('Ilya Thorn', 4, 5, 13);
    place('Mara Vane', 6, 3, 16);
    place('Noor Bell', 4, 4, 18);
    place('Sef Arcline', 3, 3, 9);
    for (const u of G.units) if (u.side === 'foe') u.hp = 0;
    G.stats = { kills: 19, damage: 284, taken: 96, turns: 82, chapters: 3 };
    G.screen = 'victory';
    G.phase = 'done';
  }
  window.__shotReady = true;
}
