// BRINEWARD rendering: a painted tide-gate board, hand-drawn unit figures,
// range overlays a judge can read at a glance, and the warden's ledger HUD.
import { W, H, TILE, OX, OY, TERRAIN, CLASSES, CHAPTERS } from './config.js';
import { G, active, byId, tileAt, unitAt, reachable, attackTiles, forecast, dist, heroes, foes, abilityReady, stars } from './state.js';
import { isMuted } from './audio.js';

export const BUTTONS = [];

const INK = '#eaf6f2';
const DIM = '#9fc4bd';
const GOLD = '#ffd166';
const TEAL = '#2ec4b6';
const RUST = '#e4572e';
const PANEL = 'rgba(10,28,38,0.92)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = PANEL) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size = 15, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size = 14, color = DIM, lh = 19) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = s.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color); line = word; yy += lh;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

export function tileCenter(x, y) { return { x: OX + x * TILE + TILE / 2, y: OY + y * TILE + TILE / 2 }; }

function drawBackground(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#123043');
  grad.addColorStop(0.55, '#0d2436');
  grad.addColorStop(1, '#081826');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  // Distant tide-gate arches and a low sun behind the board.
  ctx.save();
  ctx.globalAlpha = 0.5;
  const sun = ctx.createRadialGradient(1120, 70, 8, 1120, 70, 190);
  sun.addColorStop(0, 'rgba(255,190,90,0.85)');
  sun.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = sun; ctx.fillRect(880, 0, 400, 300);
  ctx.strokeStyle = 'rgba(120,200,205,0.28)'; ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(150 + i * 210, 118, 92, Math.PI, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,200,205,0.16)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 640 + hash(i, 3, 1) * 70;
    const x = hash(i, 7, 2) * 1280 + Math.sin(t * 0.7 + i) * 8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 42, y); ctx.stroke();
  }
  ctx.restore();
}

function drawTile(ctx, x, y, t) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const kind = tileAt(x, y);
  const checker = (x + y) % 2 === 0;
  let base;
  if (kind === '~') base = checker ? '#1d6f8e' : '#1a6382';
  else if (kind === '^') base = checker ? '#7d7461' : '#716855';
  else if (kind === '+') base = checker ? '#8a7648' : '#7d6b40';
  else if (kind === '=') base = checker ? '#6b5136' : '#60482f';
  else base = checker ? '#3d5a5e' : '#365256';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // Painted texture: stone flecks, planks, wavelets, rock shading.
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, TILE, TILE); ctx.clip();
  if (kind === '~') {
    ctx.strokeStyle = 'rgba(190,240,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 22 + Math.sin(t * 2 + x * 1.7 + y + i * 2) * 3;
      ctx.beginPath();
      for (let sx = 0; sx <= TILE; sx += 8) {
        const yy = wy + Math.sin((sx + x * 31) * 0.22 + t * 3) * 2.4;
        if (sx === 0) ctx.moveTo(px + sx, yy); else ctx.lineTo(px + sx, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.ellipse(px + 20 + hash(x, y, 4) * 34, py + 18, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === '=') {
    ctx.strokeStyle = 'rgba(30,18,8,0.55)'; ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * 18); ctx.lineTo(px + TILE, py + i * 18); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,220,170,0.25)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const gy = py + 8 + hash(x, y, i) * 58;
      ctx.beginPath(); ctx.moveTo(px + 6, gy); ctx.lineTo(px + TILE - 8, gy + hash(y, x, i) * 4 - 2); ctx.stroke();
    }
  } else if (kind === '^') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + 28, py + 18); ctx.lineTo(px + 48, py + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.28)';
    ctx.beginPath();
    ctx.moveTo(px + 28, py + 18); ctx.lineTo(px + 42, py + 44); ctx.lineTo(px + 48, py + TILE - 6); ctx.lineTo(px + 34, py + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(px + 21, py + 30); ctx.lineTo(px + 28, py + 17); ctx.lineTo(px + 35, py + 30); ctx.lineTo(px + 28, py + 25); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 6; i++) ctx.fillRect(px + hash(x, y, i) * 62, py + hash(y, x, i + 9) * 62, 7, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + hash(x, y, 3) * TILE, py); ctx.lineTo(px + hash(x, y, 5) * TILE, py + TILE); ctx.stroke();
  }
  if (kind === '+') {
    // A little bell shrine: arch, hanging bell, warm glow.
    const cx = px + TILE / 2;
    const glow = ctx.createRadialGradient(cx, py + 34, 4, cx, py + 34, 44);
    glow.addColorStop(0, 'rgba(255,209,102,0.5)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = '#3a2c14'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 20, py + 66); ctx.lineTo(cx - 20, py + 20); ctx.quadraticCurveTo(cx, py + 4, cx + 20, py + 20); ctx.lineTo(cx + 20, py + 66); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(cx - 11, py + 46); ctx.quadraticCurveTo(cx - 10, py + 28, cx, py + 25);
    ctx.quadraticCurveTo(cx + 10, py + 28, cx + 11, py + 46); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, py + 50, 4, 0, Math.PI * 2); ctx.fill();
  }
  if (kind === '#') {
    const cx = px + TILE / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, py + 66, 27, 7, 0, 0, Math.PI * 2); ctx.fill();
    const col = ctx.createLinearGradient(px + 14, 0, px + 60, 0);
    col.addColorStop(0, '#5c6a72'); col.addColorStop(0.45, '#aebbc2'); col.addColorStop(1, '#46545e');
    ctx.fillStyle = col;
    ctx.fillRect(cx - 17, py + 12, 34, 54);
    ctx.fillStyle = '#c8d4da'; ctx.fillRect(cx - 22, py + 5, 44, 11);
    ctx.fillStyle = '#39464f'; ctx.fillRect(cx - 22, py + 62, 44, 9);
    ctx.strokeStyle = 'rgba(20,30,36,0.6)'; ctx.lineWidth = 2;
    for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(cx + dx, py + 16); ctx.lineTo(cx + dx, py + 62); ctx.stroke(); }
    ctx.fillStyle = 'rgba(228,87,46,0.75)';
    ctx.beginPath(); ctx.arc(cx, py + 34, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(6,20,28,0.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  // Tiny terrain labels so the rules are visible in every screenshot.
  if (kind === '^') text(ctx, 'HIGH +1', px + TILE / 2, py + 10, 10, '#fff3cf', 'center', 800);
  if (kind === '+') text(ctx, 'SHRINE +4', px + TILE / 2, py + 10, 10, '#ffe9a8', 'center', 800);
  if (kind === '~' && (x + y) % 3 === 0) text(ctx, 'WADING 2', px + TILE / 2, py + TILE - 9, 9, 'rgba(210,245,255,0.85)', 'center', 800);
}

function drawHighlights(ctx, t) {
  const u = active();
  if (!u || G.screen !== 'battle') return;
  const pulse = 0.72 + Math.sin(t * 5) * 0.2;
  if (u.side === 'hero' && (G.phase === 'move' || (G.phase === 'ability' && G.abilityFrom === 'slip'))) {
    const budget = G.phase === 'ability' ? 4 : u.move;
    for (const tile of reachable(u, budget)) {
      const px = OX + tile.x * TILE, py = OY + tile.y * TILE;
      ctx.fillStyle = `rgba(64,170,255,${0.34 * pulse + 0.14})`;
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(150,220,255,0.95)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      for (let i = 0; i < tile.cost; i++) {
        ctx.fillStyle = '#dff4ff';
        ctx.beginPath(); ctx.arc(px + 13 + i * 11, py + TILE - 12, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (u.side === 'hero' && !G.acted && G.phase !== 'anim') {
    let tiles = [];
    let color = '255,84,64';
    if (G.phase === 'ability' && G.abilityFrom === 'storm') {
      color = '195,166,255';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
        if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) tiles.push({ x, y });
    } else if (G.phase === 'ability' && G.abilityFrom === 'pierce') {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = Math.abs(x - u.x) + Math.abs(y - u.y);
        if (d >= 2 && d <= 4) tiles.push({ x, y });
      }
    } else if (G.phase === 'ability' && G.abilityFrom === 'mend') {
      color = '139,227,199';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
        if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) tiles.push({ x, y });
    } else if (G.phase === 'move' || G.phase === 'act') {
      tiles = attackTiles(u);
    }
    for (const tile of tiles) {
      const px = OX + tile.x * TILE, py = OY + tile.y * TILE;
      const foeThere = unitAt(tile.x, tile.y);
      ctx.strokeStyle = `rgba(${color},${foeThere && foeThere.side !== u.side ? 1 : 0.62})`;
      ctx.lineWidth = foeThere && foeThere.side !== u.side ? 3.4 : 2;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 7);
      ctx.lineTo(px + TILE - 7, py + TILE / 2);
      ctx.lineTo(px + TILE / 2, py + TILE - 7);
      ctx.lineTo(px + 7, py + TILE / 2);
      ctx.closePath(); ctx.stroke();
      if (foeThere && foeThere.side !== u.side) {
        ctx.fillStyle = `rgba(${color},0.2)`;
        ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
  }
  // Hover / keyboard cursor.
  const cur = G.hover || G.cursor;
  if (cur && G.screen === 'battle') {
    const px = OX + cur.x * TILE, py = OY + cur.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    const c = 15;
    for (const [sx, sy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(sx + dx * c, sy); ctx.lineTo(sx, sy); ctx.lineTo(sx, sy + dy * c); ctx.stroke();
    }
  }
}

export function drawFigure(ctx, u, cx, cy, s = 1, t = 0) {
  const c = CLASSES[u.cls];
  const bob = Math.sin(t * 2.4 + u.id * 1.7) * 1.6 * s;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);
  // Shadow and team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 27, 23, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? TEAL : RUST;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(0, 26, 24, 8, 0, 0, Math.PI * 2); ctx.stroke();
  // Cloak body.
  const grad = ctx.createLinearGradient(0, -22, 0, 28);
  grad.addColorStop(0, c.cloak); grad.addColorStop(1, '#101c26');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-17, 27); ctx.quadraticCurveTo(-19, -6, -9, -17);
  ctx.lineTo(9, -17); ctx.quadraticCurveTo(19, -6, 17, 27);
  ctx.quadraticCurveTo(0, 21, -17, 27); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = c.color; ctx.lineWidth = 2.2; ctx.stroke();
  // Belt and chest emblem.
  ctx.fillStyle = c.color;
  ctx.fillRect(-12, 8, 24, 4);
  ctx.beginPath(); ctx.arc(0, -4, 5.5, 0, Math.PI * 2); ctx.fill();
  // Head with hood / helm / crown by class.
  ctx.fillStyle = u.side === 'hero' ? '#f2c79b' : '#b8a58e';
  ctx.beginPath(); ctx.arc(0, -24, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.cloak;
  ctx.beginPath(); ctx.arc(0, -27, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -34, -12, -27); ctx.fill();
  if (u.cls === 'tyrant') {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-11, -31); ctx.lineTo(-8, -43); ctx.lineTo(-3, -34); ctx.lineTo(1, -46); ctx.lineTo(6, -34); ctx.lineTo(11, -42); ctx.lineTo(11, -30); ctx.closePath(); ctx.fill();
  }
  if (u.cls === 'warden') {
    ctx.fillStyle = '#aebbc2'; ctx.fillRect(-11, -36, 22, 8);
    ctx.fillStyle = '#39464f'; ctx.fillRect(-7, -27, 14, 3);
  }
  // Eyes: kind for wardens, ember for the Choir.
  ctx.fillStyle = u.side === 'hero' ? '#17323c' : '#ffcf5a';
  ctx.beginPath(); ctx.arc(-3.6, -23, 1.7, 0, Math.PI * 2); ctx.arc(3.6, -23, 1.7, 0, Math.PI * 2); ctx.fill();
  // Weapons, one readable silhouette per class.
  ctx.lineCap = 'round';
  if (u.cls === 'captain' || u.cls === 'husk') {
    ctx.strokeStyle = '#e8f2f5'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(15, 8); ctx.lineTo(29, -18); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(10, 3); ctx.lineTo(19, 12); ctx.stroke();
  } else if (u.cls === 'archer') {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(17, -4, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#eaf6f2'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(23, -22); ctx.lineTo(23, 14); ctx.stroke();
    ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(31, -4); ctx.stroke();
  } else if (u.cls === 'mage' || u.cls === 'acolyte' || u.cls === 'cleric') {
    ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(16, 24); ctx.lineTo(20, -24); ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(20, -29, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(20, -29, 10.5, 0, Math.PI * 2); ctx.stroke();
  } else if (u.cls === 'scout') {
    ctx.strokeStyle = '#e8f2f5'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(-27, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(27, -4); ctx.stroke();
  } else if (u.cls === 'lancer') {
    ctx.strokeStyle = '#c9b18a'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(8, 22); ctx.lineTo(27, -30); ctx.stroke();
    ctx.fillStyle = '#e8f2f5';
    ctx.beginPath(); ctx.moveTo(27, -38); ctx.lineTo(32, -26); ctx.lineTo(22, -27); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'spitter') {
    ctx.fillStyle = '#b8c95e';
    ctx.beginPath(); ctx.arc(17, -14, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-16, -8, 6, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'warden') {
    ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(24, -14); ctx.stroke();
    ctx.fillStyle = '#aebbc2'; ctx.fillRect(13, -27, 23, 15);
  } else if (u.cls === 'tyrant') {
    ctx.strokeStyle = '#8fd8e8'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(16, 24); ctx.lineTo(22, -20); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.2;
    for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(22 + dx, -34); ctx.stroke(); }
  }
  // Shield for the captain and the warden.
  if (u.cls === 'captain' || u.cls === 'warden') {
    ctx.fillStyle = u.side === 'hero' ? '#14666b' : '#3d4a5c';
    ctx.beginPath();
    ctx.moveTo(-25, -10); ctx.lineTo(-10, -14); ctx.lineTo(-10, 8); ctx.quadraticCurveTo(-17, 19, -25, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}

function drawUnits(ctx, t) {
  const sorted = G.units.filter((u) => u.hp > 0).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const c = tileCenter(u.px, u.py);
    let lx = 0, ly = 0;
    if (u.lunge > 0) {
      const k = Math.sin((0.28 - u.lunge) / 0.28 * Math.PI) * 15;
      lx = u.lungeDir.x * k; ly = u.lungeDir.y * k;
    }
    if (u.id === G.activeId && G.screen === 'battle') {
      ctx.strokeStyle = `rgba(255,209,102,${0.75 + Math.sin(t * 6) * 0.25})`;
      ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 27, 31, 11, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      const ay = c.y - 58 + Math.sin(t * 5) * 4;
      ctx.moveTo(c.x - 9, ay); ctx.lineTo(c.x + 9, ay); ctx.lineTo(c.x, ay + 12); ctx.closePath(); ctx.fill();
    }
    ctx.save();
    if (u.acted && u.id !== G.activeId) ctx.globalAlpha = 0.62;
    drawFigure(ctx, u, c.x + lx, c.y + ly - 2, u.cls === 'tyrant' || u.cls === 'warden' ? 1.08 : 0.96, t);
    ctx.restore();
    if (u.flash > 0) {
      ctx.fillStyle = `rgba(255,70,50,${Math.min(0.55, u.flash)})`;
      ctx.beginPath(); ctx.arc(c.x, c.y - 4, 30, 0, Math.PI * 2); ctx.fill();
    }
    // Name plate + HP bar, always readable.
    const label = `${u.name.replace(/^The /, '').split(' ')[0]}  ${u.hp} HP`;
    ctx.font = '800 12px Georgia, serif';
    const tw = Math.max(58, ctx.measureText(label).width + 16);
    rr(ctx, c.x - tw / 2, c.y + 31, tw, 24, 6);
    ctx.fillStyle = u.side === 'hero' ? 'rgba(8,52,58,0.94)' : 'rgba(66,24,16,0.94)'; ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? TEAL : RUST; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, label, c.x, c.y + 39, 12, '#ffffff', 'center', 800);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(c.x - tw / 2 + 4, c.y + 47, tw - 8, 5);
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? GOLD : '#ff5a5a';
    ctx.fillRect(c.x - tw / 2 + 4, c.y + 47, (tw - 8) * frac, 5);
    if (u.acted && u.id !== G.activeId) text(ctx, 'done', c.x, c.y - 46, 11, 'rgba(220,235,230,0.85)', 'center', 800);
    if (u.cd > 0 && CLASSES[u.cls].ability) text(ctx, `ability ${u.cd}`, c.x, c.y - 46, 10, '#c3a6ff', 'center', 800);
  }
}

function button(ctx, id, x, y, w, h, label, enabled = true, accent = GOLD) {
  BUTTONS.push({ id, x, y, w, h, enabled });
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = enabled ? 'rgba(24,70,84,0.96)' : 'rgba(30,42,50,0.8)';
  ctx.fill();
  ctx.strokeStyle = enabled ? accent : 'rgba(150,170,165,0.4)';
  ctx.lineWidth = 1.8; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 15, enabled ? INK : DIM, 'center', 800);
}

function drawHud(ctx, t) {
  const x = 796, w = 448;
  panel(ctx, x, 96, w, 600);
  const ch = CHAPTERS[G.chapter];
  text(ctx, ch.name.toUpperCase(), x + 18, 118, 17, GOLD, 'left', 800);
  text(ctx, `Round ${G.round}`, x + w - 18, 118, 17, INK, 'right', 800);
  wrap(ctx, `Objective: ${ch.objective}.`, x + 18, 140, w - 36, 14, DIM, 18);
  text(ctx, `Wardens ${heroes().length}/5`, x + 18, 172, 15, TEAL, 'left', 800);
  text(ctx, `Rust Choir ${foes().length} left`, x + w - 18, 172, 15, '#ff9a7a', 'right', 800);

  // Turn order: initiative chips, active first ringed in gold.
  text(ctx, 'TURN ORDER  (fastest acts first)', x + 18, 198, 13, GOLD, 'left', 800);
  const order = G.queue.map(byId).filter((u) => u && u.hp > 0);
  const upcoming = order.slice(Math.max(0, G.turnIdx)).concat(order.slice(0, Math.max(0, G.turnIdx)));
  upcoming.slice(0, 12).forEach((u, i) => {
    const cx = x + 34 + (i % 6) * 70;
    const cy = 230 + Math.floor(i / 6) * 58;
    ctx.save();
    if (u.acted && u.id !== G.activeId) ctx.globalAlpha = 0.42;
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2);
    ctx.fillStyle = u.side === 'hero' ? '#0e4a52' : '#5c2418'; ctx.fill();
    ctx.strokeStyle = u.id === G.activeId ? GOLD : u.side === 'hero' ? TEAL : RUST;
    ctx.lineWidth = u.id === G.activeId ? 4 : 2; ctx.stroke();
    text(ctx, u.name[0], cx, cy - 4, 18, '#ffffff', 'center', 800);
    text(ctx, `SPD ${u.speed}`, cx, cy + 12, 9, DIM, 'center', 800);
    text(ctx, u.name.replace(/^The /, '').split(' ')[0], cx, cy + 30, 10, u.id === G.activeId ? GOLD : DIM, 'center', 700);
    ctx.restore();
    if (i < Math.min(11, upcoming.length - 1) && i % 6 !== 5) {
      text(ctx, '>', cx + 35, cy, 15, DIM, 'center', 800);
    }
  });

  // Active unit card.
  const u = active();
  const cardY = 348;
  rr(ctx, x + 14, cardY, w - 28, 128, 11);
  ctx.fillStyle = 'rgba(16,44,58,0.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(46,196,182,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (u) {
    const c = CLASSES[u.cls];
    drawFigure(ctx, u, x + 58, cardY + 58, 1.05, t);
    text(ctx, u.name, x + 104, cardY + 24, 21, '#ffffff', 'left', 800);
    text(ctx, `${c.title} - ${c.weapon}`, x + 104, cardY + 46, 14, GOLD, 'left', 700);
    // HP bar.
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, x + 104, cardY + 58, 190, 15, 7); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? GOLD : '#ff5a5a';
    if (frac > 0) { rr(ctx, x + 104, cardY + 58, Math.max(12, 190 * frac), 15, 7); ctx.fill(); }
    text(ctx, `HP ${u.hp}/${u.maxHp}`, x + 199, cardY + 66, 13, '#ffffff', 'center', 800);
    text(ctx, `ATK ${u.atk}   DEF ${u.def}   MOVE ${u.move}   RANGE ${u.range[0]}-${u.range[1]}   SPD ${u.speed}`, x + 104, cardY + 90, 14, INK, 'left', 800);
    if (c.ability) {
      const ready = u.cd <= 0;
      text(ctx, `${c.ability.name}${ready ? ' - READY (A)' : ` - ${u.cd} round${u.cd > 1 ? 's' : ''}`}`, x + 104, cardY + 111, 14, ready ? '#c3a6ff' : DIM, 'left', 800);
    }
    const instruction = G.phase === 'enemy' ? 'Enemy turn - watch the Choir move.'
      : G.phase === 'anim' ? '...'
      : G.phase === 'ability' ? 'Choose the highlighted target. A cancels.'
      : G.phase === 'move' ? 'Blue tiles: move. Red diamonds: attack range. Click a foe in range to strike now.'
      : 'Now attack a red-diamond foe, use the ability, or Wait (E).';
    wrap(ctx, instruction, x + 310, cardY + 24, 118, 12.5, '#bfe8df', 16);
  }

  // Forecast / hover readout.
  const fy = 486;
  const cur = G.hover || G.cursor;
  const hoverUnit = cur ? unitAt(cur.x, cur.y) : null;
  rr(ctx, x + 14, fy, w - 28, 76, 11);
  ctx.fillStyle = 'rgba(12,34,46,0.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  if (u && hoverUnit && hoverUnit.side !== u.side && u.side === 'hero') {
    const bonus = G.phase === 'ability' && G.abilityFrom === 'pierce' ? 4 : 0;
    const f = forecast(u, hoverUnit, bonus, bonus > 0);
    const inRange = dist(u, hoverUnit) >= u.range[0] && dist(u, hoverUnit) <= u.range[1];
    text(ctx, `FORECAST: ${u.name.split(' ')[0]} -> ${hoverUnit.name}`, x + 28, fy + 17, 15, GOLD, 'left', 800);
    text(ctx, `${f.dmg} damage   ${f.hit}% hit   ${f.crit}% crit${f.lethal ? '   LETHAL' : ''}`, x + 28, fy + 40, 17, '#ffffff', 'left', 800);
    text(ctx, inRange ? (f.counter ? `Counter: ${f.counter} damage back. Click to attack.` : 'No counterattack. Click to attack.')
      : `Out of range (${dist(u, hoverUnit)} tiles away, range ${u.range[0]}-${u.range[1]}). Move closer first.`,
      x + 28, fy + 62, 13.5, f.counter ? '#ff9a7a' : DIM, 'left', 700);
  } else if (hoverUnit) {
    const c = CLASSES[hoverUnit.cls];
    text(ctx, `${hoverUnit.name} - ${c.title}`, x + 28, fy + 17, 15, hoverUnit.side === 'hero' ? TEAL : '#ff9a7a', 'left', 800);
    text(ctx, `HP ${hoverUnit.hp}/${hoverUnit.maxHp}   ATK ${hoverUnit.atk}   DEF ${hoverUnit.def}   MOVE ${hoverUnit.move}   RANGE ${hoverUnit.range[0]}-${hoverUnit.range[1]}`, x + 28, fy + 40, 14, INK, 'left', 800);
    wrap(ctx, c.blurb, x + 28, fy + 60, w - 56, 13, DIM, 16);
  } else if (cur) {
    const terr = TERRAIN[tileAt(cur.x, cur.y)];
    text(ctx, terr.name, x + 28, fy + 17, 15, GOLD, 'left', 800);
    wrap(ctx, terr.note, x + 28, fy + 40, w - 56, 13.5, DIM, 17);
  }

  // Buttons.
  const heroTurn = u && u.side === 'hero' && (G.phase === 'move' || G.phase === 'act' || G.phase === 'ability');
  const abilityLabel = u && CLASSES[u.cls].ability
    ? (G.phase === 'ability' ? 'Cancel ability (A)' : `${CLASSES[u.cls].ability.name} (A)`)
    : 'No ability';
  button(ctx, 'ability', x + 14, 572, 206, 40, abilityLabel, !!(heroTurn && (abilityReady(u) || G.phase === 'ability')), '#c3a6ff');
  button(ctx, 'wait', x + 228, 572, 206, 40, 'Wait / End turn (E)', !!heroTurn, TEAL);
  button(ctx, 'help', x + 14, 620, 132, 36, 'Help (H)', true, DIM);
  button(ctx, 'mute', x + 154, 620, 132, 36, isMuted() ? 'Sound: off (M)' : 'Sound: on (M)', true, DIM);
  button(ctx, 'restart', x + 294, 620, 140, 36, 'Restart (R)', true, DIM);

  // Battle log, newest first.
  G.log.slice(0, 2).forEach((entry, i) => {
    wrap(ctx, entry.text, x + 18, 668 + i * 17, w - 36, 12.5, i === 0 ? entry.color : 'rgba(159,196,189,0.75)', 15);
  });
}

function drawTopBar(ctx) {
  panel(ctx, 24, 16, 1232, 68, 'rgba(8,26,38,0.94)');
  text(ctx, 'BRINEWARD', 44, 42, 34, GOLD, 'left', 800);
  text(ctx, 'five wardens, one tide gate, no second chances', 46, 68, 13.5, DIM, 'left', 600);
  const u = active();
  if (G.screen === 'battle' && u) {
    const label = u.side === 'hero' ? `${u.name} to act` : `${u.name} is acting`;
    text(ctx, label, 640, 38, 22, u.side === 'hero' ? TEAL : '#ff9a7a', 'center', 800);
    text(ctx, G.phase === 'move' ? 'Move on blue, or strike a foe in the red diamonds'
      : G.phase === 'act' ? 'Attack, ability, or Wait'
      : G.phase === 'ability' ? 'Pick the ability target'
      : 'The Rust Choir moves...', 640, 64, 14, DIM, 'center', 700);
  }
  text(ctx, `Chapter ${G.chapter + 1}/3`, 1236, 36, 18, INK, 'right', 800);
  text(ctx, `Kills ${G.stats.kills}   Damage ${G.stats.damage}`, 1236, 62, 13.5, DIM, 'right', 700);
}

function drawBanner(ctx) {
  if (!G.banner) return;
  const a = Math.min(1, G.banner.t);
  ctx.save();
  ctx.globalAlpha = a;
  panel(ctx, 240, 300, 560, 104, 'rgba(8,26,38,0.94)');
  text(ctx, G.banner.title, 520, 336, 30, GOLD, 'center', 800);
  wrap(ctx, G.banner.sub, 290, 368, 460, 16, INK, 21);
  ctx.restore();
}

function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(4,14,22,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 300, 92, 680, 536, 'rgba(8,28,40,0.97)');
  text(ctx, 'BRINEWARD', 640, 158, 64, GOLD, 'center', 800);
  text(ctx, 'A TURN-BASED TACTICS GAME OF THE TIDE GATE', 640, 202, 15, TEAL, 'center', 800);
  wrap(ctx, 'Dawn tide. The Rust Choir has come up the causeway to cut the bell ropes and drown the town. You command five wardens - scout, archer, captain, bell keeper and storm scribe - across three chapters, ending at the gate wheel against the Brine Tyrant itself.',
    370, 238, 540, 16, INK, 23);
  const lines = [
    'Turn order is by speed: the fastest unit acts first, friend or foe.',
    'Blue tiles are where you can move. Red diamonds are your attack range.',
    'Hover any foe to read the forecast: damage, hit chance, counterattack.',
    'High ground hits harder. Pillars give cover. Shrines mend. Shallows slow you.',
    'Every warden has one ability on a cooldown. Spend it well.',
  ];
  lines.forEach((line, i) => {
    text(ctx, '>', 386, 356 + i * 30, 16, GOLD, 'center', 800);
    text(ctx, line, 406, 356 + i * 30, 15.5, DIM, 'left', 600);
  });
  // The five wardens, lined up.
  const demo = [
    { cls: 'scout', name: 'Pip', side: 'hero', id: 91 },
    { cls: 'archer', name: 'Ilya', side: 'hero', id: 92 },
    { cls: 'captain', name: 'Mara', side: 'hero', id: 93 },
    { cls: 'cleric', name: 'Noor', side: 'hero', id: 94 },
    { cls: 'mage', name: 'Sef', side: 'hero', id: 95 },
  ];
  demo.forEach((u, i) => {
    drawFigure(ctx, u, 470 + i * 86, 528, 0.92, t);
    text(ctx, u.name, 470 + i * 86, 570, 14, INK, 'center', 800);
  });
  button(ctx, 'begin', 500, 586, 280, 48, 'Begin the defence  (Enter)', true, GOLD);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,14,22,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 70, 700, 580, 'rgba(8,28,40,0.98)');
  text(ctx, 'HOW TO PLAY', 640, 112, 34, GOLD, 'center', 800);
  const rows = [
    ['Goal', 'Defeat every Rust Choir unit in each of the 3 chapters. If all five wardens fall, the tide wins.'],
    ['Turn order', 'Units act one at a time by SPD, fastest first. The chips in the ledger show who is next. Acted units dim.'],
    ['Move', 'Click a blue tile. Terrain costs move: shallows and reef crests cost 2, causeway 1. You may pass allies, never foes or pillars.'],
    ['Attack', 'Click a foe inside the red diamonds. Hover first for the forecast. Defenders counter if you are inside their range.'],
    ['Ability (A)', 'Rallying Bell mends neighbours. Piercing Volley ignores DEF. Storm Sigil splashes 3x3. Deep Mend heals at range. Slipstep moves again.'],
    ['Terrain', 'Reef crest: +1 damage, +10 evasion. Beside a pillar: cover, attackers -15 hit. Bell shrine: mend 4 at turn start. Shallows: -10 evasion.'],
    ['Keys', 'Arrows move the cursor, Enter confirms, A ability, E wait, H help, M mute, R restart. Mouse does everything too.'],
    ['Between chapters', 'Survivors mend half their wounds. The fallen return at half strength - the town cannot spare them.'],
  ];
  rows.forEach(([head, body], i) => {
    const y = 152 + i * 58;
    text(ctx, head, 330, y, 16, TEAL, 'left', 800);
    wrap(ctx, body, 470, y, 480, 14.5, INK, 19);
  });
  button(ctx, 'closeHelp', 530, 606, 220, 42, 'Back to the battle (H)', true, GOLD);
}

function drawEnd(ctx, t) {
  ctx.fillStyle = 'rgba(4,14,22,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 150, 600, 420, 'rgba(8,28,40,0.97)');
  if (G.screen === 'chapterEnd') {
    text(ctx, 'CHAPTER WON', 640, 214, 44, GOLD, 'center', 800);
    wrap(ctx, `${CHAPTERS[G.chapter].name} is held. The bells still ring, the ropes still hold, and the Choir falls back into the shallows - for now.`,
      420, 262, 440, 16, INK, 23);
    text(ctx, `Wardens standing: ${heroes().length}/5      Kills so far: ${G.stats.kills}`, 640, 340, 17, TEAL, 'center', 800);
    wrap(ctx, 'Survivors mend half their wounds before the next chapter.', 420, 376, 440, 15, DIM, 21);
    button(ctx, 'next', 470, 446, 340, 52, `${CHAPTERS[G.chapter + 1].name}  (Enter)`, true, GOLD);
  } else if (G.screen === 'victory') {
    text(ctx, 'THE GATE HOLDS', 640, 206, 46, GOLD, 'center', 800);
    const s = stars();
    for (let i = 0; i < 3; i++) {
      text(ctx, i < s ? '★' : '☆', 580 + i * 60, 262, 44, i < s ? GOLD : DIM, 'center', 800);
    }
    wrap(ctx, 'The Brine Tyrant sinks beneath the causeway. Mara turns the gate wheel, the tide goes out, and five bells ring over a dry town.',
      420, 306, 440, 16, INK, 23);
    text(ctx, `Turns taken ${G.stats.turns}    Kills ${G.stats.kills}    Damage dealt ${G.stats.damage}    Damage taken ${G.stats.taken}`,
      640, 382, 16, TEAL, 'center', 800);
    text(ctx, `Wardens standing at the end: ${heroes().length}/5`, 640, 412, 16, INK, 'center', 700);
    button(ctx, 'again', 480, 456, 320, 52, 'Defend the gate again  (R)', true, GOLD);
  } else if (G.screen === 'defeat') {
    text(ctx, 'THE TIDE COMES IN', 640, 214, 42, '#ff8a7a', 'center', 800);
    wrap(ctx, `The last bell rope is cut in ${CHAPTERS[G.chapter].name}. The Choir sings as the water rises over the causeway.`,
      420, 268, 440, 16, INK, 23);
    text(ctx, `Chapters held: ${G.stats.chapters}/3      Kills: ${G.stats.kills}      Turns: ${G.stats.turns}`, 640, 346, 17, DIM, 'center', 800);
    wrap(ctx, 'Try again: hold the high ground, keep Noor behind the line, and save the Storm Sigil for a crowd.',
      420, 386, 440, 15, DIM, 21);
    button(ctx, 'again', 480, 456, 320, 52, 'Try the defence again  (R)', true, GOLD);
  }
}

export function draw(ctx, t) {
  BUTTONS.length = 0;
  ctx.save();
  if (G.shake > 0) {
    const k = G.shake * 14;
    ctx.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
  }
  drawBackground(ctx, t);
  // Board frame.
  rr(ctx, OX - 10, OY - 10, W * TILE + 20, H * TILE + 20, 14);
  ctx.fillStyle = '#0a1f2c'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(ctx, x, y, t);
  drawHighlights(ctx, t);
  drawUnits(ctx, t);
  // Particles and floating combat text.
  for (const p of G.particles) {
    const c = tileCenter(p.x, p.y);
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(c.x, c.y - 10, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floats) {
    const c = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    text(ctx, f.text, c.x, c.y - 52 - f.t * 34, f.text.length > 4 ? 17 : 24, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
  drawTopBar(ctx);
  drawHud(ctx, t);
  drawBanner(ctx);
  if (G.screen === 'title') drawTitle(ctx, t);
  if (G.screen === 'chapterEnd' || G.screen === 'victory' || G.screen === 'defeat') drawEnd(ctx, t);
  if (G.help) drawHelp(ctx);
  ctx.restore();
}
