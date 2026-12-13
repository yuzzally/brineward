// BRINEWARD rules: initiative turn order, terrain-cost movement, attack
// forecasts, abilities, counterattacks and the Rust Choir's AI. The renderer
// only reads this state; input only calls these functions.
import { W, H, TERRAIN, CLASSES, HEROES, CHAPTERS } from './config.js';
import { makeRng } from './random.js';
import { sfx } from './audio.js';

export const G = {
  screen: 'title', // title | battle | chapterEnd | victory | defeat
  chapter: 0,
  round: 1,
  units: [],
  queue: [], // unit ids in initiative order for this round
  turnIdx: 0,
  activeId: null,
  phase: 'move', // move | act | ability | enemy | anim | done
  moved: false,
  acted: false,
  hover: null, // {x,y}
  cursor: { x: 3, y: 6 },
  log: [],
  floats: [], // {x,y,text,color,t}
  particles: [],
  anim: null, // {unitId, path, t, dur, kind, onDone}
  shake: 0,
  banner: null, // {title, sub, t}
  help: false,
  seed: 7,
  rng: makeRng(7),
  stats: { kills: 0, damage: 0, taken: 0, turns: 0, chapters: 0 },
  startedAt: 0,
  abilityFrom: null,
  shot: null,
};

let nextId = 1;

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return CHAPTERS[G.chapter].map[y][x];
}
export function terrainAt(x, y) { return TERRAIN[tileAt(x, y)]; }
export function unitAt(x, y) { return G.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null; }
export function byId(id) { return G.units.find((u) => u.id === id) || null; }
export function active() { return byId(G.activeId); }
export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function heroes() { return G.units.filter((u) => u.side === 'hero' && u.hp > 0); }
export function foes() { return G.units.filter((u) => u.side === 'foe' && u.hp > 0); }

function makeUnit(side, cls, name, x, y, carryHp = null) {
  const c = CLASSES[cls];
  return {
    id: nextId++, side, cls, name, x, y,
    hp: carryHp === null ? c.hp : Math.min(c.hp, carryHp),
    maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: c.range, speed: c.speed, cd: 0, acted: false,
    px: x, py: y, flash: 0, lunge: 0, lungeDir: { x: 1, y: 0 },
  };
}

export function startChapter(chapter, carry = null) {
  const ch = CHAPTERS[chapter];
  G.chapter = chapter;
  G.round = 1;
  G.units = [];
  HEROES.forEach((h, i) => {
    const [x, y] = ch.heroes[i];
    const hp = carry ? carry[h.name] : null;
    G.units.push(makeUnit('hero', h.cls, h.name, x, y, hp === undefined ? null : hp));
  });
  for (const e of ch.enemies) G.units.push(makeUnit('foe', e.cls, e.name, e.x, e.y));
  G.log = [];
  G.floats = [];
  G.particles = [];
  G.anim = null;
  G.screen = 'battle';
  G.banner = { title: ch.name, sub: ch.objective, t: 3.2 };
  log(ch.story);
  beginRound();
}

export function newGame(seed = 7) {
  G.seed = seed;
  G.rng = makeRng(seed);
  G.stats = { kills: 0, damage: 0, taken: 0, turns: 0, chapters: 0 };
  G.startedAt = performance.now();
  startChapter(0);
}

function log(text, color = '#cfe8e2') {
  G.log.unshift({ text, color });
  if (G.log.length > 7) G.log.pop();
}
export { log };

function beginRound() {
  const alive = G.units.filter((u) => u.hp > 0);
  for (const u of alive) { u.acted = false; if (u.cd > 0) u.cd--; }
  G.queue = alive
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map((u) => u.id);
  G.turnIdx = 0;
  advanceTurn();
}

function advanceTurn() {
  if (checkEnd()) return;
  while (G.turnIdx < G.queue.length) {
    const u = byId(G.queue[G.turnIdx]);
    if (u && u.hp > 0 && !u.acted) { startTurn(u); return; }
    G.turnIdx++;
  }
  G.round++;
  log(`- Round ${G.round} -`, '#ffd166');
  beginRound();
}

function startTurn(u) {
  G.activeId = u.id;
  G.moved = false;
  G.acted = false;
  G.abilityFrom = null;
  G.cursor = { x: u.x, y: u.y };
  G.stats.turns++;
  if (tileAt(u.x, u.y) === '+') {
    heal(u, 4, 'the bell shrine');
  }
  if (u.side === 'hero') {
    G.phase = 'move';
    log(`${u.name} to act. Move ${u.move}, ${CLASSES[u.cls].weapon} range ${u.range[0]}-${u.range[1]}.`, '#8be3c7');
    sfx.select();
  } else {
    G.phase = 'enemy';
    log(`${u.name} stirs...`, '#e08a5a');
    G.aiTimer = 0.55;
    G.aiStage = 'think';
  }
}

function endTurn() {
  const u = active();
  if (u) u.acted = true;
  G.turnIdx++;
  G.phase = 'anim';
  G.anim = null;
  setTimeoutSafe(advanceTurn, 60);
}

// The game loop drives timers; this shim keeps headless playtests honest by
// never depending on wall-clock setTimeout for rules.
let pending = [];
function setTimeoutSafe(fn, ms) { pending.push({ fn, at: performance.now() + ms }); }
export function runPending(now) {
  const due = pending.filter((p) => p.at <= now);
  pending = pending.filter((p) => p.at > now);
  for (const p of due) p.fn();
}

// ---- movement -------------------------------------------------------------
// Dijkstra over terrain costs; occupied tiles block, allies may be passed
// through but not stopped on, enemies block entirely.
export function reachable(u, budget = u.move) {
  const key = (x, y) => y * W + x;
  const cost = new Map([[key(u.x, u.y), 0]]);
  const prev = new Map();
  const open = [{ x: u.x, y: u.y, c: 0 }];
  while (open.length) {
    open.sort((a, b) => a.c - b.c);
    const cur = open.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const t = terrainAt(nx, ny);
      if (t.cost > 90) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== u.side) continue;
      const nc = cur.c + t.cost;
      if (nc > budget) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), cur);
        open.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  const tiles = [];
  for (const [k, c] of cost) {
    const x = k % W, y = Math.floor(k / W);
    if (x === u.x && y === u.y) continue;
    if (unitAt(x, y)) continue;
    const path = [];
    let node = { x, y };
    while (node && !(node.x === u.x && node.y === u.y)) {
      path.unshift({ x: node.x, y: node.y });
      node = prev.get(key(node.x, node.y));
    }
    tiles.push({ x, y, cost: c, path });
  }
  return tiles;
}

export function attackTiles(u, from = u) {
  const tiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= u.range[0] && d <= u.range[1] && tileAt(x, y) !== '#') tiles.push({ x, y });
  }
  return tiles;
}

export function targetsInRange(u, from = u) {
  return G.units.filter((v) => v.hp > 0 && v.side !== u.side &&
    dist(from, v) >= u.range[0] && dist(from, v) <= u.range[1]);
}

function hasCover(u) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(u.x + dx, u.y + dy) === '#');
}

// The forecast the player reads before committing: damage, hit chance and
// whether the defender strikes back.
export function forecast(att, def, bonus = 0, ignoreDef = false) {
  let hit = 90;
  if (hasCover(def)) hit -= 15;
  if (tileAt(def.x, def.y) === '^') hit -= 10;
  if (tileAt(def.x, def.y) === '~') hit += 10;
  if (tileAt(att.x, att.y) === '^') hit += 5;
  hit = Math.max(55, Math.min(98, hit));
  const dmg = Math.max(1, att.atk + bonus - (ignoreDef ? 0 : def.def) + (tileAt(att.x, att.y) === '^' ? 1 : 0));
  const canCounter = def.hp > dmg && dist(att, def) >= def.range[0] && dist(att, def) <= def.range[1];
  const counter = canCounter ? Math.max(1, Math.floor((def.atk - att.def) / 2)) : 0;
  return { dmg, hit, crit: 10, counter, lethal: dmg >= def.hp };
}

function floatText(x, y, text, color) {
  G.floats.push({ x, y, text, color, t: 0 });
}
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = G.rng.next() * Math.PI * 2;
    const sp = 0.6 + G.rng.next() * 2.2;
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, t: 0, life: 0.5 + G.rng.next() * 0.5, color });
  }
}

export function heal(u, amount, source) {
  const healed = Math.min(amount, u.maxHp - u.hp);
  if (healed <= 0) return 0;
  u.hp += healed;
  floatText(u.x, u.y, `+${healed}`, '#8be3c7');
  burst(u.x, u.y, '#8be3c7', 10);
  log(`${u.name} mends ${healed} HP (${source}).`, '#8be3c7');
  return healed;
}

function dealDamage(att, def, amount, label) {
  def.hp -= amount;
  def.flash = 0.35;
  floatText(def.x, def.y, `-${amount}`, def.side === 'hero' ? '#ff8a7a' : '#ffd166');
  burst(def.x, def.y, def.side === 'hero' ? '#ff8a7a' : '#ffd166', 12);
  if (att && att.side === 'hero') G.stats.damage += amount;
  if (def.side === 'hero') G.stats.taken += amount;
  if (def.hp <= 0) {
    def.hp = 0;
    floatText(def.x, def.y - 0.4, 'FALLEN', '#ffffff');
    burst(def.x, def.y, '#ffffff', 26);
    log(`${def.name} falls${label ? ` to ${label}` : ''}.`, def.side === 'hero' ? '#ff8a7a' : '#ffd166');
    if (def.side === 'foe') G.stats.kills++;
    sfx.fall();
  }
  return def.hp <= 0;
}

// One attack with forecast odds, crits and a counterattack. Returns true if
// the defender fell.
export function strike(att, def, bonus = 0, ignoreDef = false, label = null) {
  const f = forecast(att, def, bonus, ignoreDef);
  att.lunge = 0.28;
  att.lungeDir = { x: Math.sign(def.x - att.x), y: Math.sign(def.y - att.y) };
  if (att.cls === 'archer' || att.cls === 'spitter') sfx.bow();
  else if (att.cls === 'mage' || att.cls === 'acolyte') sfx.storm();
  else sfx.sword();
  if (!G.rng.chance(f.hit)) {
    floatText(def.x, def.y, 'MISS', '#cfe8e2');
    log(`${att.name} attacks ${def.name}... and misses (${f.hit}% to hit).`);
    sfx.miss();
    return false;
  }
  const crit = G.rng.chance(f.crit);
  const dmg = crit ? Math.ceil(f.dmg * 1.5) : f.dmg;
  log(`${att.name} hits ${def.name} for ${dmg}${crit ? ' - CRITICAL' : ''}${label ? ` (${label})` : ''}.`);
  const fell = dealDamage(att, def, dmg, label);
  if (!fell && f.counter > 0 && att.hp > 0) {
    log(`${def.name} counters for ${f.counter}.`, '#e8c9a8');
    dealDamage(def, att, f.counter, 'a counterattack');
    sfx.hurt();
  }
  return fell;
}

// ---- player actions -------------------------------------------------------
export function playerMoveTo(tile) {
  const u = active();
  if (!u || u.side !== 'hero') return false;
  const reach = reachable(u, G.phase === 'ability' && G.abilityFrom === 'slip' ? 4 : u.move);
  const dest = reach.find((t) => t.x === tile.x && t.y === tile.y);
  if (!dest) return false;
  const wasSlip = G.phase === 'ability';
  animateMove(u, dest.path, () => {
    if (wasSlip) {
      G.phase = G.acted ? 'act' : 'move';
      G.moved = true;
      log(`${u.name} slipsteps through the foam.`, '#7fd4ff');
      if (G.acted) finishHeroTurn();
    } else {
      G.moved = true;
      G.phase = 'act';
      const t = terrainAt(u.x, u.y);
      log(`${u.name} moves to ${t.name.toLowerCase()}. Now attack, use an ability, or Wait.`);
    }
  });
  return true;
}

export function playerAttack(def) {
  const u = active();
  if (!u || G.acted) return false;
  if (dist(u, def) < u.range[0] || dist(u, def) > u.range[1]) return false;
  G.acted = true;
  strike(u, def);
  finishHeroTurn();
  return true;
}

export function abilityReady(u) {
  const a = CLASSES[u.cls].ability;
  return a && u.cd <= 0;
}

// Returns 'instant' when the ability resolved, 'target' when it needs a
// click, or false when it cannot be used.
export function playerAbility() {
  const u = active();
  if (!u || !abilityReady(u)) return false;
  const a = CLASSES[u.cls].ability;
  if (a.kind === 'rally') {
    u.cd = a.cd;
    G.acted = true;
    sfx.bell();
    let any = false;
    for (const ally of heroes()) {
      if (ally.id !== u.id && dist(u, ally) <= 1) { heal(ally, 6, 'the Rallying Bell'); any = true; }
    }
    if (!any) log('The bell rings over empty stone. No ally was beside Mara.', '#e8c9a8');
    burst(u.x, u.y, '#ffd166', 22);
    finishHeroTurn();
    return 'instant';
  }
  if (a.kind === 'slip') {
    u.cd = a.cd;
    G.phase = 'ability';
    G.abilityFrom = 'slip';
    log('Slipstep: click a blue tile to move up to 4 more.');
    return 'target';
  }
  G.phase = 'ability';
  G.abilityFrom = a.kind;
  log(`${a.name}: ${a.text} Click a highlighted target, or press A again to cancel.`);
  sfx.select();
  return 'target';
}

export function playerAbilityTarget(tile) {
  const u = active();
  const a = CLASSES[u.cls].ability;
  const target = unitAt(tile.x, tile.y);
  if (a.kind === 'pierce') {
    if (!target || target.side !== 'foe') return false;
    const d = dist(u, target);
    if (d < 2 || d > 4) return false;
    u.cd = a.cd; G.acted = true;
    strike(u, target, 4, true, 'Piercing Volley');
    finishHeroTurn();
    return true;
  }
  if (a.kind === 'storm') {
    if (!target || target.side !== 'foe' || dist(u, target) > 3) return false;
    u.cd = a.cd; G.acted = true;
    sfx.storm();
    G.shake = 0.35;
    log(`${u.name} calls a Storm Sigil down on ${target.name}.`, '#c3a6ff');
    for (const foe of foes().slice()) {
      if (Math.abs(foe.x - target.x) <= 1 && Math.abs(foe.y - target.y) <= 1) {
        dealDamage(u, foe, 7, 'the Storm Sigil');
      }
    }
    burst(target.x, target.y, '#c3a6ff', 34);
    finishHeroTurn();
    return true;
  }
  if (a.kind === 'mend') {
    if (!target || target.side !== 'hero' || dist(u, target) > 3) return false;
    u.cd = a.cd; G.acted = true;
    sfx.heal();
    heal(target, 11, 'Deep Mend');
    finishHeroTurn();
    return true;
  }
  return false;
}

export function cancelAbility() {
  if (G.phase !== 'ability') return;
  const u = active();
  if (G.abilityFrom === 'slip' && u) u.cd = 0; // not spent until used
  G.phase = G.moved || G.acted ? 'act' : 'move';
  G.abilityFrom = null;
}

export function playerWait() {
  const u = active();
  if (!u || u.side !== 'hero') return;
  log(`${u.name} holds position${tileAt(u.x, u.y) === '^' ? ' on the reef crest' : ''}.`);
  finishHeroTurn();
}

function finishHeroTurn() {
  G.phase = 'anim';
  setTimeoutSafe(() => { if (!checkEnd()) endTurn(); }, 420);
}

function animateMove(u, path, onDone) {
  if (!path.length) { onDone(); return; }
  G.phase = 'anim';
  G.anim = { unitId: u.id, path: path.slice(), from: { x: u.x, y: u.y }, t: 0, dur: 0.16 * path.length, onDone };
  const last = path[path.length - 1];
  u.x = last.x; u.y = last.y;
  if (path.some((p) => tileAt(p.x, p.y) === '~')) sfx.splash(); else sfx.step();
}

// ---- the Choir's AI -------------------------------------------------------
// Heal a wounded ally if you are the singer; otherwise walk to the tile that
// lets you hit the weakest warden hardest, preferring high ground and cover.
function aiThink(u) {
  const a = CLASSES[u.cls].ability;
  if (a && a.kind === 'mend' && u.cd <= 0) {
    const wounded = foes().filter((v) => v.id !== u.id && v.hp <= v.maxHp - 7 && dist(u, v) <= 3)
      .sort((p, q) => p.hp - q.hp)[0];
    if (wounded) {
      u.cd = a.cd;
      sfx.heal();
      heal(wounded, 9, 'the Rust Mend');
      return 'done';
    }
  }
  const spots = [{ x: u.x, y: u.y, path: [] }, ...reachable(u)];
  let best = null;
  for (const spot of spots) {
    for (const hero of heroes()) {
      const d = Math.abs(spot.x - hero.x) + Math.abs(spot.y - hero.y);
      if (d < u.range[0] || d > u.range[1]) continue;
      const ghost = { ...u, x: spot.x, y: spot.y };
      const f = forecast(ghost, hero);
      let score = f.dmg * 10 + (f.lethal ? 500 : 0) - hero.hp * 2 - f.counter * 6;
      if (tileAt(spot.x, spot.y) === '^') score += 18;
      if (tileAt(spot.x, spot.y) === '~') score -= 10;
      if (u.cls === 'tyrant' && u.cd <= 0) {
        const splash = heroes().filter((h) => dist(h, hero) <= 1).length;
        score += splash * 45;
      }
      if (!best || score > best.score) best = { spot, hero, score };
    }
  }
  if (best) {
    const go = () => {
      if (u.cls === 'tyrant' && u.cd <= 0 && heroes().filter((h) => dist(h, best.hero) <= 1).length >= 2) {
        u.cd = CLASSES.tyrant.ability.cd;
        G.shake = 0.4;
        sfx.storm();
        log('The Brine Tyrant slams the tide down!', '#ff8a7a');
        for (const h of heroes().slice()) if (dist(h, best.hero) <= 1) dealDamage(u, h, 6, 'the Tide Slam');
      } else {
        strike(u, best.hero);
      }
    };
    if (best.spot.path.length) animateMove(u, best.spot.path, () => { G.phase = 'enemy'; go(); G.aiTimer = 0.5; G.aiStage = 'finish'; });
    else { go(); G.aiTimer = 0.5; G.aiStage = 'finish'; }
    return 'acting';
  }
  // Nobody in reach: advance on the nearest warden, ending as close as possible.
  let bestSpot = null;
  for (const spot of spots) {
    const nearest = Math.min(...heroes().map((h) => Math.abs(spot.x - h.x) + Math.abs(spot.y - h.y)));
    const score = -nearest * 10 + (tileAt(spot.x, spot.y) === '^' ? 6 : 0) - (tileAt(spot.x, spot.y) === '~' ? 4 : 0);
    if (!bestSpot || score > bestSpot.score) bestSpot = { spot, score };
  }
  if (bestSpot && bestSpot.spot.path.length) {
    animateMove(u, bestSpot.spot.path, () => { G.phase = 'enemy'; G.aiTimer = 0.35; G.aiStage = 'finish'; });
    log(`${u.name} advances.`, '#e8c9a8');
    return 'acting';
  }
  log(`${u.name} waits in the shallows.`, '#e8c9a8');
  return 'done';
}

export function update(dt, now) {
  runPending(now);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter((f) => f.t < 1.15);
  for (const p of G.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; }
  G.particles = G.particles.filter((p) => p.t < p.life);
  for (const u of G.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
    if (!G.anim || G.anim.unitId !== u.id) { u.px = u.x; u.py = u.y; }
  }
  if (G.anim) {
    const anim = G.anim;
    const u = byId(anim.unitId);
    anim.t += dt;
    const total = anim.path.length;
    const pos = Math.min(total, (anim.t / anim.dur) * total);
    const idx = Math.min(total - 1, Math.floor(pos));
    const frac = pos - idx;
    const from = idx === 0 ? anim.from : anim.path[idx - 1];
    const to = anim.path[idx];
    if (u) { u.px = from.x + (to.x - from.x) * frac; u.py = from.y + (to.y - from.y) * frac; }
    if (anim.t >= anim.dur) {
      G.anim = null;
      if (u) { u.px = u.x; u.py = u.y; }
      anim.onDone();
    }
    return;
  }
  if (G.screen === 'battle' && G.phase === 'enemy') {
    G.aiTimer -= dt;
    if (G.aiTimer <= 0) {
      const u = active();
      if (!u || u.side !== 'foe') return;
      if (G.aiStage === 'think') {
        sfx.enemy();
        const result = aiThink(u);
        if (result === 'done') { G.aiTimer = 0.45; G.aiStage = 'finish'; }
      } else if (G.aiStage === 'finish') {
        if (!checkEnd()) endTurn();
      }
    }
  }
}

function checkEnd() {
  if (G.screen !== 'battle') return true;
  if (foes().length === 0) {
    G.stats.chapters = G.chapter + 1;
    sfx.victory();
    if (G.chapter >= CHAPTERS.length - 1) {
      G.screen = 'victory';
      log('The gate wheel turns. The tide goes out. The town stays dry.', '#ffd166');
    } else {
      G.screen = 'chapterEnd';
      log(`${CHAPTERS[G.chapter].name} is won. The wardens catch their breath.`, '#ffd166');
    }
    G.phase = 'done';
    return true;
  }
  if (heroes().length === 0) {
    G.screen = 'defeat';
    G.phase = 'done';
    sfx.defeat();
    log('The last bell rope is cut. The tide comes in.', '#ff8a7a');
    return true;
  }
  return false;
}

export function nextChapter() {
  const carry = {};
  for (const h of HEROES) {
    const u = G.units.find((v) => v.side === 'hero' && v.name === h.name);
    // Survivors mend half their wounds between chapters; the fallen return
    // at half strength, because the town cannot spare them.
    carry[h.name] = u && u.hp > 0 ? Math.ceil(u.hp + (u.maxHp - u.hp) / 2) : Math.ceil(CLASSES[h.cls].hp / 2);
  }
  startChapter(G.chapter + 1, carry);
}

export function stars() {
  const survivors = heroes().length;
  if (G.stats.turns <= 95 && survivors >= 4) return 3;
  if (survivors >= 3) return 2;
  return 1;
}
