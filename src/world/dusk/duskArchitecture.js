// Masonry of «Алый Предел»: brink and island, the arched bridge, the watchtower, the pilgrims' stair,
// the roofless court with its two arcades and the turquoise bowl. Everything is emitted into shared
// batches; ember and pool light is baked into vertices, so no lamp costs a draw call.
import { createRng } from '../../utils/rng.js';
import { GeoBuilder } from '../../utils/geoBuilder.js';
import { emitStarPortalArch } from '../buildNecropolis.js';
import { archY, ruinedWall } from '../forest/forestLandmarks.js';
import { boulder, cards, hanging } from '../forest/forestFlora.js';
import {
  ARCADE, DUSK, DUSK_COLUMN, DUSK_FIRES, DUSK_ORIGIN, DUSK_ROCKS, DUSK_RUBBLE, DUSK_STEP, DUSK_TREES,
  arcadeCentre, duskBrink, duskDeckHeight, duskFloorLocal, duskIslandRadius, duskNoise, duskTerrain,
} from '../duskState.js';

const PI = Math.PI, TAU = PI * 2, OX = DUSK_ORIGIN.x, OZ = DUSK_ORIGIN.z;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const W = (u, v) => [OX + u, OZ + v];
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const turned = (yaw, tip = 0) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tip), st = Math.sin(tip);
  return [[c, 0, s], [s * st, ct, -c * st], [-s * ct, st, c * ct]];
};
const COURSE = 0.45;
/** Broken wall top stepped by whole courses. */
const jagged = (y0, base, amp, seed, shape = () => 0) => (t, s) => y0 + Math.max(COURSE, Math.round((base + amp * 2 * (duskNoise(s * 0.55 + seed * 7.3, seed * 3.1) - 0.5) + amp * 0.7 * (duskNoise(s * 1.9 + seed, seed) - 0.5) + shape(t, s)) / COURSE) * COURSE);

/** Sheer rock face below an outline. `line(j)` gives [x, z, outward x, outward z] in local space. */
function cliff(b, cols, line, topAt, depth, rows, seed, wrap = false) {
  b.set({ tint: [1, 1, 1] });
  const L = Array.from({ length: cols + 1 }, (_, j) => line(j));
  let arc = 0; const U = L.map((p, j) => (j ? arc += Math.hypot(p[0] - L[j - 1][0], p[1] - L[j - 1][1]) : 0));
  if (wrap) { const k = Math.round(arc / 7) * 7 / arc; U.forEach((u, j) => { U[j] = u * k; }); }
  b.skin(rows, cols, (i, j) => {
    const [x, z, nx, nz] = L[j], top = topAt(x, z), t = (i / rows) ** 1.5, y = top + 0.10 - t * depth, jj = wrap ? j % cols : j, s = U[jj];
    const ledge = 0.9 * Math.abs(((y * 0.21 + duskNoise(s * 0.11 + seed, 4) * 2.2) % 1 + 1) % 1 - 0.5);
    let o = i === 0 ? -0.55 : 0.15 + 1.5 * smooth(0, 3.5, top - y) + ledge * smooth(0, 3, top - y) * 1.4;
    o += smooth(0.3, 5, top - y) * (2.9 * (duskNoise(s * 0.20 + seed * 3, y * 0.09) - 0.45) + 1.3 * (duskNoise(s * 0.62 + seed, y * 0.23 + 9) - 0.5)) - 3.2 * smooth(8, 42, top - y);
    return { p: [OX + x + nx * o, y, OZ + z + nz * o], uv: [U[j] / 7, y / 7], ao: (0.42 + 0.58 * smooth(-0.6, 0.6, ledge - 0.45 + (duskNoise(s * 0.62 + seed, y * 0.23 + 9) - 0.5) * 1.6)) * (i ? 1 : 0.9), moss: 0.42 * smooth(4, 0, top - y) };
  }, (p) => { let best = null, bd = 1e9; for (let j = 0; j <= cols; j += 2) { const d = (L[j][0] + OX - p[0]) ** 2 + (L[j][1] + OZ - p[2]) ** 2; if (d < bd) { bd = d; best = L[j]; } } return [best[2], 0.02, best[3]]; }, { wrap });
}

/** Free-standing arch rib between two supports: soffit, back and both faces. `P(u, y, side)` places it. */
function rib(b, P, N, half, spring, apex, ring, depth, { k = 0.55, from = -1, to = 1, ao = 0.8 } = {}) {
  const n = 14, pts = [];
  for (let i = 0; i <= n; i++) {
    const q = lerp(from, to, i / n), y = archY(q * half, half, spring, apex, k), e = 0.02;
    const dy = (archY(clamp(q + e, -1, 1) * half, half, spring, apex, k) - archY(clamp(q - e, -1, 1) * half, half, spring, apex, k)), dx = (clamp(q + e, -1, 1) - clamp(q - e, -1, 1)) * half, l = Math.hypot(dx, dy) || 1;
    pts.push([q * half, y, -dy / l, dx / l]);
  }
  let v = 0; const h = depth * 0.5, face = (s) => N.map((c) => c * s);
  for (let i = 0; i < n; i++) {
    const [u0, y0, a0, c0] = pts[i], [u1, y1, a1, c1] = pts[i + 1], len = Math.hypot(u1 - u0, y1 - y0), v0 = v / 2.7, v1 = (v += len) / 2.7;
    const O = (u, y, a, c, side) => P(u + a * ring, y + c * ring, side), dir = P(a0, c0, 0).map((c, q) => c - P(0, 0, 0)[q]);
    for (const s of [h, -h]) b.quad(P(u0, y0, s), P(u1, y1, s), O(u1, y1, a1, c1, s), O(u0, y0, a0, c0, s), face(Math.sign(s)), [[v0, 0], [v1, 0], [v1, ring / 2.7], [v0, ring / 2.7]], { aos: [ao * 0.8, ao * 0.8, ao, ao] });
    b.quad(P(u0, y0, h), P(u1, y1, h), P(u1, y1, -h), P(u0, y0, -h), dir.map((c) => -c), [[v0, 0], [v1, 0], [v1, depth / 2.7], [v0, depth / 2.7]], { aos: [ao * 0.7, ao * 0.7, ao * 0.7, ao * 0.7] });
    b.quad(O(u0, y0, a0, c0, h), O(u1, y1, a1, c1, h), O(u1, y1, a1, c1, -h), O(u0, y0, a0, c0, -h), dir, [[v0, 0], [v1, 0], [v1, depth / 2.7], [v0, depth / 2.7]]);
  }
}

function buildGroundworks(B) {
  // Brink of the meadow and the whole island.
  const X = 96, cols = 124;
  cliff(B.rock, cols, (j) => { const x = lerp(X, -X, j / cols), e = 0.4, g = (duskBrink(x + e) - duskBrink(x - e)) / (2 * e), l = Math.hypot(g, 1); return [x, duskBrink(x), g / l, -1 / l]; }, (x, z) => duskTerrain(x, z + 0.5), 46, 20, 3);
  const I = DUSK.ISLAND, n = 150;
  cliff(B.rock, n, (j) => { const a = (j % n) / n * TAU, r = duskIslandRadius(a), e = 0.01, r1 = duskIslandRadius(a + e), dx = r1 * Math.cos(a + e) - r * Math.cos(a), dz = r1 * Math.sin(a + e) - r * Math.sin(a), l = Math.hypot(dx, dz); return [I.x + r * Math.cos(a), I.z + r * Math.sin(a), dz / l, -dx / l]; }, (x, z) => { const l = Math.hypot(x - I.x, z - I.z); return duskTerrain(x - (x - I.x) / l * 0.6, z - (z - I.z) / l * 0.6); }, 48, 21, 8, true);
  for (const r of DUSK_ROCKS) { B.stone.set({ tint: [0.96, 0.92, 0.92], moss: 0.5 }); boulder(B.stone, OX + r.x, duskTerrain(r.x, r.z), OZ + r.z, r.s, r.yaw, r.seed); }
  // Teeth of rock along both brinks hide the seam between turf and cliff.
  const rng = createRng(515);
  for (let i = 0; i < 46; i++) { const x = (rng() - 0.5) * 100; if (Math.abs(x) < 4) continue; const z = duskBrink(x) + 0.1 + rng() * 0.8; boulder(B.stone, OX + x, duskTerrain(x, z + 0.4) - 0.1, OZ + z, 0.4 + rng() * 0.9, rng() * 6, 200 + i); }
  for (let i = 0; i < 60; i++) { const a = rng() * TAU, r = duskIslandRadius(a) - 0.2 - rng() * 0.7, x = I.x + r * Math.cos(a), z = I.z + r * Math.sin(a); if (Math.abs(x) < 3.4 && z > -72) continue; boulder(B.stone, OX + x, duskTerrain(x, z) - 0.15, OZ + z, 0.4 + rng() ** 2 * 1.3, rng() * 6, 260 + i); }
}

function buildFieldWall(b) {
  // Drystone wall round the meadow: the honest reason why the path is the only way.
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a0 = -0.86 + (i / n) * (PI + 1.72), a1 = -0.86 + ((i + 1.03) / n) * (PI + 1.72), P = (a) => [Math.cos(a) * 32.2, 1 + Math.sin(a) * 39.2], p = P(a0), q = P(a1);
    if ((p[1] < duskBrink(p[0]) + 0.4 && q[1] < duskBrink(q[0]) + 0.4)) continue;
    const at = (t) => duskTerrain(lerp(p[0], q[0], t), lerp(p[1], q[1], t)), gap = duskNoise(i * 1.7, 5);
    if (gap < 0.16) continue;
    const y0 = Math.min(at(0), at(0.5), at(1)) - 0.5;
    ruinedWall(b, W, { a: p, c: q, y0, thick: 0.62, step: 0.42, moss: 0.62, tint: [0.92, 0.90, 0.90], top: (t, s) => Math.max(y0 + 0.2, at(clamp(t, 0, 1)) + 0.55 + 0.62 * gap * (0.6 + 0.8 * duskNoise(s * 0.9 + i * 9, 3)) - 0.9 * Math.max(0, duskNoise(s * 0.4 + i * 5, 8) - 0.66) * 2.4) });
  }
}

function buildBridge(B, rng) {
  const { z0, z1, deck } = DUSK.BRIDGE, b = B.blocks, UV = 2.7, STEP = 0.75, za = z0 + 1.4, zb = z1 - 1.4, n = Math.round((za - zb) / STEP);
  const spans = [[-43.2, 7.7], [-60.8, 7.7]], bottom = -47;
  const soffit = (z) => { for (const [c, half] of spans) if (Math.abs(z - c) < half) return archY(z - c, half, -8.6, duskDeckHeight(c) - 1.25, 0.12); return null; };
  const cuts = new Set(); for (let i = 0; i <= n; i++) cuts.add(+(za - i * (za - zb) / n).toFixed(3));
  for (const [c, h] of spans) for (const q of [-1, -0.985, -0.95, -0.88, -0.78, 0.78, 0.88, 0.95, 0.985, 1]) cuts.add(+(c + q * h).toFixed(3));
  const zs = [...cuts].sort((p, q) => q - p).filter((z, i, a) => !i || a[i - 1] - z > 0.01);
  for (let i = 0; i < zs.length - 1; i++) {
    const p = zs[i], q = zs[i + 1], m = (p + q) / 2, open = soffit(m), Y = (z) => (open === null ? bottom : soffit(clamp(z, ...(spans.filter(([c, h]) => Math.abs(m - c) < h).map(([c, h]) => [c - h + 0.001, c + h - 0.001])[0]))));
    const yp = duskDeckHeight(p) - 0.02, yq = duskDeckHeight(q) - 0.02;
    b.set({ moss: 0.18, tint: [0.98, 0.95, 0.94] });
    for (const s of [-1, 1]) {
      // Batter: piers grow wider towards the clouds.
      const X = (y) => s * (deck + 0.02 + Math.max(0, -y - 8) * 0.045), F = [s, 0.03, 0];
      let ap = yp, aq = yq; const lp = Y(p), lq = Y(q), rows = open === null ? 14 : 6;
      for (let r = 1; r <= rows; r++) { const t = r / rows, bp = lerp(yp, lp, t), bq = lerp(yq, lq, t); b.quad([OX + X(bp), bp, OZ + p], [OX + X(bq), bq, OZ + q], [OX + X(aq), aq, OZ + q], [OX + X(ap), ap, OZ + p], F, [[p / UV, bp / UV], [q / UV, bq / UV], [q / UV, aq / UV], [p / UV, ap / UV]]); ap = bp; aq = bq; }
    }
    if (open !== null) {
      const lp = Y(p), lq = Y(q), mid = spans.find(([c, h]) => Math.abs(m - c) < h)[0];
      b.quad([OX - deck, lp, OZ + p], [OX + deck, lp, OZ + p], [OX + deck, lq, OZ + q], [OX - deck, lq, OZ + q], [0, -1, (mid - m) * 0.4], [[0, p / UV], [deck * 2 / UV, p / UV], [deck * 2 / UV, q / UV], [0, q / UV]], { aos: [0.55, 0.55, 0.55, 0.55] });
    }
    // Paving, hollowed along the middle by three centuries of feet.
    const f = B.flags, X = [-deck + 0.05, -1.3, -0.45, 0.45, 1.3, deck - 0.05], dip = [0, 0.01, -0.045, -0.045, 0.01, 0];
    f.set({ moss: 0.10 });
    for (let k = 0; k < 5; k++) f.quad([OX + X[k], yp + 0.02 + dip[k], OZ + p], [OX + X[k + 1], yp + 0.02 + dip[k + 1], OZ + p], [OX + X[k + 1], yq + 0.02 + dip[k + 1], OZ + q], [OX + X[k], yq + 0.02 + dip[k], OZ + q], [0, 1, 0], [[X[k] / 3, p / 3], [X[k + 1] / 3, p / 3], [X[k + 1] / 3, q / 3], [X[k] / 3, q / 3]], { aos: [k ? 1 : 0.55, k === 4 ? 0.55 : 1, k === 4 ? 0.55 : 1, k ? 1 : 0.55] });
  }
  // Inner faces of the piers, below the springing.
  for (const [c, h] of spans) for (const s of [-1, 1]) for (let r = 0; r < 8; r++) {
    const y1 = lerp(-8.6, bottom, r / 8), y0 = lerp(-8.6, bottom, (r + 1) / 8), z = c + s * h, wd = (y) => deck + Math.max(0, -y - 8) * 0.045;
    b.quad([OX - wd(y0), y0, OZ + z], [OX + wd(y0), y0, OZ + z], [OX + wd(y1), y1, OZ + z], [OX - wd(y1), y1, OZ + z], [0, 0, -s], [[0, y0 / UV], [wd(y0) * 2 / UV, y0 / UV], [wd(y1) * 2 / UV, y1 / UV], [0, y1 / UV]], { aos: [0.6, 0.6, 0.6, 0.6] });
  }
  // String course and arch mouldings on both flanks, buttresses on the central pier.
  B.trim.set({ moss: 0.3 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) { const p = lerp(za, zb, i / 24), q = lerp(za, zb, (i + 1) / 24), yp = duskDeckHeight(p), yq = duskDeckHeight(q), l = Math.hypot(q - p, yq - yp), f = [0, (yp - yq) / l, (p - q) / l]; B.trim.box([OX + s * (deck + 0.05), (yp + yq) / 2 - 0.14, OZ + (p + q) / 2], [0.15, 0.13, l / 2 + 0.005], [[1, 0, 0], [0, f[2], -f[1]], f], 1.4, { ou: i * 0.3 }); }
    for (const [c, h] of spans) { const path = []; for (let q = -1; q <= 1.001; q += 0.1) path.push([OX + s * (deck + 0.06), archY(q * h, h, -8.6, duskDeckHeight(c) - 1.25, 0.12) + 0.22, OZ + c + q * h]); B.trim.tube(path, path.map(() => 0.20), { sides: 6, u: 0.4, v: 2 }); }
    b.set({ moss: 0.2 }); b.box([OX + s * (deck + 0.42), -10.4, OZ - 52], [0.55, 10.6, 1.15], AX, UV); b.box([OX + s * (deck + 0.72), -20.4, OZ - 52], [0.75, 10.2, 1.5], AX, UV);
    B.trim.set({ moss: 0.4 }); B.trim.box([OX + s * (deck + 0.42), 0.32, OZ - 52], [0.62, 0.14, 1.25], AX, 1.4);
  }
  // Parapets with two bites taken out of them.
  for (const s of [-1, 1]) ruinedWall(b, W, { a: [s * 2.23, z0 + 0.7], c: [s * 2.23, z1 - 0.5], y0: -0.62, thick: 0.44, step: 0.4, moss: 0.3, top: (t, d) => {
    const z = z0 + 0.7 - d, bite = s > 0 ? smooth(1.9, 0.7, Math.abs(d - 13.4)) + smooth(1.2, 0.4, Math.abs(d - 27)) * 0.7 : smooth(2.4, 0.9, Math.abs(d - 21.6));
    return duskDeckHeight(z) + 0.10 + Math.round((0.88 + 0.16 * (duskNoise(d * 1.3 + s, 4) - 0.5) - bite * 0.80) / 0.11) * 0.11;
  } });
  for (const s of [-1, 1]) for (const z of [z0 + 1.0, z1 - 0.8]) pillar(B, s * 2.34, z, z > -50 ? -0.4 : 1.0, 1.72, 0.36, rng);
}

/** Square newel with a worn cap; carries a stone ball or nothing at all. */
function pillar(B, x, z, y, h, r, rng, ball = true) {
  B.blocks.set({ moss: 0.25 }); B.blocks.box([OX + x, y + h / 2, OZ + z], [r, h / 2, r], AX, 1.9, { ou: rng(), ov: rng() });
  B.trim.set({ moss: 0.4 }); B.trim.box([OX + x, y + h + 0.07, OZ + z], [r + 0.09, 0.07, r + 0.09], AX, 1.2);
  if (ball) B.trim.lathe(OX + x, y + h + 0.13, OZ + z, [[r * 0.45, 0], [r * 0.40, 0.08], [r * 0.72, 0.18], [r * 0.86, 0.36], [r * 0.70, 0.56], [r * 0.30, 0.68], [0.001, 0.71]], 12);
}

/** Conical slate roof with a bell-cast foot, as on the turret beside the long stair. */
function spire(B, x, y, z, r, h, sides = 12, rot = 0) {
  const prof = [[r * 1.34, 0], [r * 1.12, h * 0.055], [r * 0.92, h * 0.14], [r * 0.66, h * 0.34], [r * 0.40, h * 0.60], [r * 0.16, h * 0.86], [0.02, h]];
  B.slate.set({ tint: [1.0, 0.94, 1.0] }); B.slate.lathe(OX + x, y, OZ + z, prof, sides, { u: Math.max(3, Math.round(r * 3.4)), v: 1.9, rot });
  B.trim.set({ ao: 0.45 }); B.trim.lathe(OX + x, y - 0.10, OZ + z, [[r * 0.9, 0], [r * 1.30, 0.02], [r * 1.34, 0.12]], sides, { rot });
  B.iron.set({}); B.iron.lathe(OX + x, y + h - 0.05, OZ + z, [[0.05, 0], [0.03, 0.5], [0.09, 0.56], [0.09, 0.66], [0.02, 0.72], [0.001, 1.25]], 6);
}

function buildTower(B, glows, rng) {
  const T = DUSK.TOWER, h = T.half, y0 = 0.6, top = 25.2, b = B.blocks, th = 1.1, c = h - th / 2;
  const slit = (at, y) => ({ c: h + at, half: 0.34, sill: y, spring: y + 1.5, apex: y + 2.0, roll: 0.05 });
  const flat = () => top;
  ruinedWall(b, W, { a: [T.x - h, T.z - c], c: [T.x + h, T.z - c], y0, thick: th, top: flat, moss: 0.16, step: 0.9, opening: [slit(0.4, 12), slit(-0.6, 19)] });
  ruinedWall(b, W, { a: [T.x - h, T.z + c], c: [T.x + h, T.z + c], y0, thick: th, top: flat, moss: 0.16, step: 0.9, opening: [slit(0, 8), slit(0.5, 18.4)] });
  // The door that has not been opened since: towards the foot of the stair.
  ruinedWall(b, W, { a: [T.x - c, T.z - h], c: [T.x - c, T.z + h], y0, thick: th, top: flat, moss: 0.2, step: 0.9, opening: [{ c: h, half: 0.95, sill: 1.5, spring: 3.4, apex: 4.7, roll: 0.10 }] });
  for (const [z, y] of [[0.4, 10], [-0.5, 16.6]]) { B.black.box([OX + T.x - h - 0.01, y + 0.9, OZ + T.z + z], [0.04, 0.85, 0.28], AX); B.trim.set({}); for (const s of [-1, 1]) B.trim.box([OX + T.x - h - 0.03, y + 0.9, OZ + T.z + z + s * 0.38], [0.10, 1.0, 0.09], AX, 1); B.trim.box([OX + T.x - h - 0.03, y + 1.95, OZ + T.z + z], [0.13, 0.12, 0.56], AX, 1); B.trim.box([OX + T.x - h - 0.03, y - 0.08, OZ + T.z + z], [0.13, 0.08, 0.52], AX, 1); }
  ruinedWall(b, W, { a: [T.x + c, T.z - h], c: [T.x + c, T.z + h], y0, thick: th, top: flat, moss: 0.16, step: 0.9 });
  B.black.box([OX + T.x, 13, OZ + T.z], [h - th - 0.05, 12.2, h - th - 0.05], AX);
  B.wood.set({ tint: [0.62, 0.52, 0.50] }); for (let i = 0; i < 7; i++) B.wood.box([OX + T.x - h + 0.55, 3.05, OZ + T.z - 0.84 + i * 0.28], [0.05, 1.6, 0.135], AX, 1.4, { ou: rng() });
  B.iron.set({}); for (const y of [2.1, 3.6]) B.iron.box([OX + T.x - h + 0.48, y, OZ + T.z], [0.03, 0.05, 0.92], AX, 0.6);
  // Machicolated gallery, merlons and four corner turrets; one of them has lost its roof.
  for (let e = 0; e < 4; e++) for (let i = 0; i < 11; i++) {
    const o = -h + 0.35 + i * (h * 2 - 0.7) / 10, [x, z] = e === 0 ? [o, -h] : e === 1 ? [o, h] : e === 2 ? [-h, o] : [h, o], nx = e === 2 ? -1 : e === 3 ? 1 : 0, nz = e === 0 ? -1 : e === 1 ? 1 : 0;
    B.trim.set({ ao: 0.75 }); B.trim.box([OX + T.x + x + nx * 0.28, 24.5, OZ + T.z + z + nz * 0.28], [nx ? 0.32 : 0.17, 0.5, nz ? 0.32 : 0.17], AX, 1.3);
    B.trim.box([OX + T.x + x + nx * 0.14, 23.8, OZ + T.z + z + nz * 0.14], [nx ? 0.18 : 0.15, 0.28, nz ? 0.18 : 0.15], AX, 1.3);
  }
  const g = h + 0.55; b.set({ moss: 0.12 });
  for (const s of [-1, 1]) { b.box([OX + T.x, 25.6, OZ + T.z + s * (g - 0.3)], [g, 0.65, 0.3], AX, 2.7, { bottom: true }); b.box([OX + T.x + s * (g - 0.3), 25.6, OZ + T.z], [0.3, 0.65, g - 0.6], AX, 2.7, { bottom: true }); }
  for (let e = 0; e < 4; e++) for (let i = 0; i < 4; i++) { if ((e * 4 + i) % 7 === 3) continue; const o = (i - 1.5) * 1.62, v = g - 0.3, hh = 0.55 - 0.3 * (duskNoise(e * 5 + i, 2) > 0.66 ? 1 : 0); b.box([OX + T.x + (e < 2 ? o : (e === 2 ? -v : v)), 26.25 + hh, OZ + T.z + (e < 2 ? (e ? v : -v) : o)], [e < 2 ? 0.46 : 0.3, hh, e < 2 ? 0.3 : 0.46], AX, 2.7, { ou: i * 0.3 }); }
  b.set({}); b.box([OX + T.x, 25.0, OZ + T.z], [g - 0.4, 0.2, g - 0.4], AX, 2.7);
  for (const [sx, sz, whole] of [[-1, 1, 1], [1, 1, 1], [1, -1, 0], [-1, -1, 1]]) {
    const x = T.x + sx * g * 0.94, z = T.z + sz * g * 0.94;
    b.set({ moss: 0.1 }); b.lathe(OX + x, 21.6, OZ + z, [[0.08, 0], [0.5, 0.7], [0.92, 1.7], [1.12, 2.3], [1.12, whole ? 8.0 : 5.9], [0.9, whole ? 8.0 : 5.9]], 12, { u: 2.6, v: 2.7 });
    for (const a of [0.4, 2.1, 4.2]) B.black.box([OX + x + Math.cos(a) * 1.10, 27.4, OZ + z + Math.sin(a) * 1.10], [0.09, 0.55, 0.09], turned(a));
    if (whole) spire(B, x, 29.6, z, 1.12, 4.4);
  }
  // Rent pennant on the tallest turret.
  const px = OX + T.x - g * 0.94, pz = OZ + T.z + g * 0.94;
  B.cloth.set({ tint: [0.62, 0.13, 0.12] });
  { const o = B.cloth.n, K = 9; for (let i = 0; i <= K; i++) { const t = i / K, w = 0.55 * (1 - t * 0.86); for (const s of [-1, 1]) B.cloth.v(px + 0.05 + t * 2.1, 35.0 + s * w - t * 0.35, pz + t * 1.2, -0.4, 0.3, 0.7, 0.5, 0.5, 1, t * 0.9); } for (let i = 0; i < K; i++) { const a = o + i * 2; B.cloth.t(a, a + 1, a + 3); B.cloth.t(a, a + 3, a + 2); } }
  // Shell of the old curtain wall climbing the rock behind the tower.
  ruinedWall(b, W, { a: [T.x + 2.6, T.z - h - 0.2], c: [T.x + 7.4, T.z - h - 8.2], y0: 0, thick: 1.2, moss: 0.3, top: jagged(1.5, 9.5, 1.5, 4, (t) => -t * 5.5 + (t > 0.7 ? 2.2 : 0)), opening: [{ c: 4.0, half: 0.75, sill: 4.6, spring: 6.2, apex: 7.4, roll: 0.06 }] });
  ruinedWall(b, W, { a: [T.x - 1.0, T.z + h + 0.2], c: [T.x + 3.2, T.z + h + 5.4], y0: -0.5, thick: 1.1, moss: 0.35, top: jagged(1.5, 4.4, 1.2, 6, (t) => -t * 3) });
}

function buildStair(B, rng) {
  const { z0, z1, half, steps } = DUSK.STAIR, { rise, run } = DUSK_STEP, y0 = DUSK.WARD_Y, f = B.steps, b = B.blocks, UV = 2.4;
  const X = [-half - 0.15, -1.1, 0, 1.1, half + 0.15];
  for (let i = 0; i < steps; i++) {
    const y = y0 + rise * (i + 1), z = z0 - run * i, w = (k, e) => (0.018 * (duskNoise(k * 3.3 + i * 1.7, e) - 0.5) - (k === 1 || k === 2 || k === 3 ? 0.018 : 0)) * 1.0;
    f.set({ moss: 0.12, tint: [1.04, 1.0, 0.98] });
    for (let k = 0; k < 4; k++) {
      const a = X[k], c = X[k + 1], n0 = w(k, 1), n1 = w(k + 1, 1), nose = 0.035, u = (v) => v / UV + i * 0.37;
      f.quad([OX + a, y + n0, OZ + z + nose], [OX + c, y + n1, OZ + z + nose], [OX + c, y, OZ + z - run], [OX + a, y, OZ + z - run], [0, 1, 0], [[u(a), 0.02], [u(c), 0.02], [u(c), 0.02 + run / UV], [u(a), 0.02 + run / UV]], { aos: [k ? 1 : 0.6, k === 3 ? 0.6 : 1, 0.5, 0.5] });
      f.quad([OX + a, y - rise, OZ + z], [OX + c, y - rise, OZ + z], [OX + c, y + n1, OZ + z + nose], [OX + a, y + n0, OZ + z + nose], [0, 0, 1], [[u(a), 0.30], [u(c), 0.30], [u(c), 0.30 + rise / UV], [u(a), 0.30 + rise / UV]], { aos: [0.45, 0.45, 0.8, 0.8] });
    }
  }
  // Flanks: solid masonry up to the raking parapet, under a heavy worn coping.
  const slope = (z) => y0 + clamp((z0 - z) / (z0 - z1), 0, 1) * rise * steps, n = 18, za = z0 + 0.7, zb = z1 - 0.1;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const p = lerp(za, zb, i / n), q = lerp(za, zb, (i + 1) / n), tp = slope(p) + 0.86, tq = slope(q) + 0.86;
      for (const [x, side] of [[s * (half + 0.62), s], [s * (half + 0.12), -s]]) {
        b.set({ moss: side === s ? 0.28 : 0.1 });
        const lo = side === s ? 0.7 : Math.min(slope(p), slope(q)) - 0.3, rows = side === s ? Math.max(2, Math.ceil((tp - lo) / 1.4)) : 1;
        for (let r = 0; r < rows; r++) { const y = (T, t) => lerp(lo, T, t), a = r / rows, c = (r + 1) / rows; b.quad([OX + x, y(tp, a), OZ + p], [OX + x, y(tq, a), OZ + q], [OX + x, y(tq, c), OZ + q], [OX + x, y(tp, c), OZ + p], [side, 0, 0], [[p / 2.7, y(tp, a) / 2.7], [q / 2.7, y(tq, a) / 2.7], [q / 2.7, y(tq, c) / 2.7], [p / 2.7, y(tp, c) / 2.7]], { aos: [r ? 1 : 0.55, r ? 1 : 0.55, 1, 1] }); }
      }
      const l = Math.hypot(q - p, tq - tp), f3 = [0, (tp - tq) / l, (p - q) / l], j = 0.014 * (duskNoise(i * 3 + s, 9) - 0.5) * 4;
      B.trim.set({ moss: 0.45, tint: [1.08, 1.04, 1.0] }); B.trim.box([OX + s * (half + 0.37) + j, (tp + tq) / 2 + 0.09, OZ + (p + q) / 2], [0.37, 0.095, l / 2 - 0.012], [[1, 0, 0], [0, f3[2], -f3[1]], f3], 1.5, { ou: rng() });
    }
    pillar(B, s * (half + 0.42), z0 + 1.0, 1.1, 1.75, 0.44, rng, false);
  }
  // Slender turret that watches the climb.
  const T = DUSK.TURRET; b.set({ moss: 0.16 });
  b.lathe(OX + T.x, 0.2, OZ + T.z, [[T.r * 1.18, 0], [T.r * 1.10, 1.6], [T.r, 1.9], [T.r * 0.97, 15.6]], 8, { u: 5, v: 2.7, rot: PI / 8 });
  B.trim.set({}); B.trim.lathe(OX + T.x, 11.4, OZ + T.z, [[T.r * 0.96, 0], [T.r * 1.08, 0.05], [T.r * 1.08, 0.22], [T.r * 0.96, 0.28]], 8, { rot: PI / 8 });
  for (let i = 0; i < 8; i += 2) { const a = i * PI / 4, r = T.r * 0.90; B.black.box([OX + T.x + Math.cos(a) * r, 13.6, OZ + T.z + Math.sin(a) * r], [0.09, 0.85, 0.24], turned(a)); B.trim.box([OX + T.x + Math.cos(a) * (r + 0.02), 14.55, OZ + T.z + Math.sin(a) * (r + 0.02)], [0.12, 0.09, 0.36], turned(a), 1); }
  spire(B, T.x, 15.9, T.z, T.r * 0.97, 8.6, 8, PI / 8);
}

function buildCourt(B, lights, glows, rng) {
  const b = B.blocks, Y = DUSK.TERRACE.y, { z0, z1, x: TX } = DUSK.TERRACE, OUT = DUSK.OUTER_X, AXX = DUSK.ARCADE_X;
  // Paving over a buried bowl: one height field, so rim, floor and basin can never part.
  {
    const f = B.flags, ST = 0.6, nx = Math.ceil((OUT * 2 + 1) / ST), nz = Math.ceil((z0 - z1 + 1.2) / ST), P = DUSK.POOL, base = f.n;
    const near = (x, z) => { let d = Math.min(OUT - 0.5 - Math.abs(x), z0 - 0.6 - z, z - z1 - 0.5); for (let i = 0; i <= ARCADE.count; i++) d = Math.min(d, Math.hypot(Math.abs(x) - AXX, z - (ARCADE.z0 - ARCADE.bay * i)) - 0.75); return smooth(-0.1, 1.3, d); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = -OUT - 0.5 + i * ST, z = z0 + 0.3 - j * ST, h = (u, v) => { const q = Math.hypot((u - P.x) / P.rx, (v - P.z) / P.rz); return q < 1 ? lerp(P.floor, Y, smooth(0.72, 1, q)) : Y + 0.035 * (duskNoise(u * 0.8, v * 0.8) - 0.5); };
      const y = h(x, z), q = Math.hypot((x - P.x) / P.rx, (z - P.z) / P.rz), gx = (h(x + 0.2, z) - h(x - 0.2, z)) / 0.4, gz = (h(x, z + 0.2) - h(x, z - 0.2)) / 0.4;
      f.set({ moss: 0.05 + 0.32 * smooth(0.5, 0.0, near(x, z)) + 0.2 * smooth(1.35, 1.0, q), fox: q < 1.75 ? 0.62 * smooth(1.75, 0.9, q) ** 2 : 0, tint: q < 1 ? [0.55, 0.85, 0.85] : [1, 1, 1] });
      f.v(OX + x, y, OZ + z, -gx, 1, -gz, x / 3, z / 3, 0.36 + 0.64 * near(x, z));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, d = a + nx + 1; f.t(a, d + 1, a + 1); f.t(a, d, d + 1); }
    // Threshold of the gate.
    B.steps.set({ moss: 0.1 }); B.steps.box([OX, Y - 0.10, OZ + z0 - 0.45], [2.5, 0.115, 0.62], AX, 2.4);
  }
  // Rough coping around the bowl; a few slabs have slid towards the water.
  const P = DUSK.POOL; let a = 0.1, k = 0;
  while (a < TAU + 0.02) {
    const w = 0.36 + rng() * 0.44, da = w * 2 / 5.35, m = a + da / 2, slip = rng() < 0.22 ? 1 : 0, r = 1.045 + rng() * 0.03 - slip * 0.05, x = P.x + Math.cos(m) * P.rx * r, z = P.z + Math.sin(m) * P.rz * r;
    if (!(z < -121.3 && Math.abs(x) < 1.3)) {
      const T = [Math.sin(m) * -P.rx, 0, Math.cos(m) * P.rz], tl = Math.hypot(T[0], T[2]), t = [T[0] / tl, 0, T[2] / tl], tip = (rng() - 0.5) * 0.07 + slip * 0.05, nl = Math.hypot(1, tip), n = [t[2] / nl, tip / nl, -t[0] / nl], v = [n[1] * t[2], n[2] * t[0] - n[0] * t[2], -n[1] * t[0]], u = v[1] < 0 ? v.map((q) => -q) : v;
      B.stoneCut.set({ moss: 0.34, fox: 0.30, tint: [1.02 + rng() * 0.1, 0.98, 0.95] }); B.stoneCut.box([OX + x, Y - 0.05 - slip * 0.07 + rng() * 0.035, OZ + z], [w - 0.02, 0.14, 0.34 + rng() * 0.16], [t, u, n], 1.9, { ou: rng() * 3, ov: k * 0.31 });
    }
    a += da; k++;
  }

  // ---- north front: the broken gate at the head of the stair
  ruinedWall(b, W, { a: [-OUT - 0.5, z0 - 0.5], c: [OUT + 0.5, z0 - 0.5], y0: 0.5, thick: 1.0, moss: 0.24, top: jagged(Y, 5.2, 1.1, 2, (t) => 2.6 * smooth(0.16, 0.06, Math.abs(t - 0.5)) - 3.8 * smooth(0.55, 0.98, t) - 1.6 * smooth(0.3, 0.05, t)), opening: [{ c: OUT + 0.5, half: 2.28, sill: Y - 0.1, spring: Y + 3.1, apex: Y + 5.6, roll: 0.13 }, { c: 6.6, half: 0.8, sill: Y + 1.5, spring: Y + 3.0, apex: Y + 4.2, roll: 0.06 }, { c: 11.4, half: 0.8, sill: Y + 1.5, spring: Y + 3.0, apex: Y + 4.2, roll: 0.06 }] });
  // ---- outer walls: whole in the west, breached to the evening in the east
  const lancet = (c) => ({ c, half: 0.62, sill: Y + 1.7, spring: Y + 3.7, apex: Y + 5.0, roll: 0.055 });
  ruinedWall(b, W, { a: [-OUT, z0 - 0.2], c: [-OUT, z1 - 0.3], y0: -3, thick: 1.0, moss: 0.3, top: jagged(Y, 7.6, 1.2, 9, (t) => -2.4 * smooth(0.7, 1, t)), opening: [6.1, 17.2, 28.3].map(lancet) });
  ruinedWall(b, W, { a: [OUT, z0 - 0.2], c: [OUT, z1 - 0.3], y0: -3, thick: 1.0, moss: 0.3, top: jagged(Y, 1.5, 0.8, 12, (t) => 3.8 * smooth(0.10, 0.0, t) + 5.6 * smooth(0.80, 0.97, t) + 2.4 * smooth(0.045, 0.02, Math.abs(t - 0.47))), opening: [{ c: 38.0, half: 0.6, sill: Y + 1.7, spring: Y + 3.4, apex: Y + 4.6, roll: 0.055 }] });

  // ---- arcades
  const bays = Array.from({ length: ARCADE.count }, (_, i) => z0 - 0.4 - arcadeCentre(i));
  for (const s of [-1, 1]) {
    ruinedWall(b, W, { a: [s * AXX, z0 - 0.4], c: [s * AXX, z1 + 0.2], y0: Y - 0.4, thick: ARCADE.thick, moss: 0.22, tint: [1.02, 0.99, 0.97],
      top: s < 0 ? jagged(Y, 7.6, 0.8, 21, (t) => 1.8 * smooth(0.4, 0.9, t)) : jagged(Y, 6.3, 0.9, 27, (t) => -1.6 * smooth(0.62, 0.45, Math.abs(t - 0.5) * 2) + 1.4 * smooth(0.8, 1, t)),
      opening: bays.map((c) => ({ c, half: ARCADE.half, sill: Y - 0.4, spring: Y + ARCADE.spring, apex: Y + ARCADE.apex, roll: 0.10 })) });
    for (let i = 0; i <= ARCADE.count; i++) {
      const z = ARCADE.z0 - ARCADE.bay * i, x = s * AXX, half = i === 0 || i === ARCADE.count ? 1.05 : ARCADE.bay / 2 - ARCADE.half;
      B.trim.set({ moss: 0.2 });
      B.trim.box([OX + x, Y + 0.16, OZ + z], [0.62, 0.17, half + 0.12], AX, 1.4); B.trim.box([OX + x, Y + 0.38, OZ + z], [0.55, 0.06, half + 0.06], AX, 1.4);
      B.trim.box([OX + x, Y + ARCADE.spring - 0.02, OZ + z], [0.58, 0.07, half + 0.10], AX, 1.4); B.trim.box([OX + x, Y + ARCADE.spring + 0.09, OZ + z], [0.66, 0.06, half + 0.17], AX, 1.4);
      // Ribs across the aisle; to the east only some of them still stand.
      if (i === 0 || i === ARCADE.count) continue;
      const mid = (AXX + 0.45 + OUT - 0.5) / 2, hw = (OUT - 0.5 - AXX - 0.45) / 2, Pn = (u, y, side) => [OX + s * (mid + u), y, OZ + z + side];
      b.set({ moss: 0.1 });
      const part = s < 0 ? [-1, 1] : [[-1, 1], [-1, -0.25], null, [-1, 0.1], [-1, 1]][i - 1];
      if (part) rib(b, Pn, [0, 0, 1], hw, Y + ARCADE.spring + 0.15, Y + 6.1, 0.55, 0.72, { from: part[0], to: part[1], k: 0.35 });
      B.trim.box([OX + s * (OUT - 0.62), Y + ARCADE.spring + 0.05, OZ + z], [0.20, 0.10, 0.46], AX, 1.4);
      B.blocks.box([OX + s * (OUT - 0.60), Y + ARCADE.spring / 2, OZ + z], [0.16, ARCADE.spring / 2, 0.36], AX, 2.7, { ou: i * 0.4 });
    }
  }
  // Two and a half bays of the western vault still hold up the dark.
  {
    const v = B.vault, mid = -(AXX + 0.45 + OUT - 0.5) / 2, hw = (OUT - 0.5 - AXX - 0.45) / 2, zA = ARCADE.z0 - ARCADE.bay * 1.0, zB = ARCADE.z0 - ARCADE.bay * 3.62, C = 26, R = 12, A = (q) => archY(q * hw, hw, Y + ARCADE.spring + 0.18, Y + 6.35, 0.35);
    for (const [off, sign] of [[0, -1], [0.42, 1]]) v.skin(C, R, (i, j) => { const q = j / R * 2 - 1, rag = i === C ? 0.9 * (duskNoise(j * 1.3, 5) - 0.5) : 0, z = lerp(zA, zB, i / C) + rag; return { p: [OX + mid + q * (hw + off * 0.4), A(q) + off, OZ + z], uv: [j / R * 2.4, z / 2.7], ao: sign < 0 ? 0.55 : 1, moss: sign < 0 ? 0 : 0.5 }; }, (p) => [(p[0] - OX - mid) * sign, (p[1] - Y - ARCADE.spring) * sign, 0]);
  }

  // ---- south front: three round doors under a shattered storey
  const S = z1, round = (c, half) => ({ c: OUT + 0.5 + c, half, sill: Y - 0.4, spring: Y + 2.5, apex: Y + 2.5 + half * 0.98, k: 0.02, roll: 0.11 });
  ruinedWall(b, W, { a: [-OUT - 0.5, S], c: [OUT + 0.5, S], y0: -4, thick: 1.1, moss: 0.22, top: () => Y + 5.4, opening: [round(-5.55, 1.7), round(0, 2.42), round(5.55, 1.7)] });
  ruinedWall(b, W, { a: [-OUT - 0.5, S], c: [OUT + 0.5, S], y0: Y + 5.4, thick: 0.95, moss: 0.3, top: jagged(Y + 5.4, 5.2, 1.5, 33, (t) => 2.6 * smooth(0.2, 0.05, Math.abs(t - 0.30)) - 4.2 * smooth(0.52, 0.62, t) * smooth(0.86, 0.74, t) + 1.2 * smooth(0.9, 1, t)), opening: [{ c: 6.2, half: 0.85, sill: Y + 6.4, spring: Y + 8.4, apex: Y + 9.4, k: 0.05, roll: 0.06 }, { c: 12.0, half: 1.05, sill: Y + 6.4, spring: Y + 8.8, apex: Y + 10.1, k: 0.05, roll: 0.07 }, { c: 29.6, half: 0.85, sill: Y + 6.4, spring: Y + 8.2, apex: Y + 9.2, k: 0.05, roll: 0.06 }] });
  B.trim.set({ moss: 0.35 }); for (const s of [1, -1]) B.trim.box([OX, Y + 5.42, OZ + S + s * 0.62], [OUT + 0.5, 0.11, 0.12], AX, 1.6);
  // Columns between the doors, as if the wall had grown around an older hall.
  for (const s of [-1, 1]) for (const x of [3.12, 7.62]) for (const f of [1, -1]) column(B, s * x, S + f * 0.66, Y, 2.62, 0.25, 12);

  // ---- balcony
  const D = DUSK.BALCONY, N = 30, R = D.r;
  for (let i = 0; i < N; i++) {
    const a0 = PI + i / N * PI, a1 = PI + (i + 1) / N * PI, p = [Math.cos(a0), Math.sin(a0)], q = [Math.cos(a1), Math.sin(a1)], out = [p[0] + q[0], 0, p[1] + q[1]];
    b.set({ moss: 0.24 }); let r1 = R + 0.25;
    for (let r = 0; r < 9; r++) { const yt = Y - r * 1.5, yb = Y - (r + 1) * 1.5, r0 = R + 0.25 - Math.max(0, r - 1) * 0.42; b.quad([OX + p[0] * r0, yb, OZ + D.z + p[1] * r0], [OX + q[0] * r0, yb, OZ + D.z + q[1] * r0], [OX + q[0] * r1, yt, OZ + D.z + q[1] * r1], [OX + p[0] * r1, yt, OZ + D.z + p[1] * r1], out, [[i * 0.28, yb / 2.7], [i * 0.28 + 0.28, yb / 2.7], [i * 0.28 + 0.28, yt / 2.7], [i * 0.28, yt / 2.7]]); r1 = r0; }
    for (let r = 0; r < 6; r++) { const u = r / 6 * (R + 0.2), v = (r + 1) / 6 * (R + 0.2), E = (d, w) => [OX + d[0] * w, Y, OZ + D.z + d[1] * w], uv = (d, w) => [d[0] * w / 3, d[1] * w / 3]; B.flags.set({ moss: 0.14 }); if (r) B.flags.quad(E(p, u), E(q, u), E(q, v), E(p, v), [0, 1, 0], [uv(p, u), uv(q, u), uv(q, v), uv(p, v)], { aos: [1, 1, r === 5 ? 0.6 : 1, r === 5 ? 0.6 : 1] }); else B.flags.tri(E(p, 0), E(q, v), E(p, v), [0, 1, 0], [uv(p, 0), uv(q, v), uv(p, v)]); }
    // Balustrade: turned stone, three balusters gone.
    const m = (a0 + a1) / 2, cx = Math.cos(m) * (R - 0.12), cz = Math.sin(m) * (R - 0.12);
    if (i === 0 || i === N - 1) continue;
    const gone = i === 20 || i === 21, t = [-Math.sin(m), 0, Math.cos(m)], o = [Math.cos(m), 0, Math.sin(m)];
    B.trim.set({ moss: 0.3 }); B.trim.box([OX + cx, Y + 0.09, OZ + D.z + cz], [0.385, 0.09, 0.17], [t, [0, 1, 0], o], 1.4);
    if (gone) continue;
    B.trim.box([OX + cx, Y + 0.96, OZ + D.z + cz], [0.385, 0.08, 0.20], [t, [0, 1, 0], o], 1.4, { bottom: true });
    if (i % 6 === 0) B.trim.box([OX + cx, Y + 0.53, OZ + D.z + cz], [0.17, 0.35, 0.16], [t, [0, 1, 0], o], 1.4);
    else for (const e of [-0.19, 0.19]) B.trim.lathe(OX + cx + t[0] * e, Y + 0.18, OZ + D.z + cz + t[2] * e, [[0.075, 0], [0.05, 0.05], [0.085, 0.20], [0.055, 0.42], [0.045, 0.56], [0.075, 0.70]], 7);
  }

  // ---- the broken shaft by the water
  column(B, DUSK_COLUMN.x, DUSK_COLUMN.z, Y, DUSK_COLUMN.h, DUSK_COLUMN.r, 20, true);
  for (const [x, z, l, yaw] of [[8.6, -107.4, 1.5, 0.5], [-7.4, -124.6, 1.9, 2.2]]) { const c = Math.cos(yaw), s = Math.sin(yaw); fluted(B.stoneCut, [OX + x - c * l / 2, Y + 0.50, OZ + z - s * l / 2], [c, 0.02, s], l, 0.52, 20); }

  // ---- fallen vault stones
  for (const r of DUSK_RUBBLE) {
    if (r.s > 0.34 && duskNoise(r.seed, 3) > 0.5) { B.stoneCut.set({ moss: 0.2, tint: [1, 0.97, 0.95] }); const ax = turned(r.yaw, (duskNoise(r.seed, 8) - 0.5) * 0.9); B.stoneCut.box([OX + r.x, Y + r.s * 0.30, OZ + r.z], [r.s * 0.62, r.s * 0.34, r.s * 0.44], ax, 2.0, { ou: r.seed * 0.37, bottom: true }); }
    else { B.stone.set({ tint: [1.05, 1.0, 0.98], moss: 0.18 }); boulder(B.stone, OX + r.x, Y - 0.02, OZ + r.z, r.s, r.yaw, r.seed, { sink: 0.2 }); }
  }

  // ---- fires
  for (const [x, z, h, p] of DUSK_FIRES) {
    const y = duskFloorLocal(x, z); brazier(B, glows, OX + x, z > -90 ? 2.98 : y, OZ + z, z > -90 ? 0.42 : h, rng);
    lights.addWarm(OX + x, (z > -90 ? 3.6 : y + h + 0.45), OZ + z, 13, p * 1.05);
  }
  // Pool light on whatever leans over it.
  lights.addFox(OX + P.x, Y + 0.1, OZ + P.z - 1.8, 9.5, 0.95); lights.addFox(OX + P.x + 2.6, Y + 0.1, OZ + P.z + 1.4, 8, 0.55); lights.addFox(OX + P.x - 2.8, Y + 0.1, OZ + P.z + 1.0, 8, 0.55);
}

function fluted(b, at, dir, len, r, flutes, rows = 6) {
  const l = Math.hypot(...dir), f = dir.map((c) => c / l), up = Math.abs(f[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], R = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]], rl = Math.hypot(...R), rr = R.map((c) => c / rl), U = [f[1] * rr[2] - f[2] * rr[1], f[2] * rr[0] - f[0] * rr[2], f[0] * rr[1] - f[1] * rr[0]];
  const C = flutes * 4; b.set({ moss: 0.14 });
  b.skin(rows, C, (i, j) => { const a = j / C * TAU, k = r * (1 - 0.075 * Math.abs(Math.sin(a * flutes / 2)) ** 0.7) * (1 - 0.10 * i / rows), t = i / rows * len; return { p: [0, 1, 2].map((q) => at[q] + f[q] * t + (rr[q] * Math.cos(a) + U[q] * Math.sin(a)) * k), uv: [a / TAU * 2, t / 2.2], ao: 0.55 + 0.45 * (1 - Math.abs(Math.sin(a * flutes / 2))) }; }, (p) => { const t = (p[0] - at[0]) * f[0] + (p[1] - at[1]) * f[1] + (p[2] - at[2]) * f[2]; return [0, 1, 2].map((q) => p[q] - at[q] - f[q] * t); }, { wrap: true });
  for (const [t, s] of [[0, -1], [len, 1]]) { const c = at.map((v, q) => v + f[q] * t), k = r * (t ? 0.9 : 1); for (let j = 0; j < 14; j++) { const a0 = j / 14 * TAU, a1 = (j + 1) / 14 * TAU, E = (a) => c.map((v, q) => v + (rr[q] * Math.cos(a) + U[q] * Math.sin(a)) * k); b.tri(c, E(a0), E(a1), f.map((v) => v * s), [[0.5, 0.5], [0.5 + Math.cos(a0) * 0.2, 0.5 + Math.sin(a0) * 0.2], [0.5 + Math.cos(a1) * 0.2, 0.5 + Math.sin(a1) * 0.2]]); } }
}
function column(B, x, z, y, h, r, flutes, broken = false) {
  const t = B.trim; t.set({ moss: 0.2 });
  t.box([OX + x, y + r * 0.14, OZ + z], [r * 1.55, r * 0.15, r * 1.55], AX, 1.4);
  t.lathe(OX + x, y + r * 0.28, OZ + z, [[r * 1.40, 0], [r * 1.50, r * 0.13], [r * 1.40, r * 0.28], [r * 1.16, r * 0.34], [r * 1.13, r * 0.46], [r * 1.26, r * 0.56], [r * 1.18, r * 0.70], [r * 1.02, r * 0.76]], broken ? 28 : 14, { u: 3 });
  fluted(B.stoneCut, [OX + x, y + r, OZ + z], [0, 1, 0], h - r, r, flutes, broken ? 10 : 4);
  if (broken) { snapped(B.stoneCut, [OX + x, y + h, OZ + z], r * 0.9, flutes); return; }
  // Capital: two rows of curling leaves under the abacus.
  const cy = y + h, H = r * 1.55, cols = 24, rows = 7;
  B.stoneCut.set({ moss: 0.12 });
  B.stoneCut.skin(rows, cols, (i, j) => {
    const v = i / rows, a = j / cols * TAU, leaf = Math.abs(Math.sin(a * 4 + (v > 0.48 ? PI / 2 : 0))), tip = v < 0.48 ? v / 0.48 : (v - 0.48) / 0.52;
    const k = r * (0.90 + 0.42 * v + leaf * (0.10 + 0.30 * smooth(0.55, 0.95, tip) * smooth(1.02, 0.96, tip)) * (0.6 + 0.6 * v));
    return { p: [OX + x + Math.cos(a) * k, cy + H * v, OZ + z + Math.sin(a) * k], uv: [a / TAU * 3, v * 0.6], ao: 0.45 + 0.55 * leaf };
  }, (p) => [p[0] - OX - x, 0.05, p[2] - OZ - z], { wrap: true });
  t.box([OX + x, cy + H, OZ + z], [r * 1.55, r * 0.16, r * 1.55], AX, 1.4);
}
/** Where a shaft broke: the fluting runs on to a slanting, splintered edge with a rough hollow inside it. */
function snapped(b, [x, y, z], r, flutes) {
  const C = flutes * 4, wall = 6, bed = 7, edge = (a) => 0.74 + 0.70 * Math.cos(a - 2.9) + 0.13 * Math.sin(a * 3 + 0.4) + 0.12 * Math.sin(a * 7 + 1) + 0.08 * Math.sin(a * 13);
  const flute = (a) => 1 - 0.075 * Math.abs(Math.sin(a * flutes / 2)) ** 0.7; b.set({ moss: 0.10 });
  b.skin(wall, C, (i, j) => {
    const a = j / C * TAU, v = i / wall, k = r * flute(a) * (1 - 0.03 * v), h = Math.max(0.12, edge(a)) * v;
    return { p: [x + Math.cos(a) * k, y + h, z + Math.sin(a) * k], uv: [a / TAU * 2, h / 2.2], ao: 0.55 + 0.45 * (1 - Math.abs(Math.sin(a * flutes / 2))) };
  }, (p) => [p[0] - x, 0, p[2] - z], { wrap: true });
  b.set({ moss: 0.16 });
  b.skin(bed, C, (i, j) => {
    const a = j / C * TAU, v = i / bed, k = r * (1 - v) * (v ? 0.96 : flute(a) * 0.97), core = 0.46 + 0.38 * Math.cos(a - 2.9) * (1 - v), rough = i && i < bed ? 0.13 * Math.sin(a * 5 + i * 2.1) * Math.sin(a * 3 - i * 1.3) : 0;
    const h = Math.max(0.12, edge(a)) * (1 - smooth(0, 0.55, v)) + core * smooth(0, 0.55, v) + rough;
    return { p: [x + Math.cos(a) * k, y + h, z + Math.sin(a) * k], uv: [0.5 + Math.cos(a) * k * 0.45, 0.5 + Math.sin(a) * k * 0.45], ao: 0.62 + 0.38 * (1 - v) };
  }, () => [0, 1, 0], { wrap: true });
}

function brazier(B, glows, x, y, z, h, rng) {
  B.iron.set({});
  if (h > 0.6) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5, c = Math.cos(a), s = Math.sin(a); B.iron.tube([[x + c * 0.36, y, z + s * 0.36], [x + c * 0.16, y + h * 0.45, z + s * 0.16], [x + c * 0.27, y + h * 0.86, z + s * 0.27]], [0.024, 0.020, 0.022], { sides: 6, u: 0.2, v: 0.6 }); }
  const by = y + h - 0.20; B.iron.lathe(x, by, z, [[0.10, 0], [0.27, 0.05], [0.37, 0.19], [0.41, 0.24], [0.41, 0.27], [0.34, 0.24], [0.20, 0.17], [0.001, 0.16]], 14, { u: 2 });
  for (let i = 0; i < 9; i++) { const a = rng() * TAU, r = rng() * 0.24; B.coal.set({ tint: [1, 1, 1], warm: 0.65 + rng() * 0.35 }); boulder(B.coal, x + Math.cos(a) * r, by + 0.19, z + Math.sin(a) * r, 0.10 + rng() * 0.07, a, 400 + i, { detail: 0, sink: 0 }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rng(), r = i ? 0.15 : 0; glows.push({ x: x + Math.cos(a) * r, y: by + 0.38 + rng() * 0.10, z: z + Math.sin(a) * r, size: (i ? 0.17 : 0.28) + rng() * 0.07, kind: 0, c: [1, 1, 1] }); }
  glows.push({ x, y: by + 0.5, z, size: 1.9, kind: 1, c: [0.55, 0.19, 0.05] });
  for (let i = 0; i < 9; i++) glows.push({ x, y: by + 0.4, z, size: 0.016 + rng() * 0.014, kind: 3, c: [1.0, 0.46, 0.14] });
}

/** Bare wind-bent thorn: black calligraphy against the evening. */
function deadTree(b, t) {
  const rng = createRng(t.seed * 977), y = duskTerrain(t.x, t.z); b.set({ tint: [0.80, 0.72, 0.78], moss: 0.12 });
  const limb = (p, d, len, r, depth) => {
    const n = depth > 2 ? 7 : depth > 1 ? 5 : 4, path = [p], rad = [r]; let q = p, v = d;
    for (let i = 1; i <= n; i++) {
      const k = depth > 2 ? 0.22 : 0.42; v = [v[0] + (rng() - 0.5) * k + t.lean[0] * 0.16, v[1] + (rng() - 0.42) * k * 0.7, v[2] + (rng() - 0.5) * k + t.lean[1] * 0.16]; const l = Math.hypot(...v); v = v.map((c) => c / l);
      q = q.map((c, a) => c + v[a] * len / n); path.push(q); rad.push(r * (1 - i / n * (depth > 1 ? 0.62 : 0.93)));
      if (depth > 1 && i >= (depth > 2 ? 3 : 1)) { const a = rng() * TAU, s = 0.75 + rng() * 0.6, w = [v[0] + Math.cos(a) * s, v[1] * 0.7 + (rng() - 0.25) * 0.6, v[2] + Math.sin(a) * s], wl = Math.hypot(...w); limb(q, w.map((c) => c / wl), len * (0.42 + rng() * 0.30), rad[i] * (0.55 + rng() * 0.2), depth - 1); }
    }
    b.tube(path, rad, { sides: depth > 2 ? 9 : depth > 1 ? 5 : 3, u: depth > 2 ? 2 : 1, v: 1.4, capEnd: false });
  };
  limb([OX + t.x, y - 0.3, OZ + t.z], [t.lean[0], 1, t.lean[1]], t.h * 0.62, t.h * 0.042, 3);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rng(), c = Math.cos(a), s = Math.sin(a), l = 0.7 + rng() * 0.6; b.tube([[OX + t.x + c * 0.05, y + 0.55, OZ + t.z + s * 0.05], [OX + t.x + c * 0.32, y + 0.12, OZ + t.z + s * 0.32], [OX + t.x + c * l, duskTerrain(t.x + c * l, t.z + s * l) - 0.12, OZ + t.z + s * l]], [t.h * 0.026, t.h * 0.018, 0.02], { sides: 6, u: 1, v: 1.4 }); }
}

function buildGrowth(B, rng) {
  // Night lilies crowd round the knight and trail off along the path.
  const K = [DUSK.KNIGHT.x - OX, DUSK.KNIGHT.z - OZ], Y = DUSK.TERRACE.y;
  const lily = (x, z, s) => { const h = (0.46 + rng() * 0.30) * s, y = duskTerrain(x, z) - 0.03; cards(B.flower, OX + x, y, OZ + z, h * 1.0, h, 2, rng() * PI, [0, 0.02, 1, 0.98], { sway: 0.10, ao: 1, foot: 0.4, tint: [1.12 + rng() * 0.2, 0.98, 1.22], lean: (rng() - 0.5) * 0.3 }); };
  for (let i = 0; i < 150; i++) { const a = rng() * TAU, r = 0.75 + 5.6 * rng() ** 0.8, x = K[0] + Math.cos(a) * r, z = K[1] + Math.sin(a) * r * 0.85; if (Math.abs(x + 2.4) < 1.1 && z > -26) continue; if (z < duskBrink(x) + 1) continue; lily(x, z, 1); }
  for (let i = 0; i < 44; i++) { const z = 24 - rng() * 54, side = rng() < 0.5 ? -1 : 1, x = 1.2 + side * (1.6 + rng() * 9); lily(x, z, 0.8); }
  // Ivy: curtains off the wall tops and arches.
  const TINT = [[0.74, 0.62, 0.36], [0.60, 0.66, 0.36], [0.86, 0.50, 0.30]];
  const ivy = (x0, z0, x1, z1, y, drop) => { const q = [[0, 0.02, 0.42, 0.99], [0.36, 0.02, 0.98, 0.99]][rng() < 0.5 ? 0 : 1]; hanging(B.vine, [OX + x0, y, OZ + z0], [OX + x1, y + (rng() - 0.5) * 0.2, OZ + z1], drop, q, { sway: 0.05, tint: TINT[Math.floor(rng() * 3)], ao: 0.95 }); };
  for (let i = 0; i < 26; i++) { const z = -100 - rng() * 35, x = -DUSK.ARCADE_X + 0.52, w = 0.9 + rng() * 0.8; ivy(x, z, x, z - w, Y + 5.5 + rng() * 2.0, 1.4 + rng() * 2.6); }
  for (let i = 0; i < 16; i++) { const z = -100 - rng() * 35, x = DUSK.ARCADE_X - 0.52, w = 0.9 + rng() * 0.8; ivy(x, z, x, z - w, Y + 5.2 + rng() * 0.9, 1.0 + rng() * 2.0); }
  for (let i = 0; i < 24; i++) { const x = -16 + rng() * 32, z = DUSK.TERRACE.z1 + 0.62, w = 0.9 + rng() * 0.9; if (Math.abs(x) < 8 && rng() < 0.5) continue; ivy(x, z, x + w, z, Y + 5.3 + rng() * 2.4, 1.2 + rng() * 2.4); }
  for (let i = 0; i < 20; i++) { const x = -17 + rng() * 34, z = DUSK.TERRACE.z0 + 0.06, w = 1 + rng(); if (Math.abs(x) < 3.4) continue; ivy(x, z, x + w, z, Y + 1.2 + rng() * 3.4 - 3 * smooth(6, 16, x), 1.8 + rng() * 3.0); }
  const T = DUSK.TOWER; for (let i = 0; i < 12; i++) { const o = -3.4 + rng() * 6; ivy(T.x - T.half - 0.08, T.z + o, T.x - T.half - 0.08, T.z + o + 1.2, 5.5 + rng() * 6, 2.4 + rng() * 3); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -36 - rng() * 32; ivy(s * 2.74, z, s * 2.74, z - 1.1, duskDeckHeight(z) - 0.15, 1.6 + rng() * 2.8); }
}

export function buildDuskArchitecture(B, lights, glows) {
  const rng = createRng(20231);
  buildGroundworks(B);
  buildFieldWall(B.field);
  buildBridge(B, rng);
  buildTower(B, glows, rng);
  buildStair(B, rng);
  buildCourt(B, lights, glows, rng);
  for (const t of DUSK_TREES) deadTree(B.bark, t);
  buildGrowth(B, rng);

  const RP = DUSK.RETURN_PORTAL, g = {};
  for (const k of ['necroPortalFrame', 'necroPortalGlyphs', 'necroWroughtIron', 'necroBell', 'necroSlate', 'necroWater']) g[k] = new GeoBuilder(`dusk_${k}`, null);
  emitStarPortalArch(g, RP.x, RP.y, RP.z, -1, { backStele: false, withWater: true });
  B.portalFrame.set({}).absorb(g.necroPortalFrame); B.portalGlyphs.set({}).absorb(g.necroPortalGlyphs);
  B.iron.set({}).absorb(g.necroWroughtIron); B.bronze.set({}).absorb(g.necroBell); B.portalSlate.set({ moss: 0.25 }).absorb(g.necroSlate);
  for (const s of [-1, 1]) {
    glows.push({ x: RP.x + s * 1.96, y: RP.y + 1.06, z: RP.z - 0.64, size: 0.12, kind: 0, c: [1, 1, 1] }, { x: RP.x + s * 1.96, y: RP.y + 1.06, z: RP.z - 0.64, size: 1.0, kind: 1, c: [0.40, 0.16, 0.045] });
    lights.addWarm(RP.x + s * 1.96, RP.y + 1.35, RP.z - 0.9, 7, 0.6);
  }
  return { veil: g.necroWater };
}
