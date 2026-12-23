// The carved figure in the hollow of the Elder pine: «кто-то вырезал фигуру с поднятыми руками».
// An old man of the wood growing out of the living trunk: robe turning into roots, plaited
// beard, closed eyes, open palms and a drop of amber where the heart should be.
// Local space: metres, +z towards the pilgrim, +y up. Head, body and arms are three nets that
// interpenetrate at the collar and the sleeves, where a carver would have joined them too.
import { ball, clamp, curve, egg, emitSculpt, len3, lerp, polygonise, rod, smax, smin, smooth } from './sculpt.js';

const TAU = Math.PI * 2;
const bump = (v, c, w) => { const q = Math.abs(v - c) / w; return q >= 1 ? 0 : (1 - q * q) * (1 - q * q); };
const tri = (v) => Math.abs(v - Math.floor(v) - 0.5) * 2;           // 0..1 zigzag
const table = (rows, y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], t = smooth(a[0], b[0], y); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

const COLUMN = [[-0.05, 0.215, 0.175], [0.12, 0.196, 0.160], [0.40, 0.158, 0.132], [0.62, 0.170, 0.136], [0.82, 0.186, 0.130], [0.92, 0.168, 0.112], [1.00, 0.090, 0.078]];
const ROOTS = [0.15, 1.05, 1.80, 2.55, 3.6, 4.7, 5.6].map((a, i) => { const l = 0.31 + 0.07 * ((i * 5) % 3); return [Math.cos(a), Math.sin(a), l, 0.050 + 0.010 * (i % 2)]; });
const BELT = 0.425, HEM = 0.150, NICHE = 0.545, HEAD = 1.17;

/** Carved ornament on the robe: how deep the knife went at this point (0..1). */
function carving(x, y, z) {
  const a = Math.atan2(x, z); let k = 0;
  // Hem: a row of lozenges between two cut lines, as on the towel above.
  if (y > 0.07 && y < 0.24) {
    const q = tri(a * 12 / TAU), v = Math.abs(y - HEM) / 0.052;
    k = Math.max(k, bump(q - v, 0, 0.34) * (v < 1 ? 1 : 0), bump(y, HEM - 0.068, 0.013), bump(y, HEM + 0.068, 0.013));
    k = Math.max(k, bump(len3(tri(a * 12 / TAU) * 0.05, y - HEM), 0, 0.014));
  }
  // The menhirs' sign on the skirt: a spiral on a stem with branches.
  if (z > 0 && y > 0.23 && y < BELT - 0.02) {
    const dx = x - 0.012, dy = y - 0.322, r = len3(dx, dy), t = Math.atan2(dy, dx) / TAU;
    if (r < 0.072) k = Math.max(k, 1.3 * smooth(0.45, 0.90, tri(r / 0.034 - t + 0.5)) * smooth(0.072, 0.060, r));
  }
  return k;
}

function bodyField(x, y, z) {
  const [rx, rz] = table(COLUMN, y), k0 = len3(x / rx, z / rz);
  let d = (k0 - 1) * Math.min(rx, rz) * 0.92;
  d = smax(d, y - 1.0, 0.03);
  if (d > 0.42) return d - 0.2;
  const a = Math.atan2(x, z);
  if (y < 0.30) for (const [c, s, l, r] of ROOTS) {
    d = smin(d, rod(x, y, z, c * 0.13, 0.13, s * 0.11, c * l * 0.72, 0.022, s * l * 0.62, r, r * 0.62), 0.055);
    d = smin(d, rod(x, y, z, c * l * 0.72, 0.022, s * l * 0.62, c * l * 1.12 - s * 0.05, -0.035, s * l * 0.95 + c * 0.05, r * 0.62, 0.012), 0.020);
  }
  if (d < 0.05) {
    // Robe: gathered folds above the hem, a twisted rope belt, a collar.
    d += 0.0065 * Math.sin(a * 17 + 0.6 * Math.sin(y * 11)) * smooth(0.22, 0.29, y) * smooth(BELT, BELT - 0.05, y) * (z > 0 && Math.abs(x) < 0.085 ? 0.15 : 1);
    d += 0.0045 * Math.sin(a * 15) * smooth(BELT + 0.02, BELT + 0.08, y) * smooth(0.90, 0.80, y);
    d -= bump(y, BELT, 0.034) * (0.017 + 0.007 * Math.sin(a * 22 + y * 150));
    d += 0.0095 * carving(x, y, z);
    // Shallow adze marks everywhere the ornament does not reach.
    d += 0.0030 * tri(y * 10.5 + 0.35 * Math.sin(a * 6)) * tri(a * 2.1 + 0.25 * Math.floor(y * 10.5)) * smooth(0.27, 0.31, y);
    // The long drying crack every old idol has.
    if (z > 0 && y > 0.17 && y < 0.74) d = smax(d, -Math.max(Math.abs(x - 0.100 - 0.05 * (y - 0.4) - 0.0035 * Math.sin(y * 31)) - 0.0080 * smooth(0.74, 0.50, y) * smooth(0.17, 0.27, y), 0.078 - z), 0.003);
  }
  // Belt ends hanging in front.
  for (const [bx, by] of [[-0.088, 0.262], [-0.058, 0.296]]) {
    d = smin(d, rod(x, y, z, -0.066, BELT, 0.128, bx, by, 0.139, 0.0125, 0.0115), 0.004);
    d = smin(d, rod(x, y, z, bx, by, 0.139, bx - 0.004, by - 0.036, 0.143, 0.0150, 0.0190), 0.003);
  }
  d = smin(d, egg(x, y, z, -0.066, BELT, 0.134, 0.026, 0.024, 0.020), 0.004);
  // Heart: a niche with a sun cut around it.
  const r = len3(x, (y - NICHE) * 0.86);
  if (z > 0 && r < 0.12) {
    d -= 0.010 * bump(r, 0.049, 0.013);
    d += 0.006 * smooth(0.45, 0.85, tri(Math.atan2(y - NICHE, x) * 14 / TAU)) * bump(r, 0.078, 0.024);
    d = smax(d, -egg(x, y, z, 0, NICHE, 0.140, 0.038, 0.046, 0.070), 0.006);
  }
  // Shoulders and the stubs that the sleeves grow from.
  d = smin(d, rod(Math.abs(x), y, z, 0.08, 0.895, 0, 0.188, 0.869, 0.006, 0.072, 0.068), 0.05);
  if (y > 0.76) d -= 0.010 * bump(Math.abs(x), 0.186, 0.020);                                    // rolled edge of the mantle
  return d;
}

function headField(sx, y, z) {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, 1.150, 0.000, 0.090, 0.150, 0.096);
  if (d > 0.30) return d - 0.16;
  d = smax(d, z - 0.086, 0.020);                                                              // plank-flat archaic face
  d = smin(d, rod(x, y, z, 0.000, 1.196, 0.082, 0.074, 1.178, 0.058, 0.018, 0.015), 0.014);   // one brow, like a lintel
  d = smax(d, -egg(x, y, z, 0.038, 1.158, 0.106, 0.031, 0.021, 0.026), 0.010);                // sockets
  d = smin(d, egg(x, y, z, 0.038, 1.154, 0.074, 0.025, 0.0165, 0.020), 0.005);                // closed lids
  d = smax(d, -rod(x, y, z, 0.016, 1.1500, 0.0960, 0.061, 1.1490, 0.0855, 0.0042, 0.0036), 0.003);   // lash line, slightly sad
  d = smin(d, rod(x, y, z, 0, 1.190, 0.088, 0, 1.108, 0.118, 0.0125, 0.0185), 0.010);          // nose
  d = smin(d, ball(x, y, z, 0.0155, 1.106, 0.106, 0.0125), 0.006);
  d = smin(d, egg(x, y, z, 0.056, 1.118, 0.066, 0.026, 0.019, 0.022), 0.020);                 // cheekbones
  d = smax(d, -egg(x, y, z, 0.060, 1.086, 0.092, 0.018, 0.026, 0.022), 0.018);                // sunken cheeks
  // Wrinkles between the brows and under the eyes.
  d = smax(d, -rod(x, y, z, 0.009, 1.205, 0.102, 0.013, 1.232, 0.092, 0.0034, 0.0024), 0.003);
  d = smax(d, -rod(x, y, z, 0.022, 1.128, 0.094, 0.060, 1.134, 0.080, 0.0030, 0.0024), 0.004);
  // Hood: a thick shell with a pointed crown, opened around the face.
  let h = egg(x, y, z, 0, 1.165, -0.022, 0.124, 0.176, 0.120);
  h = smin(h, rod(x, y, z, 0, 1.290, -0.020, 0, 1.405, -0.050, 0.060, 0.016), 0.050);
  h = smin(h, rod(x, y, z, 0.085, 1.060, -0.020, 0.105, 0.965, -0.010, 0.062, 0.058), 0.050);
  h = smax(h, -(Math.max((len3(x / 0.081, (y - 1.120) / 0.142) - 1) * 0.081, 0.018 - z)), 0.012);
  if (h < 0.03) {
    const u = len3(x / 0.081, (y - 1.120) / 0.142);
    h -= 0.006 * bump(u, 1.17, 0.13) * (z > 0 ? 1 : 0);                                       // rolled edge
    h += 0.0048 * smooth(0.35, 0.9, tri(Math.atan2(x, y - 1.10) * 5.2)) * smooth(1.30, 1.42, u) * smooth(-0.10, 0.0, z);
  }
  d = smin(d, h, 0.006);
  // Moustache and a beard carved in wavy locks, parted into three plaits.
  let b = rod(x, y, z, 0.007, 1.080, 0.112, 0.046, 1.040, 0.104, 0.0150, 0.0145);
  b = smin(b, rod(x, y, z, 0.046, 1.040, 0.104, 0.070, 0.955, 0.108, 0.0145, 0.0050), 0.010);
  let m = rod(x * 0.80, y, z, 0, 1.030, 0.062, 0, 0.840, 0.108, 0.060, 0.040);
  m = smin(m, rod(x, y, z, 0, 0.850, 0.118, 0, 0.690, 0.146, 0.030, 0.012), 0.024);
  m = smin(m, rod(x, y, z, 0.040, 0.880, 0.112, 0.058, 0.760, 0.140, 0.022, 0.008), 0.018);
  if (m < 0.03) {
    m += 0.0058 * Math.sin(sx * 205 + 2.1 * Math.sin(y * 27) * (sx < 0 ? -1 : 1)) * smooth(1.045, 1.00, y) * smooth(0.90, 0.95, y);
    m += 0.0050 * Math.sin((y * 190) + Math.abs(x < 0.028 ? sx * 60 : (x - 0.049) * 70)) * smooth(0.89, 0.85, y);   // plaits
  }
  m = smin(m, ball(x, y, z, 0, 0.722, 0.142, 0.0185), 0.004);                                   // rings that tie them
  m = smin(m, ball(x, y, z, 0.0555, 0.788, 0.134, 0.0145), 0.004);
  d = smin(d, smin(m, b, 0.004), 0.006);
  d = smax(d, -egg(x, y, z, 0, 1.062, 0.116, 0.020, 0.0062, 0.020), 0.004);                    // mouth
  d = smin(d, egg(x, y, z, 0, 1.0505, 0.100, 0.018, 0.0070, 0.014), 0.004);
  return d;
}

/** One raised arm; the other is its mirror. */
function armField(x, y, z) {
  let d = rod(x, y, z, 0.140, 0.880, 0.000, 0.292, 0.842, 0.036, 0.055, 0.052);
  d = smin(d, rod(x, y, z, 0.292, 0.842, 0.036, 0.330, 1.120, 0.056, 0.050, 0.037), 0.030);
  if (d > 0.36) return d - 0.06;
  // Wide sleeve hanging off the forearm, pleated, with an embroidered cuff.
  let s = egg(x, y, z, 0.300, 0.900, 0.020, 0.052, 0.150, 0.054);
  s = smin(s, rod(x, y, z, 0.285, 0.830, 0.012, 0.262, 0.680, -0.006, 0.050, 0.020), 0.040);
  if (s < 0.03) s += 0.0052 * Math.sin((x * 0.9 + z * 0.8) * 150 + y * 14) * smooth(1.06, 0.98, y);
  d = smin(d, s, 0.020);
  d -= bump(y, 1.095, 0.030) * 0.0085 * (x > 0.24 ? 1 : 0);
  if (x > 0.26 && y > 1.06 && y < 1.13) d += 0.0045 * smooth(0.5, 0.9, tri(Math.atan2(x - 0.328, z - 0.055) * 9 / TAU + (y - 1.095) * 12));
  // Hand: palm to the pilgrim, fingers together, an eye cut into the palm.
  d = smin(d, rod(x, y, z, 0.330, 1.110, 0.056, 0.334, 1.180, 0.058, 0.030, 0.027), 0.014);
  const wrist = d;
  x = 0.332 + (x - 0.332) / 1.24; y = 1.165 + (y - 1.165) / 1.24; z = 0.056 + (z - 0.056) / 1.24;
  let p = egg(x, y, z, 0.336, 1.226, 0.058, 0.043, 0.056, 0.0185);
  const F = [[-0.031, 0.350 - 0.012, 0.0112], [-0.0105, 0.366 - 0.012, 0.0118], [0.0105, 0.361 - 0.012, 0.0116], [0.031, 0.336 - 0.012, 0.0106]];
  for (const [o, h, r] of F) p = smin(p, rod(x, y, z, 0.337 + o, 1.255, 0.058, 0.338 + o * 1.16, 1.0 + h, 0.053, r, r * 0.80), 0.0045);
  p = smin(p, rod(x, y, z, 0.306, 1.205, 0.064, 0.272, 1.262, 0.074, 0.0145, 0.0095), 0.010);
  const e = len3((x - 0.336) / 1.5, y - 1.226);
  if (z > 0.058) { p += 0.0052 * bump(e, 0.0165, 0.0056); p -= 0.0035 * bump(len3(x - 0.336, y - 1.226), 0, 0.010); }
  return smin(wrist, p * 1.24, 0.012);
}

/**
 * Raise the figure. x, y, z is the middle of its foot, `yaw` where it looks. `coarse` cuts the same
 * fields with a wider net, for eyes too far away to count the plaits.
 * Returns `point(p)` so the shrine can hang things on it.
 */
export function carveIdol(b, { x, y, z, yaw = 0, size = 1, coarse = 1 }) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // Local +z looks along `yaw`; the frame keeps its handedness, so nothing turns inside out.
  const turn = ([px, py, pz]) => [c * pz + s * px, py, s * pz - c * px];
  const place = (p) => { const r = turn(p); return [x + r[0] * size, y + r[1] * size, z + r[2] * size]; };
  const wood = (kind) => (p, ao, g) => {
    // Worn honey on whatever hands and candle heat reach, soot in the cuts, ochre left in the ornament.
    const cut = smooth(0.80, 0.42, ao), worn = smooth(0.72, 1.0, ao) * (0.5 + 0.5 * clamp(g[2], 0, 1));
    let k = lerp(0.74, 0.24, cut) + 0.24 * worn, red = 0;
    if (kind === 'body') red = Math.max(0.75 * bump(p[1], HEM, 0.070), bump(p[1], BELT, 0.04), p[2] > 0 ? 0.8 * smooth(0.105, 0.085, len3(p[0], p[1] - NICHE)) + 0.7 * bump(len3(p[0] - 0.012, p[1] - 0.322), 0.04, 0.045) : 0);
    if (kind === 'arm') red = bump(p[1], 1.095, 0.034);
    if (kind === 'head') { red = p[1] > 1.035 && p[2] > 0.09 ? 0.7 * bump(len3(p[0] / 1.8, p[1] - 1.052), 0, 0.016) : bump(p[1], 0.722, 0.022) * (Math.abs(p[0]) < 0.024 ? 1 : 0); k *= 1.06; }
    if (kind === 'body') k *= 1 - 0.62 * clamp(carving(p[0], p[1], p[2]), 0, 1);                 // soot settled in the ornament
    k *= lerp(0.62, 1, smooth(-0.02, 0.22, p[1]));
    const t = red * lerp(0.62, 0.90, cut), a = Math.atan2(p[0], p[2]);
    return { tint: [k * lerp(1.0, 0.92, t), k * lerp(0.95, 0.34, t), k * lerp(0.90, 0.28, t)], uv: kind === 'arm' ? [(Math.abs(p[0]) - 0.33 + p[2]) * 1.5 + 0.2, p[1] * 1.45] : [a * 0.30 + 0.5, p[1] * 1.45], moss: 0.34 * smooth(0.10, -0.02, p[1]) * smooth(0.6, 0.2, g[2]) };
  };
  // The hollow hides his back.
  const drop = (p, g) => p[2] < -0.065 && g[2] < -0.45;
  const body = polygonise(bodyField, [-0.45, -0.05, -0.36], [0.45, 1.03, 0.40], 0.0106 * coarse);
  emitSculpt(b, body, bodyField, place, turn, wood('body'), { near: 0.012, far: 0.040, drop });
  // The head is cut a sixth larger than nature would have it.
  const grow = (p) => place([p[0] * HEAD, 1.0 + (p[1] - 1.0) * HEAD, p[2] * HEAD]);
  const head = polygonise(headField, [-0.20, 0.66, -0.18], [0.20, 1.45, 0.20], 0.0068 * coarse);
  emitSculpt(b, head, headField, grow, turn, wood('head'), { near: 0.009, far: 0.030, drop });
  const arm = polygonise(armField, [0.10, 0.63, -0.08], [0.43, 1.45, 0.14], 0.0084 * Math.min(1.7, coarse)), fine = { near: 0.009, far: 0.030, drop };
  emitSculpt(b, arm, armField, place, turn, wood('arm'), fine);
  emitSculpt(b, arm, armField, ([px, py, pz]) => place([-px, py, pz]), ([px, py, pz]) => turn([-px, py, pz]), wood('arm'), fine);
  // Living twigs that broke through the hood: the wood still remembers it was a tree.
  for (const side of [-1, 1]) {
    const twig = (pts, r) => { const path = curve(pts.map((p) => [p[0] * side, p[1], p[2]]), 3); b.tube(path.map(grow), path.map((_, i) => lerp(r, 0.0035, (i / (path.length - 1)) ** 0.8) * size), { sides: 5, u: 0.4, v: 0.5, capEnd: true, wob: (i, a) => 1 + 0.16 * Math.sin(a * 3 + i * 1.3) }); };
    b.set({ tint: [0.56, 0.50, 0.44], ao: 0.85 });
    twig([[0.070, 1.285, -0.030], [0.108, 1.355, -0.045], [0.112, 1.440, -0.030], [0.160, 1.525, -0.040], [0.158, 1.620, -0.015]], 0.0165);
    twig([[0.111, 1.420, -0.034], [0.080, 1.485, -0.005], [0.090, 1.560, 0.020]], 0.0100);
    twig([[0.140, 1.495, -0.038], [0.200, 1.540, -0.060], [0.222, 1.610, -0.050]], 0.0090);
  }
  // Roots that crept over the edge of the plinth.
  b.set({ tint: [0.52, 0.47, 0.42], moss: 0.12, ao: 0.8 });
  for (const [x0, x1, x2, reach, r] of [[0.16, 0.215, 0.250, 0.50, 0.034], [-0.09, -0.115, -0.080, 0.45, 0.030], [-0.27, -0.330, -0.395, 0.44, 0.026], [0.03, 0.060, 0.045, 0.40, 0.020]]) {
    const path = curve([[x0, 0.030, 0.17], [x1, 0.022, 0.265], [x1 + 0.01, -0.012, 0.318], [x1, -0.110, 0.334], [x2, -0.176, 0.362], [x2 * 1.12, -0.200, reach]], 3);
    b.tube(path.map(place), path.map((_, i) => lerp(r, 0.006, (i / (path.length - 1)) ** 1.3) * 1.12), { sides: 7, u: 0.5, v: 0.6, capEnd: true, wob: (i, a) => 1 + 0.12 * Math.sin(a * 3 + i * 0.9) });
  }
  b.set({});
  return { point: place, heart: place([0, NICHE - 0.004, 0.108]) };
}

/** The embroidered towel hung behind him, as over an icon. */
export function hangTowel(B, point) {
  const b = B.idol;
  // Two pegs driven into the wall of the hollow.
  const PX = 0.47, PY = 1.40, PZ = -0.20;
  b.set({ tint: [0.9, 0.8, 0.7], ao: 0.9 });
  for (const s of [-1, 1]) b.tube([[PX * s, PY, PZ - 0.30], [PX * s, PY + 0.02, PZ], [PX * s, PY + 0.035, PZ + 0.06]].map(point), [0.022, 0.019, 0.017], { sides: 6, u: 0.4, v: 0.5, capEnd: true });
  b.set({});
  // Linen: gathered on the pegs, opening into folds towards the embroidered ends.
  const t = B.towel, U = 14, cloth = (rows, at, uv, ao) => {
    const base = t.n, grid = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= U; i++) grid.push(at(i / U, j / rows));
    const g = (i, j) => grid[clamp(j, 0, rows) * (U + 1) + clamp(i, 0, U)];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= U; i++) {
      const a = g(i - 1, j), c = g(i + 1, j), d = g(i, j - 1), e = g(i, j + 1), p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
      let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; const l = (len3(...n) || 1) * (n[2] < 0 ? -1 : 1); n = n.map((v) => v / l);
      const o = point([0, 0, 0]), w = point(n), z = n.map((_, k) => w[k] - o[k]), m = len3(...z), P = point(g(i, j));
      t.v(...P, ...z.map((v) => v / m), ...uv(i / U, j / rows), ao(i / U, j / rows), 0);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < U; i++) { const q = base + j * (U + 1) + i; t.t(q, q + 1, q + U + 2); t.t(q, q + U + 2, q + U + 1); }
  };
  t.set({ tint: [1, 1, 1] });
  for (const s of [-1, 1]) {
    const drop = s < 0 ? 0.80 : 0.70, fold = (u, v) => Math.cos(u * TAU * 2.5 + s) * lerp(0.020, 0.030, v) * lerp(1, 0.72, v);
    cloth(12, (u, v) => { const w = lerp(0.105, 0.290, smooth(0, 0.42, v)), over = Math.max(0, 1 - v * 9); return [PX * s + (u - 0.5) * w + 0.012 * Math.sin(v * 5 + s), PY + 0.028 - v * drop - 0.012 * Math.cos(u * TAU) * (1 - v), PZ + 0.045 + fold(u, v) - 0.035 * over * over]; },
      (u, v) => [s < 0 ? u : 1 - u, lerp(0.66, 0.004, v)], (u, v) => 0.62 + 0.38 * smooth(-0.02, 0.02, fold(u, v)));
  }
  cloth(5, (u, v) => { const x = (u - 0.5) * 2, sag = 0.115 * (1 - x * x); return [x * PX, PY + 0.030 - sag - v * (0.055 + sag * 0.95), PZ + 0.020 + 0.022 * Math.sin(v * 9 + x * 2) + 0.012 * Math.sin(v * Math.PI)]; },
    (u, v) => [lerp(0.06, 0.94, v), lerp(0.62, 0.98, u)], (u, v) => 0.55 + 0.35 * (1 - v));
}
