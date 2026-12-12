// Emberlight Labyrinth — entry point.
// Keyboard: WASD/arrows move, Shift sprints, H spends a lantern hint,
// P pauses, R restarts the level, M mutes, Enter starts / advances.
// Mouse: click any explored corridor and the keeper walks there along the
// shortest route; sidebar buttons mirror the keys. Fully offline: every
// pixel and sound is generated in code, nothing is fetched.

import { createGame, startLevel, update, requestHint, setWaypoint, stageShot, say } from './world.js';
import { draw, BUTTONS, fieldCellAt } from './render.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';
import { VIEW_W, VIEW_H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const game = createGame(seed);

const shot = params.get('shot');
if (shot) {
  stageShot(game, shot);
  // One settled frame for the screenshot helper, then flag readiness.
  draw(ctx, game);
  window.__shotReady = true;
}

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const held = new Set();

function refreshHeldDir() {
  const codes = [...held];
  game.heldDir = codes.length ? KEYS[codes[codes.length - 1]] : null;
}

function beginPlay() {
  ensureAudio();
  if (game.mode === 'title') {
    game.mode = 'play';
    sfx.levelStart();
    say(game, `Level ${game.level} — ${game.spec.name}. Find the glowing exit!`, 3);
  } else if (game.mode === 'win') {
    startLevel(game, game.level + 1, game.seed);
    game.mode = 'play';
    sfx.levelStart();
  } else if (game.mode === 'pause') {
    game.mode = 'play';
  }
}

function togglePause() {
  if (game.mode === 'play') game.mode = 'pause';
  else if (game.mode === 'pause') game.mode = 'play';
}

function restartLevel() {
  const score = game.totalScore;
  startLevel(game, game.level, game.seed + Math.floor(Math.random() * 100000));
  game.totalScore = score;
  game.mode = 'play';
  sfx.levelStart();
}

function toggleSound() {
  ensureAudio();
  game.muted = setMuted(!isMuted());
  say(game, game.muted ? 'Sound off.' : 'Sound on.', 1.2);
}

window.addEventListener('keydown', (event) => {
  if (KEYS[event.code] || event.code === 'Space') event.preventDefault();
  ensureAudio();
  if (KEYS[event.code]) {
    if (game.mode === 'title' || game.mode === 'win') beginPlay();
    held.add(event.code);
    game.waypoint = null;
    refreshHeldDir();
    return;
  }
  switch (event.code) {
    case 'ShiftLeft': case 'ShiftRight': game.sprinting = true; break;
    case 'Enter': case 'Space': beginPlay(); break;
    case 'KeyH': requestHint(game); break;
    case 'KeyP': case 'Escape': togglePause(); break;
    case 'KeyR': if (game.mode !== 'title') restartLevel(); break;
    case 'KeyM': toggleSound(); break;
    default: break;
  }
});

window.addEventListener('keyup', (event) => {
  if (KEYS[event.code]) { held.delete(event.code); refreshHeldDir(); }
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') game.sprinting = false;
});
window.addEventListener('blur', () => {
  held.clear();
  refreshHeldDir();
  game.sprinting = false;
  if (game.mode === 'play') game.mode = 'pause';
});

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return [
    ((event.clientX - rect.left) / rect.width) * VIEW_W,
    ((event.clientY - rect.top) / rect.height) * VIEW_H,
  ];
}

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const [mx, my] = canvasPoint(event);
  for (const btn of BUTTONS) {
    if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
      if (btn.id === 'hint') requestHint(game);
      if (btn.id === 'pause') togglePause();
      if (btn.id === 'restart' && game.mode !== 'title') restartLevel();
      if (btn.id === 'sound') toggleSound();
      return;
    }
  }
  if (game.mode !== 'play') { beginPlay(); return; }
  const cell = fieldCellAt(game, mx, my);
  if (cell) setWaypoint(game, cell[0], cell[1]);
});

// Touch: swipe to steer, tap to walk to a corridor.
let touchStart = null;
canvas.addEventListener('touchstart', (event) => {
  const t = event.changedTouches[0];
  touchStart = [t.clientX, t.clientY];
}, { passive: true });
canvas.addEventListener('touchend', (event) => {
  if (!touchStart) return;
  const t = event.changedTouches[0];
  const dx = t.clientX - touchStart[0];
  const dy = t.clientY - touchStart[1];
  touchStart = null;
  if (Math.hypot(dx, dy) < 24) return; // a tap: pointerdown already handled it
  if (game.mode !== 'play') { beginPlay(); return; }
  game.waypoint = null;
  game.heldDir = Math.abs(dx) > Math.abs(dy)
    ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  setTimeout(() => { if (!held.size) game.heldDir = null; }, 650);
}, { passive: true });

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(game, dt);
  else game.animTime += dt;
  draw(ctx, game);
  const line = game.mode === 'win' && game.lastResult
    ? `Level ${game.lastResult.level} complete. Score ${game.lastResult.score}.`
    : game.message;
  if (status && line && line !== announced) {
    announced = line;
    status.textContent = line;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
