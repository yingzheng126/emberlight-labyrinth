// Maze generation and pathfinding.
// Recursive-backtracker carving, then a few walls are braided open so the
// labyrinth has loops to escape wisps through instead of only dead ends.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Cell walls as bit flags: N=1 E=2 S=4 W=8 (wall present).
export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4 },
  { dx: 1, dy: 0, bit: 2, opp: 8 },
  { dx: 0, dy: 1, bit: 4, opp: 1 },
  { dx: -1, dy: 0, bit: 8, opp: 2 },
];

export function generateMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock through ~7% of remaining interior walls for loops.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const d of [DIRS[1], DIRS[2]]) {
        const nx = x + d.dx, ny = y + d.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((walls[y * cols + x] & d.bit) && rng() < 0.07) {
          walls[y * cols + x] &= ~d.bit;
          walls[ny * cols + nx] &= ~d.opp;
        }
      }
    }
  }
  return walls;
}

export function openNeighbours(walls, cols, rows, x, y, blocked) {
  const out = [];
  for (const d of DIRS) {
    if (walls[y * cols + x] & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (blocked && blocked.has(ny * cols + nx)) continue;
    out.push([nx, ny]);
  }
  return out;
}

// Breadth-first distances from (sx, sy); -1 where unreachable.
export function bfsDistances(walls, cols, rows, sx, sy, blocked) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(walls, cols, rows, x, y, blocked)) {
      if (dist[ny * cols + nx] === -1) {
        dist[ny * cols + nx] = dist[y * cols + x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest cell path from a to b (inclusive), or null.
export function findPath(walls, cols, rows, ax, ay, bx, by, blocked) {
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [[ax, ay]];
  prev[ay * cols + ax] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === bx && y === by) break;
    for (const [nx, ny] of openNeighbours(walls, cols, rows, x, y, blocked)) {
      if (prev[ny * cols + nx] === -2) {
        prev[ny * cols + nx] = y * cols + x;
        queue.push([nx, ny]);
      }
    }
  }
  if (prev[by * cols + bx] === -2) return null;
  const path = [];
  let cur = by * cols + bx;
  while (cur !== -1) {
    path.push([cur % cols, Math.floor(cur / cols)]);
    cur = prev[cur];
  }
  return path.reverse();
}

// The farthest reachable cell from a start — used for the exit portal so
// every run is a real journey across the labyrinth.
export function farthestCell(dist, cols) {
  let best = 0;
  for (let i = 1; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return [best % cols, Math.floor(best / cols), dist[best]];
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
