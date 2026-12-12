// Game world: one run of Emberlight Labyrinth.
// You are the lantern-keeper. Cross each stone labyrinth to the glowing
// exit portal, gather star shards, spend brass keys on locked gates, and
// keep clear of the shadow wisps that drift the corridors. The parchment
// map in the sidebar fills in everywhere your lantern has been, the clock
// and step counter judge every run, and deeper levels grow larger, darker
// and better patrolled.

import {
  levelSpec, PLAYER_SPEED, SPRINT_SPEED, WISP_SPEED, EXPLORE_RADIUS,
} from './config.js';
import {
  makeRng, generateMaze, bfsDistances, findPath, farthestCell, openNeighbours,
} from './maze.js';
import { sfx } from './audio.js';

export function createGame(seed = 1) {
  const game = {
    seed,
    mode: 'title', // title | play | pause | win
    level: 1,
    totalScore: 0,
    muted: false,
    time: 0,          // seconds in the current level
    totalTime: 0,
    steps: 0,
    collected: 0,
    keysHeld: 0,
    hintsLeft: 3,
    hintPath: null,
    hintTimer: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    flash: 0,
    particles: [],
    floaters: [],
    waypoint: null,   // mouse-click auto-walk path (list of cells)
    heldDir: null,
    sprinting: false,
    stamina: 1,
    invuln: 0,
    portalHinted: false,
    lastResult: null,
    animTime: 0,
  };
  startLevel(game, 1, seed);
  return game;
}

export function startLevel(game, level, seed) {
  const spec = levelSpec(level);
  const rng = makeRng(seed * 7919 + level * 104729);
  const { cols, rows } = spec;
  const walls = generateMaze(cols, rows, rng);
  const start = [0, rows - 1];
  const dist = bfsDistances(walls, cols, rows, start[0], start[1]);
  const [ex, ey, solutionLen] = farthestCell(dist, cols);
  const solution = findPath(walls, cols, rows, start[0], start[1], ex, ey);

  // Locked gates sit on the solution path; their keys hide in side branches
  // reachable before the gate, so every level is always solvable.
  const gates = [];
  const keys = [];
  const blocked = new Set();
  for (let g = 0; g < spec.gates; g++) {
    const at = Math.floor(solution.length * (0.45 + g * 0.3));
    const cell = solution[Math.min(at, solution.length - 2)];
    if (!cell || gates.some((o) => o.x === cell[0] && o.y === cell[1])) continue;
    gates.push({ x: cell[0], y: cell[1], open: false });
    blocked.add(cell[1] * cols + cell[0]);
  }
  // Every key must be reachable with ALL gates still locked, otherwise a
  // keeper could spend the only reachable key on the first gate and be
  // soft-locked before the second.
  for (let g = 0; g < gates.length; g++) {
    const reach = bfsDistances(walls, cols, rows, start[0], start[1], blocked);
    const spots = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const d = reach[y * cols + x];
      if (d > 4 && !(x === ex && y === ey) && !keys.some((k) => k.x === x && k.y === y)) {
        spots.push([x, y, d]);
      }
    }
    spots.sort((a, b) => b[2] - a[2]);
    const pick = spots[Math.floor(rng() * Math.min(6, spots.length))];
    if (pick) keys.push({ x: pick[0], y: pick[1], taken: false });
  }

  // Star shards favour dead ends and far corners: worth detouring for.
  const shards = [];
  const candidates = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if ((x === start[0] && y === start[1]) || (x === ex && y === ey)) continue;
    if (gates.some((g) => g.x === x && g.y === y)) continue;
    if (keys.some((k) => k.x === x && k.y === y)) continue;
    const degree = openNeighbours(walls, cols, rows, x, y).length;
    candidates.push({ x, y, score: dist[y * cols + x] + (degree === 1 ? 26 : 0) + rng() * 18 });
  }
  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    if (shards.length >= spec.shards) break;
    if (shards.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 3)) continue;
    shards.push({ x: c.x, y: c.y, taken: false, phase: rng() * Math.PI * 2 });
  }

  // Shadow wisps start far from the keeper and patrol the corridors.
  const wisps = [];
  const wispSpots = candidates.filter((c) => dist[c.y * cols + c.x] > solutionLen * 0.45);
  for (let i = 0; i < spec.wisps && wispSpots.length; i++) {
    const spot = wispSpots.splice(Math.floor(rng() * wispSpots.length), 1)[0];
    wisps.push({
      x: spot.x, y: spot.y, cx: spot.x, cy: spot.y,
      tx: spot.x, ty: spot.y, wait: rng() * 0.6, phase: rng() * Math.PI * 2,
    });
  }

  Object.assign(game, {
    level, spec, cols, rows, walls, rng,
    start, exit: { x: ex, y: ey }, solution, solutionLen,
    gates, keys, shards, wisps,
    explored: new Uint8Array(cols * rows),
    player: {
      x: start[0], y: start[1], cx: start[0], cy: start[1],
      tx: start[0], ty: start[1], dirX: 1, dirY: 0, walk: 0, moving: false,
    },
    time: 0, steps: 0, collected: 0, keysHeld: 0,
    hintsLeft: 3, hintPath: null, hintTimer: 0,
    waypoint: null, heldDir: null, stamina: 1, invuln: 0,
    portalHinted: false, particles: [], floaters: [],
  });
  reveal(game, start[0], start[1]);
  say(game, `Level ${level} — ${spec.name}. Find the glowing exit!`, 3.2);
}

export function say(game, text, seconds = 2.4) {
  game.message = text;
  game.messageTimer = seconds;
}

// The map fills along corridors your lantern light can reach.
export function reveal(game, cx, cy) {
  const { walls, cols, rows, explored } = game;
  const dist = bfsDistances(walls, cols, rows, cx, cy);
  const reach = Math.round(EXPLORE_RADIUS) + 5;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] >= 0 && dist[i] <= reach) explored[i] = 1;
  }
  explored[game.exit.y * cols + game.exit.x] = 1; // the portal always beckons
}

export function exploredPercent(game) {
  let n = 0;
  for (const v of game.explored) n += v;
  return Math.round((n / game.explored.length) * 100);
}

function gateAt(game, x, y) {
  return game.gates.find((g) => !g.open && g.x === x && g.y === y);
}

export function canEnter(game, fromX, fromY, dx, dy) {
  const nx = fromX + dx, ny = fromY + dy;
  if (nx < 0 || ny < 0 || nx >= game.cols || ny >= game.rows) return null;
  const bit = dx === 1 ? 2 : dx === -1 ? 8 : dy === 1 ? 4 : 1;
  if (game.walls[fromY * game.cols + fromX] & bit) return null;
  return [nx, ny];
}

function blockedCells(game, forPlayer = false) {
  // A keeper carrying a brass key can route hints and click-to-walk through
  // a locked gate; wisps never can.
  if (forPlayer && game.keysHeld > 0) return new Set();
  return new Set(game.gates.filter((g) => !g.open).map((g) => g.y * game.cols + g.x));
}

export function requestHint(game) {
  if (game.mode !== 'play') return;
  if (game.hintsLeft <= 0) { say(game, 'No lantern hints left this level.'); return; }
  const p = game.player;
  const path = findPath(game.walls, game.cols, game.rows, p.cx, p.cy,
    game.exit.x, game.exit.y, blockedCells(game, true));
  if (!path) { say(game, 'A locked gate bars the way — find a brass key.'); return; }
  game.hintsLeft--;
  game.hintPath = path;
  game.hintTimer = 4;
  sfx.hint();
  say(game, `The lantern shows the way (${path.length - 1} steps).`);
}

export function setWaypoint(game, cellX, cellY) {
  if (game.mode !== 'play') return;
  const p = game.player;
  const path = findPath(game.walls, game.cols, game.rows, p.cx, p.cy,
    cellX, cellY, blockedCells(game, true));
  if (path && path.length > 1) {
    game.waypoint = path.slice(1);
    say(game, 'Following your mark… (any key takes back control)', 1.6);
  }
}

function burst(game, x, y, color, count = 14, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0.55 + Math.random() * 0.5, age: 0, color,
      size: 0.05 + Math.random() * 0.09,
    });
  }
}

function floater(game, x, y, text, color) {
  game.floaters.push({ x, y, text, color, age: 0 });
}

function arrive(game) {
  const p = game.player;
  p.cx = p.tx; p.cy = p.ty;
  game.steps++;
  reveal(game, p.cx, p.cy);
  if (game.steps % 2 === 0) sfx.step();

  for (const shard of game.shards) {
    if (!shard.taken && shard.x === p.cx && shard.y === p.cy) {
      shard.taken = true;
      game.collected++;
      burst(game, p.cx, p.cy, '#ffd76a', 18);
      floater(game, p.cx, p.cy - 0.5, `★ ${game.collected}/${game.shards.length}`, '#ffd76a');
      sfx.shard(game.collected);
      say(game, `Star shard ${game.collected} of ${game.shards.length} gathered.`, 1.8);
    }
  }
  for (const key of game.keys) {
    if (!key.taken && key.x === p.cx && key.y === p.cy) {
      key.taken = true;
      game.keysHeld++;
      burst(game, p.cx, p.cy, '#ffb84d', 16);
      floater(game, p.cx, p.cy - 0.5, 'BRASS KEY', '#ffb84d');
      sfx.key();
      say(game, 'Brass key! Walk into a locked gate to open it.', 2.6);
    }
  }
  const exitDist = Math.abs(p.cx - game.exit.x) + Math.abs(p.cy - game.exit.y);
  if (exitDist <= 4 && exitDist > 0 && !game.portalHinted) {
    game.portalHinted = true;
    sfx.portalNear();
    say(game, 'The exit portal hums nearby…', 2.2);
  }
  if (p.cx === game.exit.x && p.cy === game.exit.y) finishLevel(game);
}

export function finishLevel(game) {
  const spec = game.spec;
  const timeBonus = Math.max(0, Math.round((spec.par - game.time) * 8));
  const shardScore = game.collected * 150;
  const exploreScore = exploredPercent(game) * 4;
  const efficiency = Math.max(0, Math.round((game.solutionLen * 1.6 - game.steps) * 3));
  const score = 500 + timeBonus + shardScore + exploreScore + efficiency;
  const stars = 1
    + (game.time <= spec.par ? 1 : 0)
    + (game.collected >= Math.ceil(game.shards.length * 0.7) ? 1 : 0);
  game.totalScore += score;
  game.lastResult = {
    level: game.level, name: spec.name, time: game.time, steps: game.steps,
    collected: game.collected, shardTotal: game.shards.length,
    explored: exploredPercent(game), score, stars, par: spec.par,
    timeBonus, shardScore, exploreScore, efficiency,
  };
  game.mode = 'win';
  burst(game, game.exit.x, game.exit.y, '#7ef0d4', 60, 3.4);
  burst(game, game.exit.x, game.exit.y, '#ffd76a', 40, 2.4);
  sfx.win(stars);
}

function tryStep(game, dx, dy) {
  const p = game.player;
  const next = canEnter(game, p.cx, p.cy, dx, dy);
  if (!next) { sfx.bump(); return false; }
  const gate = gateAt(game, next[0], next[1]);
  if (gate) {
    if (game.keysHeld > 0) {
      game.keysHeld--;
      gate.open = true;
      burst(game, gate.x, gate.y, '#ffb84d', 22);
      floater(game, gate.x, gate.y - 0.5, 'GATE OPEN', '#ffb84d');
      sfx.gate();
      say(game, 'The brass key turns. The gate swings open!', 2.4);
    } else {
      say(game, 'Locked gate. A brass key hides somewhere in the maze.', 2.4);
      sfx.bump();
      return false;
    }
  }
  p.tx = next[0]; p.ty = next[1];
  p.dirX = dx; p.dirY = dy;
  p.moving = true;
  return true;
}

function updatePlayer(game, dt) {
  const p = game.player;
  const wantSprint = game.sprinting && game.stamina > 0.02;
  if (wantSprint && p.moving) game.stamina = Math.max(0, game.stamina - dt * 0.42);
  else game.stamina = Math.min(1, game.stamina + dt * 0.3);
  const speed = wantSprint ? SPRINT_SPEED : PLAYER_SPEED;

  if (!p.moving) {
    let stepped = false;
    if (game.heldDir) stepped = tryStep(game, game.heldDir[0], game.heldDir[1]);
    if (!stepped && game.waypoint && game.waypoint.length) {
      const [nx, ny] = game.waypoint[0];
      if (tryStep(game, Math.sign(nx - p.cx), Math.sign(ny - p.cy))) game.waypoint.shift();
      else game.waypoint = null;
    }
    if (!p.moving) return;
  }
  const dx = p.tx - p.x, dy = p.ty - p.y;
  const dist = Math.hypot(dx, dy);
  const move = speed * dt;
  p.walk += dt * (wantSprint ? 13 : 9);
  if (move >= dist) {
    p.x = p.tx; p.y = p.ty; p.moving = false;
    arrive(game);
  } else {
    p.x += (dx / dist) * move;
    p.y += (dy / dist) * move;
  }
}

function updateWisps(game, dt) {
  const p = game.player;
  for (const w of game.wisps) {
    if (w.cx === w.tx && w.cy === w.ty) {
      w.wait -= dt;
      if (w.wait <= 0) {
        // Hunt when the keeper is close, otherwise drift at random.
        const dist = bfsDistances(game.walls, game.cols, game.rows, w.cx, w.cy, blockedCells(game));
        const toPlayer = dist[p.cy * game.cols + p.cx];
        let next = null;
        if (toPlayer > 0 && toPlayer <= 6) {
          const path = findPath(game.walls, game.cols, game.rows, w.cx, w.cy, p.cx, p.cy, blockedCells(game));
          if (path && path.length > 1) next = path[1];
        }
        if (!next) {
          const options = openNeighbours(game.walls, game.cols, game.rows, w.cx, w.cy, blockedCells(game));
          if (options.length) next = options[Math.floor(game.rng() * options.length)];
        }
        if (next) { w.tx = next[0]; w.ty = next[1]; }
        w.wait = 0.12 + game.rng() * 0.25;
      }
    } else {
      const dx = w.tx - w.x, dy = w.ty - w.y;
      const dist = Math.hypot(dx, dy);
      const move = WISP_SPEED * dt;
      if (move >= dist) { w.x = w.tx; w.y = w.ty; w.cx = w.tx; w.cy = w.ty; }
      else { w.x += (dx / dist) * move; w.y += (dy / dist) * move; }
    }
    if (game.invuln <= 0 && Math.hypot(w.x - p.x, w.y - p.y) < 0.55) {
      game.time += 10;
      game.flash = 0.7;
      game.shake = 0.45;
      game.invuln = 2.5;
      burst(game, p.x, p.y, '#b49aff', 26, 2.8);
      floater(game, p.x, p.y - 0.6, '+10s  WISP!', '#ff7a8a');
      sfx.wispHit();
      say(game, 'A shadow wisp snuffs your lantern — back to the gate, +10 seconds!', 3);
      p.x = p.cx = p.tx = game.start[0];
      p.y = p.cy = p.ty = game.start[1];
      p.moving = false;
      game.waypoint = null;
      reveal(game, p.cx, p.cy);
    }
  }
}

export function update(game, dt) {
  game.animTime += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.hintTimer > 0) game.hintTimer -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 1.6);
  if (game.invuln > 0) game.invuln -= dt;
  for (const pt of game.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 2.4 * dt; pt.vx *= 0.96;
  }
  game.particles = game.particles.filter((pt) => pt.age < pt.life);
  for (const f of game.floaters) { f.age += dt; f.y -= dt * 0.55; }
  game.floaters = game.floaters.filter((f) => f.age < 1.5);
  if (game.mode !== 'play') return;
  game.time += dt;
  game.totalTime += dt;
  updatePlayer(game, dt);
  if (game.mode === 'play') updateWisps(game, dt);
}

// Deterministic staged scenes for screenshots: walk the solution path to a
// chosen depth, gathering what lies near it, so every shot is a real run
// mid-exploration with the map part-filled and the counters alive.
export function stageShot(game, scene) {
  if (scene === 'deep') startLevel(game, 3, game.seed);
  if (scene === 'explore') startLevel(game, 2, game.seed);
  game.mode = 'play';
  const fraction = scene === 'win' ? 1 : scene === 'explore' ? 0.52 : scene === 'deep' ? 0.46 : 0.62;
  const path = findPath(game.walls, game.cols, game.rows,
    game.start[0], game.start[1], game.exit.x, game.exit.y);
  const upto = Math.max(2, Math.floor(path.length * fraction));
  for (let i = 0; i <= upto && i < path.length; i++) {
    const [x, y] = path[i];
    reveal(game, x, y);
    // Explore side branches so the map looks honestly walked, detouring
    // for the shards that glitter just off the true path.
    if (i % 3 === 0) {
      for (const [nx, ny] of openNeighbours(game.walls, game.cols, game.rows, x, y)) {
        reveal(game, nx, ny);
        for (const [mx, my] of openNeighbours(game.walls, game.cols, game.rows, nx, ny)) reveal(game, mx, my);
      }
    }
    for (const shard of game.shards) {
      if (!shard.taken && Math.abs(shard.x - x) + Math.abs(shard.y - y) <= 4
          && game.collected < Math.ceil(game.shards.length * 0.6)) {
        shard.taken = true; game.collected++;
        reveal(game, shard.x, shard.y);
      }
    }
    for (const key of game.keys) {
      if (!key.taken && Math.abs(key.x - x) + Math.abs(key.y - y) <= 3) {
        key.taken = true; game.keysHeld++;
      }
    }
    for (const gate of game.gates) {
      if (!gate.open && gate.x === x && gate.y === y && game.keysHeld > 0) {
        gate.open = true; game.keysHeld--;
      }
    }
  }
  // Detours the step counter already paid for: gather the shards nearest
  // the walked route until half the level's stars are in hand.
  const byDetour = game.shards.filter((s) => !s.taken).sort((a, b) => {
    const da = Math.min(...path.slice(0, upto + 1).map(([x, y]) => Math.abs(a.x - x) + Math.abs(a.y - y)));
    const db = Math.min(...path.slice(0, upto + 1).map(([x, y]) => Math.abs(b.x - x) + Math.abs(b.y - y)));
    return da - db;
  });
  for (const shard of byDetour) {
    if (game.collected >= Math.ceil(game.shards.length * 0.5)) break;
    shard.taken = true; game.collected++;
    reveal(game, shard.x, shard.y);
  }
  const [px, py] = path[Math.min(upto, path.length - 1)];
  const prev = path[Math.max(0, Math.min(upto, path.length - 1) - 1)];
  Object.assign(game.player, {
    x: px, y: py, cx: px, cy: py, tx: px, ty: py,
    dirX: Math.sign(px - prev[0]) || 1, dirY: Math.sign(py - prev[1]),
    walk: 2.2, moving: false,
  });
  game.steps = upto + Math.round(upto * 0.35);
  game.time = scene === 'win' ? game.spec.par - 14 : Math.round(game.spec.par * fraction);
  game.hintsLeft = 2;
  // Park a wisp in view for the deeper shots.
  if (game.wisps.length) {
    const near = path[Math.min(path.length - 1, upto + 6)];
    Object.assign(game.wisps[0], { x: near[0], y: near[1], cx: near[0], cy: near[1], tx: near[0], ty: near[1] });
  }
  if (scene === 'win') {
    game.collected = Math.max(game.collected, Math.ceil(game.shards.length * 0.8));
    finishLevel(game);
  } else {
    say(game, scene === 'deep'
      ? 'Level 3 — The Sunken Court. Wisps patrol these halls.'
      : 'Star shards gathered — follow the teal beacon to the EXIT!', 99);
  }
  game.animTime = 3.7;
}
