// People of «Алый Предел», modelled in the round: the knight in the pointed hat, the Свечница with her
// five candles, the mourner over the bowl and the blades left standing in the grass.
// Local space of a figure: metres, +y up, +z where it looks, +x its right hand. Each part is tagged with
// a bone through the batch's `hang` runs, so one shader can walk, turn and sway all of them.
import { createRng } from '../../utils/rng.js';
import { ball, clamp, curve, egg, emitSculpt, len3, lerp, polygonise, rod, smax, smin, smooth } from '../forest/sculpt.js';
import { Batch } from '../forest/forestBatch.js';
import { DUSK, DUSK_ORIGIN, DUSK_SWORDS, duskNoise, duskTerrain } from '../duskState.js';

const PI = Math.PI, TAU = PI * 2;
const bump = (v, c, w) => { const q = Math.abs(v - c) / w; return q >= 1 ? 0 : (1 - q * q) * (1 - q * q); };
const table = (rows, y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((v, k) => lerp(v, b[k + 1], t)); };
const same = (p) => p;
const outward = (cx = 0, cz = 0) => (p) => [p[0] - cx, 0.02, p[2] - cz];

/** Move everything `draw` emits: rotate about x (tip), then y (yaw), scale, translate. */
function placed(b, { x, y, z, yaw = 0, tip = 0, az = 0, s = 1 }, draw) {
  const from = b.n; draw();
  // Lean by `tip` towards azimuth `az` after turning by yaw.
  const cy = Math.cos(yaw), sy = Math.sin(yaw), kx = Math.sin(az), kz = -Math.cos(az), c = Math.cos(tip), q = Math.sin(tip);
  const turn = (v) => { const p = [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy], d = kx * p[0] + kz * p[2]; return [p[0] * c + (-kz * p[1]) * q + kx * d * (1 - c), p[1] * c + (kz * p[0] - kx * p[2]) * q, p[2] * c + kx * p[1] * q + kz * d * (1 - c)]; };
  for (let i = from; i < b.n; i++) {
    const k = i * 3, p = turn([b.pos[k], b.pos[k + 1], b.pos[k + 2]]), n = turn([b.nor[k], b.nor[k + 1], b.nor[k + 2]]);
    b.pos[k] = x + p[0] * s; b.pos[k + 1] = y + p[1] * s; b.pos[k + 2] = z + p[2] * s; b.nor.set(n, k);
  }
}

// ---------------------------------------------------------------------------------------- pieces
/** Greatsword standing on its point: tip at y = 0, blade edge along x. */
export function greatsword(b, len = 1.52, { rust = 0, wide = 0.062 } = {}) {
  const g = len * 0.70, steel = rust ? [1.15, 0.72, 0.52] : [2.0, 1.86, 1.96], dark = rust ? [0.75, 0.52, 0.42] : [0.72, 0.66, 0.74];
  // Blade: flat hexagon with a fuller, notched along the edges.
  const sec = [[-1, 0], [-0.62, 0.0095], [-0.20, 0.0105], [-0.12, 0.0060], [0.12, 0.0060], [0.20, 0.0105], [0.62, 0.0095], [1, 0], [0.62, -0.0095], [0.20, -0.0105], [0.12, -0.0060], [-0.12, -0.0060], [-0.20, -0.0105], [-0.62, -0.0095], [-1, 0]];
  b.set({ tint: steel, ao: 1 });
  b.skin(26, sec.length - 1, (i, j) => {
    const t = i / 26, y = t * g, w = wide * (0.88 + 0.12 * t) * smooth(-0.05, 0.10, t) * (1 - 0.05 * (duskNoise(y * 26 + len * 50, sec[j][0] > 0 ? 3 : 8) > 0.62 ? 1 : 0) * Math.abs(sec[j][0])), stain = duskNoise(y * 7 + len * 31, j * 0.4);
    return { p: [sec[j][0] * w, y, sec[j][1] * (t < 0.06 ? t / 0.06 : 1)], uv: [j * 0.06, y * 1.7], shade: 0.74 + 0.34 * stain, ao: Math.abs(sec[j][0]) < 0.15 ? 0.62 : 1 };
  }, (p) => [p[0] * 0.02, 0, p[2]], { wrap: true });
  b.set({ tint: dark });
  // Guard: two drooping wings and a round boss with an eye.
  for (const s of [-1, 1]) { const P = curve([[0, g + 0.045, 0], [s * 0.060, g + 0.050, 0], [s * 0.115, g + 0.018, 0], [s * 0.158, g - 0.046, 0]], 4); b.tube(P, P.map((_, i) => lerp(0.030, 0.004, (i / (P.length - 1)) ** 0.8)), { sides: 8, u: 0.4, v: 0.5, wob: (i, a) => 1 + 0.35 * Math.cos(a * 2) }); }
  const disc = (z, sg) => { b.skin(4, 18, (i, j) => { const r = [0.055, 0.052, 0.034, 0.030, 0][i], h = [0, 0.012, 0.014, 0.007, 0.009][i], a = j / 18 * TAU; return { p: [Math.cos(a) * r, g + 0.012 + Math.sin(a) * r, z + sg * h], uv: [Math.cos(a) * 0.1, Math.sin(a) * 0.1], ao: i === 3 ? 0.4 : 1 }; }, () => [0, 0, sg], { wrap: true }); };
  disc(0.016, 1); disc(-0.016, -1);
  b.set({ tint: rust ? [0.5, 0.36, 0.3] : [0.42, 0.34, 0.36] });
  const G = len - g; b.lathe(0, g + 0.045, 0, [[0.017, 0], [0.0195, G * 0.10], [0.0165, G * 0.20], [0.0195, G * 0.32], [0.0165, G * 0.44], [0.0195, G * 0.56], [0.0155, G * 0.72]], 10, { u: 0.4, v: 0.3 });
  b.set({ tint: dark }); b.lathe(0, g + 0.045 + G * 0.70, 0, [[0.016, 0], [0.034, 0.018], [0.040, 0.034], [0.026, 0.050], [0.010, 0.082], [0.001, 0.092]], 10, { u: 0.4, v: 0.3 });
  b.set({});
}

/** Tall felt hat with a wide crooked brim. The brim lies at y = 0. */
export function witchHat(b, { brim = 0.50, crown = 0.80, r = 0.112, seed = 1, bend = [0.10, -0.10], tint = [1, 1, 1], cross = false, droop = 1 } = {}) {
  const C = 60, wave = (a, k) => (0.050 * Math.sin(a * 2 + seed) + 0.018 * Math.sin(a * 5 + seed * 2.1)) * k ** 2.2 * droop - 0.085 * k ** 1.7 * droop + 0.055 * Math.cos(a - 0.5) * k * k * droop;
  const edge = (a) => brim * (1 + 0.05 * Math.sin(a * 3 + seed) + 0.025 * Math.sin(a * 11 + seed * 3) + 0.03 * (duskNoise(a * 6 + seed * 9, seed) - 0.5));
  b.set({ tint });
  for (const s of [1, -1]) b.skin(9, C, (i, j) => { const k = i / 9, a = j / C * TAU, R = lerp(r * 0.96, edge(a), k); return { p: [Math.cos(a) * R, wave(a, k) + s * 0.007 * (1 - k * 0.75), Math.sin(a) * R], uv: [a / TAU * 5, R * 2.2], ao: s > 0 ? 0.55 + 0.45 * smooth(0, 0.35, k) : 0.42 }; }, () => [0, s, 0], { wrap: true });
  // Crown: slumps, creases and points somewhere of its own accord.
  const R = 26; b.skin(R, 40, (i, j) => {
    const t = i / R, a = j / 40 * TAU, y = t * crown, fold = 0.055 * Math.sin(t * 34 + a * 0.9 + seed) * t * (1 - t) * 1.6 + 0.10 * bump(t, 0.40, 0.09) * Math.cos(a - 1.2) - 0.12 * bump(t, 0.62, 0.06) * Math.cos(a - 2.6);
    const k = r * lerp(1.04, 0.045, t ** 0.80) * (1 + fold + 0.03 * Math.sin(a * 3 + t * 9)), bx = bend[0] * smooth(0.25, 1, t) + 0.030 * bump(t, 0.52, 0.2), bz = bend[1] * smooth(0.2, 1, t) - 0.028 * bump(t, 0.75, 0.2);
    return { p: [bx + Math.cos(a) * k, y - 0.05 * smooth(0.8, 1, t) * Math.abs(bend[1]) * 5, bz + Math.sin(a) * k], uv: [a / TAU * 2, y * 1.9], ao: 0.62 + 0.38 * smooth(0, 0.08, t) - 0.20 * bump(t, 0.62, 0.05), shade: 0.9 + 0.25 * Math.max(0, fold * 8) };
  }, outward(bend[0] * 0.3, bend[1] * 0.3), { wrap: true });
  b.set({ tint: tint.map((c) => c * 0.45) }); b.lathe(0, 0.012, 0, [[r * 1.05, 0], [r * 1.085, 0.006], [r * 1.02, 0.040], [r * 0.98, 0.044]], 28, { u: 3, v: 0.4 });
  if (cross) { b.set({ tint: [7.0, 2.2, 1.7] }); const z = r * 0.99; for (const [w, h, y] of [[0.0055, 0.036, 0.080], [0.021, 0.0055, 0.086], [0.010, 0.0045, 0.052]]) b.box([0.018, y, z - (y - 0.03) * 0.13], [w, h, 0.004], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1); }
  b.set({});
}

/** One lock of hair: flat tapering tube through authored points. */
function lock(b, pts, r, { u0 = 0, sway = 0.0, sides = 5, ao = 0.9 } = {}) {
  const P = curve(pts, 3), n = P.length - 1; let from = b.n;
  b.tube(P, P.map((_, i) => r * (0.75 + 0.6 * Math.sin(Math.min(1, i / n * 1.6) * PI * 0.5)) * (1 - (i / n) ** 2.2 * 0.92)), { sides, u: 0.16, v: 0.55, sway: (t) => sway * t * t, ao: (i, t) => ao * (0.55 + 0.45 * t) });
  for (; from < b.n; from++) b.uv[from * 2] += u0;
}

// ---------------------------------------------------------------------------------------- the knight
const GRIP = [0.470, 0, 0.205];
function knightField(x, y, z) {
  const ax = Math.abs(x);
  // Cuirass: narrow waist, proud chest, one keel down the middle.
  let d = egg(x, y, z, 0, 1.355, 0.000, 0.172, 0.190, 0.122);
  if (d > 0.62) return d - 0.42;
  d = smin(d, egg(x, y, z, 0, 1.130, 0.004, 0.122, 0.150, 0.094), 0.075);
  d = smin(d, egg(ax, y, z, 0.060, 1.392, 0.070, 0.080, 0.078, 0.070), 0.045);
  d -= 0.010 * bump(x, 0, 0.020) * (z > 0 ? 1 : 0) * smooth(1.05, 1.15, y) * smooth(1.50, 1.42, y);
  if (d < 0.03) {
    d += 0.0050 * bump(y, 1.232 - 0.16 * ax * ax * 6, 0.0060) + 0.0045 * bump(y, 1.165 - 0.8 * ax * ax, 0.0055);         // plackart lames
    d += 0.0036 * bump(len3(ax - 0.070, y - 1.402), 0.050, 0.0045) * (z > 0 ? 1 : 0);
  }
  d = smin(d, rod(x, y, z, 0, 1.485, -0.004, 0, 1.585, 0.010, 0.098, 0.064), 0.030);                                      // gorget
  d -= 0.007 * (bump(y, 1.520, 0.010) + bump(y, 1.552, 0.010) + bump(y, 1.584, 0.010)) * (len3(x, z) < 0.13 ? 1 : 0);
  // Shoulders: mail over muscle, sloping from the gorget to the caps, and a breastplate wide enough to carry them.
  d = smin(d, rod(ax, y, z, 0.040, 1.545, -0.012, 0.205, 1.462, -0.006, 0.050, 0.058), 0.040);
  d = smin(d, egg(ax, y, z, 0.110, 1.400, 0.018, 0.092, 0.110, 0.092), 0.050);
  // Belt and three flaring faulds over the skirt.
  d = smin(d, Math.max((len3(x / 0.148, z / 0.118) - 1) * 0.12, Math.abs(y - 1.052) - 0.019), 0.012);
  for (let i = 0; i < 3; i++) { const yy = 1.014 - i * 0.040, k = 0.150 + i * 0.020 + (yy - y) * 0.40; d = Math.min(d, Math.max((len3(x / k, z / (k * 0.83)) - 1) * k * 0.85, Math.abs(y - yy) - 0.027)); }
  d = Math.min(d, egg(x, y, z, 0.0, 1.052, 0.122, 0.030, 0.026, 0.014));
  // Pauldrons: a cap and two lames sliding beneath it.
  for (let i = 0; i < 3; i++) d = smin(d, Math.max(egg(ax, y, z, 0.220 + i * 0.018, 1.484 - i * 0.044, -0.002, 0.100 - i * 0.008, 0.078, 0.102 - i * 0.007), 1.446 - i * 0.044 - y), 0.004);
  d -= 0.006 * bump(len3((ax - 0.220) / 1.0, (y - 1.49) / 0.9, z / 1.0), 0.088, 0.010) * (ax > 0.2 ? 1 : 0);
  const arm = (s, sh, el, wr) => {
    const X = x * s; if (X < 0.10) return 9;
    let a = rod(X, y, z, ...sh, ...el, 0.058, 0.047);
    a = smin(a, rod(X, y, z, ...el, ...wr, 0.051, 0.036), 0.010);
    const t = clamp(((X - el[0]) * (wr[0] - el[0]) + (y - el[1]) * (wr[1] - el[1]) + (z - el[2]) * (wr[2] - el[2])) / ((wr[0] - el[0]) ** 2 + (wr[1] - el[1]) ** 2 + (wr[2] - el[2]) ** 2), 0, 1);
    if (a < 0.03) { a += 0.0040 * (bump(t, 0.34, 0.03) + bump(t, 0.62, 0.03)); a -= 0.010 * bump(t, 0.90, 0.09); }
    a = smin(a, ball(X, y, z, ...el, 0.056), 0.006);                                                                      // couter with its fluted wing
    a = Math.min(a, egg(X, y, z, el[0] + 0.030, el[1] + 0.004, el[2] - 0.010, 0.016, 0.066, 0.062));
    return smin(a, rod(X, y, z, el[0] + 0.02, el[1], el[2] - 0.045, el[0] + 0.050, el[1] - 0.006, el[2] - 0.100, 0.024, 0.004), 0.010);
  };
  d = Math.min(d, arm(1, [0.236, 1.436, -0.002], [0.408, 1.235, -0.045], [0.468, 1.160, 0.165]));
  d = Math.min(d, arm(-1, [0.236, 1.436, -0.002], [0.335, 1.195, -0.030], [0.312, 0.950, 0.050]));
  // Right gauntlet closed round the grip, left one hanging half open.
  const gx = x - GRIP[0], gz = z - GRIP[2], gr = len3(gx, gz);
  if (x > 0.36 && y > 1.06 && y < 1.26) {
    d = smin(d, egg(x, y, z, 0.478, 1.160, 0.178, 0.036, 0.047, 0.036), 0.010);
    for (let i = 0; i < 4; i++) d = smin(d, Math.max(len3(gr - 0.029, y - 1.124 - i * 0.0235) - 0.0125, -gz - 0.028), 0.0030);
    d = smin(d, rod(x, y, z, 0.444, 1.205, 0.180, 0.462, 1.232, 0.236, 0.0145, 0.0110), 0.004);
  }
  if (x < -0.22 && y < 0.98) {
    d = smin(d, egg(x, y, z, -0.306, 0.895, 0.066, 0.026, 0.050, 0.040), 0.012);
    for (let i = 0; i < 4; i++) { const z0 = 0.036 + i * 0.0205; d = smin(d, rod(x, y, z, -0.302, 0.868, z0, -0.300, 0.812, z0 + 0.008, 0.0130, 0.0115), 0.0030); d = smin(d, rod(x, y, z, -0.300, 0.812, z0 + 0.008, -0.280, 0.778, z0 + 0.010, 0.0115, 0.0085), 0.0030); }
    d = smin(d, rod(x, y, z, -0.292, 0.900, 0.104, -0.278, 0.846, 0.124, 0.0125, 0.0090), 0.006);
  }
  return d;
}
function faceField(sx, y, z) {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, 1.742, 0.012, 0.070, 0.108, 0.088);
  d = smin(d, egg(x, y, z, 0, 1.668, 0.058, 0.030, 0.026, 0.030), 0.036);
  d = smin(d, egg(x, y, z, 0.040, 1.722, 0.058, 0.026, 0.022, 0.026), 0.024);
  d = smin(d, rod(x, y, z, 0, 1.768, 0.094, 0, 1.722, 0.116, 0.0080, 0.0115), 0.012);
  d = smax(d, -egg(x, y, z, 0.031, 1.762, 0.108, 0.020, 0.012, 0.018), 0.010);
  d = smin(d, egg(x, y, z, 0, 1.6985, 0.094, 0.0200, 0.0062, 0.0100), 0.005);
  d = smin(d, egg(x, y, z, 0, 1.6885, 0.0930, 0.0170, 0.0068, 0.0095), 0.004);
  d = smax(d, -rod(x, y, z, 0, 1.6938, 0.107, 0.019, 1.6922, 0.098, 0.0018, 0.0010), 0.0015);
  return smin(d, rod(x, y, z, 0, 1.690, -0.010, 0, 1.560, -0.012, 0.050, 0.054), 0.026);
}
const sculpt = (b, field, lo, hi, step, tint, uvScale, extra = {}) => emitSculpt(b, polygonise(field, lo, hi, step), field, same, same, (p, ao, g) => ({ tint: typeof tint === 'function' ? tint(p, ao, g) : tint, uv: Math.abs(g[0]) > 0.6 ? [p[2] * uvScale, p[1] * uvScale] : [p[0] * uvScale, p[1] * uvScale] }), { near: step * 1.4, far: step * 5, ...extra });

export function buildKnight() {
  const B = { plate: new Batch(), cloth: new Batch(), hair: new Batch(), pale: new Batch() }, rng = createRng(1187), all = (i) => { for (const b of Object.values(B)) b.hang(i, 0, 0); };
  all(0);
  sculpt(B.plate, knightField, [-0.48, 0.74, -0.24], [0.56, 1.66, 0.29], 0.0125, (p, ao) => { const k = 0.72 + 0.5 * duskNoise(p[0] * 26 + 5, p[1] * 22) * ao; return [1.36 * k, 1.28 * k, 1.42 * k]; }, 2.6);
  // Gown: long knife folds, the hem worn to threads by the grass.
  const C = 96, R = 30, HEM = Array.from({ length: C + 1 }, (_, j) => 0.012 + 0.075 * duskNoise((j % C) * 0.55, 3) ** 2);
  B.cloth.set({ tint: [0.80, 0.72, 1.0] });
  B.cloth.skin(R, C, (i, j) => {
    const t = i / R, a = j / C * TAU, y = lerp(1.045, HEM[j], t), k = t ** 0.85, fold = Math.sin(a * 11 + 0.8 * Math.sin(a * 3)) * 0.6 + Math.sin(a * 17 + 1.3) * 0.4;
    const r = lerp(0.128, 0.335, 0.30 * smooth(0, 0.25, t) + 0.70 * k) * (1 + 0.115 * fold * smooth(0.04, 0.6, t)) + 0.05 * k * k * Math.max(0, -Math.sin(a));
    const x = Math.cos(a) * r * 1.04, z = Math.sin(a) * r * 0.90 - 0.03 * t;
    return { p: [x, y, z], uv: [a / TAU * 4, y * 1.35], ao: (0.52 + 0.48 * smooth(-0.9, 0.7, fold)) * (0.55 + 0.45 * smooth(0, 0.12, t)), shade: 1 + 0.35 * smooth(0.2, 1, fold) };
  }, outward(), { wrap: true });
  for (let v = 0; v < B.cloth.n; v++) B.cloth.aux[v * 4 + 1] = 255 * 0.10 * smooth(0.7, 0.05, B.cloth.pos[v * 3 + 1]);
  // Sword-belt tail.
  B.plate.set({ tint: [0.42, 0.32, 0.32] }); B.plate.tube(curve([[-0.060, 1.045, 0.118], [-0.075, 0.95, 0.150], [-0.070, 0.80, 0.172], [-0.092, 0.62, 0.205]], 4), Array(13).fill(0.012), { sides: 5, u: 0.2, v: 0.5 });
  placed(B.plate, { x: GRIP[0], y: -0.17, z: GRIP[2], yaw: 0.10 }, () => greatsword(B.plate, 1.60));
  B.plate.set({});

  all(1);
  sculpt(B.pale, faceField, [-0.11, 1.55, -0.12], [0.11, 1.87, 0.15], 0.0085, [1.28, 1.02, 0.98], 3);
  placed(B.cloth, { x: 0, y: 1.812, z: -0.004, tip: 0.10, az: 0.25 }, () => witchHat(B.cloth, { brim: 0.60, crown: 0.90, r: 0.150, seed: 1.7, bend: [0.13, -0.16], tint: [0.86, 0.80, 1.06] }));
  // Long hair falling out from under the brim; a few strands across the eyes.
  for (let i = 0; i < 84; i++) {
    const a = 0.66 + (i / 84) * (TAU - 1.32) + (rng() - 0.5) * 0.12, front = Math.abs(Math.sin(a)) < 1 ? smooth(0.2, 0.9, Math.cos(a)) : 0, cx = Math.sin(a), cz = Math.cos(a), L = 0.40 + rng() * 0.34 - 0.20 * front, w = 1 + rng() * 0.25;
    lock(B.hair, [[cx * 0.074, 1.835, cz * 0.082], [cx * 0.096 * w, 1.74, cz * 0.098 * w + 0.004], [cx * 0.115 * w + (rng() - 0.5) * 0.03, 1.60, cz * 0.115 * w + 0.022 * front], [cx * (0.150 + 0.03 * rng()), 1.60 - L * 0.45, cz * (0.140 + 0.03 * rng()) + 0.045 * front], [cx * (0.150 + 0.09 * rng()), 1.60 - L, cz * (0.145 + 0.07 * rng()) + 0.050 * front]], 0.0135 + rng() * 0.010, { u0: rng(), sway: 0.09, ao: 0.95 });
  }
  for (const [x0, x1, l] of [[-0.030, -0.052, 0.17], [-0.012, -0.030, 0.11], [0.022, 0.044, 0.15], [0.040, 0.066, 0.22], [0.004, 0.012, 0.075]]) lock(B.hair, [[x0, 1.835, 0.088], [x0 * 1.05, 1.785, 0.108], [x1, 1.785 - l * 0.55, 0.116], [x1 * 1.12, 1.785 - l, 0.108]], 0.0075, { u0: rng(), sway: 0.03 });
  return B;
}

// ---------------------------------------------------------------------------------------- the Свечница
/** Five candle flames in the space of the raised arm: [x, y, z]. */
export const CANDLE_TIPS = [];
const HAND = [0.405, 1.170, 0.330];
function gripField(x, y, z) {
  // Bony hand round the stem.
  const gx = x - HAND[0], gz = z - HAND[2], r = len3(gx, gz);
  let d = rod(x, y, z, 0.270, 1.150, 0.170, 0.372, 1.166, 0.290, 0.026, 0.019);
  d = smin(d, egg(x, y, z, 0.386, 1.172, 0.302, 0.024, 0.038, 0.026), 0.012);
  for (let i = 0; i < 4; i++) { d = smin(d, Math.max(len3(r - 0.023, y - 1.140 - i * 0.0190) - 0.0082 - 0.0024 * bump(Math.atan2(gz, gx), 0.9, 0.5), -gz - 0.020), 0.0025); }
  return smin(d, rod(x, y, z, 0.374, 1.205, 0.312, 0.398, 1.232, 0.352, 0.0095, 0.0065), 0.004);
}
function daggerHandField(x, y, z) {
  let d = rod(x, y, z, -0.235, 1.090, 0.190, -0.075, 1.045, 0.292, 0.027, 0.019);
  d = smin(d, egg(x, y, z, -0.030, 1.030, 0.312, 0.040, 0.026, 0.026), 0.014);
  for (let i = 0; i < 4; i++) { const o = i * 0.0165; d = smin(d, rod(x, y, z, -0.022 + o, 1.022 - o * 0.4, 0.332, 0.000 + o, 0.986 - o * 0.45, 0.336, 0.0085, 0.0075), 0.003); d = smin(d, rod(x, y, z, 0.000 + o, 0.986 - o * 0.45, 0.336, -0.012 + o, 0.972 - o * 0.4, 0.306, 0.0075, 0.0055), 0.003); }
  return smin(d, rod(x, y, z, -0.048, 1.040, 0.334, -0.026, 0.998, 0.352, 0.0090, 0.0065), 0.004);
}

export function buildBearer() {
  const B = { plate: new Batch(), cloth: new Batch(), hair: new Batch(), pale: new Batch(), shawl: new Batch() }, rng = createRng(733), all = (i) => { for (const b of Object.values(B)) b.hang(i, 0, 0); };
  CANDLE_TIPS.length = 0;
  const MASS = [[0.70, 0.250, 0.190, 0.030], [0.95, 0.272, 0.222, 0.036], [1.18, 0.268, 0.222, 0.030], [1.38, 0.246, 0.192, 0.012], [1.50, 0.206, 0.160, -0.002], [1.60, 0.142, 0.128, 0.004], [1.72, 0.112, 0.116, 0.014], [1.88, 0.098, 0.102, 0.010]];
  all(0);
  // One fall of hair from hat to hip; nobody has seen a face behind it.
  const C = 104, R = 30, tail = (j) => 0.70 + 0.30 * duskNoise((j % C) * 0.42, 5) + 0.10 * duskNoise((j % C) * 1.9, 9);
  B.hair.set({});
  B.hair.skin(R, C, (i, j) => {
    const a = j / C * TAU, t = i / R, y = lerp(1.88, tail(j), t), [rx, rz, oz] = table(MASS, y), s = Math.sin(a * 21 + 1.7 * Math.sin(a * 4 + y * 3)) * 0.6 + Math.sin(a * 37 + y * 5) * 0.4;
    const k = 1 + 0.050 * s * smooth(0.02, 0.35, t) + 0.05 * smooth(0.75, 1, t) * (duskNoise((j % C) * 0.8, 2) - 0.4);
    return { p: [Math.cos(a) * rx * k, y, Math.sin(a) * rz * k + oz], uv: [a / TAU * 5 + 0.03 * Math.sin(y * 9), y * 1.25], ao: (0.48 + 0.52 * smooth(-0.8, 0.8, s)) * (0.5 + 0.5 * smooth(0, 0.10, t)) };
  }, outward(0, 0.02), { wrap: true });
  for (let v = 0; v < B.hair.n; v++) B.hair.aux[v * 4 + 1] = 255 * 0.16 * smooth(1.35, 0.72, B.hair.pos[v * 3 + 1]);
  for (let i = 0; i < 62; i++) {
    const a = rng() * TAU, y = 1.55 - rng() * 0.45, [rx, rz, oz] = table(MASS, y), c = Math.cos(a), s = Math.sin(a), L = 0.35 + rng() * 0.55, fly = rng() < 0.3 ? 0.10 : 0.03;
    lock(B.hair, [[c * rx * 0.96, y, s * rz * 0.96 + oz], [c * (rx + 0.015), y - L * 0.35, s * (rz + 0.015) + oz], [c * (rx + fly * 0.7), y - L * 0.7, s * (rz + fly * 0.7) + oz], [c * (rx + fly), y - L, s * (rz + fly) + oz]], 0.008 + rng() * 0.009, { u0: rng(), sway: 0.22, sides: 4 });
  }
  // Mourning shawl: slipped off the right shoulder, fringed.
  const SC = 40, SR = 14, ang = (j) => lerp(2.18, 5.55, j / SC), low = (a) => 0.99 + 0.13 * Math.cos((a - 3.3) * 1.3) * -1 + 0.03 * Math.sin(a * 7), shawl = (i, j, o = 0) => {
    const a = ang(j), t = i / SR, y = lerp(1.585 - 0.05 * Math.abs(Math.cos(a)), low(a), t), [rx, rz, oz] = table(MASS, y), f = Math.sin(a * 9 + y * 4) * 0.012 * smooth(0.1, 0.7, t), e = 0.030 + 0.026 * smooth(0, 0.6, t) + f + o;
    return [Math.cos(a) * (rx + e), y, Math.sin(a) * (rz + e) + oz];
  };
  B.shawl.set({ tint: [1.05, 1.0, 1.12] });
  B.shawl.skin(SR, SC, (i, j) => { const p = shawl(i, j), t = i / SR; return { p, uv: [ang(j) * 0.80, p[1] * 2.9], ao: 0.62 + 0.38 * smooth(0, 0.15, t) * (0.8 + 0.2 * Math.sin(ang(j) * 9 + p[1] * 4)) }; }, outward(0, 0.02));
  for (let v = 0; v < B.shawl.n; v++) B.shawl.aux[v * 4 + 1] = 255 * 0.10 * smooth(1.35, 0.95, B.shawl.pos[v * 3 + 1]);
  B.shawl.set({ tint: [0.52, 0.50, 0.58] });
  for (let j = 0; j < 118; j++) { const q = j / 118 * SC, i = Math.floor(q), a = shawl(SR, i, 0.002), c = shawl(SR, i + 1, 0.002), t = q - i, p = a.map((v, k) => lerp(v, c[k], t)), l = 0.10 + rng() * 0.08, o = B.shawl.n, w = 0.0035, dx = -p[2], dz = p[0], dl = Math.hypot(dx, dz) || 1, n = [p[0], 0.1, p[2]]; for (const [s, y, sw] of [[-1, 0, 0.10], [1, 0, 0.10], [0.4, -l, 0.24], [-0.4, -l, 0.24]]) B.shawl.v(p[0] + dx / dl * w * s, p[1] + y + 0.004, p[2] + dz / dl * w * s, ...n, 0.10 + j * 0.013, 0.2 + y, 0.85, sw); B.shawl.t(o, o + 2, o + 1); B.shawl.t(o, o + 3, o + 2); }
  // Skirt in tatters.
  const K = 88, torn = (j) => 0.42 + 0.26 * duskNoise((j % K) * 0.50, 12) + 0.16 * (((j % K) * 7) % 5) / 5 * duskNoise((j % K) * 0.9, 4);
  B.cloth.set({ tint: [1.05, 1.02, 1.75] });
  B.cloth.skin(16, K, (i, j) => { const a = j / K * TAU, t = i / 16, y = lerp(1.02, torn(j), t), f = Math.sin(a * 13 + 0.7 * Math.sin(a * 5)), r = lerp(0.215, 0.285, t) * (1 + 0.075 * f * smooth(0.1, 0.8, t)); return { p: [Math.cos(a) * r, y, Math.sin(a) * r * 0.86 + 0.02], uv: [a / TAU * 3, y * 1.5], ao: 0.5 + 0.5 * smooth(-0.8, 0.6, f), shade: 0.85 + 0.5 * smooth(0.3, 1, f) }; }, outward(0, 0.02), { wrap: true });
  for (let v = 0; v < B.cloth.n; v++) B.cloth.aux[v * 4 + 1] = 255 * 0.22 * smooth(0.95, 0.45, B.cloth.pos[v * 3 + 1]);
  B.pale.set({ tint: [1.5, 1.45, 1.9] }); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + 0.1, y = 0.80 + 0.05 * Math.sin(i * 2.4); B.pale.lathe(Math.cos(a) * 0.262, y, Math.sin(a) * 0.226 + 0.02, [[0.001, -0.013], [0.009, -0.007], [0.011, 0], [0.007, 0.008], [0.001, 0.012]], 6); }

  all(1);
  placed(B.cloth, { x: 0, y: 1.812, z: 0.004, tip: 0.06, az: -0.3 }, () => witchHat(B.cloth, { brim: 0.40, crown: 0.72, r: 0.132, seed: 4.4, bend: [-0.02, -0.035], tint: [0.80, 0.80, 1.18], cross: true, droop: 0.45 }));

  all(2);
  // Raised arm: ragged sleeve, thin hand, and the light itself.
  B.cloth.set({ tint: [0.78, 0.76, 1.15] });
  B.cloth.skin(8, 18, (i, j) => { const t = i / 8, a = j / 18 * TAU, c = curve([[0.150, 1.360, 0.050], [0.215, 1.215, 0.095], [0.300, 1.145, 0.205], [0.352, 1.150, 0.272]], 1), q = t * 3, k = Math.min(2, Math.floor(q)), m = c[k].map((v, n) => lerp(v, c[k + 1][n], q - k)), r = lerp(0.062, 0.050, t) * (1 + 0.08 * Math.sin(a * 6)) - (i === 8 ? 0.004 * (j % 3) : 0); return { p: [m[0] + Math.cos(a) * r * 0.75, m[1] + Math.sin(a) * r, m[2] - Math.cos(a) * r * 0.6], uv: [a / TAU, t * 0.6], ao: 0.8 }; }, (p) => { const t = clamp((p[2] - 0.05) / 0.222, 0, 1); return [p[0] - lerp(0.150, 0.352, t), p[1] - lerp(1.33, 1.14, smooth(0, 0.6, t)), p[2] - lerp(0.05, 0.272, t)]; }, { wrap: true });
  sculpt(B.pale, gripField, [0.24, 1.09, 0.13], [0.46, 1.27, 0.39], 0.0066, [1.05, 0.90, 0.86], 6);
  const [hx, hy, hz] = HAND, I = B.plate; I.set({ tint: [1.10, 0.92, 0.74] });
  I.lathe(hx, hy - 0.215, hz, [[0.001, 0], [0.082, 0.002], [0.086, 0.010], [0.060, 0.026], [0.030, 0.042], [0.017, 0.062], [0.024, 0.080], [0.014, 0.098], [0.0125, 0.150], [0.0125, 0.300], [0.024, 0.318], [0.030, 0.334], [0.016, 0.352], [0.012, 0.380]], 16, { u: 2, v: 0.4 });
  const pan = (x, y, z, h) => {
    I.set({ tint: [1.10, 0.92, 0.74] }); I.lathe(x, y - 0.012, z, [[0.006, 0], [0.014, 0.006], [0.046, 0.014], [0.050, 0.020], [0.044, 0.019], [0.018, 0.012], [0.018, 0.030], [0.013, 0.032]], 14, { u: 1.4, v: 0.3 });
    const w = B.pale, r = 0.0135; w.set({ tint: [0.42, 0.10, 0.10], warm: 0.05 });
    w.lathe(x, y + 0.008, z, [[r * 1.25, 0], [r * 1.05, 0.010], [r, h * 0.5]], 9); w.set({ tint: [0.95, 0.24, 0.16], warm: 0.28 }); w.lathe(x, y + 0.008, z, [[r, h * 0.5], [r * 0.97, h - 0.008], [r * 0.8, h], [r * 0.3, h - 0.004], [0.0001, h - 0.006]], 9);
    // Wax has been running down for three hundred years.
    for (let i = 0; i < 6; i++) { const a = rng() * TAU, c = Math.cos(a), s = Math.sin(a), l = 0.05 + rng() * 0.10; w.set({ tint: [0.50, 0.12, 0.11], warm: 0.06 }); w.tube([[x + c * r, y + h * (0.55 + 0.4 * rng()), z + s * r], [x + c * r * 1.25, y + 0.03, z + s * r * 1.25], [x + c * 0.043, y + 0.013, z + s * 0.043], [x + c * 0.051, y - 0.010, z + s * 0.051], [x + c * 0.050, y - l, z + s * 0.050]], [0.0030, 0.0045, 0.0050, 0.0042, 0.0008], { sides: 5 }); }
    CANDLE_TIPS.push([x, y + 0.008 + h + 0.018, z]);
  };
  pan(hx, hy + 0.170, hz, 0.215);
  for (const [a, r, up, h] of [[0.15, 0.108, 0.105, 0.170], [PI + 0.15, 0.108, 0.105, 0.150], [0.62, 0.196, 0.075, 0.185], [PI + 0.62, 0.196, 0.075, 0.125]]) {
    const c = Math.cos(a), s = Math.sin(a) * -1; I.set({ tint: [1.10, 0.92, 0.74] });
    const P = curve([[hx, hy + 0.098, hz], [hx + c * r * 0.42, hy + 0.045, hz + s * r * 0.42], [hx + c * r * 0.92, hy + 0.035, hz + s * r * 0.92], [hx + c * r * 1.03, hy + up * 0.75, hz + s * r * 1.03], [hx + c * r, hy + up, hz + s * r]], 4);
    I.tube(P, P.map((_, i) => 0.0075 + 0.0025 * bump(i / (P.length - 1), 0.5, 0.12)), { sides: 7, u: 0.3, v: 0.4 }); pan(hx + c * r, hy + up + 0.010, hz + s * r, h);
  }

  all(3);
  B.cloth.set({ tint: [0.95, 0.94, 1.35] });
  B.cloth.skin(6, 16, (i, j) => { const t = i / 6, a = j / 16 * TAU, m = [lerp(-0.255, -0.140, t), lerp(1.190, 1.062, t), lerp(0.090, 0.250, t)], r = lerp(0.070, 0.058, t) * (1 + 0.07 * Math.sin(a * 5)); return { p: [m[0] + Math.cos(a) * r * 0.8, m[1] + Math.sin(a) * r, m[2] + Math.cos(a) * r * -0.5], uv: [a / TAU, t * 0.5], ao: 0.8, shade: i % 2 ? 1.25 : 0.8 }; }, (p) => { const t = clamp((p[2] - 0.09) / 0.16, 0, 1); return [p[0] - lerp(-0.255, -0.140, t), p[1] - lerp(1.190, 1.062, t), p[2] - lerp(0.09, 0.25, t)]; }, { wrap: true });
  sculpt(B.pale, daggerHandField, [-0.27, 0.93, 0.15], [0.07, 1.13, 0.38], 0.0066, [1.18, 0.62, 0.52], 6);
  // Crooked blade sweeping down and out.
  I.set({ tint: [0.6, 0.46, 0.40] }); I.tube(curve([[0.062, 1.062, 0.318], [0.018, 1.016, 0.322], [-0.030, 0.972, 0.326]], 3), Array(7).fill(0.0125), { sides: 8, u: 0.3, v: 0.2, capStart: true });
  I.tube(curve([[0.004, 0.930, 0.327], [-0.040, 0.962, 0.327], [-0.072, 1.004, 0.327]], 3), [0.004, 0.009, 0.011, 0.012, 0.011, 0.009, 0.004], { sides: 6, u: 0.2, v: 0.2 });
  const E = curve([[-0.032, 0.970, 0.327], [-0.085, 0.905, 0.327], [-0.150, 0.842, 0.330], [-0.235, 0.795, 0.334], [-0.345, 0.782, 0.338]], 5); I.set({ tint: [2.0, 1.75, 1.75] });
  I.skin(E.length - 1, 4, (i, j) => { const p = E[i], q = E[Math.min(E.length - 1, i + 1)], o = E[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, t = i / (E.length - 1), w = 0.024 * (1 - t ** 2.4) * (1 + 0.5 * Math.sin(t * PI)) + 0.0006, k = [-1, 0.2, 1, 0.2, -1][j], s = [0, 0.0055, 0, -0.0055, 0][j] * (1 - t * 0.8); return { p: [p[0] - dy / l * w * k, p[1] + dx / l * w * k, p[2] + s], uv: [j * 0.1, t * 0.9], ao: 1 }; }, (p) => [0, 0, p[2] - 0.332 + (p[0] + 0.03) * 0.03], { wrap: true });

  // Stiff thin legs in narrow pointed boots.
  for (const [bone, s] of [[4, -1], [5, 1]]) {
    all(bone); const x = s * 0.092; B.cloth.set({ tint: [0.62, 0.60, 0.92] });
    B.cloth.tube(curve([[x, 0.95, 0.0], [x, 0.62, 0.012], [x, 0.36, -0.004], [x, 0.12, 0.0]], 3), [0.066, 0.063, 0.058, 0.050, 0.046, 0.046, 0.048, 0.042, 0.036, 0.034], { sides: 10, u: 1, v: 0.8 });
    B.plate.set({ tint: [0.34, 0.34, 0.62] });
    B.plate.skin(16, 14, (i, j) => { const t = i / 16, a = j / 14 * TAU, up = t < 0.45, q = up ? t / 0.45 : (t - 0.45) / 0.55; const m = up ? [x, lerp(0.40, 0.058, q), lerp(-0.004, 0.012, q * q)] : [x + s * 0.03 * q, lerp(0.058, 0.026, smooth(0, 0.7, q)) + 0.05 * smooth(0.72, 1, q) ** 2, lerp(0.012, 0.255, q)], rx = up ? lerp(0.050, 0.040, q) : lerp(0.042, 0.0035, q ** 1.5), rz = up ? lerp(0.052, 0.050, q) : 0, ry = up ? 0 : lerp(0.052, 0.0035, q ** 0.8); return { p: up ? [m[0] + Math.cos(a) * rx, m[1], m[2] + Math.sin(a) * rz] : [m[0] + Math.cos(a) * rx, Math.max(0.004, m[1] - Math.sin(a) * ry), m[2] + 0.018 * (1 - q)], uv: [a / TAU, t], ao: 0.85 }; }, (p) => [p[0] - x, p[1] < 0.1 ? (p[1] - 0.05) * 1.5 : 0.01, p[1] < 0.1 ? 0 : p[2]], { wrap: true });
    B.plate.box([x, 0.018, -0.030], [0.028, 0.018, 0.022], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1);
  }
  return B;
}

// ---------------------------------------------------------------------------------------- the mourner and the bowl
function mournerField(sx, y, z) {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, 0.50, -0.34, 0.37, 0.30, 0.31);
  if (len3(x, y - 0.6, z - 0.3) > 1.9) return 0.6;
  d = smin(d, rod(x, y, z, 0, 0.60, -0.30, 0, 1.08, 0.12, 0.285, 0.270), 0.12);
  d = smin(d, egg(x, y, z, 0, 1.115, 0.155, 0.445, 0.195, 0.235), 0.10);
  d = smin(d, rod(x, y, z, 0.23, 0.44, -0.20, 0.35, 0.31, 0.30, 0.200, 0.158), 0.06);
  d = smin(d, rod(x, y, z, 0.35, 0.18, 0.28, 0.27, 0.14, -0.50, 0.140, 0.085), 0.03);
  d = smin(d, rod(x, y, z, 0.420, 1.080, 0.200, 0.575, 0.760, 0.360, 0.125, 0.100), 0.06);
  d = smin(d, rod(x, y, z, 0.575, 0.760, 0.360, 0.430, 0.700, 0.760, 0.100, 0.070), 0.035);
  d = smin(d, rod(x, y, z, 0.430, 0.700, 0.760, 0.250, 0.705, 0.960, 0.072, 0.050), 0.03);
  for (let i = 0; i < 4; i++) d = smin(d, rod(x, y, z, 0.255 - i * 0.012, 0.715, 0.940 - i * 0.050, 0.150 - i * 0.012, 0.660, 0.985 - i * 0.050, 0.030, 0.024), 0.012);
  // Head bowed almost into the water, hair fallen forward.
  d = smin(d, rod(x, y, z, 0, 1.140, 0.300, 0, 1.080, 0.480, 0.120, 0.110), 0.06);
  d = smin(d, egg(x, y, z, 0, 1.030, 0.590, 0.155, 0.185, 0.175), 0.04);
  d = smin(d, rod(x, y, z, 0.075, 1.020, 0.680, 0.090, 0.770, 0.740, 0.070, 0.026), 0.05);
  if (d < 0.08) {
    d += 0.026 * bump(x, 0, 0.055) * smooth(0.5, 0.75, y) * smooth(0.30, 0.02, z);                                           // spine
    d += 0.018 * bump(len3(x - 0.20, y - 1.04, z + 0.10), 0.16, 0.06);                                                       // shoulder blade
    d += 0.012 * Math.sin(x * 60 + y * 14) * smooth(0.56, 0.62, z) * smooth(0.95, 0.88, y);
    d += 0.013 * (Math.sin(sx * 23 + 2) * Math.sin(y * 19 + z * 7) + 0.5 * Math.sin(sx * 47 + z * 31) * Math.sin(y * 41));   // three centuries of rain
  }
  // The well-head he embraces.
  const r = len3(x, z - 0.92), rim = 0.565 + 0.018 * Math.sin(Math.atan2(sx, z - 0.92) * 9);
  let w = Math.max(r - rim, y - 0.640); w = smax(w, -Math.max(r - 0.415, 0.50 - y), 0.02);
  w -= 0.022 * bump(y, 0.585, 0.045) + 0.020 * bump(y, 0.06, 0.08);
  w = smax(w, -Math.max(Math.abs(x) - 0.085, 0.548 - y, 1.10 - z), 0.02);
  w = smin(w, Math.max(Math.abs(x) - 0.150, Math.abs(y - 0.530) - 0.050, 1.30 - z, z - 1.66), 0.03);
  w = smax(w, -Math.max(Math.abs(x) - 0.080, 0.545 - y, 1.10 - z), 0.012);
  return smin(d, w, 0.018);
}

/** Static carved stone and rusted steel, straight into the world batches. */
export function buildDuskStatues(B) {
  const ox = DUSK_ORIGIN.x + DUSK.MOURNER.x, oz = DUSK_ORIGIN.z + DUSK.MOURNER.z, oy = DUSK.TERRACE.y - 0.03, S = 1.16, b = B.stoneCut;
  emitSculpt(b, polygonise(mournerField, [-0.80, -0.50, -0.78], [0.80, 1.42, 1.74], 0.036), mournerField, (p) => [ox + p[0] * S, oy + p[1] * S, oz + p[2] * S], same, (p, ao, g) => ({ tint: [1.62, 1.52, 1.50].map((c) => c * (0.6 + 0.4 * ao)), uv: Math.abs(g[1]) > 0.7 ? [p[0] * 0.34, p[2] * 0.34] : Math.abs(g[0]) > Math.abs(g[2]) ? [p[2] * 0.34, p[1] * 0.34] : [p[0] * 0.34, p[1] * 0.34], moss: 0.26 * smooth(0.55, 0.95, g[1]) + 0.24 * smooth(0.35, 0.0, p[1]) }), { near: 0.05, far: 0.16 });
  // Water that gathers in his hands and spills on.
  const w = B.stream; w.set({ tint: [0.42, 1.55, 1.55], fox: 1 });
  w.lathe(ox, oy + 0.60 * S, oz + 0.92 * S, [[0.48, 0], [0.24, 0.001], [0.0001, 0.002]], 20);
  const lip = [ox, oy + 0.545 * S, oz + 1.12 * S], end = [ox, oy + 0.552 * S, oz + 1.66 * S], pool = DUSK.POOL.y;
  for (let k = 0; k < 7; k++) { const x = ox + (k - 3) * 0.024, j = Math.abs(k - 3) * 0.02; w.tube(curve([[x, lip[1], lip[2]], [x, end[1], end[2] - j], [x * 1 + (k - 3) * 0.006, end[1] - 0.16, end[2] + 0.10 - j], [x + (k - 3) * 0.012, pool - 0.02, end[2] + 0.17 - j]], 4), Array.from({ length: 13 }, (_, i) => 0.024 - 0.0008 * i), { sides: 6, u: 1, v: 1 }); }
  w.set({});
  for (const s of DUSK_SWORDS) {
    const y = duskTerrain(s.x, s.z), at = { x: DUSK_ORIGIN.x + s.x, y: y - 0.22, z: DUSK_ORIGIN.z + s.z, yaw: s.yaw, tip: s.lean, az: s.az };
    placed(B.rusted, at, () => greatsword(B.rusted, s.len, { rust: 1, wide: 0.050 }));
    if (s.hat) placed(B.felt, { ...at, y: at.y }, () => { const from = B.felt.n; witchHat(B.felt, { brim: 0.44, crown: 0.66, seed: s.len * 7, bend: [0.22, 0.10], tint: [0.86, 0.80, 0.84], droop: 2.1 }); for (let i = from; i < B.felt.n; i++) B.felt.pos[i * 3 + 1] += s.len - 0.02; });
  }
}
export const mournerSpout = Object.freeze({ x: DUSK_ORIGIN.x + DUSK.MOURNER.x, z: DUSK_ORIGIN.z + DUSK.MOURNER.z + 1.83 * 1.16 });
