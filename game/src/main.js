// BRINEWARD boot: canvas, fixed-step loop, screenshot staging hook.
import { G, update, newGame } from './state.js';
import { draw } from './render.js';
import { attachInput, clickTile, pressButton } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
G.seed = seed;
const shot = params.get('shot');

attachInput(canvas);
if (shot) {
  stageShot(shot, seed);
} else {
  // Show the real chapter 1 board behind the title screen.
  newGame(seed);
  G.screen = 'title';
  G.banner = null;
}

// Exposed for the headless playtest: the same state and actions a player uses.
window.__game = { G, clickTile, pressButton, newGame };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt, now);
  else {
    // Screenshots stay frozen mid-battle, but banners and floats still settle.
    if (G.banner) G.banner = null;
  }
  draw(ctx, now / 1000);
  const status = document.getElementById('status');
  if (status) {
    const u = G.units.find((v) => v.id === G.activeId);
    status.textContent = G.screen === 'battle' && u
      ? `Round ${G.round}. ${u.name} to act.`
      : `BRINEWARD: ${G.screen}.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
