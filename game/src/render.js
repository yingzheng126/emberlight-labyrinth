// Rendering: the whole labyrinth at dusk, drawn in code.
// Explored corridors glow warm from the lantern; unexplored stone is a
// dark silhouette; the exit portal always burns teal so it is worth
// seeking. The parchment sidebar carries the filling map, the run card
// (timer, steps, shards) and the legend — a complete game at a glance.

import { VIEW_W, VIEW_H, FIELD, SIDE, PALETTE as C, LANTERN_RADIUS } from './config.js';
import { exploredPercent } from './world.js';
import { formatTime } from './maze.js';

export const BUTTONS = [
  { id: 'hint', label: 'Lantern hint (H)', x: SIDE.x + 18, y: 596, w: 146, h: 38 },
  { id: 'pause', label: 'Pause (P)', x: SIDE.x + 172, y: 596, w: 146, h: 38 },
  { id: 'restart', label: 'Restart (R)', x: SIDE.x + 18, y: 642, w: 146, h: 38 },
  { id: 'sound', label: 'Sound (M)', x: SIDE.x + 172, y: 642, w: 146, h: 38 },
];

export function geometry(game) {
  const cell = Math.min(FIELD.w / game.cols, FIELD.h / game.rows);
  const w = cell * game.cols, h = cell * game.rows;
  return { cell, ox: FIELD.x + (FIELD.w - w) / 2, oy: FIELD.y + (FIELD.h - h) / 2, w, h };
}

export function fieldCellAt(game, mx, my) {
  const g = geometry(game);
  const cx = Math.floor((mx - g.ox) / g.cell);
  const cy = Math.floor((my - g.oy) / g.cell);
  if (cx < 0 || cy < 0 || cx >= game.cols || cy >= game.rows) return null;
  return [cx, cy];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill, stroke) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a1822');
  grad.addColorStop(0.55, C.night);
  grad.addColorStop(1, '#08131b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Fireflies drifting in the dark beyond the walls.
  for (let i = 0; i < 42; i++) {
    const fx = hash(i, 7) * VIEW_W + Math.sin(game.animTime * 0.4 + i * 1.7) * 14;
    const fy = hash(i, 13) * VIEW_H + Math.cos(game.animTime * 0.3 + i * 2.3) * 10;
    const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(game.animTime * 2 + i * 2.9));
    ctx.fillStyle = `rgba(255, 205, 110, ${tw * 0.5})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function chip(ctx, x, label, value, color) {
  panel(ctx, x, 18, 118, 48, 'rgba(19,40,51,0.92)', 'rgba(87,230,201,0.25)');
  text(ctx, label, x + 12, 32, 10, C.muted, 'left', '700');
  text(ctx, value, x + 12, 52, 20, color, 'left', '800');
  return x + 128;
}

function drawTopBar(ctx, game) {
  text(ctx, '✦ EMBERLIGHT LABYRINTH', 24, 34, 25, C.cream, 'left', '800', 'Georgia, serif');
  text(ctx, `Level ${game.level} · ${game.spec.name}`, 26, 58, 13, C.teal, 'left', '600');
  let x = 452;
  x = chip(ctx, x, '⏱ TIME', formatTime(game.time), C.cream);
  x = chip(ctx, x, '👣 STEPS', String(game.steps), C.cream);
  x = chip(ctx, x, '★ SHARDS', `${game.collected}/${game.shards.length}`, C.gold);
  x = chip(ctx, x, '🗝 KEYS', String(game.keysHeld), C.amber);
  chip(ctx, x, '🗺 EXPLORED', `${exploredPercent(game)}%`, C.teal);
}

function drawMaze(ctx, game) {
  const g = geometry(game);
  const { cell, ox, oy } = g;
  const t = game.animTime;
  panel(ctx, FIELD.x - 6, FIELD.y - 6, FIELD.w + 12, FIELD.h + 12, '#0e212c', 'rgba(87,230,201,0.35)');

  ctx.save();
  roundRect(ctx, ox, oy, g.w, g.h, 8);
  ctx.clip();

  // Floor tiles: warm flagstones where explored, cold dark where not.
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      const seen = game.explored[y * game.cols + x];
      const px = ox + x * cell, py = oy + y * cell;
      if (seen) {
        ctx.fillStyle = (x + y) % 2 ? '#2d5a52' : '#326258';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        if (hash(x, y) > 0.72) {
          ctx.fillStyle = 'rgba(95,158,110,0.35)';
          ctx.beginPath();
          ctx.arc(px + cell * (0.25 + hash(y, x) * 0.5), py + cell * 0.75, cell * 0.13, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Unexplored stone stays readable as a maze silhouette in the dark.
        ctx.fillStyle = (x + y) % 2 ? '#1b3442' : '#1e3a49';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
      }
    }
  }

  // Hint trail: dotted lantern-light along the true path to the exit.
  if (game.hintPath && game.hintTimer > 0) {
    ctx.fillStyle = `rgba(255,184,77,${0.35 + 0.4 * Math.sin(t * 6)})`;
    for (const [hx, hy] of game.hintPath) {
      ctx.beginPath();
      ctx.arc(ox + (hx + 0.5) * cell, oy + (hy + 0.5) * cell, Math.max(2.5, cell * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (game.waypoint && game.waypoint.length) {
    const [wx, wy] = game.waypoint[game.waypoint.length - 1];
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + (wx + 0.5) * cell, oy + (wy + 0.5) * cell, cell * 0.3 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawExit(ctx, game, g);
  drawPickups(ctx, game, g);
  drawWalls(ctx, game, g);
  drawGates(ctx, game, g);
  for (const wisp of game.wisps) drawWisp(ctx, game, g, wisp);
  drawPlayer(ctx, game, g);

  // Lantern glow over everything near the keeper.
  const px = ox + (game.player.x + 0.5) * cell;
  const py = oy + (game.player.y + 0.5) * cell;
  const glow = ctx.createRadialGradient(px, py, cell * 0.4, px, py, cell * LANTERN_RADIUS);
  glow.addColorStop(0, 'rgba(255,190,90,0.30)');
  glow.addColorStop(0.55, 'rgba(255,160,70,0.12)');
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ox, oy, g.w, g.h);
  // Vignette darkness at the maze edges.
  const vig = ctx.createRadialGradient(px, py, cell * 5.5, px, py, cell * 13);
  vig.addColorStop(0, 'rgba(4,10,16,0)');
  vig.addColorStop(1, 'rgba(4,10,16,0.2)');
  ctx.fillStyle = vig;
  ctx.fillRect(ox, oy, g.w, g.h);

  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(ox + (pt.x + 0.5) * cell, oy + (pt.y + 0.5) * cell, Math.max(1.5, pt.size * cell), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.5);
    text(ctx, f.text, ox + (f.x + 0.5) * cell, oy + (f.y + 0.5) * cell,
      Math.max(13, cell * 0.42), f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawWalls(ctx, game, g) {
  const { cell, ox, oy } = g;
  const thick = Math.max(5, cell * 0.2);
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      const walls = game.walls[y * game.cols + x];
      const seen = game.explored[y * game.cols + x];
      const px = ox + x * cell, py = oy + y * cell;
      const segments = [];
      if (walls & 1) segments.push([px, py, px + cell, py]);
      if (walls & 8) segments.push([px, py, px, py + cell]);
      if (y === game.rows - 1 && (walls & 4)) segments.push([px, py + cell, px + cell, py + cell]);
      if (x === game.cols - 1 && (walls & 2)) segments.push([px + cell, py, px + cell, py + cell]);
      for (const [x1, y1, x2, y2] of segments) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = seen ? '#16262e' : '#10222c';
        ctx.lineWidth = thick + 3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = seen ? '#527f88' : '#33586a';
        ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        if (seen) {
          ctx.strokeStyle = 'rgba(140,190,190,0.5)';
          ctx.lineWidth = Math.max(1.5, thick * 0.28);
          ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.22); ctx.lineTo(x2, y2 - thick * 0.22); ctx.stroke();
          if (hash(x * 3 + x1, y * 5 + y1) > 0.78) {
            ctx.fillStyle = 'rgba(95,158,110,0.8)';
            ctx.beginPath();
            ctx.arc((x1 + x2) / 2, (y1 + y2) / 2 - thick * 0.3, thick * 0.32, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }
}

function star(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPickups(ctx, game, g) {
  const { cell, ox, oy } = g;
  const t = game.animTime;
  for (const shard of game.shards) {
    if (shard.taken) continue;
    // Star shards glint through the dark: always worth detouring for.
    ctx.globalAlpha = game.explored[shard.y * game.cols + shard.x] ? 1 : 0.55;
    const cx = ox + (shard.x + 0.5) * cell;
    const cy = oy + (shard.y + 0.5) * cell + Math.sin(t * 2.6 + shard.phase) * cell * 0.06;
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.55);
    halo.addColorStop(0, 'rgba(255,215,106,0.55)');
    halo.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.55, 0, Math.PI * 2); ctx.fill();
    star(ctx, cx, cy, cell * 0.3, Math.sin(t * 1.8 + shard.phase) * 0.35);
    ctx.fillStyle = C.gold;
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const key of game.keys) {
    if (key.taken || !game.explored[key.y * game.cols + key.x]) continue;
    const cx = ox + (key.x + 0.5) * cell;
    const cy = oy + (key.y + 0.5) * cell + Math.sin(t * 3) * cell * 0.05;
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = Math.max(2.5, cell * 0.09);
    ctx.beginPath(); ctx.arc(cx - cell * 0.14, cy, cell * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cell * 0.34, cy);
    ctx.moveTo(cx + cell * 0.24, cy); ctx.lineTo(cx + cell * 0.24, cy + cell * 0.16);
    ctx.moveTo(cx + cell * 0.34, cy); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.2);
    ctx.stroke();
    text(ctx, 'KEY', cx, cy - cell * 0.42, Math.max(9, cell * 0.26), C.amber, 'center', '800');
  }
}

function drawGates(ctx, game, g) {
  const { cell, ox, oy } = g;
  for (const gate of game.gates) {
    if (gate.open) continue;
    const px = ox + gate.x * cell, py = oy + gate.y * cell;
    ctx.fillStyle = 'rgba(60,38,20,0.92)';
    roundRect(ctx, px + cell * 0.08, py + cell * 0.08, cell * 0.84, cell * 0.84, 5);
    ctx.fill();
    ctx.strokeStyle = '#c98a3d';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (cell * i) / 4, py + cell * 0.1);
      ctx.lineTo(px + (cell * i) / 4, py + cell * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2c10';
    ctx.beginPath();
    ctx.arc(px + cell / 2, py + cell * 0.46, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + cell / 2 - cell * 0.03, py + cell * 0.5, cell * 0.06, cell * 0.12);
  }
}

function drawExit(ctx, game, g) {
  const { cell, ox, oy } = g;
  const t = game.animTime;
  const cx = ox + (game.exit.x + 0.5) * cell;
  const cy = oy + (game.exit.y + 0.5) * cell;
  // Beacon of light so the goal is always marked and worth seeking.
  const beam = ctx.createLinearGradient(cx, cy - cell * 2.6, cx, cy);
  beam.addColorStop(0, 'rgba(126,240,212,0)');
  beam.addColorStop(1, 'rgba(126,240,212,0.4)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.34, cy);
  ctx.lineTo(cx, cy - cell * 2.6);
  ctx.lineTo(cx + cell * 0.34, cy);
  ctx.closePath();
  ctx.fill();
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 1.15);
  halo.addColorStop(0, 'rgba(126,240,212,0.75)');
  halo.addColorStop(1, 'rgba(126,240,212,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, cell * 1.15, 0, Math.PI * 2); ctx.fill();
  // Swirling portal rings.
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i % 2 ? C.teal : C.cream;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * (0.42 - i * 0.1), cell * (0.48 - i * 0.1),
      Math.sin(t * 1.6 + i) * 0.25, t * (1.4 + i * 0.5), t * (1.4 + i * 0.5) + Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,255,246,0.95)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.13, cell * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // EXIT label with a little flag.
  const labelY = cy - cell * 0.95 < oy + 20 ? cy + cell * 0.95 : cy - cell * 0.95;
  const labelX = Math.min(Math.max(cx, ox + 38), ox + g.w - 38);
  panel(ctx, labelX - 34, labelY - 13, 68, 26, 'rgba(8,40,38,0.92)', C.teal);
  text(ctx, '⬢ EXIT', labelX, labelY + 1, 14, C.portal, 'center', '800');
}

function drawWisp(ctx, game, g, wisp) {
  const { cell, ox, oy } = g;
  const t = game.animTime;
  const cx = ox + (wisp.x + 0.5) * cell;
  const cy = oy + (wisp.y + 0.5) * cell + Math.sin(t * 3.2 + wisp.phase) * cell * 0.08;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.7);
  halo.addColorStop(0, 'rgba(180,154,255,0.55)');
  halo.addColorStop(1, 'rgba(180,154,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, cell * 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(38,28,74,0.94)';
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.05, cell * 0.3, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const fx = cx + cell * 0.3 - (cell * 0.6 * i) / 4;
    ctx.lineTo(fx, cy + cell * (i % 2 ? 0.22 : 0.38) + Math.sin(t * 7 + i * 1.6 + wisp.phase) * cell * 0.04);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,154,255,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Eyes that track the keeper.
  const look = Math.atan2(game.player.y - wisp.y, game.player.x - wisp.x);
  for (const side of [-1, 1]) {
    const ex = cx + side * cell * 0.12 + Math.cos(look) * cell * 0.04;
    const ey = cy - cell * 0.1 + Math.sin(look) * cell * 0.04;
    ctx.fillStyle = '#e9e2ff';
    ctx.beginPath(); ctx.arc(ex, ey, cell * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a4a';
    ctx.beginPath(); ctx.arc(ex + Math.cos(look) * 2, ey + Math.sin(look) * 2, cell * 0.038, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, game, g) {
  const { cell, ox, oy } = g;
  const p = game.player;
  if (game.invuln > 0 && Math.floor(game.animTime * 10) % 2 === 0 && game.mode === 'play') {
    ctx.globalAlpha = 0.45;
  }
  const cx = ox + (p.x + 0.5) * cell;
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * cell * 0.07 : Math.sin(game.animTime * 2.4) * cell * 0.02;
  const cy = oy + (p.y + 0.5) * cell - bob;
  const s = cell / 54; // authored at level-1 cell size, scales down deeper
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, oy + (p.y + 0.88) * cell, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  const sway = p.moving ? Math.sin(p.walk) * 3 * s : 0;
  ctx.fillStyle = '#c6532e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20 * s);
  ctx.quadraticCurveTo(cx + 17 * s, cy - 6 * s, cx + 15 * s + sway, cy + 22 * s);
  ctx.quadraticCurveTo(cx, cy + 27 * s, cx - 15 * s + sway, cy + 22 * s);
  ctx.quadraticCurveTo(cx - 17 * s, cy - 6 * s, cx, cy - 20 * s);
  ctx.fill();
  ctx.fillStyle = '#e06a3a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20 * s);
  ctx.quadraticCurveTo(cx + 12 * s, cy - 4 * s, cx + 10 * s + sway, cy + 20 * s);
  ctx.quadraticCurveTo(cx, cy + 24 * s, cx - 2 * s, cy + 20 * s);
  ctx.quadraticCurveTo(cx - 6 * s, cy, cx, cy - 20 * s);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#8f3a20';
  ctx.beginPath(); ctx.arc(cx, cy - 14 * s, 12.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath(); ctx.arc(cx + p.dirX * 2.5 * s, cy - 12 * s + p.dirY * 2 * s, 8.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33231c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + p.dirX * 3.5 * s + side * 3.4 * s, cy - 13 * s + p.dirY * 2.5 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#b56a45';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(cx + p.dirX * 3.5 * s, cy - 8.5 * s + p.dirY * 2.5 * s, 3 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Scarf
  ctx.fillStyle = C.teal;
  roundRect(ctx, cx - 9 * s, cy - 4 * s, 18 * s, 6 * s, 3 * s);
  ctx.fill();
  // Lantern in the leading hand
  const lx = cx + (p.dirX * 16 + 8) * s;
  const ly = cy + 8 * s + Math.sin(game.animTime * 3.4) * 1.6 * s;
  const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 34 * s);
  halo.addColorStop(0, 'rgba(255,205,110,0.85)');
  halo.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(lx, ly, 34 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.moveTo(cx + 8 * s, cy + 4 * s); ctx.lineTo(lx, ly - 9 * s); ctx.stroke();
  ctx.fillStyle = '#3d2c18';
  roundRect(ctx, lx - 6 * s, ly - 9 * s, 12 * s, 16 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#ffdf8e';
  roundRect(ctx, lx - 4 * s, ly - 6 * s, 8 * s, 10 * s, 2 * s);
  ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath(); ctx.arc(lx, ly - 1 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // Name tag so the keeper reads instantly in screenshots.
  panel(ctx, cx - 30, cy - cell * 0.72, 60, 20, 'rgba(10,24,32,0.78)', 'rgba(255,184,77,0.6)');
  text(ctx, '▼ YOU', cx, cy - cell * 0.72 + 11, 11, C.amber, 'center', '800');
}

function drawSidebar(ctx, game) {
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, 'rgba(242,227,194,0.97)', '#b08d4f');
  text(ctx, '🗺  LANTERN MAP', SIDE.x + SIDE.w / 2, SIDE.y + 24, 17, '#5a4020', 'center', '800', 'Georgia, serif');
  text(ctx, 'fills in as you explore', SIDE.x + SIDE.w / 2, SIDE.y + 44, 11.5, '#8a6a38', 'center', '600');

  // Minimap: parchment corridors inked in where the lantern has been.
  const mapX = SIDE.x + 18, mapY = SIDE.y + 58, mapW = SIDE.w - 36, mapH = 218;
  panel(ctx, mapX, mapY, mapW, mapH, '#e8d5a8', '#b08d4f');
  const mc = Math.min(mapW / game.cols, mapH / game.rows);
  const mox = mapX + (mapW - mc * game.cols) / 2;
  const moy = mapY + (mapH - mc * game.rows) / 2;
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      if (!game.explored[y * game.cols + x]) continue;
      ctx.fillStyle = '#f7ecd2';
      ctx.fillRect(mox + x * mc, moy + y * mc, mc + 0.5, mc + 0.5);
    }
  }
  ctx.strokeStyle = '#6b4e26';
  ctx.lineCap = 'round';
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      if (!game.explored[y * game.cols + x]) continue;
      const walls = game.walls[y * game.cols + x];
      const px = mox + x * mc, py = moy + y * mc;
      ctx.lineWidth = Math.max(1.2, mc * 0.16);
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + mc, py); }
      if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + mc); }
      if (y === game.rows - 1 && (walls & 4)) { ctx.moveTo(px, py + mc); ctx.lineTo(px + mc, py + mc); }
      if (x === game.cols - 1 && (walls & 2)) { ctx.moveTo(px + mc, py); ctx.lineTo(px + mc, py + mc); }
      ctx.stroke();
    }
  }
  for (const shard of game.shards) {
    if (shard.taken) continue;
    star(ctx, mox + (shard.x + 0.5) * mc, moy + (shard.y + 0.5) * mc, Math.max(3, mc * 0.34), 0);
    ctx.fillStyle = '#d99a16';
    ctx.fill();
  }
  for (const gate of game.gates) {
    if (gate.open) continue;
    ctx.fillStyle = '#a8542a';
    ctx.fillRect(mox + gate.x * mc + 1, moy + gate.y * mc + 1, mc - 2, mc - 2);
  }
  // Exit and keeper markers.
  const ex = mox + (game.exit.x + 0.5) * mc, ey = moy + (game.exit.y + 0.5) * mc;
  ctx.fillStyle = '#0e8f76';
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(5, mc * 0.42), 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EXIT', ex, ey - Math.max(11, mc * 0.8), 10, '#0e6e5c', 'center', '800');
  const px = mox + (game.player.x + 0.5) * mc, py = moy + (game.player.y + 0.5) * mc;
  ctx.fillStyle = '#c6532e';
  ctx.beginPath(); ctx.arc(px, py, Math.max(4.5, mc * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Exploration progress.
  const pct = exploredPercent(game);
  text(ctx, `Explored ${pct}%`, mapX, mapY + mapH + 20, 13, '#5a4020', 'left', '800');
  text(ctx, `Par ${formatTime(game.spec.par)}`, mapX + mapW, mapY + mapH + 20, 13, '#8a6a38', 'right', '700');
  panel(ctx, mapX, mapY + mapH + 30, mapW, 14, '#d9c08c', null);
  if (pct > 0) {
    roundRect(ctx, mapX, mapY + mapH + 30, (mapW * pct) / 100, 14, 7);
    ctx.fillStyle = '#2e9e7e';
    ctx.fill();
  }

  // Run card: this run, timed and counted.
  const cardY = mapY + mapH + 58;
  text(ctx, 'THIS RUN', mapX, cardY, 11, '#8a6a38', 'left', '800');
  const rows = [
    ['⏱ Time', formatTime(game.time)],
    ['👣 Steps', `${game.steps}  (shortest ${game.solutionLen})`],
    ['★ Star shards', `${game.collected} / ${game.shards.length}`],
    ['🗝 Brass keys', `${game.keysHeld} held · ${game.gates.filter((g) => g.open).length}/${game.gates.length} gates open`],
    ['💡 Lantern hints', `${game.hintsLeft} left`],
    ['🏆 Total score', String(game.totalScore)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = cardY + 22 + i * 24;
    text(ctx, label, mapX, ry, 13.5, '#5a4020', 'left', '700');
    text(ctx, value, mapX + mapW, ry, 13.5, '#3d2c14', 'right', '800');
  });

  // Stamina.
  const stamY = cardY + 22 + rows.length * 24 + 4;
  text(ctx, 'Stamina', mapX, stamY, 11.5, '#8a6a38', 'left', '700');
  panel(ctx, mapX + 62, stamY - 6, mapW - 62, 12, '#d9c08c', null);
  roundRect(ctx, mapX + 62, stamY - 6, (mapW - 62) * game.stamina, 12, 6);
  ctx.fillStyle = game.stamina > 0.25 ? '#e08a2e' : '#c6532e';
  ctx.fill();

  for (const btn of BUTTONS) {
    const label = btn.id === 'sound' ? (game.muted ? 'Sound off (M)' : 'Sound on (M)')
      : btn.id === 'hint' ? `Hint ×${game.hintsLeft} (H)` : btn.label;
    panel(ctx, btn.x, btn.y, btn.w, btn.h, '#2b524c', '#1d3a36');
    text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 13.5, C.cream, 'center', '700');
  }
}

function drawToast(ctx, game) {
  if (game.messageTimer <= 0 || !game.message) return;
  const alpha = Math.min(1, game.messageTimer / 0.4);
  ctx.globalAlpha = alpha;
  ctx.font = '700 16px system-ui, sans-serif';
  const w = Math.min(FIELD.w - 60, ctx.measureText(game.message).width + 44);
  panel(ctx, FIELD.x + (FIELD.w - w) / 2, FIELD.y + FIELD.h - 52, w, 40,
    'rgba(10,26,34,0.92)', 'rgba(255,184,77,0.65)');
  text(ctx, game.message, FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h - 31, 16, C.cream, 'center', '700');
  ctx.globalAlpha = 1;
}

function drawControlsHint(ctx) {
  text(ctx, 'WASD / arrows move · Shift sprint · Click a corridor to walk there · H hint · P pause · R restart · M mute',
    FIELD.x + FIELD.w / 2, VIEW_H - 12, 12.5, 'rgba(157,184,189,0.85)', 'center', '600');
}

function overlayPanel(ctx, w, h) {
  const x = FIELD.x + (FIELD.w - w) / 2;
  const y = FIELD.y + (FIELD.h - h) / 2;
  ctx.fillStyle = 'rgba(5,14,20,0.45)';
  ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  panel(ctx, x, y, w, h, 'rgba(13,32,42,0.96)', 'rgba(87,230,201,0.55)');
  return [x, y];
}

function drawTitle(ctx, game) {
  const [x, y] = overlayPanel(ctx, 560, 430);
  const cx = x + 280;
  text(ctx, '✦', cx, y + 52, 34, C.gold, 'center', '800');
  text(ctx, 'EMBERLIGHT', cx, y + 98, 44, C.cream, 'center', '800', 'Georgia, serif');
  text(ctx, 'L A B Y R I N T H', cx, y + 138, 24, C.teal, 'center', '800', 'Georgia, serif');
  const lines = [
    'You are the lantern-keeper of the dusk vaults.',
    'Cross each stone maze to the glowing EXIT portal,',
    'gather star shards, unlock brass gates, dodge the',
    'shadow wisps — and watch your map fill as you walk.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, y + 182 + i * 24, 15.5, '#cfe3e2', 'center', '600'));
  text(ctx, 'WASD / arrows — move      Shift — sprint', cx, y + 300, 14.5, C.muted, 'center', '700');
  text(ctx, 'Click a corridor — walk there      H — lantern hint', cx, y + 326, 14.5, C.muted, 'center', '700');
  const pulse = 0.75 + 0.25 * Math.sin(game.animTime * 4);
  ctx.globalAlpha = pulse;
  panel(ctx, cx - 150, y + 352, 300, 48, '#c6532e', '#ffb84d');
  text(ctx, '▶  PRESS ENTER OR CLICK TO PLAY', cx, y + 377, 16, '#fff6e0', 'center', '800');
  ctx.globalAlpha = 1;
}

function drawPause(ctx) {
  const [x, y] = overlayPanel(ctx, 380, 210);
  const cx = x + 190;
  text(ctx, '⏸ PAUSED', cx, y + 62, 32, C.cream, 'center', '800', 'Georgia, serif');
  text(ctx, 'The lantern waits. Press P or click to resume.', cx, y + 112, 15, '#cfe3e2', 'center', '600');
  text(ctx, 'R restarts this level · M toggles sound', cx, y + 142, 13.5, C.muted, 'center', '600');
}

function drawWin(ctx, game) {
  const r = game.lastResult;
  if (!r) return;
  const [x, y] = overlayPanel(ctx, 520, 470);
  const cx = x + 260;
  text(ctx, '⬢ EXIT REACHED!', cx, y + 48, 34, C.portal, 'center', '800', 'Georgia, serif');
  text(ctx, `Level ${r.level} · ${r.name} — complete`, cx, y + 82, 15, '#cfe3e2', 'center', '600');
  for (let i = 0; i < 3; i++) {
    star(ctx, cx - 52 + i * 52, y + 126, 24, 0);
    ctx.fillStyle = i < r.stars ? C.gold : 'rgba(157,184,189,0.3)';
    ctx.fill();
    ctx.strokeStyle = i < r.stars ? '#fff3c4' : 'rgba(157,184,189,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  const rows = [
    ['⏱ Time', `${formatTime(r.time)}  (par ${formatTime(r.par)})`],
    ['👣 Steps', String(r.steps)],
    ['★ Star shards', `${r.collected} / ${r.shardTotal}   +${r.shardScore}`],
    ['🗺 Explored', `${r.explored}%   +${r.exploreScore}`],
    ['⚡ Speed bonus', `+${r.timeBonus}`],
    ['🧭 Route bonus', `+${r.efficiency}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 176 + i * 30;
    text(ctx, label, x + 70, ry, 15.5, '#cfe3e2', 'left', '700');
    text(ctx, value, x + 450, ry, 15.5, C.cream, 'right', '800');
  });
  ctx.strokeStyle = 'rgba(87,230,201,0.4)';
  ctx.beginPath(); ctx.moveTo(x + 70, y + 362); ctx.lineTo(x + 450, y + 362); ctx.stroke();
  text(ctx, 'LEVEL SCORE', x + 70, y + 390, 15, C.muted, 'left', '800');
  text(ctx, String(r.score), x + 450, y + 390, 26, C.gold, 'right', '800');
  const pulse = 0.75 + 0.25 * Math.sin(game.animTime * 4);
  ctx.globalAlpha = pulse;
  panel(ctx, cx - 170, y + 412, 340, 44, '#0e8f76', C.teal);
  text(ctx, `▶  ENTER — LEVEL ${r.level + 1} AWAITS`, cx, y + 435, 16, '#eafff8', 'center', '800');
  ctx.globalAlpha = 1;
}

export function draw(ctx, game) {
  ctx.save();
  if (game.shake > 0) {
    const s = game.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, game);
  drawTopBar(ctx, game);
  drawMaze(ctx, game);
  drawSidebar(ctx, game);
  drawControlsHint(ctx);
  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'pause') drawPause(ctx);
  if (game.mode === 'win') drawWin(ctx, game);
  if (game.mode === 'play') drawToast(ctx, game);
  ctx.restore();
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(140,110,255,${game.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
