// Procedural old growth: every trunk, root and bough is grown individually and then
// merged into spatial cells, so no two trees repeat while the GPU sees a few batches.
import { createRng } from '../../utils/rng.js';
import {
  FOREST, FOREST_ORIGIN, getForestPlan, getForestSoilHeight, forestTrailInfo, forestStreamInfo, forestRimDistance,
  forestPoolDistance, forestNoise, forestTreeHeight, shadesMoonLane, forestTrunkClearance, getForestBrambles, ELDER, FALLEN_LOGS, FOREST_TRAILS, FOREST_STREAM, FOREST_LANTERNS, MENHIRS,
} from '../forestState.js';

const PI = Math.PI, TAU = PI * 2, GOLD = 2.399963;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const u = clamp01((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const wrapPi = (a) => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
const soil = getForestSoilHeight;

/**
 * One drooping bough: a gabled strip of painted spray plus the curtain of twigs hanging
 * beneath it. Normals follow the real surface; the shader decides which side is seen.
 * `spray` 0 = weeping old growth, 1 = stiff young growth (two halves of one atlas).
 */
export function bough(b, p, az, len, wid, { rise = 0.1, droop = 0.35, lift = 0.1, rows = 2, shade = 1, ao = 0.8, sway = 0.12, tint = [1, 1, 1], roll = 0, spray = 0, curtain = 0 } = {}) {
  const dx = Math.cos(az), dz = Math.sin(az), sx = -dz, sz = dx;
  const W = spray ? (rows === 3 ? [0.62, 1, 0.80, 0.24] : [0.72, 0.96, 0.24]) : (rows === 3 ? [0.40, 0.86, 1, 0.66] : [0.44, 1, 0.62]);
  const Y = (t) => p[1] + len * (rise * t - droop * t * t + lift * t * t * t), V = (t) => (spray ? 0.015 + t * 0.97 : 1 - t * 0.97), U = (q) => (spray + 0.5 + q * 0.488) * 0.5;
  b.tint = tint;
  const base = b.n;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, w = W[i] * wid * 0.5, y = Y(t), x = p[0] + dx * len * t, z = p[2] + dz * len * t;
    const slope = rise - 2 * droop * t + 3 * lift * t * t, k = 0.30 + 0.30 * t;
    for (const s of [-1, 0, 1]) {
      const fold = Math.abs(s) * k * w + s * roll * w, side = s * k + roll;
      b.v(x + sx * s * w, y - fold, z + sz * s * w, dx * (0.24 - slope) + sx * side, 1, dz * (0.24 - slope) + sz * side,
        U(s * W[i]), V(t), ao * (0.34 + 0.66 * t) * (1 - 0.12 * (1 - Math.abs(s))), sway * t * (0.6 + 0.4 * Math.abs(s)), 0, shade * (0.74 + 0.26 * t));
    }
  }
  for (let i = 0; i < rows; i++) for (let s = 0; s < 2; s++) {
    const a = base + i * 3 + s;
    b.t(a, a + 1, a + 4); b.t(a, a + 4, a + 3);
  }
  if (!curtain) return;
  const c = b.n, drop = curtain * len, kx = sx * 0.12 * len * roll, kz = sz * 0.12 * len * roll;
  for (const t of [0.10, 0.55, 0.98]) {
    const x = p[0] + dx * len * t, z = p[2] + dz * len * t, y = Y(t) - 0.02, d = drop * (1.1 - t * 0.55);
    b.v(x, y, z, sx, 0.25, sz, U(0), V(t), ao * (0.36 + 0.4 * t), sway * t * 0.6, 0, shade * 0.8);
    b.v(x + kx + dx * d * 0.12, y - d, z + kz + dz * d * 0.12, sx, 0.05, sz, U(-0.94), V(t), ao * (0.46 + 0.5 * t), sway * (0.3 + t), 0, shade * 0.95);
  }
  for (let i = 0; i < 2; i++) { const a = c + i * 2; b.t(a, a + 1, a + 3); b.t(a, a + 3, a + 2); }
}
/** Upright spray used as the living tip of every spire. */
const TIP_UV = [0.512, 0.02, 0.99, 0.995];

/** A distant tree of the bank: still trunk and boughs, only fewer of them. */
function spire(bark, leaf, { x, y, z, H, R, crown, L, n, yaw, tint, tone, spray }, rng) {
  bark.set({ tint: tone }).tube([[x, y - 0.5, z], [x, y + H * 0.45, z], [x, y + H * 0.92, z]], [R * 1.25, R * 0.62, R * 0.12], { sides: 5, u: Math.max(2, Math.round(R * 5)), v: 1.6, ao: (i) => [0.7, 0.42, 0.25][i] });
  for (let i = 0; i < n; i++) {
    const q = (i + rng() * 0.8) / n, len = L * ((q < 0.12 ? 0.6 + q * 3.3 : 1) * (1 - q) ** 0.72 + 0.10) * (0.72 + rng() * 0.5);
    bough(leaf, [x, y + H * lerp(crown, 0.985, q ** 0.9), z], yaw + i * GOLD + (rng() - 0.5) * 0.5, len, len * 1.12 + 0.3, {
      rise: 0.08, droop: 0.42 + rng() * 0.16, rows: 2, spray, shade: 0.76 + 0.4 * rng(), ao: 0.42 + 0.58 * q, sway: 0.14, tint, roll: (rng() - 0.5) * 0.3,
    });
  }
  cards(leaf, x, y + H * 0.94, z, H * 0.055, H * 0.085, 2, yaw, TIP_UV, { sway: 0.2, tint, foot: 0.8 });
}

/** Vertical crossed cards; `uv` = [u0, v0, u1, v1]. */
export function cards(b, x, y, z, w, h, n, yaw, uv, { sway = 0.1, ao = 0.9, tint = [1, 1, 1], lean = 0, up = 0.7, foot = 0.35, shade = 1 } = {}) {
  b.tint = tint;
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * PI, c = Math.cos(a) * w * 0.5, s = Math.sin(a) * w * 0.5;
    const lx = -Math.sin(a) * lean * h, lz = Math.cos(a) * lean * h, nx = -Math.sin(a) * 0.5, nz = Math.cos(a) * 0.5;
    const o = b.n;
    b.v(x - c, y, z - s, nx, up, nz, uv[0], uv[1], ao * foot, 0, 0, shade); b.v(x + c, y, z + s, nx, up, nz, uv[2], uv[1], ao * foot, 0, 0, shade);
    b.v(x + c + lx, y + h, z + s + lz, nx, up, nz, uv[2], uv[3], ao, sway, 0, shade); b.v(x - c + lx, y + h, z - s + lz, nx, up, nz, uv[0], uv[3], ao, sway, 0, shade);
    b.t(o, o + 1, o + 2); b.t(o, o + 2, o + 3);
  }
}

/** Hanging card (lichen, ivy): pinned along the top edge. */
export function hanging(b, p0, p1, drop, uv, { sway = 0.16, ao = 0.85, tint = [1, 1, 1], out = [0, 0] } = {}) {
  b.tint = tint;
  const o = b.n, nx = p1[2] - p0[2], nz = p0[0] - p1[0];
  b.v(...p0, nx, 0.4, nz, uv[0], uv[3], ao, 0); b.v(...p1, nx, 0.4, nz, uv[2], uv[3], ao, 0);
  b.v(p1[0] + out[0], p1[1] - drop, p1[2] + out[1], nx, 0.4, nz, uv[2], uv[1], ao, sway); b.v(p0[0] + out[0], p0[1] - drop, p0[2] + out[1], nx, 0.4, nz, uv[0], uv[1], ao, sway);
  b.t(o, o + 1, o + 2); b.t(o, o + 2, o + 3);
}

/** A root that crawls over the real terrain, humps, forks and dives under the litter. */
export function groundRoot(b, x, y0, z, a, start, len, r0, rng, { sides = 5, segs = 5, moss = 0.55, lift = 0.42, wander = 0.5 } = {}) {
  const path = [], rad = [];
  let ang = a;
  let px = x + Math.cos(a) * start, pz = z + Math.sin(a) * start;
  const step = (len - start) / segs;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, r = r0 * (1 - t) ** 0.72 + 0.025;
    const g = soil(px, pz);
    path.push([px, i === 0 ? y0 : g + r * lift * (1 - t * 0.9) + (i % 2 ? 0.035 : -0.01) - (i === segs ? 0.12 : 0), pz]);
    rad.push(r);
    ang += (rng() - 0.5) * wander;
    px += Math.cos(ang) * step; pz += Math.sin(ang) * step;
  }
  b.tube(path, rad, { sides, u: Math.max(1, Math.round(r0 * 5)), v: 1.3, under: 0.65, ao: (i, t) => 0.55 + 0.3 * t });
  return path;
}

/**
 * Fluted trunk with a flared, lobed foot aligned to its surface roots.
 * `carve(angle, h)` returns a radius multiplier (used for the Elder hollow).
 */
export function trunk(b, { x, y, z, R, H, sides, heights, lobes = [], lobeAmp = 0.7, flare = 0.55, bend = [0, 0], twist = 0, uRep, broken = null, carve = null, aoFn = null, mossFn = null, uFn = null, shadeFn = null, angles = null }) {
  const base = b.n, S = sides, st = S + 1;
  const radius = (a, h) => {
    const t = clamp01(h / H);
    let r = R * (0.10 + 0.90 * (1 - t) ** 0.82) * (1 + flare * Math.exp(-Math.max(0, h) * 1.35 / R * 0.8));
    let lobe = 0;
    for (const l of lobes) { const d = wrapPi(a - l) / 0.36; lobe += Math.exp(-d * d); }
    r *= 1 + lobeAmp * lobe * Math.exp(-Math.max(0, h) * 1.25 / Math.sqrt(R));
    r *= 1 + 0.045 * Math.sin(a * 5 + h * 0.8) + 0.03 * Math.sin(a * 3 - h * 1.7);
    return carve ? r * carve(a, h) : r;
  };
  const centre = (h) => {
    const t = h / H;
    return [x + bend[0] * t * H + Math.sin(t * PI * 1.4) * bend[1] * H * 0.35, z + bend[1] * t * H - Math.sin(t * PI * 1.4) * bend[0] * H * 0.35];
  };
  const ang = (s) => (angles ? angles[s % S] : (s % S) / S * TAU);
  heights.forEach((h0, i) => {
    for (let s = 0; s <= S; s++) {
      const a = ang(s), h = broken && i === heights.length - 1 ? h0 + broken[s % S] : h0;
      const aa = a + twist * h, [cx, cz] = centre(h), r = radius(a, h);
      const da = (radius(a + 0.12, h) - radius(a - 0.12, h)) / 0.24, dh = (radius(a, h + 0.15) - radius(a, h - 0.15)) / 0.3;
      const c = Math.cos(aa), sn = Math.sin(aa);
      b.v(cx + c * r, y + h, cz + sn * r, c * r + sn * da, -dh * r, sn * r - c * da, (s / S) * uRep + (uFn ? uFn(a, h) : 0), h / 1.55 + 0.16 * Math.sin(a + 0.7),
        aoFn ? aoFn(a, h) : 0.48 + 0.52 * smooth(0, 1.6, h), 0, mossFn ? mossFn(a, h) : 0, shadeFn ? shadeFn(a, h) : 1);
    }
  });
  for (let i = 0; i < heights.length - 1; i++) for (let s = 0; s < S; s++) {
    const a = base + i * st + s;
    b.t(a, a + 1, a + st + 1); b.t(a, a + st + 1, a + st);
  }
  return { centre, radius };
}

/** Dry snapped branch: thin, slightly drooping, tapering spike. */
function deadBranch(b, p, az, len, r, rng, droop = 0.25) {
  const dx = Math.cos(az), dz = Math.sin(az), k = (rng() - 0.5) * 0.5;
  const mid = [p[0] + dx * len * 0.5 - dz * k * len * 0.3, p[1] + len * 0.05, p[2] + dz * len * 0.5 + dx * k * len * 0.3];
  const end = [p[0] + dx * len - dz * k * len * 0.6, p[1] - len * droop, p[2] + dz * len + dx * k * len * 0.6];
  b.tube([p, mid, end], [r, r * 0.6, 0.008], { sides: 3, u: 1, v: 1 });
  return [mid, end];
}

/**
 * Shelf fungus: a solid hoof with a ridged crust, a swollen pale rim and a pored underside,
 * sunk into the bark so it reads as volume from every side, including from below.
 */
const SHELF = [[0, 0.50, 1], [0.34, 0.46, 0.80], [0.62, 0.34, 0.56], [0.84, 0.19, 0.32], [0.97, 0.05, 0.14], [1.0, -0.06, 0.07], [0.95, -0.15, 0.04], [0.66, -0.20, 0.05], [0.30, -0.30, 0.08], [0, -0.48, 0.14]];
const SHELF_SMALL = [SHELF[0], SHELF[2], SHELF[4], SHELF[5], SHELF[6], SHELF[8], SHELF[9]];   // under a hand's width
export function bracket(b, p, az, r, { thick = 0.8, fox = 0, tint = [1, 1, 1], seed = 0, sides = 10 } = {}) {
  const small = r < 0.20, P = small ? SHELF_SMALL : SHELF, S = r < 0.12 ? 6 : small ? 7 : sides, sink = r * 0.24, cx = p[0] - Math.cos(az) * sink, cz = p[2] - Math.sin(az) * sink, moss = b.moss;
  b.skin(P.length - 1, S, (i, j) => {
    const [q, h, v] = P[i], a = az + (j / S - 0.5) * PI * 1.16, e = a - az;
    const wob = 1 + 0.07 * Math.sin(e * 3 + seed * 7) + 0.05 * Math.sin(e * 6.3 + seed * 13), R = r * q * wob * (1.12 - 0.18 * Math.abs(e / PI));
    const under = i > (small ? 4 : 6) ? 1 : 0;
    return {
      p: [cx + Math.cos(a) * R, p[1] + h * r * thick - q * r * 0.05 + (i > 0 && i < 5 ? Math.sin(q * 21 + seed) * 0.012 * r : 0), cz + Math.sin(a) * R],
      uv: [0.5 + e * 0.42 + seed * 0.37, v], ao: under ? 0.36 + 0.40 * q : 0.55 + 0.45 * q, moss: 0,
      fox: fox * (under ? 0.75 : 0.18 + 0.82 * q * q * q), tint: under ? tint.map((c) => c * 0.82) : tint,
    };
  }, (m) => [m[0] - cx, (m[1] - p[1]) * 1.3, m[2] - cz]);
  b.fox = 0; b.moss = moss;
}

export function mushroom(b, x, y, z, h, r, rng, { cap = [1.3, 0.5, 0.36], stem = [1.5, 1.42, 1.2], fox = 0 } = {}) {
  const lx = (rng() - 0.5) * 0.4, lz = (rng() - 0.5) * 0.4;
  b.set({ tint: stem, ao: 0.75, fox: fox * 0.5 });
  b.lathe(x, y - 0.02, z, [[r * 0.26, 0], [r * 0.17, h * 0.5], [r * 0.15, h]], 5, { lx, lz });
  b.set({ tint: cap, ao: 1, fox });
  b.lathe(x + lx * h, y + h - r * 0.16, z + lz * h, [[r * 0.12, r * 0.10], [r, 0], [r * 0.90, r * 0.22], [r * 0.52, r * 0.50], [0.0001, r * 0.62]], 7, { aoFn: (t) => (t < 0.2 ? 0.3 : 0.6 + 0.4 * t) });
  b.set({});
}

/** Weathered boulder: displaced icosphere, flattened foot, moss on its back. */
export function boulder(b, x, y, z, s, yaw, seed, { flat = 0.72, detail = 1, sink = 0.28 } = {}) {
  const { V, F } = ico(detail), base = b.n, P = [], cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ex = 1 + (forestNoise(seed * 3.1, 7) - 0.5) * 0.7, ez = 1 + (forestNoise(seed * 5.7, 13) - 0.5) * 0.6;
  for (const [vx, vy, vz] of V) {
    const n = forestNoise(vx * 1.6 + seed * 11, vz * 1.6 + vy * 2.1 + seed) * 0.6 + forestNoise(vx * 3.7 - vy * 3 + seed, vz * 3.7) * 0.3;
    const r = 0.62 + n * 0.72;
    const px = vx * r * ex, py = Math.max(-0.4, vy * r * flat), pz = vz * r * ez;
    P.push([x + (px * cy + pz * sy) * s, y + (py + 0.5 - sink - 0.22) * s, z + (-px * sy + pz * cy) * s]);
  }
  const N = P.map(() => [0, 0, 0]);
  for (const [i, j, k] of F) {
    const A = P[i], B = P[j], C = P[k];
    const u = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], v = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const q of [i, j, k]) { N[q][0] += n[0]; N[q][1] += n[1]; N[q][2] += n[2]; }
  }
  P.forEach((p, i) => b.v(...p, ...N[i], (V[i][0] + V[i][1] * 0.4) * s * 0.55 + seed, (V[i][2] + V[i][1] * 0.6) * s * 0.55, 0.45 + 0.55 * smooth(-0.1 * s, 0.55 * s, p[1] - y)));
  for (const [i, j, k] of F) b.t(base + i, base + j, base + k);
}
const icoCache = {};
function ico(detail) {
  if (icoCache[detail]) return icoCache[detail];
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((v) => { const l = Math.hypot(...v); return v.map((c) => c / l); });
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < detail; d++) {
    const mid = new Map(), out = [];
    const m = (a, b) => {
      const k = a < b ? a * 4096 + b : b * 4096 + a;
      if (!mid.has(k)) { const v = [0, 1, 2].map((i) => V[a][i] + V[b][i]); const l = Math.hypot(...v); mid.set(k, V.push(v.map((c) => c / l)) - 1); }
      return mid.get(k);
    };
    for (const [a, b, c] of F) { const x = m(a, b), y = m(b, c), z = m(c, a); out.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    F = out;
  }
  // Babylon front face: (c-a)x(b-a) must point outward.
  F = F.map(([a, b, c]) => {
    const A = V[a], B = V[b], C = V[c], u = C.map((v, i) => v - A[i]), v = B.map((q, i) => q - A[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return n[0] * A[0] + n[1] * A[1] + n[2] * A[2] > 0 ? [a, b, c] : [a, c, b];
  });
  return (icoCache[detail] = { V, F });
}

const BARK = [[1.0, 0.94, 0.90], [0.92, 0.94, 0.96], [1.08, 0.94, 0.82], [0.86, 0.90, 0.92]];

/** B: { bark, leaf, lichen, shelf, rimBark, rimLeaf } cell sets. Rim trees are never closer than the wooded bank. */
export function growTrees(B, lights, glows) {
  const rng = createRng(40961);
  for (const t of getForestPlan().trees) {
    const rim = forestRimDistance(t.x, t.z);
    const far = rim > 3;                       // never closer than the wooded bank: silhouette only
    const nearTrail = forestTrailInfo(t.x, t.z);
    const s = t.scale, tone = BARK[(t.rnd * 97 | 0) % 4], cool = 0.82 + t.rnd * 0.34;
    const leafTint = [0.92 * cool, 1.02 * cool, 0.98 * cool];
    if (t.kind === 'titan') {
      const R = t.r, H = forestTreeHeight(t), crown = H * (0.30 + 0.10 * rng());
      if (far) {
        spire(B.rimBark.at(t.x, t.z), B.rimLeaf.at(t.x, t.z), { x: t.x, y: t.y, z: t.z, H, R, crown: 0.30 + 0.12 * t.rnd, L: 2.8 + 1.1 * t.rnd, n: 34, yaw: t.yaw, tint: leafTint, tone, spray: 0 }, rng);
        continue;
      }
      const lobes = [], nR = 4 + (t.rnd * 3 | 0);
      for (let i = 0; i < nR; i++) lobes.push(t.yaw + (i / nR) * TAU + (rng() - 0.5) * 0.6);
      const mossSide = rng() * TAU, mossy = 0.35 + rng() * 0.5;
      const bk = B.bark.at(t.x, t.z).set({ tint: tone });
      const heights = [-0.5, 0, 0.3, 0.75, 1.5, 2.8, 5, 8, 12, 16.5, H * 0.86, H].filter((h, i, a) => i === 0 || h > a[i - 1]);
      const bend = [t.leanX, t.leanZ];
      const tr = trunk(bk, {
        x: t.x, y: t.y, z: t.z, R, H, sides: 11, heights, lobes, lobeAmp: 0.62, flare: 0.42, bend, uRep: Math.max(3, Math.round(R * 5)), twist: (rng() - 0.5) * 0.05,
        aoFn: (a, h) => (0.42 + 0.58 * smooth(0, 1.7, h)) * (1 - 0.72 * smooth(crown - 0.8, crown + 2.2, h)),
        mossFn: (a, h) => mossy * (0.35 + 0.65 * Math.max(0, Math.cos(a - mossSide))) * Math.exp(-Math.max(0, h) * 0.34) + 0.06,
      });
      bk.set({ tint: tone.map((v) => v * 0.92), moss: 0.5 });
      for (const l of lobes) {
        const len = R * (2.5 + rng() * 2.6);
        groundRoot(bk, t.x, t.y + 0.28 * R + 0.12, t.z, l, R * 1.02, len, R * (0.30 + rng() * 0.12), rng);
      }
      // Dead lower limbs with hanging lichen: the King's Field middle distance.
      const nD = 3 + (rng() * 5 | 0), lich = B.lichen.at(t.x, t.z);
      bk.set({ tint: tone.map((v) => v * 0.8) });
      for (let i = 0; i < nD; i++) {
        const h = lerp(2.7, crown + 1.4, rng()), a = rng() * TAU, [cx, cz] = tr.centre(h), r = tr.radius(a, h) * 0.8;
        const len = 0.8 + rng() * 1.9, p = [cx + Math.cos(a) * r, t.y + h, cz + Math.sin(a) * r];
        const [m, e] = deadBranch(bk, p, a, len, 0.035 + rng() * 0.04, rng, 0.1 + rng() * 0.4);
        if (rng() < 0.62 && len > 1.1) {
          const u = rng() * 0.7, d = 0.35 + rng() * 0.6;
          hanging(lich, m, e, d, [u, 0.02, u + 0.28, 0.93], { tint: [0.62, 0.72, 0.66], sway: 0.12 });
        }
      }
      if (rng() < 0.2) for (let i = 0, h = 0.9 + rng(); i < 3 + rng() * 3; i++) {
        const a = mossSide + (rng() - 0.5) * 0.9, [cx, cz] = tr.centre(h), r = tr.radius(a, h);
        const k = 0.8 + rng() * 0.35, w = 0.12 + rng() * 0.17; bracket(B.shelf.at(t.x, t.z), [cx + Math.cos(a) * r * 0.93, t.y + h, cz + Math.sin(a) * r * 0.93], a, w, { tint: [k, k, k], thick: 0.55 + rng() * 0.6, seed: rng() * 9 }); h += 0.2 + w * 0.9 + rng() * 0.25;
      }
      // Crown.
      const n = 74 + (t.rnd * 16 | 0), L = (2.9 + 1.0 * t.rnd) * (0.72 + s * 0.3), lf = B.leaf.at(t.x, t.z);
      for (let i = 0; i < n; i++) {
        const q = (i + rng() * 0.8) / n, h = lerp(crown, H - 0.2, q ** 0.86), a = t.yaw + i * GOLD + (rng() - 0.5) * 0.5;
        const [cx, cz] = tr.centre(h), prof = (q < 0.12 ? 0.62 + q * 3.1 : 1) * (1 - q) ** 0.66 + 0.10;
        const len = L * prof * (0.60 + rng() * 0.62), stiff = q > 0.86 || rng() < 0.22;
        bough(lf, [cx, t.y + h, cz], a, len, len * (0.80 + rng() * 0.24) + 0.35, {
          rise: 0.20 - 0.24 * (1 - q) + (rng() - 0.5) * 0.12, droop: 0.36 + 0.26 * (1 - q) + rng() * 0.16, lift: 0.06 + rng() * 0.12, rows: len > 2.2 ? 3 : 2, spray: stiff ? 1 : 0, curtain: len > 1.1 ? 0.26 + rng() * 0.16 : 0,
          shade: 0.74 + 0.46 * rng(), ao: 0.44 + 0.56 * q, sway: 0.10 + 0.16 * q, tint: leafTint, roll: (rng() - 0.5) * 0.5,
        });
      }
      cards(lf, t.x + bend[0] * H, t.y + H - 1.7, t.z + bend[1] * H, 1.5, 2.7, 2, t.yaw, TIP_UV, { sway: 0.26, tint: leafTint, foot: 0.8 });
    } else if (t.kind === 'thin') {
      const R = t.r * 0.92, H = forestTreeHeight(t), crown = H * (0.46 + rng() * 0.16);
      if (far) {
        spire(B.rimBark.at(t.x, t.z), B.rimLeaf.at(t.x, t.z), { x: t.x, y: t.y, z: t.z, H, R, crown: 0.34 + 0.2 * t.rnd, L: 1.75, n: 20, yaw: t.yaw, tint: leafTint, tone, spray: t.rnd < 0.4 ? 1 : 0 }, rng);
        continue;
      }
      const lx = t.leanX * 1.5, lz = t.leanZ * 1.5, c = (h) => [t.x + lx * h + Math.sin(h * 0.35 + t.yaw) * 0.10, t.y + h, t.z + lz * h + Math.cos(h * 0.31 + t.yaw) * 0.10];
      const hs = [-0.4, 0.15, 0.9, 3, 6, 9.5, H], bk = B.bark.at(t.x, t.z).set({ tint: tone.map((v) => v * 0.94), moss: 0.12 });
      bk.tube(hs.map(c), hs.map((h) => R * (1 - Math.max(0, h) / H * 0.9) * (h < 0.2 ? 1.7 : 1)), { sides: 6, u: 2, v: 1.5, ao: (i) => [0.4, 0.5, 0.8, 1, 0.8, 0.45, 0.25][i] });
      for (let i = 0; i < 5; i++) { const h = lerp(1.7, crown, rng()); deadBranch(bk, c(h), rng() * TAU, 0.5 + rng() * 1.0, 0.022, rng, rng() * 0.3); }
      const lf = B.leaf.at(t.x, t.z), n = 28;
      for (let i = 0; i < n; i++) {
        const q = (i + rng() * 0.7) / n, h = lerp(crown, H, q), len = (1.75 * (1 - q) ** 0.7 + 0.35) * (0.66 + rng() * 0.6);
        bough(lf, c(h), t.yaw + i * GOLD, len, len * 0.95 + 0.2, { rise: 0.1, droop: 0.42 + rng() * 0.16, spray: i % 3 ? 0 : 1, curtain: len > 1 ? 0.3 : 0, roll: (rng() - 0.5) * 0.4, shade: 0.8 + 0.4 * rng(), ao: 0.55 + 0.45 * q, sway: 0.2 + 0.18 * q, tint: leafTint });
      }
      cards(lf, ...c(H - 0.9), 0.8, 1.5, 2, t.yaw, TIP_UV, { sway: 0.34, tint: leafTint, foot: 0.8 });
    } else if (t.kind === 'snag') {
      const R = t.r, H = forestTreeHeight(t), lobes = [0, 1, 2, 3].map((i) => t.yaw + i * 1.57 + rng() * 0.6);
      const bk = B.bark.at(t.x, t.z).set({ tint: [0.86, 0.88, 0.88] });
      const jag = Array.from({ length: 9 }, () => (rng() - 0.35) * 1.5);
      const tr = trunk(bk, {
        x: t.x, y: t.y, z: t.z, R, H: H * 1.9, sides: 9, heights: [-0.5, 0.1, 0.5, 1.2, 2.4, H * 0.7, H], lobes, lobeAmp: 0.5, flare: 0.35, bend: [t.leanX * 1.4, t.leanZ * 1.4], uRep: 4, broken: jag,
        mossFn: (a, h) => 0.75 * Math.exp(-Math.max(0, h) * 0.3) + 0.1,
      });
      bk.set({ tint: [0.4, 0.36, 0.33], ao: 0.4 });
      const [tx, tz] = tr.centre(H - 0.7);
      bk.lathe(tx, t.y + H - 0.8, tz, [[R * 0.52, 0], [0.001, 0.02]], 7);
      bk.set({ tint: [0.8, 0.8, 0.8], moss: 0.45 });
      for (const l of lobes) groundRoot(bk, t.x, t.y + 0.25, t.z, l, R, R * (2.2 + rng() * 2), R * 0.32, rng);
      bk.set({ tint: [0.76, 0.76, 0.76] });
      for (let i = 0; i < 5; i++) { const h = lerp(1.6, H * 0.95, rng()), a = rng() * TAU, [cx, cz] = tr.centre(h); deadBranch(bk, [cx + Math.cos(a) * R * 0.5, t.y + h, cz + Math.sin(a) * R * 0.5], a, 0.7 + rng() * 1.7, 0.06, rng, -0.15 + rng() * 0.3); }
      const foxy = nearTrail < 9 && rng() < 0.7, side = rng() * TAU;
      if (foxy) { lights.addFox(t.x + Math.cos(side) * (R + 0.5), t.y + 1.3, t.z + Math.sin(side) * (R + 0.5), 3.4, 0.55); glows.push({ x: t.x + Math.cos(side) * (R + 0.15), y: t.y + 1.25, z: t.z + Math.sin(side) * (R + 0.15), size: 1.1, kind: 4, c: [0.05, 0.34, 0.27] }); }
      for (let i = 0; i < 7; i++) {
        const h = 0.5 + rng() * Math.min(H - 1, 2.6), a = side + (rng() - 0.5) * 1.3, [cx, cz] = tr.centre(h), r = tr.radius(a, h);
        const k = 0.8 + rng() * 0.35;
        bracket(B.shelf.at(t.x, t.z), [cx + Math.cos(a) * r * 0.92, t.y + h, cz + Math.sin(a) * r * 0.92], a, 0.11 + rng() * 0.19, { thick: 0.5 + rng() * 0.6, seed: rng() * 9, ...(foxy ? { tint: [0.62 * k, 1.02 * k, 0.92 * k], fox: 0.30 } : { tint: [k, k, k] }) });
      }
    } else {
      const H = forestTreeHeight(t), lf = B.leaf.at(t.x, t.z), n = 13 + (s * 5 | 0), tint = leafTint.map((v) => v * 1.12);
      if (!far) B.bark.at(t.x, t.z).set({ tint: tone.map((v) => v * 0.8) }).tube([[t.x, t.y - 0.1, t.z], [t.x + t.leanX, t.y + H, t.z + t.leanZ]], [0.05 * s + 0.02, 0.008], { sides: 4, u: 1, v: 1 });
      if (far) { spire(B.rimBark.at(t.x, t.z), B.rimLeaf.at(t.x, t.z), { x: t.x, y: t.y, z: t.z, H, R: 0.05 * s + 0.02, crown: 0.05, L: 0.46 * H, n: 10, yaw: t.yaw, tint, tone, spray: 1 }, rng); continue; }
      for (let i = 0; i < n; i++) {
        const q = (i + rng() * 0.6) / n, h = lerp(0.18, H * 0.96, q), len = (0.42 * H * (1 - q) ** 0.85 + 0.16) * (0.8 + rng() * 0.4);
        bough(lf, [t.x + t.leanX * h / H, t.y + h, t.z + t.leanZ * h / H], t.yaw + i * GOLD, len, len * 1.05 + 0.1, { rise: 0.22, droop: 0.40, spray: 1, roll: (rng() - 0.5) * 0.3, shade: 0.8 + 0.4 * rng(), ao: 0.42 + 0.58 * q, sway: 0.09 + 0.10 * q, tint });
      }
      cards(lf, t.x + t.leanX * 0.9, t.y + H * 0.84, t.z + t.leanZ * 0.9, H * 0.13, H * 0.22, 2, t.yaw, TIP_UV, { sway: 0.2, tint, foot: 0.8 });
    }
  }
  // A second, taller wall of spires above the bank closes every horizon.
  for (let i = 0; i < 230; i++) {
    const a = rng() * TAU, r = 66 + rng() * 17, x = FOREST_ORIGIN.x - 1 + Math.cos(a) * r, z = FOREST_ORIGIN.z - 20 + Math.sin(a) * r;
    if (forestRimDistance(x, z) < 9) continue;
    const st = forestStreamInfo(x, z); if (st && st.d < 5) continue;
    const H = 17 + rng() * 15, k = 0.9 + rng() * 0.6;
    if (shadesMoonLane(x - FOREST_ORIGIN.x, z - FOREST_ORIGIN.z, soil(x, z), H, 2.4)) continue;
    spire(B.rimBark.at(x, z), B.rimLeaf.at(x, z), { x, y: soil(x, z) - 1, z, H, R: 0.42, crown: 0.24 + rng() * 0.16, L: H * 0.135, n: 20, yaw: rng() * TAU, tint: [0.8 * k, 0.88 * k, 0.84 * k], tone: BARK[i % 4], spray: 0 }, rng);
  }
}

/** Boulders, embedded trail slabs, ford stones and small debris. */
export function scatterStone(B) {
  const rng = createRng(5512);
  for (const r of getForestPlan().rocks) {
    const k = 0.86 + r.rnd * 0.26;
    const b = B.stone.at(r.x, r.z).set({ tint: [k, k, k * 1.02], moss: 0.62 });
    boulder(b, r.x, r.y, r.z, r.scale, r.yaw, r.rnd * 50 + 1, { detail: r.scale > 0.9 ? 2 : 1 });
    if (r.scale > 1.1) boulder(b, r.x + Math.cos(r.yaw) * r.scale * 1.1, soil(r.x + Math.cos(r.yaw) * r.scale * 1.1, r.z + Math.sin(r.yaw) * r.scale * 1.1), r.z + Math.sin(r.yaw) * r.scale * 1.1, r.scale * 0.42, r.rnd * 9, r.rnd * 31 + 5, { detail: 1 });
  }
  // Worn setts surfacing out of the trail: relief you can read by torchlight.
  for (const tr of FOREST_TRAILS) {
    for (let i = 0; i < tr.line.length - 1; i++) {
      const a = tr.line[i], c = tr.line[i + 1], seg = Math.hypot(c[0] - a[0], c[1] - a[1]);
      for (let k = 0; k < seg * 1.25; k++) {
        const t = rng(), off = (rng() + rng() - 1) * tr.hw * 0.95, nx = -(c[1] - a[1]) / seg, nz = (c[0] - a[0]) / seg;
        const x = lerp(a[0], c[0], t) + nx * off, z = lerp(a[1], c[1], t) + nz * off;
        if (Math.hypot(x - FOREST.FORD.x, z - FOREST.FORD.z) < 2.4) continue;
        const r = 0.16 + rng() * 0.27, y = soil(x, z), n = 5 + (rng() * 3 | 0), k2 = 0.72 + rng() * 0.34, yaw = rng() * TAU;
        const b = B.stone.at(x, z).set({ tint: [k2, k2 * 0.98, k2 * 0.96], moss: rng() < 0.3 ? 0.5 : 0.12 });
        b.lathe(x, y - 0.12, z, [[r * 1.08, 0], [r, 0.115 + rng() * 0.03], [r * 0.86, 0.15 + rng() * 0.03], [0.0001, 0.165 + rng() * 0.02]], n, { rot: yaw, sx: 1, sz: 0.62 + rng() * 0.38, lx: (rng() - 0.5) * 0.3, lz: (rng() - 0.5) * 0.3, u: 1, v: 1, aoFn: (q) => 0.4 + 0.6 * q });
      }
    }
  }
  // Ford: broad stepping stones shouldering the black water.
  const F = FOREST.FORD;
  for (let i = 0; i < 9; i++) {
    const x = F.x + (i % 3 - 1) * 0.92 + (rng() - 0.5) * 0.3, z = F.z + ((i / 3 | 0) - 1) * 0.95 + (rng() - 0.5) * 0.3, r = 0.42 + rng() * 0.16;
    const b = B.stone.at(x, z).set({ tint: [0.62, 0.64, 0.64], moss: 0.25 });
    b.lathe(x, -2.62, z, [[r * 1.1, 0], [r, 0.36], [r * 0.84, 0.44], [0.0001, 0.46 + rng() * 0.03]], 7, { rot: rng() * 6, sz: 0.8, u: 1, v: 1 });
  }
  // Pebbles in and along the brook.
  for (const [x0, z0, y0, w] of FOREST_STREAM) for (let k = 0; k < 7; k++) {
    const a = rng() * TAU, d = w * (0.5 + rng() * 0.9), x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d, s = 0.12 + rng() * 0.26;
    boulder(B.stone.at(x, z).set({ tint: [0.66, 0.68, 0.68], moss: 0.3 }), x, Math.max(soil(x, z), y0 - 0.12), z, s, rng() * 6, rng() * 90, { detail: s < 0.24 ? 0 : 1 });
  }
}

/** Ferns, sedge, brambles, moonflowers, mushrooms and forest litter. */
export function growUndergrowth(B, lights, glows) {
  const rng = createRng(77123), O = FOREST_ORIGIN;
  const CL = FOREST.CLEARINGS;
  const { trees } = getForestPlan();
  const blocked = (x, z, pad) => {
    if (forestTrunkClearance(x, z) < pad * 0.4) return true;
    if (Math.hypot(x - ELDER.x, z - ELDER.z) < ELDER.trunkR + 0.5) return true;
    if (Math.hypot(x - CL.chapel.x, z - CL.chapel.z) < 8.4) return true;
    if (Math.hypot(x - CL.circle.x, z - CL.circle.z) < 5.4) return true;
    if (Math.abs(x - FOREST.RETURN_PORTAL.x) < 2.6 && Math.abs(z - FOREST.RETURN_PORTAL.z) < 1.8) return true;
    if (forestPoolDistance(x, z) < 1.02 + pad * 0.1) return true;
    const st = forestStreamInfo(x, z);
    return st && st.d < st.hw + 0.05;
  };
  const fern = (x, z, s) => {
    const b = B.fern.at(x, z), y = soil(x, z), n = 6 + (rng() * 4 | 0), yaw = rng() * TAU, k = 0.78 + rng() * 0.42;
    const autumn = rng() < 0.14, tint = autumn ? [1.35 * k, 0.86 * k, 0.5 * k] : [0.72 * k, 0.98 * k, 0.80 * k];
    b.tint = tint;
    for (let i = 0; i < n; i++) {
      const a = yaw + (i / n) * TAU + (rng() - 0.5) * 0.5, len = s * (0.75 + rng() * 0.4), w = len * 0.42, dx = Math.cos(a), dz = Math.sin(a), up = 0.62 + rng() * 0.3, o = b.n;
      for (let j = 0; j <= 3; j++) {
        const t = j / 3, r = len * (0.06 + 0.92 * t), h = len * (up * t * 1.5 - 0.98 * up * t * t), ww = w * 0.5 * [0.7, 1, 0.8, 0.14][j];
        for (const e of [-1, 1]) b.v(x + dx * r - dz * ww * e, y + h - 0.02, z + dz * r + dx * ww * e, dx * 0.4 * t, 0.9, dz * 0.4 * t, 0.5 + e * 0.49 * [1, 1, 0.8, 0.14][j], [0.01, 0.36, 0.7, 0.99][j], 0.34 + 0.66 * t, 0.15 * t * t, 0, 0.62 + 0.38 * t);
      }
      for (let j = 0; j < 3; j++) { const q = o + j * 2; b.t(q, q + 1, q + 3); b.t(q, q + 3, q + 2); }
    }
  };
  // Ferns favour hollows, tree feet and damp banks; the trail edge gets a soft hem.
  let made = 0;
  for (let i = 0; i < 26000 && made < 1500; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * 58, x = O.x - 1 + Math.cos(a) * d, z = O.z - 20 + Math.sin(a) * d;
    if (forestRimDistance(x, z) > 5) continue;
    const tr = forestTrailInfo(x, z); if (tr < 0.32) continue;
    const st = forestStreamInfo(x, z), damp = st ? smooth(7, 1.5, st.d) : 0;
    let clear = 1; for (const c of Object.values(CL)) clear = Math.min(clear, smooth(c.r * 0.55, c.r * 1.05, Math.hypot(x - c.x, z - c.z)));
    const dens = clear * (0.10 + 0.9 * smooth(0.46, 0.68, forestNoise(x / 6.5, z / 6.5 + 50)) + damp * 0.5 + (tr < 1.8 ? 0.25 : 0));
    if (rng() > dens || blocked(x, z, 0.4)) continue;
    fern(x, z, 0.55 + rng() * 0.62); made++;
  }
  // Around tree feet.
  for (const t of trees) {
    if (t.kind === 'sapling' || t.kind === 'thin' || forestRimDistance(t.x, t.z) > 1) continue;
    const n = 1 + (rng() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, d = t.r * 1.5 + 0.35 + rng() * 0.8, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (forestTrailInfo(x, z) > 0.25 && !blocked(x, z, 0.3)) fern(x, z, 0.45 + rng() * 0.45);
    }
  }
  // Sedge: spring margin, brook banks and moonlit clearings.
  const sedge = (x, z, s) => {
    const k = 0.62 + rng() * 0.36;
    cards(B.sedge.at(x, z), x, soil(x, z) - 0.05, z, s * 1.15, s, 2, rng() * PI, [0.01, 0.01, 0.99, 0.99], { sway: 0.16, tint: [k * 0.92, k * 1.02, k * 0.86], lean: (rng() - 0.5) * 0.3, up: 0.9 });
  };
  made = 0;
  for (let i = 0; i < 22000 && made < 1500; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * 56, x = O.x - 1 + Math.cos(a) * d, z = O.z - 20 + Math.sin(a) * d;
    if (forestRimDistance(x, z) > 2 || forestTrailInfo(x, z) < 0.22) continue;
    const st = forestStreamInfo(x, z), pd = forestPoolDistance(x, z);
    const damp = Math.max(st ? smooth(4.5, 1.2, st.d) : 0, smooth(2.2, 1.05, pd));
    if (rng() > damp * 0.9 + 0.34 * smooth(0.5, 0.72, forestNoise(x / 5 + 90, z / 5)) || blocked(x, z, 0.2)) continue;
    sedge(x, z, 0.42 + rng() * 0.6); made++;
  }
  // Grass finding its way through the chapel floor and around the menhirs.
  for (let i = 0; i < 90; i++) { const a = rng() * TAU, d = 8.4 + rng() * 2.8; const x = CL.chapel.x + Math.cos(a) * d, z = CL.chapel.z + Math.sin(a) * d; if (forestTrailInfo(x, z) > 0.2) sedge(x, z, 0.4 + rng() * 0.5); }
  for (const m of MENHIRS) for (let i = 0; i < 6; i++) { const a = rng() * TAU; sedge(m.x + Math.cos(a) * (m.r + 0.15), m.z + Math.sin(a) * (m.r + 0.15), 0.3 + rng() * 0.4); }
  // Brambles: black calligraphy against the mist. Painted tangle plus real arching canes.
  for (const t of getForestBrambles()) {
    const y = soil(t.x, t.z), k = 0.55 + t.rnd * 0.3, c = B.bark.at(t.x, t.z);
    cards(B.bramble.at(t.x, t.z), t.x, y - 0.12, t.z, t.w, t.h, 3, t.yaw, [0.01, 0.01, 0.99, 0.99], { sway: 0.07, tint: [k, k * 0.95, k * 0.92], up: 0.5, foot: 0.5 });
    c.set({ tint: [0.42, 0.36, 0.35], ao: 0.8 });
    for (let i = 0; i < 4; i++) {
      const a = t.yaw + i * 1.7 + rng() * 0.8, L = t.w * (0.36 + rng() * 0.12), top = t.h * (0.5 + rng() * 0.38), at = (u, h) => { const x = t.x + Math.cos(a) * L * u, z = t.z + Math.sin(a) * L * u; return [x, Math.max(soil(x, z) + 0.02, y + h), z]; };
      c.tube([at(-0.25, -0.06), at(0.05, top * 0.72), at(0.42, top), at(0.78, top * 0.7), at(1, top * 0.16)], [0.017, 0.014, 0.011, 0.008, 0.004], { sides: 3, u: 1, v: 1 });
    }
  }
  // Pale moonflowers ring the spring and the Elder's foot.
  for (let i = 0; i < 64; i++) {
    const spring = i < 38, a = rng() * TAU, c = spring ? FOREST.SPRING_POOL : CL.elder;
    const e = spring ? 1.12 + rng() * 0.5 : 0, d = spring ? 0 : 5.2 + rng() * 5;
    const x = c.x + Math.cos(a) * (spring ? c.rx * e : d), z = c.z + Math.sin(a) * (spring ? c.rz * e : d);
    if (forestTrailInfo(x, z) < 0.3 || blocked(x, z, 0)) continue;
    cards(B.flower.at(x, z), x, soil(x, z) - 0.04, z, 0.62 + rng() * 0.2, 0.62 + rng() * 0.25, 2, rng() * PI, [0.15, 0.02, 0.85, 0.98], { sway: 0.07, tint: [1.15, 1.2, 1.25], foot: 0.4 });
  }
  // Mushroom troops: russet caps by the logs, foxfire colonies that wake in the dark.
  const troop = (x, z, n, spread, o) => {
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, d = spread * Math.sqrt(rng()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = (0.09 + rng() * 0.17) * (o?.big ?? 1);
      mushroom(B.fungi.at(px, pz), px, soil(px, pz), pz, h, h * (0.42 + rng() * 0.4), rng, o);
    }
  };
  for (const l of FALLEN_LOGS) if (!l.lift) for (const t of [0.15, 0.4, 0.62, 0.86]) {
    const x = lerp(l.a.x, l.b.x, t), z = lerp(l.a.z, l.b.z, t), dx = l.b.z - l.a.z, dz = l.a.x - l.b.x, q = (l.r + 0.3) * (rng() < 0.5 ? 1 : -1) / Math.hypot(dx, dz);
    troop(x + dx * q, z + dz * q, 6, 0.5, { cap: [1.5, 0.62, 0.42] });
  }
  const foxSpots = [[3.9, -10.6], [-5.0, -5.8], [12.0, -19.8], [-13.8, -35.0], [25.8, -31.2], [-4.6, -47.2], [-30.6, -32.6], [-18.6, -3.2], [6.4, 10.4], [35.8, -11.4], [27.0, -10.8], [-24.0, -41.2]];
  for (const [lx, lz] of foxSpots) {
    const x = O.x + lx, z = O.z + lz, y = soil(x, z);
    lights.addFox(x, y + 0.35, z, 3.0, 0.62);
    glows.push({ x, y: y + 0.28, z, size: 1.05, kind: 4, c: [0.045, 0.30, 0.24] });
    troop(x, z, 9, 0.62, { cap: [0.55, 1.45, 1.25], stem: [0.8, 1.3, 1.2], fox: 0.62, big: 1.15 });
  }
  for (let i = 0; i < 26; i++) { // fairy ring inside the stones
    const a = (i / 26) * TAU, r = 3.5 + (rng() - 0.5) * 0.24, x = CL.circle.x + Math.cos(a) * r, z = CL.circle.z + Math.sin(a) * r, h = 0.10 + rng() * 0.12;
    mushroom(B.fungi.at(x, z), x, soil(x, z), z, h, h * 0.62, rng, { cap: [1.55, 1.5, 1.35] });
  }
  // Fallen twigs and cones.
  for (let i = 0; i < 520; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * 50, x = O.x - 1 + Math.cos(a) * d, z = O.z - 20 + Math.sin(a) * d;
    if (forestRimDistance(x, z) > 0 || blocked(x, z, 0)) continue;
    const yaw = rng() * TAU, len = 0.3 + rng() * 1.1, ex = x + Math.cos(yaw) * len, ez = z + Math.sin(yaw) * len, r = 0.012 + rng() * 0.022, mx = (x + ex) / 2 + (rng() - 0.5) * 0.16, mz = (z + ez) / 2 + (rng() - 0.5) * 0.16;
    B.bark.at(x, z).set({ tint: [0.72, 0.66, 0.6], ao: 0.8 }).tube([[x, soil(x, z) + r, z], [mx, soil(mx, mz) + r + 0.02, mz], [ex, soil(ex, ez) + r * 0.5, ez]], [r, r * 0.8, r * 0.4], { sides: 3, u: 1, v: 1 });
  }
  return { foxSpots };
}

/** Fallen giants with torn root plates; the lifted one bridges the hollow way. */
export function layLogs(B) {
  const rng = createRng(3017);
  for (const l of FALLEN_LOGS) {
    const N = 8, path = [], rad = [], len = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z), dx = (l.b.x - l.a.x) / len, dz = (l.b.z - l.a.z) / len;
    const ya = soil(l.a.x, l.a.z), yb = soil(l.b.x, l.b.z);
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = lerp(l.a.x, l.b.x, t), z = lerp(l.a.z, l.b.z, t), r = l.r * (1 - 0.28 * t);
      const y = l.lift ? lerp(ya + l.r * 0.95, yb + 5.2, t) : soil(x, z) + r * 0.62;
      path.push([x, y, z]); rad.push(r);
    }
    const b = B.bark.at((l.a.x + l.b.x) / 2, (l.a.z + l.b.z) / 2).set({ tint: [0.86, 0.84, 0.80], moss: 0.86 });
    b.tube(path, rad, { sides: 12, u: 5, v: 1.5, under: 0.6, capEnd: true, wob: (i, a) => 1 + 0.07 * Math.sin(a * 3 + i * 1.3) + 0.04 * Math.sin(a * 7 + i) });
    // Root plate.
    b.set({ tint: [0.52, 0.45, 0.40], moss: 0.25 });
    const p0 = path[0];
    b.tube([[p0[0] - dx * 0.5, p0[1], p0[2] - dz * 0.5], [p0[0] - dx * 0.2, p0[1], p0[2] - dz * 0.2], p0], [l.r * 1.7, l.r * 1.55, l.r * 1.02], { sides: 11, u: 4, v: 1, capStart: true, wob: (i, a) => 1 + (i < 2 ? 0.24 * Math.sin(a * 4 + 1) + 0.12 * Math.sin(a * 9) : 0) });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + rng() * 0.4, ca = Math.cos(a), sa = Math.sin(a), k = l.r * 1.4, q = 0.6 + rng() * 1.2;
      const s = [p0[0] - dx * 0.35 - dz * ca * k, p0[1] + sa * k, p0[2] - dz * 0.35 + dx * ca * k];
      const m = [s[0] - dx * 0.25 - dz * ca * q * 0.5, s[1] + sa * q * 0.5, s[2] - dz * 0.25 + dx * ca * q * 0.5];
      const e = [m[0] - dx * 0.3 - dz * ca * q * 0.5, Math.max(soil(m[0], m[2]) - 0.1, m[1] + sa * q * 0.4 - 0.25), m[2] - dz * 0.3 + dx * ca * q * 0.5];
      b.tube([s, m, e], [0.11 + rng() * 0.07, 0.06, 0.012], { sides: 4, u: 1, v: 1 });
    }
    for (let i = 0; i < 6; i++) {
      const t = 0.2 + rng() * 0.75, k = Math.min(N - 1, Math.floor(t * N)), p = path[k], a = rng() * PI, side = rng() < 0.5 ? -1 : 1, q = 0.4 + rng() * 1.1;
      const dir = [-dz * Math.cos(a) * side, Math.sin(a) * 0.9, dx * Math.cos(a) * side];
      b.set({ tint: [0.72, 0.70, 0.68], moss: 0.2 }).tube([p, [p[0] + dir[0] * (rad[k] + q * 0.5), p[1] + dir[1] * (rad[k] + q * 0.5), p[2] + dir[2] * (rad[k] + q * 0.5)], [p[0] + dir[0] * (rad[k] + q) + dx * 0.2, p[1] + dir[1] * (rad[k] + q), p[2] + dir[2] * (rad[k] + q) + dz * 0.2]], [0.09, 0.05, 0.01], { sides: 4, u: 1, v: 1 });
    }
    if (l.lift) {
      // Ivy and lichen curtain over the hollow way — high enough to walk beneath.
      for (let i = 2; i < N; i++) for (const s of [-1, 1]) {
        if (rng() < 0.28) continue;
        const p = path[i], w = 0.75 + rng() * 0.5, r = rad[i] * 0.85, ox = -dz * r * s, oz = dx * r * s, u = rng() < 0.5 ? [0.0, 0.42] : [0.36, 0.98];
        hanging(rng() < 0.5 ? B.vine.at(p[0], p[2]) : B.lichen.at(p[0], p[2]), [p[0] - dx * w * 0.5 + ox, p[1] - 0.1, p[2] - dz * w * 0.5 + oz], [p[0] + dx * w * 0.5 + ox, p[1] - 0.1, p[2] + dz * w * 0.5 + oz], 0.65 + rng() * 0.75, [u[0], 0.02, u[1], 0.99], { sway: 0.13, tint: [0.72, 0.84, 0.76] });
      }
    }
  }
}
