// Survey of «Алый Предел»: the crimson meadow, the bridge over the abyss and the ruined court
// where the sun has been setting for three hundred years. Pure data and maths, no renderer.
//
// Local space: x to the east (towards the sun), z to the north. The pilgrim walks from the
// portal in the north (+z) to the belvedere in the south (-z).
import { createRng } from '../utils/rng.js';

export const DUSK_ORIGIN = Object.freeze({ x: -260, z: 300 });
const OX = DUSK_ORIGIN.x, OZ = DUSK_ORIGIN.z;

const unit = (v) => { const l = Math.hypot(...v); return Object.freeze(v.map((c) => c / l)); };
/** Towards the sun and towards the moon behind the far castle. */
export const DUSK_SUN = unit([0.832, 0.300, -0.485]);
export const DUSK_MOON = unit([-0.158, 0.385, -0.910]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

export const DUSK = Object.freeze({
  RETURN_PORTAL: Object.freeze({ x: OX, z: OZ + 31.0, y: 0.15 }),
  SPAWN: Object.freeze({ x: OX, z: OZ + 27.6, yaw: Math.PI }),
  NECRO_RETURN: Object.freeze({ x: 24.0, z: -49.85, yaw: 0.0 }),
  /** Where the Свечница leaves those whose fire she has taken: at the feet of the knight. */
  MERCY: Object.freeze({ x: OX - 2.2, z: OZ - 14.6, yaw: Math.PI * 1.32 }),
  KNIGHT: Object.freeze({ x: OX - 6.4, z: OZ - 16.4, yaw: 0.62 }),
  BRIDGE: Object.freeze({ z0: -34, z1: -70, half: 2.0, deck: 2.55 }),
  WARD_Y: 1.5,
  STAIR: Object.freeze({ z0: -84, z1: -98, half: 2.15, steps: 35 }),
  TERRACE: Object.freeze({ y: 7.5, x: 18.5, z0: -98, z1: -138 }),
  /** Belvedere: a half-round balcony over the abyss, facing the castle. */
  BALCONY: Object.freeze({ z: -138, r: 7.2 }),
  POOL: Object.freeze({ x: 0, z: -117, rx: 5.7, rz: 4.7, y: 7.5 - 0.20, floor: 7.5 - 1.05 }),
  MOURNER: Object.freeze({ x: 0, z: -122.9 }),
  TOWER: Object.freeze({ x: 13.5, z: -81.5, half: 4.1 }),
  TURRET: Object.freeze({ x: -14.8, z: -92.0, r: 2.0 }),
  ARCADE_X: 11.6,
  OUTER_X: 17.4,
  ISLAND: Object.freeze({ x: 0, z: -113, rx: 27, rz: 46 }),
  SWORDS: Object.freeze({ x: OX + 7.2, z: OZ - 6.0 }),
});

/** Bays of the two arcades: centres of the pointed openings along z. */
export const ARCADE = Object.freeze({ z0: -101.4, bay: 5.5, count: 6, half: 1.82, spring: 2.9, apex: 5.2, thick: 0.95 });
export const arcadeCentre = (i) => ARCADE.z0 - ARCADE.bay * (i + 0.5);

// ---- noise -----------------------------------------------------------------------------------
const hash2 = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function duskNoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
}

// ---- outlines --------------------------------------------------------------------------------
/** Brink of the meadow: the ground ends south of this line. */
export function duskBrink(x) {
  const wild = smooth(3.4, 9, Math.abs(x));
  return -35 + wild * (2.1 * Math.sin(x * 0.13 + 0.6) + 1.2 * Math.sin(x * 0.33 + 2.0) + 0.6 * (duskNoise(x * 0.7, 3) - 0.5)) + 0.0042 * x * x * (0.6 + 0.4 * smooth(-60, 40, x));
}
/** Radius of the island towards `a` (atan2(z, x) about its middle). */
export function duskIslandRadius(a) {
  const c = Math.cos(a), s = Math.sin(a), I = DUSK.ISLAND, p = 2.8;
  const r = (Math.abs(c / I.rx) ** p + Math.abs(s / I.rz) ** p) ** (-1 / p);
  return r + 1.5 * Math.sin(a * 5 + 1) + 0.9 * Math.sin(a * 11 + 2.2) + 1.3 * (duskNoise(a * 9 + 40, 7) - 0.5);
}
/** Metres of solid ground between a point and the abyss; negative over the void. */
export function duskGroundInset(x, z) {
  const meadow = (z - duskBrink(x)) * 0.94;
  const dx = x - DUSK.ISLAND.x, dz = z - DUSK.ISLAND.z;
  const island = z < -52 ? duskIslandRadius(Math.atan2(dz, dx)) - Math.hypot(dx, dz) : -1e3;
  return Math.max(meadow, island);
}

// ---- trail -----------------------------------------------------------------------------------
const TRAIL_POINTS = [[0, 30], [0.6, 25], [2.6, 18], [3.4, 10], [1.4, 2], [-1.8, -6], [-2.6, -14], [-1.2, -22], [0, -29], [0, -34]];
export const DUSK_TRAIL = Object.freeze((() => {
  const out = [], P = TRAIL_POINTS;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let s = 0; s < 8; s++) {
      const t = s / 8;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  out.push(P[P.length - 1]);
  return out;
})());
/** Eight segments to a run, each with its box: the maps ask for this distance a million times on loading. */
const TRAIL_RUNS = (() => {
  const runs = [];
  for (let i = 0; i < DUSK_TRAIL.length - 1; i += 8) {
    const p = DUSK_TRAIL.slice(i, i + 9), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    runs.push({ p: Float64Array.from(p.flat()), n: p.length - 1, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  return runs;
})();
export function duskTrailDistance(x, z) {
  let best = Infinity;
  for (const r of TRAIL_RUNS) {
    const ox = x < r.x0 ? r.x0 - x : x > r.x1 ? x - r.x1 : 0, oz = z < r.z0 ? r.z0 - z : z > r.z1 ? z - r.z1 : 0;
    if (ox * ox + oz * oz >= best) continue;
    for (let i = 0, p = r.p; i < r.n; i++) {
      const ax = p[i * 2], az = p[i * 2 + 1], ex = p[i * 2 + 2] - ax, ez = p[i * 2 + 3] - az, qx = x - ax, qz = z - az;
      let t = (qx * ex + qz * ez) / (ex * ex + ez * ez); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = qx - ex * t, dz = qz - ez * t, d = dx * dx + dz * dz; if (d < best) best = d;
    }
  }
  return Math.sqrt(best);
}

// ---- relief ----------------------------------------------------------------------------------
const KX = DUSK.KNIGHT.x - OX, KZ = DUSK.KNIGHT.z - OZ;
/** Bare terrain (meadow and island rock) without any masonry. */
export function duskTerrain(x, z) {
  const inset = duskGroundInset(x, z);
  let y;
  if (z > -52) {
    const trail = duskTrailDistance(x, z), calm = smooth(1.5, 15, Math.min(trail, Math.hypot(x, z - 31) - 1)), side = Math.abs(x);
    y = calm * (0.95 * Math.sin(x * 0.075 + 1) * Math.sin(z * 0.062 + 0.4) + 0.42 * Math.sin(x * 0.17 - z * 0.12) + 0.25 * (duskNoise(x * 0.22, z * 0.22) - 0.5));
    y += 10.5 * smooth(36, 78, side) * (0.75 + 0.35 * Math.sin(z * 0.05 + x * 0.02)) + 8.5 * smooth(34, 66, z);
    y += 1.15 * Math.exp(-((x - KX) ** 2 + (z - KZ) ** 2) / 15);
    y += 0.14 * smooth(1.2, 0.2, Math.hypot(x, z - 31) - 1.6);
    y -= 0.07 * smooth(1.3, 0.2, trail);
  } else {
    y = DUSK.WARD_Y + 0.22 * (duskNoise(x * 0.35, z * 0.35) - 0.5) * smooth(2.6, 6, Math.abs(x)) + 0.05 * (duskNoise(x * 1.1, z * 1.1) - 0.5);
    y += 1.5 * smooth(-97, -103, z) * smooth(17, 21, Math.abs(x)) * smooth(0, 4, inset);
  }
  if (inset < 0.35) { const d = 0.35 - inset; y -= d * 0.5 + d * d * 2.4; }
  return Math.max(y, -9);
}

const { z0: BZ0, z1: BZ1 } = DUSK.BRIDGE;
export const duskDeckHeight = (z) => { const t = clamp((BZ0 - z) / (BZ0 - BZ1), 0, 1); return DUSK.WARD_Y * smooth(0, 1, t) + 1.15 * Math.sin(Math.PI * t) ** 1.2; };
const S = DUSK.STAIR, RISE = (DUSK.TERRACE.y - DUSK.WARD_Y) / S.steps, RUN = (S.z0 - S.z1) / S.steps;
export const DUSK_STEP = Object.freeze({ rise: RISE, run: RUN });

const inTerrace = (x, z) => (z <= DUSK.TERRACE.z0 + 0.001 && z >= DUSK.TERRACE.z1 && Math.abs(x) <= DUSK.TERRACE.x) || (z < DUSK.TERRACE.z1 && Math.hypot(x, z - DUSK.BALCONY.z) <= DUSK.BALCONY.r);

/** Height of whatever carries a foot at local (x, z). */
export function duskFloorLocal(x, z) {
  if (z <= BZ0 && z >= BZ1 && Math.abs(x) <= DUSK.BRIDGE.deck) return duskDeckHeight(z);
  if (inTerrace(x, z)) {
    const P = DUSK.POOL, q = Math.hypot((x - P.x) / P.rx, (z - P.z) / P.rz);
    return q < 1 ? lerp(P.floor, DUSK.TERRACE.y, smooth(0.72, 1, q)) : DUSK.TERRACE.y;
  }
  if (z < S.z0 && z > S.z1 && Math.abs(x) <= S.half + 0.5) return DUSK.WARD_Y + RISE * (Math.floor((S.z0 - z) / RUN) + 1);
  return duskTerrain(x, z);
}
export const getDuskFloorHeight = (x, z) => duskFloorLocal(x - OX, z - OZ);

export function isPointInDusk(x, z) {
  const lx = x - OX, lz = z - OZ;
  return Math.abs(lx) < 100 && lz > -185 && lz < 90;
}

// ---- things that stand in the way ------------------------------------------------------------
/** Boulders, blades of the fallen, dead trees and toppled masonry: placed once, shared by art and collision. */
export const DUSK_ROCKS = Object.freeze((() => {
  const rng = createRng(70411), out = [];
  const put = (x, z, s, r = s * 0.62) => out.push(Object.freeze({ x, z, s, r, yaw: rng() * 6.28, seed: out.length + 3 }));
  put(-4.6, -31.4, 1.35); put(5.0, -31.0, 1.0); put(6.6, -31.8, 0.7); put(-9.0, 7.0, 1.2); put(9.4, 15.0, 0.9); put(-12.8, -24.4, 1.7); put(16.5, -25.0, 1.4);
  put(-3.7, -71.6, 0.8); put(4.3, -72.6, 0.7); put(-7.4, -76.6, 1.15); put(-9.2, -83.4, 0.9); put(6.7, -88.4, 0.75); put(-5.4, -92.6, 0.8);
  return out;
})());
export const DUSK_TREES = Object.freeze([
  { x: 14.8, z: 2.6, h: 7.2, lean: [-0.20, 0.05], seed: 5 }, { x: -17.5, z: -6.5, h: 6.0, lean: [0.24, -0.08], seed: 9 },
  { x: -10.6, z: 21.0, h: 8.0, lean: [0.10, -0.16], seed: 14 }, { x: 23.5, z: -17.5, h: 5.4, lean: [-0.18, -0.12], seed: 23 },
  { x: -10.2, z: -74.2, h: 4.8, lean: [-0.26, 0.10], seed: 31 },
].map(Object.freeze));
export const DUSK_SWORDS = Object.freeze((() => {
  const rng = createRng(3391), out = [], cx = DUSK.SWORDS.x - OX, cz = DUSK.SWORDS.z - OZ;
  for (const [dx, dz] of [[0, 0], [1.5, 0.9], [-1.3, 1.3], [2.5, -1.1], [0.5, -1.7], [-1.7, -0.9], [3.7, 0.4], [1.2, 2.7], [4.4, -2.3], [-0.5, 3.6]]) {
    out.push(Object.freeze({ x: cx + dx + (rng() - 0.5) * 0.4, z: cz + dz + (rng() - 0.5) * 0.4, yaw: rng() * 3.1, lean: 0.06 + rng() * 0.24, az: rng() * 6.28, len: 1.15 + rng() * 0.45, hat: out.length === 0 || out.length === 5 }));
  }
  return out;
})());
/** Fallen stones of the vault, lying along both aisles. */
export const DUSK_RUBBLE = Object.freeze((() => {
  const rng = createRng(9017), out = [];
  for (let i = 0; i < 92; i++) {
    const side = rng() < 0.6 ? 1 : -1, z = -100.5 - rng() * 36, edge = rng() < 0.62;
    const x = side * (edge ? DUSK.OUTER_X - 0.75 - rng() * 1.1 : DUSK.ARCADE_X + 0.75 + rng() * 0.6), s = 0.16 + rng() ** 2.4 * 0.72;
    out.push(Object.freeze({ x, z, s, yaw: rng() * 6.28, seed: 60 + i }));
  }
  return out;
})());
/** Braziers whose ember light is baked into the stone: [x, z, height of the coals, power]. */
export const DUSK_FIRES = Object.freeze([[-14.6, -105.2, 0.82, 1.5], [-14.6, -127.4, 0.82, 1.5], [14.6, -132.6, 0.82, 1.25], [3.0, -82.8, 0.95, 0.9], [-3.0, -82.8, 0.95, 0.9]]);

/** Broken shaft in the foreground of the pool. */
export const DUSK_COLUMN = Object.freeze({ x: 6.7, z: -110.6, r: 0.62, h: 4.3 });

const WALLS = (() => {
  const out = [], add = (ax, az, bx, bz, r) => out.push([ax, az, bx, bz, r]);
  const { half } = ARCADE;
  for (const s of [-1, 1]) {
    const x = s * DUSK.ARCADE_X, r = ARCADE.thick * 0.5;
    // Piers between the bays; both ends run on into the end walls.
    let from = DUSK.TERRACE.z0 - 0.4;
    for (let i = 0; i < ARCADE.count; i++) { const c = arcadeCentre(i); add(x, from, x, c + half + r * 0.2, r); from = c - half - r * 0.2; }
    add(x, from, x, DUSK.TERRACE.z1, r);
    add(s * DUSK.OUTER_X, DUSK.TERRACE.z0, s * DUSK.OUTER_X, DUSK.TERRACE.z1, 0.5);
    // North front beside the head of the stair, south front beside its three doors.
    add(s * (S.half + 0.75), DUSK.TERRACE.z0 - 0.5, s * DUSK.OUTER_X, DUSK.TERRACE.z0 - 0.5, 0.4);
    add(s * 7.75, DUSK.TERRACE.z1, s * DUSK.OUTER_X, DUSK.TERRACE.z1, 0.55);
    add(s * 2.95, DUSK.TERRACE.z1, s * 3.35, DUSK.TERRACE.z1, 0.55);
    // Portal arch.
    add(s * 1.56, 31.0, s * 1.56, 32.0, 0.3);
  }
  return out;
})();
const DISCS = (() => {
  const out = [];
  for (const r of DUSK_ROCKS) if (r.s > 0.6) out.push([r.x, r.z, r.r]);
  for (const r of DUSK_RUBBLE) if (r.s > 0.46) out.push([r.x, r.z, r.s * 0.6]);
  for (const t of DUSK_TREES) out.push([t.x, t.z, 0.34]);
  for (const s of DUSK_SWORDS) out.push([s.x, s.z, 0.12]);
  for (const [x, z] of DUSK_FIRES) out.push([x, z, 0.42]);
  out.push([DUSK_COLUMN.x, DUSK_COLUMN.z, 0.95], [KX, KZ, 0.62], [DUSK.MOURNER.x, DUSK.MOURNER.z, 1.15], [DUSK.TURRET.x, DUSK.TURRET.z, DUSK.TURRET.r + 0.3]);
  return out;
})();

// ---- where one may walk ----------------------------------------------------------------------
const box = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1);
/** Signed distance to the walkable ground, positive outside. */
export function duskBounds(x, z) {
  // Meadow: the field wall runs on an ellipse, the brink closes the south.
  const q = Math.hypot(x / 31, (z - 1) / 38), field = Math.max((q - 1) * 31, 1.25 - (z - duskBrink(x)) * 0.94);
  const bridge = box(x, z, -DUSK.BRIDGE.half + 0.36, DUSK.BRIDGE.half - 0.36, BZ1 - 1.5, BZ0 + 1.8);
  const T = DUSK.TOWER, inWard = Math.max(z + 68.6, -97.1 - z, 1.4 - duskGroundInset(x, z), T.half + 0.35 - Math.max(Math.abs(x - T.x), Math.abs(z - T.z)));
  const stair = box(x, z, -S.half + 0.30, S.half - 0.30, S.z1 - 0.6, S.z0 + 0.6);
  // The stair's own flanks stand in the ward.
  const ward = Math.max(inWard, Math.min(S.half + 0.75 - Math.abs(x), S.z0 + 0.35 - z));
  const terrace = box(x, z, -DUSK.OUTER_X, DUSK.OUTER_X, DUSK.TERRACE.z1 - 0.8, DUSK.TERRACE.z0 - 0.55);
  const balcony = Math.max(z - DUSK.TERRACE.z1, Math.hypot(x, z - DUSK.BALCONY.z) - DUSK.BALCONY.r + 0.75);
  return Math.min(field, bridge, ward, stair, terrace, balcony);
}

export const DUSK_PLAYER_R = 0.36;
/** `wade`: the Свечница walks straight through the pool, the player keeps to its rim. */
export function resolveDuskLocal(x, z, px, pz, { radius = DUSK_PLAYER_R, wade = false } = {}) {
  let rx = x, rz = z;
  for (let pass = 0; pass < 5; pass++) {
    let moved = false;
    let d = duskBounds(rx, rz);
    for (let k = 0; k < 4 && d > 0.001; k++) {
      const e = 0.02, gx = (duskBounds(rx + e, rz) - duskBounds(rx - e, rz)) / (2 * e), gz = (duskBounds(rx, rz + e) - duskBounds(rx, rz - e)) / (2 * e), l = Math.hypot(gx, gz);
      if (l < 1e-4) return [px, pz];
      rx -= gx / l * d / Math.max(l, 0.7); rz -= gz / l * d / Math.max(l, 0.7); moved = true; d = duskBounds(rx, rz);
    }
    if (!wade) {
      const P = DUSK.POOL, ax = P.rx + radius * 0.6, az = P.rz + radius * 0.6, ex = (rx - P.x) / ax, ez = (rz - P.z) / az, q = Math.hypot(ex, ez);
      if (q < 1) { const k = q > 1e-4 ? 1 / q : 0; rx = P.x + ex * k * ax; rz = k ? P.z + ez * k * az : P.z + az; moved = true; }
    }
    for (const [cx, cz, r] of DISCS) {
      const dx = rx - cx, dz = rz - cz, m = r + radius, l = Math.hypot(dx, dz);
      if (l < m - 1e-6) { rx = cx + (l > 1e-5 ? dx / l : 1) * m; rz = cz + (l > 1e-5 ? dz / l : 0) * m; moved = true; }
    }
    for (const [ax, az, bx, bz, r] of WALLS) {
      const ex = bx - ax, ez = bz - az, t = clamp(((rx - ax) * ex + (rz - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const dx = rx - ax - ex * t, dz = rz - az - ez * t, m = r + radius, l = Math.hypot(dx, dz);
      if (l < m - 1e-6) { rx = ax + ex * t + (l > 1e-5 ? dx / l : 1) * m; rz = az + ez * t + (l > 1e-5 ? dz / l : 0) * m; moved = true; }
    }
    if (!moved) return [rx, rz];
  }
  return duskBounds(rx, rz) > 0.05 ? [px, pz] : [rx, rz];
}
export function resolveDuskMove(x, z, prev = null) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return prev ? [prev.posX, prev.posZ] : [DUSK.SPAWN.x, DUSK.SPAWN.z];
  const [rx, rz] = resolveDuskLocal(x - OX, z - OZ, (prev?.posX ?? x) - OX, (prev?.posZ ?? z) - OZ);
  return [rx + OX, rz + OZ];
}

// ---- names, steps, sound ---------------------------------------------------------------------
export function getDuskZoneName(x, z) {
  const lx = x - OX, lz = z - OZ, at = (n) => `АЛЫЙ ПРЕДЕЛ · ${n}`;
  if (lz > 24) return at('ПОРОГ ДВУХ СВЕТИЛ');
  if (Math.hypot(lx - KX, lz - KZ) < 6) return at('ПОСТ РЫЦАРЯ');
  if (Math.hypot(lx - DUSK.SWORDS.x + OX, lz - DUSK.SWORDS.z + OZ) < 6) return at('МЕЧИ В ТРАВЕ');
  if (lz > -34) return at('АЛАЯ ПАЖИТЬ');
  if (lz > BZ1) return at('МОСТ НАД БЕЗДНОЙ');
  if (lz > S.z0) return at('ДОЗОРНАЯ БАШНЯ');
  if (lz > S.z1) return at('ЛЕСТНИЦА ПИЛИГРИМОВ');
  if (lz < DUSK.TERRACE.z1) return at('БАЛКОН НАД ОБЛАКАМИ');
  if (Math.abs(lx) > DUSK.ARCADE_X) return at(lx > 0 ? 'ВОСТОЧНАЯ АРКАДА' : 'ЗАПАДНАЯ АРКАДА');
  return at('ДВОР БИРЮЗОВОЙ ЧАШИ');
}
export function getDuskSurface(x, z) {
  const lx = x - OX, lz = z - OZ;
  if (lz <= BZ0 + 0.5 && lz >= BZ1) return 'bridge';
  if (lz < S.z0 || (lz > 29.4 && Math.abs(lx) < 2.2)) return 'flagstone';
  return 'litter';
}
/** 0..1 mixes for the ambience: open wind over the void, water of the bowl. */
export function duskAmbience(x, z) {
  const lx = x - OX, lz = z - OZ;
  return {
    wind: Math.max(smooth(-24, -40, lz) * smooth(-90, -72, lz), smooth(-134, -140, lz)),
    water: Math.max(0, 1 - Math.max(0, Math.hypot(lx - DUSK.POOL.x, lz - DUSK.POOL.z) - 4) / 11),
    court: smooth(-88, -98, lz),
  };
}

export const duskMovementLayer = Object.freeze({
  riding: false,
  move: (x, z, state) => resolveDuskMove(x, z, state),
  floor: (x, z) => getDuskFloorHeight(x, z),
  softenSteps: () => true,
  zone: (x, z) => getDuskZoneName(x, z),
});
