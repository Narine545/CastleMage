// «Шепчущий Бор» — survey, terrain relief, planting plan and free-roam movement.
// Pure data/maths (no Babylon imports): the renderer, the collision layer and the
// node tests all read the same layout, so a trunk you see is a trunk you bump into.
// Placed far west of the castle and the other shores: zero colliders, mirrors or audio overlap.
import { createRng } from '../utils/rng.js';

export const FOREST_ORIGIN = Object.freeze({ x: -260, z: -260 });
const OX = FOREST_ORIGIN.x, OZ = FOREST_ORIGIN.z;
const at = (lx, lz, rest = {}) => Object.freeze({ x: OX + lx, z: OZ + lz, ...rest });

// Unit vector TOWARDS the moon. Everything that depends on light — the sky disc, the
// static moon shadow map, the volumetric shafts, the chapel axis — derives from it.
export const FOREST_MOON = Object.freeze((() => {
  // 27.5° above the horizon: from the chapel nave the disc sits inside the rose wheel.
  const el = 0.48, az = [-0.3294, -0.9442];
  return [az[0] * Math.cos(el), Math.sin(el), az[1] * Math.cos(el)];
})());
const MOON_AZ = Math.hypot(FOREST_MOON[0], FOREST_MOON[2]);
/** Chapel local frame: `f` runs from the doorway to the great window (at the moon). */
export const CHAPEL_FRAME = Object.freeze({
  fx: FOREST_MOON[0] / MOON_AZ, fz: FOREST_MOON[2] / MOON_AZ,
  rx: -FOREST_MOON[2] / MOON_AZ, rz: FOREST_MOON[0] / MOON_AZ,
});

export const FOREST = Object.freeze({
  CENTER_X: OX,
  CENTER_Z: OZ,
  CLEARINGS: Object.freeze({
    gate: at(0, 13.5, { r: 8.2, y: 0, name: 'ВРАТА БОРА' }),
    spring: at(-2.5, -25.5, { r: 9.2, y: -0.98, name: 'ЛУННЫЙ РОДНИК' }),
    elder: at(31, -19, { r: 11.0, y: 0.15, name: 'КРУГ ДРЕВНЕЙ СОСНЫ' }),
    chapel: at(-12.6, -53.5, { r: 11.5, y: 0.9, name: 'ЧАСОВНЯ БЕЗ КРОВЛИ' }),
    circle: at(-33, -10, { r: 9.0, y: 2.9, name: 'КОЛЬЦО МОЛЧАНИЯ' }),
  }),
  SPRING_POOL: at(-2.5, -26.4, { rx: 4.9, rz: 3.7, y: -1.24 }),
  RETURN_PORTAL: Object.freeze({ x: OX, z: OZ + 17.5, y: 0.0 }),
  SPAWN: Object.freeze({ x: OX, z: OZ + 14.5, yaw: Math.PI }),
  NECRO_RETURN: Object.freeze({ x: 24.0, z: -49.85, yaw: 0.0 }),
  STELE: at(-2.9, -32.5),
  ALTAR: at(-12.6 + CHAPEL_FRAME.fx * 5.1, -53.5 + CHAPEL_FRAME.fz * 5.1),
  FORD: at(22.5, -39.5),
  /** Playable basin; its rim rises into steep wooded banks instead of a fence. */
  BASIN: at(-1, -20, { r: 54 }),
});

// Trails: [local x, local z, floor y]. Terrain is blended down onto them.
const TRAILS = [
  { hw: 1.35, blend: 4.6, name: 'ТРОПА ШЁПОТА', pts: [[0, 12, 0], [0.5, 7, -0.04], [2.8, 1, -0.36], [2.2, -6, -0.7], [-1.2, -12.5, -0.95], [-2.6, -18.5, -1.0]] },
  { hw: 1.15, blend: 4.0, name: 'ПОДЪЁМ К ЧАСОВНЕ', pts: [[-8.6, -27.5, -0.98], [-10.2, -33, -0.72], [-9.6, -39, 0.05], [-10.0, -45.5, 0.9]] },
  { hw: 1.15, blend: 4.0, name: 'КОРНЕВАЯ ТРОПА', pts: [[3.8, -21.5, -1.0], [10.5, -17.4, -0.72], [17, -17.2, -0.3], [23, -18.6, 0.12]] },
  { hw: 1.05, blend: 3.8, name: 'БРОД ЧЁРНОЙ ВОДЫ', pts: [[30, -28.5, 0.05], [27.6, -34.2, -1.25], [22.5, -39.5, -2.3], [15, -45, -1.0], [5.5, -49, 0.2], [-3.4, -50.2, 0.86]] },
  { hw: 1.05, blend: 3.8, name: 'ТРОПА К МЕНГИРАМ', pts: [[2.2, -4.5, -0.62], [-6, -3.6, -0.2], [-15, -6, 0.7], [-24.5, -8.8, 2.3]] },
  { hw: 1.05, blend: 3.8, name: 'СТАРАЯ МЕЖА', pts: [[-35, -18.4, 2.5], [-33, -28, 1.15], [-27.5, -37, 0.7], [-21, -45, 0.85]] },
];
// Stream thread: [local x, local z, water y, half width].
const STREAM = [
  [1.3, -28.2, -1.25, 0.75], [7.5, -31.6, -1.52, 0.8], [14.5, -35.2, -1.95, 0.9], [22.5, -39.5, -2.22, 1.25],
  [31, -43, -2.85, 1.0], [41, -47.2, -3.5, 1.1], [56, -54, -4.6, 1.3], [80, -65, -6.2, 1.5],
];

function smoothPolyline(points, sub = 5) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t
        + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push([...points[n - 1]]);
  return out;
}
const TRAIL_LINES = TRAILS.map((t) => ({ ...t, line: smoothPolyline(t.pts) }));
const STREAM_LINE = smoothPolyline(STREAM, 6);

/** World-space centre lines for renderer props (lanterns, slabs) and tests. */
export const FOREST_TRAILS = TRAIL_LINES.map((t) => ({
  name: t.name, hw: t.hw, line: t.line.map(([x, z, y]) => [OX + x, OZ + z, y]),
}));
export const FOREST_STREAM = STREAM_LINE.map(([x, z, y, w]) => [OX + x, OZ + z, y, w]);

const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a, b, t) => a + (b - a) * t;

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Deterministic value noise, 0..1. */
export function forestNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return mix(mix(hash2(ix, iz), hash2(ix + 1, iz), fx), mix(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), fx), fz);
}

/** Closest point on a polyline: [distance, interpolated component 2, component 3, sign]. */
function nearLine(line, x, z, cutoff = Infinity) {
  let best = cutoff * cutoff, bi = -1, bt = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    const dx = x - a[0] - ex * t, dz = z - a[1] - ez * t;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) { best = d2; bi = i; bt = t; }
  }
  if (bi < 0) return null;
  const a = line[bi], b = line[bi + 1];
  return [Math.sqrt(best), mix(a[2], b[2], bt), a.length > 3 ? mix(a[3], b[3], bt) : 0, bi + bt];
}

function basinRadius(lx, lz) {
  const dx = lx + 1, dz = lz + 20;
  const d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d;
  // Tighter behind the gate so the portal stands against a wooded cliff.
  return 54 + (forestNoise(ux * 2.1 + 7.3, uz * 2.1 - 3.1) - 0.5) * 11 - 12.5 * Math.max(0, uz) ** 2;
}
/** Signed distance to the basin rim (negative = inside the playable forest). */
function rimDistance(lx, lz) {
  return Math.hypot(lx + 1, lz + 20) - basinRadius(lx, lz);
}

const SITES = Object.values(FOREST.CLEARINGS).map((c) => ({ x: c.x - OX, z: c.z - OZ, r: c.r, y: c.y }));

function sculptHeight(lx, lz) {
  // Old-growth ground: long swells, root-heave hummocks and a general fall towards the water.
  let h = 0.55 + (forestNoise(lx / 23 + 3.7, lz / 23 - 8.2) - 0.5) * 3.4
    + (forestNoise(lx / 8.5 - 5.1, lz / 8.5 + 2.4) - 0.5) * 1.15
    + (forestNoise(lx / 2.9 + 11.3, lz / 2.9) - 0.5) * 0.26;
  h -= 0.7 * Math.exp(-(((lx - 14) ** 2 + (lz + 34) ** 2) / 620));

  // Basin rim: steep wooded banks.
  const rim = rimDistance(lx, lz);
  h += smooth(-5, 12, rim) * (8.4 + 3.5 * forestNoise(lx / 9, lz / 9 + 40)) + smooth(8, 26, rim) * 3;

  // The hollow way: the main trail is a sunken lane between raised, rooty banks.
  const lane = nearLine(TRAIL_LINES[0].line, lx, lz, 11);
  if (lane) {
    const along = smooth(11, 6, lz) * smooth(-17, -11, lz);
    h += Math.exp(-(((lane[0] - 4.9) / 2.5) ** 2)) * 1.55 * along;
  }

  for (const s of SITES) {
    const d = Math.hypot(lx - s.x, lz - s.z);
    if (d > s.r + 9) continue;
    const micro = (forestNoise(lx / 3.1, lz / 3.1 + 17) - 0.5) * 0.14 * smooth(2, 5, d);
    h = mix(s.y + micro, h, smooth(s.r - 1.6, s.r + 7.5, d));
  }

  // Stream gully before the trails, so the ford stays a gentle crossing.
  const st = nearLine(STREAM_LINE, lx, lz, 9);
  if (st) {
    const [d, wy, hw] = st;
    const bed = wy - 0.26 * smooth(hw + 0.5, hw * 0.35, d) + 0.05 * smooth(hw * 0.8, hw + 0.4, d);
    h = mix(bed, h, smooth(hw + 0.15, hw + 5.2, d));
  }
  for (const t of TRAIL_LINES) {
    const n = nearLine(t.line, lx, lz, t.hw + t.blend);
    if (!n) continue;
    const w = 1 - smooth(t.hw * 0.72, t.hw + t.blend, n[0]);
    h = mix(h, n[1] + 0.05 * smooth(0.2, t.hw, n[0]), w);
  }

  // Moonlit spring bowl.
  const sp = FOREST.SPRING_POOL;
  const ex = (lx - (sp.x - OX)) / sp.rx, ez = (lz - (sp.z - OZ)) / sp.rz;
  const wob = 1 + (forestNoise(lx * 0.9 + 3, lz * 0.9 - 6) - 0.5) * 0.24;
  const e = Math.hypot(ex, ez) * wob;
  if (e < 1.5) h = mix(sp.y - 0.9 + 0.86 * smooth(0.25, 1.0, e), h, smooth(0.9, 1.45, e));
  return h;
}

// ---- Baked relief grid: one source for the mesh, the feet and every rooted prop ----
export const FOREST_GRID = Object.freeze({ X0: -86, Z0: -106, STEP: 0.82, N: 205 });
let reliefGrid = null;
export function getForestRelief() {
  if (reliefGrid) return reliefGrid;
  const { X0, Z0, STEP, N } = FOREST_GRID;
  reliefGrid = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) reliefGrid[j * N + i] = sculptHeight(X0 + i * STEP, Z0 + j * STEP);
  return reliefGrid;
}

function terrainHeight(x, z) {
  const { X0, Z0, STEP, N } = FOREST_GRID;
  const g = getForestRelief();
  const u = Math.min(N - 1.001, Math.max(0, (x - OX - X0) / STEP));
  const v = Math.min(N - 1.001, Math.max(0, (z - OZ - Z0) / STEP));
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const k = j * N + i;
  // Same diagonal split as the render mesh: feet and grass never float above a facet.
  return fu >= fv
    ? g[k] + (g[k + 1] - g[k]) * fu + (g[k + N + 1] - g[k + 1]) * fv
    : g[k] + (g[k + N] - g[k]) * fv + (g[k + N + 1] - g[k + N]) * fu;
}

export function isPointInForest(x, z) {
  return Math.hypot(x - OX, z - OZ) < 160;
}

/** Bare soil height (planting). */
export function getForestSoilHeight(x, z) { return terrainHeight(x, z); }

/** Walking height: soil + portal dais steps + ford stones above the black water. */
export function getForestFloorHeight(x, z) {
  let h = terrainHeight(x, z);
  const rp = FOREST.RETURN_PORTAL;
  if (Math.abs(x - rp.x) < 2.2 && Math.abs(z - rp.z) < 1.6) {
    const dz = rp.z - z;
    h = Math.max(h, 0.36 * smooth(1.25, 0.5, dz) * smooth(-1.4, -0.7, dz) * smooth(2.2, 1.95, Math.abs(x - rp.x)));
  }
  const dFord = Math.hypot(x - FOREST.FORD.x, z - FOREST.FORD.z);
  if (dFord < 2.6) h = Math.max(h, mix(-2.16, h, smooth(1.7, 2.6, dFord)));
  return h;
}

/** Trail mask 0..1 and signed clearance to the nearest trail edge (metres). */
export function forestTrailInfo(x, z) {
  let clearance = Infinity;
  for (const t of TRAIL_LINES) {
    const n = nearLine(t.line, x - OX, z - OZ, 14);
    if (n) clearance = Math.min(clearance, n[0] - t.hw);
  }
  return clearance;
}
export function forestStreamInfo(x, z) {
  const n = nearLine(STREAM_LINE, x - OX, z - OZ, 12);
  return n ? { d: n[0], y: n[1], hw: n[2] } : null;
}
export function forestRimDistance(x, z) { return rimDistance(x - OX, z - OZ); }
export function forestPoolDistance(x, z) {
  const sp = FOREST.SPRING_POOL;
  return Math.hypot((x - sp.x) / sp.rx, (z - sp.z) / sp.rz);
}

// ---- Authored landmarks shared by the renderer and the collision layer ----
export const ELDER = Object.freeze({
  x: FOREST.CLEARINGS.elder.x, z: FOREST.CLEARINGS.elder.z,
  trunkR: 2.35,
  /** The hollow opens towards the spring trail. */
  hollowYaw: Math.PI,
  roots: Object.freeze([
    [0.95, 7.6, 0.56], [1.55, 6.2, 0.5], [2.2, 7.2, 0.52], [-2.28, 7.4, 0.55], [-1.62, 6.4, 0.46],
    [-0.98, 8.0, 0.58], [-0.36, 6.6, 0.5], [0.3, 7.0, 0.52],
  ].map(([a, len, r]) => Object.freeze({ a, len, r }))),
});

export const MENHIRS = Object.freeze((() => {
  const c = FOREST.CLEARINGS.circle, out = [];
  // Open towards the approach trail (east) and the exit (south); one stone has fallen.
  const list = [
    [0.62, 3.4, 0.66], [1.18, 2.7, 0.58], [1.86, 4.3, 0.74], [2.46, 3.0, 0.62], [3.05, 3.8, 0.7],
    [3.66, 2.5, 0.6], [4.26, 3.5, 0.68], [5.18, 2.2, 0.62], [5.72, 3.1, 0.6],
  ];
  for (const [a, h, r] of list) out.push(Object.freeze({ x: c.x + Math.cos(a) * 6.6, z: c.z + Math.sin(a) * 6.6, h, r, a }));
  return out;
})());

/** Lantern posts: authored beside the trails; `lit: false` ones have burned out. */
export const FOREST_LANTERNS = Object.freeze([
  at(-3.4, 9.3, { lit: true, yaw: 0.6 }),
  at(4.9, 0.2, { lit: true, yaw: 2.6 }),
  at(-2.9, -11.2, { lit: false, yaw: -0.4 }),
  at(0.7, -17.6, { lit: true, yaw: 2.9 }),
  at(12.2, -15.4, { lit: true, yaw: -1.4 }),
  at(25.4, -35.6, { lit: true, yaw: 2.2 }),
  at(-8.0, -39.6, { lit: true, yaw: 3.0 }),
  at(-14.4, -4.0, { lit: false, yaw: 1.4 }),
  at(-26.0, -11.4, { lit: true, yaw: 0.2 }),
  at(-29.2, -38.6, { lit: true, yaw: 0.9 }),
  at(9.2, -49.2, { lit: false, yaw: 1.9 }),
]);

/** Fallen giants. The `lift` one was caught by a standing titan and spans the hollow way overhead. */
export const FALLEN_LOGS = Object.freeze([
  { a: at(-6.6, 3.9), b: at(8.5, 0.9), r: 0.62, lift: true },
  { a: at(-13.4, -17.2), b: at(-19.8, -25.4), r: 0.7, lift: false },
  { a: at(13.8, -24.6), b: at(20.6, -29.2), r: 0.62, lift: false },
  { a: at(-27.2, 5.6), b: at(-18.4, 10.8), r: 0.66, lift: false },
  { a: at(33.6, -46.2), b: at(41.8, -39.4), r: 0.6, lift: false },
  { a: at(16.4, 5.4), b: at(23.0, -0.8), r: 0.64, lift: false },
].map(Object.freeze));

export const PILGRIM_GRAVES = Object.freeze([
  [-19.6, -47.8, 0.3, 0], [-21.4, -50.2, 0.2, 1], [-23.4, -47.0, 0.5, 2], [-22.8, -53.4, 0.1, 0],
  [-20.8, -55.8, -0.2, 1], [-24.8, -56.6, 0.4, 0], [-2.2, -55.4, -0.5, 2], [-0.6, -58.4, -0.3, 0],
].map(([x, z, yaw, kind]) => at(x, z, { yaw, kind })));

/** Chapel plan in its local frame (u = right, v = towards the great window). */
export const CHAPEL = Object.freeze({
  halfW: 4.0, v0: -6.4, v1: 7.2, wall: 0.78,
  door: Object.freeze({ half: 1.12, spring: 2.0, apex: 3.7 }),
  /** Walls: [u0, v0, u1, v1]; the doorway and the south breach stay open. */
  walls: Object.freeze([
    [-4.0, -6.4, -1.12, -6.4], [1.12, -6.4, 4.0, -6.4],
    [-4.0, -6.4, -4.0, 7.2], [4.0, -6.4, 4.0, -1.4], [4.0, 1.5, 4.0, 7.2],
    [-4.0, 7.2, 4.0, 7.2],
  ].map(Object.freeze)),
});
export function chapelToWorld(u, v) {
  const c = FOREST.CLEARINGS.chapel, f = CHAPEL_FRAME;
  return [c.x + f.rx * u + f.fx * v, c.z + f.rz * u + f.fz * v];
}

// ---- Planting plan ----
/** Model-space collision radii at breast height for unit scale. */
export const TREE_KINDS = Object.freeze({
  titan: Object.freeze({ r: 0.74, variants: 4 }),
  thin: Object.freeze({ r: 0.2, variants: 2 }),
  snag: Object.freeze({ r: 0.6, variants: 2 }),
  sapling: Object.freeze({ r: 0.0, variants: 2 }),
});

function insideReserved(lx, lz, pad) {
  for (const s of SITES) if (Math.hypot(lx - s.x, lz - s.z) < s.r + pad) return true;
  return false;
}

/** Full height of a planted tree in metres (shared by the renderer and the light lanes). */
export function forestTreeHeight(t) {
  if (t.kind === 'titan') return (22 + t.rnd * 8) * (0.82 + t.scale * 0.2);
  if (t.kind === 'thin') return 11 + t.rnd * 7;
  return t.kind === 'snag' ? 3.6 + t.rnd * 5.5 : 1.5 + t.scale * 2.1;
}
/** Windows in the canopy: moonlight must physically reach the places that matter. */
const MOON_LANES = [
  [-12.6, -53.5, 3.3, 1.5, 62], [-2.5, -25.5, 3.0, -0.6, 70], [-33, -10, 3.0, 3.2, 60], [30, -18, 2.2, 0.6, 46],
  [1.2, 5.0, 0.9, 0.2, 40], [1.6, -8.5, 1.1, -0.6, 34], [22.5, -39.5, 1.8, -1.6, 60], [-10, -37, 0.9, 0.4, 26],
];
const MOON_TAN = FOREST_MOON[1] / MOON_AZ;
/** True when a tree of height `h` rooted at local (lx, lz, y) would shut one of the light lanes. */
export function shadesMoonLane(lx, lz, y, h, crown) {
  const f = CHAPEL_FRAME;
  for (const [x, z, half, ly, reach] of MOON_LANES) {
    const dx = lx - x, dz = lz - z, along = dx * f.fx + dz * f.fz;
    if (along < 0.5 || along > reach) continue;
    if (Math.abs(dx * f.rx + dz * f.rz) < half + crown && y + h > ly + along * MOON_TAN) return true;
  }
  return false;
}

let plan = null;
/** Deterministic list of every tree and boulder: { kind, variant, x, y, z, scale, yaw, lean, r, rnd }. */
export function getForestPlan() {
  if (plan) return plan;
  const rng = createRng(90721);
  const trees = [], rocks = [];
  const cell = new Map();
  const key = (i, j) => i * 4096 + j;
  const put = (t) => {
    const k = key(Math.floor((t.x - OX + 128) / 4), Math.floor((t.z - OZ + 128) / 4));
    if (!cell.has(k)) cell.set(k, []);
    cell.get(k).push(t);
  };
  const crowded = (x, z, min) => {
    const ci = Math.floor((x - OX + 128) / 4), cj = Math.floor((z - OZ + 128) / 4), n = Math.ceil(min / 4);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      for (const t of cell.get(key(i, j)) || []) {
        if (Math.hypot(t.x - x, t.z - z) < min * (t.space ?? 1)) return true;
      }
    }
    return false;
  };
  const nearLog = (x, z, pad) => FALLEN_LOGS.some(({ a, b, r }) => {
    const ex = b.x - a.x, ez = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez)));
    return Math.hypot(x - a.x - ex * t, z - a.z - ez * t) < r + pad;
  });
  const slope = (x, z) => Math.hypot(terrainHeight(x + 0.7, z) - terrainHeight(x - 0.7, z), terrainHeight(x, z + 0.7) - terrainHeight(x, z - 0.7)) / 1.4;

  const plant = (kind, tries, count, { gap, rimMin = -Infinity, rimMax = 24, scale, trail, site, density = null }) => {
    let made = 0;
    const def = TREE_KINDS[kind];
    for (let n = 0; n < tries && made < count; n++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 80;
      const lx = -1 + Math.cos(a) * d, lz = -20 + Math.sin(a) * d;
      const x = OX + lx, z = OZ + lz;
      const s = rng.range(...scale), rnd = rng(), yaw = rng() * Math.PI * 2;
      const rim = rimDistance(lx, lz);
      if (rim > rimMax || rim < rimMin) continue;
      if (density && rng() > density(lx, lz)) continue;
      const r = def.r * s;
      if (forestTrailInfo(x, z) < trail + r) continue;
      if (insideReserved(lx, lz, site + r)) continue;
      const st = nearLine(STREAM_LINE, lx, lz, 6);
      if (st && st[0] < st[2] + 0.7 + r) continue;
      if (nearLog(x, z, 0.5 + r) || crowded(x, z, gap)) continue;
      const lean = kind === 'sapling' ? 0.05 : 0.055 + 0.05 * rng();
      const la = rng() * Math.PI * 2;
      const t = {
        kind, variant: made % def.variants, x, z, y: terrainHeight(x, z) - 0.12 - Math.min(0.5, slope(x, z) * r * 0.9),
        scale: s, yaw, leanX: Math.cos(la) * lean * rng(), leanZ: Math.sin(la) * lean * rng(), r, rnd,
        space: kind === 'titan' ? 1 : 0.7,
      };
      if (shadesMoonLane(lx, lz, t.y, forestTreeHeight(t), kind === 'titan' ? 2.6 : 0.9)) continue;
      trees.push(t); put(t); made++;
    }
  };
  // Portal, moon-lane and landmark framing titans first: composition before noise.
  const hero = [
    [-6.6, 6.6, 1.28], [6.4, 7.6, 1.18], [-4.4, -7.4, 1.1], [7.6, -8.6, 1.34], [-8.2, -13.6, 1.22], [4.6, -14.6, 1.02],
    [-14.2, -30.4, 1.2], [1.8, -41.2, 1.12], [-16.4, -38.2, 1.3], [9.6, -26.4, 1.24], [15.6, -21.8, 1.06], [18.2, -11.0, 1.3],
    [-9.4, 15.6, 1.14], [9.8, 14.2, 1.26], [9.5, 0.5, 1.2],
  ];
  for (const [lx, lz, s] of hero) {
    const x = OX + lx, z = OZ + lz, r = TREE_KINDS.titan.r * s;
    const t = { kind: 'titan', variant: trees.length % 4, x, z, y: terrainHeight(x, z) - 0.2, scale: s, yaw: rng() * 6.28, leanX: 0, leanZ: 0, r, rnd: rng(), space: 1 };
    trees.push(t); put(t);
  }
  const grove = (lx, lz) => 0.35 + 0.65 * smooth(0.34, 0.6, forestNoise(lx / 13 + 21, lz / 13 + 5));
  plant('titan', 5200, 178, { gap: 5.4, rimMax: -0.5, scale: [0.78, 1.42], trail: 0.75, site: 0.6, density: grove });
  plant('titan', 3600, 118, { gap: 4.6, rimMin: -0.5, scale: [0.8, 1.3], trail: 2, site: 2 });
  plant('snag', 900, 26, { gap: 4.0, rimMax: 2, scale: [0.7, 1.25], trail: 0.8, site: 0.6 });
  plant('thin', 6400, 230, { gap: 2.3, rimMax: 20, scale: [0.8, 1.35], trail: 0.5, site: 0.4 });
  plant('sapling', 5200, 200, { gap: 1.7, rimMax: 10, scale: [0.55, 1.5], trail: 0.75, site: 0.2, density: (lx, lz) => smooth(0.42, 0.66, forestNoise(lx / 7 - 9, lz / 7 + 31)) });

  // Mossy boulders: rim crags, stream banks and scattered erratics.
  for (let n = 0; n < 2400 && rocks.length < 150; n++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 66;
    const lx = -1 + Math.cos(a) * d, lz = -20 + Math.sin(a) * d;
    const x = OX + lx, z = OZ + lz, rim = rimDistance(lx, lz);
    const st = nearLine(STREAM_LINE, lx, lz, 5);
    const want = st ? 0.9 : rim > -4 ? 0.7 : 0.16;
    const scale = (rim > -4 ? 0.8 : 0.34) + rng() ** 2 * (rim > -4 ? 1.9 : 1.05);
    if (rng() > want || rim > 9) continue;
    if (forestTrailInfo(x, z) < 0.45 + scale || insideReserved(lx, lz, 0.4 + scale * 0.5)) continue;
    if (st && st[0] < st[2] * 0.5) continue;
    if (nearLog(x, z, scale) || crowded(x, z, 0.8 + scale)) continue;
    const rock = { x, z, y: terrainHeight(x, z), scale, yaw: rng() * 6.28, variant: rocks.length % 3, r: scale * 0.82, rnd: rng(), space: 1 };
    rocks.push(rock); put(rock);
  }
  plan = { trees, rocks };
  return plan;
}

// ---- Undergrowth placement ----
let footHash = null;
/** Metres between (x, z) and the nearest flared trunk foot; negative inside the wood of a tree. */
export function forestTrunkClearance(x, z) {
  if (!footHash) {
    footHash = new Map();
    const feet = getForestPlan().trees.map((t) => [t.x, t.z, t.kind === 'titan' ? t.r * 1.75 : t.kind === 'snag' ? t.r * 1.6 : t.kind === 'thin' ? t.r * 1.5 : 0.08]);
    feet.push([ELDER.x, ELDER.z, ELDER.trunkR * 1.45]);
    for (const f of feet) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = `${Math.floor(f[0] / 6) + i}_${Math.floor(f[1] / 6) + j}`;
      if (!footHash.has(k)) footHash.set(k, []);
      footHash.get(k).push(f);
    }
  }
  let d = 6;
  for (const f of footHash.get(`${Math.floor(x / 6)}_${Math.floor(z / 6)}`) || []) d = Math.min(d, Math.hypot(x - f[0], z - f[1]) - f[2]);
  return d;
}

let brambles = null;
/** Bramble thickets: { x, z, h, w, yaw, rnd }. Each keeps its whole width clear of trunks, logs and stones. */
export function getForestBrambles() {
  if (brambles) return brambles;
  brambles = [];
  const rng = createRng(60607), { rocks } = getForestPlan(), C = FOREST.CLEARINGS;
  for (let i = 0; i < 24000 && brambles.length < 190; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 58, x = OX - 1 + Math.cos(a) * d, z = OZ - 20 + Math.sin(a) * d;
    const h = 1.1 + rng() * 1.4, w = h * 1.35, keep = w * 0.5, yaw = rng() * Math.PI, rnd = rng(), pick = rng();
    if (forestRimDistance(x, z) > 4 || forestTrailInfo(x, z) < keep + 0.15) continue;
    if (pick > 0.12 + 0.8 * smooth(0.5, 0.7, forestNoise(x / 8 - 40, z / 8 + 8))) continue;
    if (forestTrunkClearance(x, z) < keep) continue;
    if (Object.values(C).some((c) => Math.hypot(x - c.x, z - c.z) < c.r - 0.4 + keep)) continue;
    if (forestPoolDistance(x, z) < 1.12) continue;
    const st = forestStreamInfo(x, z); if (st && st.d < st.hw + keep * 0.6) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < r.r + keep * 0.6)) continue;
    if (FALLEN_LOGS.some(({ a: p, b: q, r }) => { const ex = q.x - p.x, ez = q.z - p.z, t = Math.min(1, Math.max(0, ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - p.x - ex * t, z - p.z - ez * t) < r + keep; })) continue;
    if (FOREST_LANTERNS.some((l) => Math.hypot(l.x - x, l.z - z) < 0.4 + keep)) continue;
    if (brambles.some((b) => Math.hypot(b.x - x, b.z - z) < (b.w + w) * 0.26)) continue;
    brambles.push({ x, z, h, w, yaw, rnd });
  }
  return brambles;
}

// ---- Collision layer ----
let hash = null;
const HC = 4;
function buildColliders() {
  const circles = [], capsules = [];
  const { trees, rocks } = getForestPlan();
  for (const t of trees) if (t.r > 0.05) circles.push([t.x, t.z, t.r]);
  for (const r of rocks) if (r.scale > 0.55) circles.push([r.x, r.z, r.r]);
  for (const m of MENHIRS) circles.push([m.x, m.z, m.r * 0.9]);
  for (const l of FOREST_LANTERNS) circles.push([l.x, l.z, 0.1]);
  for (const g of PILGRIM_GRAVES) circles.push([g.x, g.z, 0.34]);
  const c = FOREST.CLEARINGS.circle;
  circles.push([c.x, c.z, 0.95], [FOREST.STELE.x, FOREST.STELE.z, 0.72], [ELDER.x, ELDER.z, ELDER.trunkR]);
  circles.push([FOREST.ALTAR.x, FOREST.ALTAR.z, 0.85]);
  for (const s of [-1, 1]) {
    capsules.push([OX + s * 1.56, OZ + 17.0, OX + s * 1.56, OZ + 18.0, 0.3]);
  }
  for (const r of ELDER.roots) {
    // Only the thick shoulder of a root blocks; its tail is stepped over.
    capsules.push([ELDER.x + Math.cos(r.a) * 2.0, ELDER.z + Math.sin(r.a) * 2.0, ELDER.x + Math.cos(r.a) * r.len * 0.56, ELDER.z + Math.sin(r.a) * r.len * 0.56, r.r * 0.72]);
  }
  for (const l of FALLEN_LOGS) {
    // The caught windfall only blocks at its grounded root end.
    const k = l.lift ? 0.2 : 1;
    capsules.push([l.a.x, l.a.z, l.a.x + (l.b.x - l.a.x) * k, l.a.z + (l.b.z - l.a.z) * k, l.r]);
  }
  for (const [u0, v0, u1, v1] of CHAPEL.walls) capsules.push([...chapelToWorld(u0, v0), ...chapelToWorld(u1, v1), CHAPEL.wall * 0.5]);
  hash = new Map();
  const add = (x0, x1, z0, z1, ref) => {
    for (let i = Math.floor(x0 / HC); i <= Math.floor(x1 / HC); i++) for (let j = Math.floor(z0 / HC); j <= Math.floor(z1 / HC); j++) {
      const k = i * 65536 + j;
      if (!hash.has(k)) hash.set(k, []);
      hash.get(k).push(ref);
    }
  };
  const pad = 0.6;
  for (const c2 of circles) add(c2[0] - c2[2] - pad, c2[0] + c2[2] + pad, c2[1] - c2[2] - pad, c2[1] + c2[2] + pad, c2);
  for (const q of capsules) {
    add(Math.min(q[0], q[2]) - q[4] - pad, Math.max(q[0], q[2]) + q[4] + pad, Math.min(q[1], q[3]) - q[4] - pad, Math.max(q[1], q[3]) + q[4] + pad, q);
  }
}

export const FOREST_PLAYER_R = 0.36;

export function resolveForestMove(x, z, prev = null) {
  if (!hash) buildColliders();
  if (!Number.isFinite(x) || !Number.isFinite(z)) return prev ? [prev.posX, prev.posZ] : [FOREST.SPAWN.x, FOREST.SPAWN.z];
  const R = FOREST_PLAYER_R;
  let rx = x, rz = z;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    // Wooded rim: slide along the foot of the bank.
    const rim = rimDistance(rx - OX, rz - OZ) + 1.6;
    if (rim > 0) {
      const dx = rx - FOREST.BASIN.x, dz = rz - FOREST.BASIN.z, d = Math.hypot(dx, dz) || 1;
      rx -= (dx / d) * rim; rz -= (dz / d) * rim; moved = true;
    }
    // Deep water of the spring.
    const sp = FOREST.SPRING_POOL;
    const ax = sp.rx * 0.9 + R * 0.5, az = sp.rz * 0.9 + R * 0.5;
    const ex = (rx - sp.x) / ax, ez = (rz - sp.z) / az, ed = Math.hypot(ex, ez);
    if (ed < 1) {
      const q = ed > 1e-4 ? 1 / ed : 0;
      rx = q ? sp.x + ex * q * ax : sp.x; rz = q ? sp.z + ez * q * az : sp.z + az; moved = true;
    }
    for (const c of hash.get(Math.floor(rx / HC) * 65536 + Math.floor(rz / HC)) || []) {
      let qx = c[0], qz = c[1], min = R + (c.length === 3 ? c[2] : c[4]);
      if (c.length === 5) {
        const sx = c[2] - c[0], sz = c[3] - c[1];
        const t = Math.min(1, Math.max(0, ((rx - c[0]) * sx + (rz - c[1]) * sz) / (sx * sx + sz * sz || 1)));
        qx += sx * t; qz += sz * t;
      }
      const dx = rx - qx, dz = rz - qz, d = Math.hypot(dx, dz);
      if (d < min - 1e-6) {
        const nx = d > 1e-5 ? dx / d : 0, nz = d > 1e-5 ? dz / d : 1;
        rx = qx + nx * min; rz = qz + nz * min; moved = true;
      }
    }
    if (!moved) return [rx, rz];
  }
  // Wedged between two trunks: refuse the step instead of tunnelling through.
  if (prev) {
    for (const c of hash.get(Math.floor(rx / HC) * 65536 + Math.floor(rz / HC)) || []) {
      if (c.length === 3 && Math.hypot(rx - c[0], rz - c[1]) < R + c[2] - 0.03) return [prev.posX, prev.posZ];
    }
  }
  return [rx, rz];
}

export function getForestZoneName(x, z) {
  for (const c of Object.values(FOREST.CLEARINGS)) {
    if (Math.hypot(x - c.x, z - c.z) < c.r + 1.2) return `ШЕПЧУЩИЙ БОР · ${c.name}`;
  }
  let best = null, bestD = 3.2;
  for (const t of TRAIL_LINES) {
    const n = nearLine(t.line, x - OX, z - OZ, bestD);
    if (n) { bestD = n[0]; best = t.name; }
  }
  return `ШЕПЧУЩИЙ БОР · ${best ?? 'ДРЕВНЯЯ ЧАЩА'}`;
}

/** Footstep surface: dressed stone in the chapel and on the portal dais, needles elsewhere. */
export function getForestSurface(x, z) {
  const dx = x - FOREST.CLEARINGS.chapel.x, dz = z - FOREST.CLEARINGS.chapel.z;
  const u = dx * CHAPEL_FRAME.rx + dz * CHAPEL_FRAME.rz, v = dx * CHAPEL_FRAME.fx + dz * CHAPEL_FRAME.fz;
  if (Math.abs(u) < CHAPEL.halfW && v > CHAPEL.v0 && v < CHAPEL.v1) return 'flagstone';
  const rp = FOREST.RETURN_PORTAL;
  if (Math.abs(x - rp.x) < 2.1 && Math.abs(z - rp.z) < 1.2) return 'flagstone';
  return forestStreamInfo(x, z)?.d < 1.4 ? 'damp' : 'litter';
}

/** 0..1 closeness to running water / to the chapel bell for the ambience layer. */
export function forestAmbience(x, z) {
  const st = forestStreamInfo(x, z);
  const pool = Math.max(0, 1 - Math.max(0, forestPoolDistance(x, z) - 1) / 2.4);
  const stream = st ? Math.max(0, 1 - Math.max(0, st.d - st.hw) / 9) : 0;
  return { water: Math.max(pool * 0.75, stream), chapel: Math.max(0, 1 - Math.hypot(x - FOREST.CLEARINGS.chapel.x, z - FOREST.CLEARINGS.chapel.z) / 40) };
}

export const forestMovementLayer = Object.freeze({
  riding: false,
  move: (x, z, state) => resolveForestMove(x, z, state),
  floor: (x, z) => getForestFloorHeight(x, z),
  softenSteps: () => true,
});
