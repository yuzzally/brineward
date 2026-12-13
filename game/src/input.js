// Mouse and keyboard for BRINEWARD. Clicks land on buttons first, then on
// board tiles; the keyboard cursor mirrors the mouse hover.
import { TILE, OX, OY, W, H } from './config.js';
import {
  G, active, unitAt, playerMoveTo, playerAttack, playerAbility,
  playerAbilityTarget, cancelAbility, playerWait, newGame, nextChapter,
} from './state.js';
import { BUTTONS } from './render.js';
import { setMuted, isMuted, sfx } from './audio.js';

function toGame(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}
function tileFromPoint(p) {
  const x = Math.floor((p.x - OX) / TILE);
  const y = Math.floor((p.y - OY) / TILE);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  return { x, y };
}

export function pressButton(id) {
  if (id === 'begin' || id === 'again') { newGame(G.seed); return true; }
  if (id === 'next') { nextChapter(); return true; }
  if (id === 'help' || id === 'closeHelp') { G.help = !G.help; return true; }
  if (id === 'mute') { setMuted(!isMuted()); return true; }
  if (id === 'restart') { newGame(G.seed); return true; }
  if (id === 'wait') { playerWait(); return true; }
  if (id === 'ability') {
    if (G.phase === 'ability') cancelAbility(); else playerAbility();
    return true;
  }
  return false;
}

export function clickTile(tile) {
  if (!tile || G.screen !== 'battle' || G.help) return false;
  G.cursor = { ...tile };
  const u = active();
  if (!u || u.side !== 'hero') return false;
  if (G.phase === 'ability') {
    if (G.abilityFrom === 'slip') return playerMoveTo(tile);
    return playerAbilityTarget(tile);
  }
  if (G.phase !== 'move' && G.phase !== 'act') return false;
  const target = unitAt(tile.x, tile.y);
  if (target && target.side === 'foe' && !G.acted) {
    if (playerAttack(target)) return true;
  }
  if (G.phase === 'move') return playerMoveTo(tile);
  return false;
}

export function attachInput(canvas) {
  canvas.addEventListener('pointermove', (event) => {
    const tile = tileFromPoint(toGame(canvas, event));
    G.hover = tile;
    if (tile) G.cursor = { ...tile };
  });
  canvas.addEventListener('pointerleave', () => { G.hover = null; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toGame(canvas, event);
    for (const b of BUTTONS) {
      if (b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        sfx.select();
        pressButton(b.id);
        return;
      }
    }
    clickTile(tileFromPoint(p));
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (key === 'h') { G.help = !G.help; return; }
    if (key === 'm') { setMuted(!isMuted()); return; }
    if (key === 'r') { newGame(G.seed); return; }
    if (G.help) return;
    if (key === 'enter') {
      if (G.screen === 'title' || G.screen === 'victory' || G.screen === 'defeat') pressButton('begin');
      else if (G.screen === 'chapterEnd') pressButton('next');
      else clickTile(G.cursor);
      return;
    }
    if (G.screen !== 'battle') return;
    if (key === 'a') { pressButton('ability'); return; }
    if (key === 'e' || key === ' ') { playerWait(); return; }
    if (key === 'escape') { cancelAbility(); return; }
    const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
    // WASD would clash with A for ability, so arrows move and A/S/D stay free.
    const move = moves[key];
    if (move && key.startsWith('arrow')) {
      G.cursor = {
        x: Math.max(0, Math.min(W - 1, G.cursor.x + move[0])),
        y: Math.max(0, Math.min(H - 1, G.cursor.y + move[1])),
      };
      G.hover = { ...G.cursor };
    }
  });
}
