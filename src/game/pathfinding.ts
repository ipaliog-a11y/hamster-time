import { GRID_SIZE } from './catalog';
import { WorldAabb } from './hitboxes';

export interface PathPoint {
  x: number;
  z: number;
}

export interface PathResult {
  /** Waypoints (excluding the start) leading toward the goal. Empty when already there. */
  points: PathPoint[];
  /** False when every route to the goal is walled off by solid props. */
  reachable: boolean;
  /** The solid prop that most directly blocks the straight line to the goal (for climbing). */
  blocker: WorldAabb | null;
}

export interface PathOptions {
  radius: number;
  ignoreInstanceId?: string | null;
  /** Hamster stays within +/- this half extent. */
  limit?: number;
  cell?: number;
}

const SQRT2 = Math.SQRT2;

function buildBlocked(
  n: number,
  cell: number,
  origin: number,
  radius: number,
  aabbs: readonly WorldAabb[],
  ignoreId: string | null | undefined,
  limit: number
): Uint8Array {
  const blocked = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = origin + (i + 0.5) * cell;
      const z = origin + (j + 0.5) * cell;
      let b = Math.abs(x) > limit || Math.abs(z) > limit;
      if (!b) {
        for (const box of aabbs) {
          if (!box.solid) continue;
          if (ignoreId && box.instanceId === ignoreId) continue;
          if (
            x > box.minX - radius &&
            x < box.maxX + radius &&
            z > box.minZ - radius &&
            z < box.maxZ + radius
          ) {
            b = true;
            break;
          }
        }
      }
      blocked[j * n + i] = b ? 1 : 0;
    }
  }
  return blocked;
}

/** Returns the solid box (if any) intersected first by the segment a→b, inflated by radius. */
export function firstBlockerOnSegment(
  a: PathPoint,
  b: PathPoint,
  radius: number,
  aabbs: readonly WorldAabb[],
  ignoreId?: string | null
): WorldAabb | null {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / 0.08));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    for (const box of aabbs) {
      if (!box.solid) continue;
      if (ignoreId && box.instanceId === ignoreId) continue;
      if (
        x > box.minX - radius &&
        x < box.maxX + radius &&
        z > box.minZ - radius &&
        z < box.maxZ + radius
      ) {
        return box;
      }
    }
  }
  return null;
}

/**
 * Finds a collision-free route around solid props using A* on a coarse floor grid.
 * If the goal lies inside a prop, the route leads to the nearest free cell beside it.
 * `reachable` is false when that free cell is sealed off from the start.
 */
export function findPath(
  start: PathPoint,
  goal: PathPoint,
  aabbs: readonly WorldAabb[],
  opts: PathOptions
): PathResult {
  const cell = opts.cell ?? 0.2;
  const half = GRID_SIZE / 2;
  const limit = opts.limit ?? half - 0.48;
  const n = Math.ceil(GRID_SIZE / cell);
  const origin = -half;
  const blocked = buildBlocked(n, cell, origin, opts.radius, aabbs, opts.ignoreInstanceId, limit);

  const toCell = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v - origin) / cell)));
  const cx = (i: number) => origin + (i + 0.5) * cell;

  const si = toCell(start.x);
  const sj = toCell(start.z);
  // The start may sit inside an inflated zone (hugging a prop); always let it leave.
  blocked[sj * n + si] = 0;

  // Nearest free cell to the goal.
  let gi = toCell(goal.x);
  let gj = toCell(goal.z);
  if (blocked[gj * n + gi]) {
    let best = Infinity;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        if (blocked[j * n + i]) continue;
        const d = (cx(i) - goal.x) ** 2 + (cx(j) - goal.z) ** 2;
        if (d < best) {
          best = d;
          gi = i;
          gj = j;
        }
      }
    }
  }

  const straightBlocker = firstBlockerOnSegment(
    start,
    goal,
    opts.radius,
    aabbs,
    opts.ignoreInstanceId
  );

  if (si === gi && sj === gj) {
    return { points: [], reachable: true, blocker: null };
  }

  // A*
  const total = n * n;
  const g = new Float32Array(total).fill(Infinity);
  const parent = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const heap: Array<[number, number]> = [];
  const push = (f: number, id: number) => {
    heap.push([f, id]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top[1];
  };
  const h = (i: number, j: number) => {
    const dx = Math.abs(i - gi);
    const dz = Math.abs(j - gj);
    return (dx + dz + (SQRT2 - 2) * Math.min(dx, dz)) * cell;
  };

  const startId = sj * n + si;
  const goalId = gj * n + gi;
  g[startId] = 0;
  push(h(si, sj), startId);
  let found = false;
  while (heap.length > 0) {
    const id = pop();
    if (closed[id]) continue;
    closed[id] = 1;
    if (id === goalId) {
      found = true;
      break;
    }
    const ci = id % n;
    const cj = (id - ci) / n;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di;
        const nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nid = nj * n + ni;
        if (blocked[nid] || closed[nid]) continue;
        // No corner cutting
        if (di && dj && (blocked[cj * n + ni] || blocked[nj * n + ci])) continue;
        const ng = g[id] + (di && dj ? SQRT2 : 1) * cell;
        if (ng < g[nid]) {
          g[nid] = ng;
          parent[nid] = id;
          push(ng + h(ni, nj), nid);
        }
      }
    }
  }

  if (!found) {
    return { points: [], reachable: false, blocker: straightBlocker };
  }

  const cells: PathPoint[] = [];
  for (let id = goalId; id !== startId && id >= 0; id = parent[id]) {
    const i = id % n;
    cells.push({ x: cx(i), z: cx((id - i) / n) });
  }
  cells.reverse();

  // Replace the final cell with the exact goal when it's free
  if (!blocked[toCell(goal.z) * n + toCell(goal.x)] && cells.length > 0) {
    cells[cells.length - 1] = { x: goal.x, z: goal.z };
  }

  // String-pull: drop waypoints that have a clear straight line from the previous kept point.
  const clear = (a: PathPoint, b: PathPoint) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / (cell * 0.5)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const i = toCell(a.x + (b.x - a.x) * t);
      const j = toCell(a.z + (b.z - a.z) * t);
      if (blocked[j * n + i]) return false;
    }
    return true;
  };
  const out: PathPoint[] = [];
  let anchor: PathPoint = start;
  let idx = 0;
  while (idx < cells.length) {
    let far = idx;
    for (let k = cells.length - 1; k > idx; k--) {
      if (clear(anchor, cells[k])) {
        far = k;
        break;
      }
    }
    out.push(cells[far]);
    anchor = cells[far];
    idx = far + 1;
  }

  return { points: out, reachable: true, blocker: null };
}
