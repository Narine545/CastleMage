// The castle nobody reaches: a real building on a real crag, seen from the belvedere across the cloud sea.
//
// Local space: metres, y = 0 is the top of the crag, the pilgrim always looks from +z, and what he sees on his
// right lies towards -x. Everything solid is also remembered as a cylinder or a box, so that sunlight and sky can
// be traced against the finished castle once and kept in the vertices.
import { createRng } from '../../utils/rng.js';
import { Batch, LightField } from '../forest/forestBatch.js';
import { clamp, lerp, smooth } from '../forest/sculpt.js';
import { duskNoise } from '../duskState.js';

const TAU = Math.PI * 2;
/** What a vertex belongs to, kept in the `fox` channel. */
const WALL = 0, ROOF = 0.5, ROCK = 1;
/** Window grid, metres: towers round their girth to a whole number of these. */
export const CASTLE_BAY = Object.freeze([1.9, 3.3]);
export const CASTLE_FOOT = -60, CASTLE_TOP = 67;

const ridge = (v) => 1 - Math.abs(v * 2 - 1);
/** Outline of the crag at height y: pillars and gullies running down it, broken by ledges, wider towards the foot. */
export function cragRadius(a, y) {
  const c = Math.cos(a), s = Math.sin(a), k = -y / 8.5 + 2.6 * duskNoise(c * 3.1 + 60, s * 3.1 + 8, 6), n = Math.floor(k), t = clamp(lerp(-y, (n + smooth(0.45, 0.98, k - n) - 2.6 * duskNoise(c * 3.1 + 60, s * 3.1 + 8, 6)) * 8.5, 0.72) / 60, 0, 1), grow = t ** 0.82;
  const base = 1 / Math.sqrt((c / lerp(23.5, 44, grow)) ** 2 + (s / lerp(17.6, 35, grow)) ** 2), wander = y * 0.020 + 0.5 * duskNoise(c * 2 + 3, y * 0.06, 2);
  const pillar = ridge(duskNoise(c * 3.4 + 7 + wander, s * 3.4 + 3 - wander, 5)), rib = ridge(duskNoise(c * 8.8 + 21 + wander * 2, s * 8.8 + 4, 9)), chip = duskNoise(a * 14 + 40, y * 0.42, 3) - 0.5, deep = smooth(0, -7, y);
  return base * (0.90 + deep * ((0.26 + 0.10 * t) * (pillar - 0.45) + 0.15 * (rib - 0.5) + 0.075 * chip)) + 1.2 * smooth(-0.5, -6, y);
}

export function buildFarCastle() {
  const b = new Batch(), solids = [], lights = new LightField(), rng = createRng(1313);
  const wall = (o = {}) => b.set({ tint: [1, 1, 1], moss: 0, fox: WALL, ...o });
  const slate = () => b.set({ tint: [1, 1, 1], fox: ROOF });

  /** Merlons round a ring or along an edge. */
  const merlon = (x, y, z, yaw, w, h, d) => { const c = Math.cos(yaw), s = Math.sin(yaw); b.box([x, y + h / 2, z], [w / 2, h / 2, d / 2], [[c, 0, -s], [0, 1, 0], [s, 0, c]], 1.6); };
  const spire = (x, y, z, r, h, sides) => {
    slate(); b.lathe(x, y, z, [[r * 1.20, -0.25], [r * 1.02, h * 0.07], [r * 0.74, h * 0.24], [r * 0.40, h * 0.55], [r * 0.13, h * 0.86], [0.05, h]], sides, { u: 1, v: 1 });
    b.lathe(x, y + h, z, [[0.05, -0.2], [0.17, 0.12], [0.05, 0.4], [0.02, h * 0.14 + 0.6]], 4, {});
    solids.push({ x, z, r: r * 0.95, y0: y, y1: y + h * 0.30 }, { x, z, r: r * 0.50, y0: y + h * 0.30, y1: y + h * 0.72 });
  };
  /** Round tower: battered foot, shaft, corbelled gallery with merlons, and a roof when `roof` is given. */
  function tower(x, z, r, y0, y1, { roof = 0, sides = 12, win = 0.5, foot = 2, gallery = 1.17 } = {}) {
    const bays = Math.max(3, Math.round(TAU * r / CASTLE_BAY[0])), rows = Math.max(3, Math.round((y1 - y0) / 2.6)), P = [[r * 1.10, -foot]];
    for (let i = 0; i <= rows; i++) P.push([r * (i ? 1 : 1.04), (y1 - y0 - 1.5) * i / rows]);
    wall({ moss: win }); b.lathe(x, y0, z, P, sides, { u: bays, v: CASTLE_BAY[1] });
    const top = y1 - y0 - 1.5, R = r * gallery + 0.12; wall(); b.lathe(x, y0, z, [[r, top], [R, top + 0.75], [R, top + 1.55], [R - 0.35, top + 1.56], [0.02, top + 1.5]], sides, { u: bays, v: CASTLE_BAY[1] });
    const n = Math.max(6, Math.round(TAU * R / 1.35)); for (let i = 0; i < n; i++) { const a = i / n * TAU; merlon(x + Math.sin(a) * (R - 0.16), y1, z + Math.cos(a) * (R - 0.16), a, 0.72, 0.95, 0.34); }
    solids.push({ x, z, r, y0: y0 - foot, y1: y1 - 1 }, { x, z, r: R, y0: y1 - 1, y1: y1 + 0.5 });
    if (roof) spire(x, y1 + 0.1, z, r * 0.98, roof, sides);
  }
  /** Straight block with a steep roof along its longer side, gables, and pinnacles on the corners. */
  function hall(x, z, hx, hz, y0, y1, { roof = 0, along = 'x', win = 0.7, pins = 0, crenel = false } = {}) {
    const rows = Math.max(2, Math.round((y1 - y0) / 2.6)), face = (ax, az, nx, nz, len) => {
      const cols = Math.max(1, Math.round(len / 2.6)), bays = Math.max(1, Math.round(len / CASTLE_BAY[0])); wall({ moss: win });
      b.skin(rows, cols, (i, j) => { const u = j / cols, v = i / rows, s = (u - 0.5) * len; return { p: [x + nx * hx + ax * s, lerp(y0, y1, v), z + nz * hz + az * s], uv: [u * bays, (y1 - y0) * v / CASTLE_BAY[1]] }; }, () => [nx, 0, nz]);
    };
    face(1, 0, 0, 1, hx * 2); face(1, 0, 0, -1, hx * 2); face(0, 1, 1, 0, hz * 2); face(0, 1, -1, 0, hz * 2); solids.push({ x, z, hx, hz, y0, y1 });
    if (roof) {
      const e = 0.35, X = hx + e, Z = hz + e, top = y1 + roof, uv = [[0, 0], [4, 0], [4, 3], [0, 3]]; slate();
      const at = along === 'x' ? (s, t, y) => [x + s * X, y, z + t * Z] : (s, t, y) => [x + t * X, y, z + s * Z], out = (t) => (along === 'x' ? [0, 0.5, t] : [t, 0.5, 0]);
      for (const t of [-1, 1]) for (let k = 0; k < 3; k++) { const a = k / 3, c = (k + 1) / 3, q = (f) => lerp(y1 - 0.3, top, f); b.quad(at(-1, t * (1 - a), q(a)), at(1, t * (1 - a), q(a)), at(1, t * (1 - c), q(c)), at(-1, t * (1 - c), q(c)), out(t), uv); }
      wall({ moss: 0 }); for (const s of [-1, 1]) { const g = 0.94, f = along === 'x' ? [s, 0, 0] : [0, 0, s]; b.tri(at(s * g, -g, y1), at(s * g, g, y1), at(s * g, 0, top - 0.3), f, [[0, 0], [2, 0], [1, 1.6]]); }
      slate(); for (let i = 0; i < 5; i++) { const p = at(lerp(-0.9, 0.9, i / 4), 0, top); b.lathe(p[0], p[1], p[2], [[0.14, -0.2], [0.10, 0.4], [0.02, 1.3]], 4, {}); }
      solids.push(along === 'x' ? { x, z, hx, hz: hz * 0.6, y0: y1, y1: y1 + roof * 0.45 } : { x, z, hx: hx * 0.6, hz, y0: y1, y1: y1 + roof * 0.45 });
    } else { wall(); b.quad([x - hx, y1, z - hz], [x + hx, y1, z - hz], [x + hx, y1, z + hz], [x - hx, y1, z + hz], [0, 1, 0], [[0, 0], [2, 0], [2, 2], [0, 2]]); }
    if (crenel) { wall(); for (const [len, ax, nx, nz] of [[hx, 1, 0, 1], [hx, 1, 0, -1], [hz, 0, 1, 0], [hz, 0, -1, 0]]) { const n = Math.round(len * 2 / 1.5); for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * 2 - 1; merlon(ax ? x + s * hx : x + nx * hx, y1, ax ? z + nz * hz : z + s * hz, ax ? 0 : Math.PI / 2, 0.8, 1.0, 0.36); } } }
    for (const sx of pins ? [-1, 1] : []) for (const sz of [-1, 1]) { const px = x + sx * hx, pz = z + sz * hz; wall(); b.lathe(px, y0, pz, [[0.72, 0], [0.72, (y1 - y0) * 0.5], [0.72, y1 - y0], [0.86, y1 - y0 + 0.4], [0.72, y1 - y0 + 1.6]], 6, { u: 2, v: 3 }); spire(px, y1 + 1.6, pz, 0.68, pins, 6); }
  }
  /** Buttress: a stepped fin leaning on a wall, crowned with a needle. */
  function buttress(x, z, nx, nz, y0, y1, d) {
    wall(); const w = 0.42; for (const [a, c, k] of [[y0, lerp(y0, y1, 0.55), 1], [lerp(y0, y1, 0.55), lerp(y0, y1, 0.86), 0.62]]) b.box([x + nx * d * k / 2, (a + c) / 2, z + nz * d * k / 2], [w, (c - a) / 2, d * k / 2], [[nz, 0, -nx], [0, 1, 0], [nx, 0, nz]], 1.9);
    spire(x + nx * d * 0.62, lerp(y0, y1, 0.86), z + nz * d * 0.62, 0.42, 2.8, 4);
  }

  // ---- the crag ----
  b.set({ tint: [1, 1, 1], fox: ROCK });
  b.skin(50, 144, (i, j) => { const y = -60 * (i / 50) ** 1.15, a = j / 144 * TAU, r = cragRadius(a, y); return { p: [Math.cos(a) * r, y + 1.4 * (duskNoise(Math.cos(a) * 5 + 9, Math.sin(a) * 5, 4) - 0.5) * smooth(-0.5, -6, y), Math.sin(a) * r], uv: [a * 8, y * 0.2] }; }, (p) => [p[0], 0.4, p[2]], { wrap: true });
  b.skin(5, 48, (i, j) => { const a = j / 48 * TAU, k = 1 - i / 5, r = cragRadius(a, 0) * k; return { p: [Math.cos(a) * r, 0.5 * (1 - k), Math.sin(a) * r], uv: [a, k] }; }, () => [0, 1, 0], { wrap: true });
  for (let k = 0; k < 6; k++) solids.push({ x: 0, z: 0, r: 17 + k * 2.6, y0: -10 * (k + 1), y1: -10 * k - 1.5 });

  // ---- outer ward: a curtain wall that follows the edge of the rock ----
  const ring = [[17.5, 6, 2.1, 12, 7.5], [11.5, 12.6, 1.9, 9.5, 6], [3.5, 15.0, 2.3, 10.5, 0], [-4.0, 15.0, 2.3, 10.5, 0], [-12.0, 12.0, 2.0, 13, 8], [-18.6, 5.5, 2.4, 15, 9.5], [-20.0, -3.5, 1.8, 10, 6], [-12, -13, 2.0, 11, 6], [0, -15.5, 2.2, 13, 7], [12, -13, 2.0, 12, 7], [20.2, -4, 2.3, 16, 9.0]];
  ring.forEach(([x, z, r, h, roof], i) => {
    tower(x, z, r, -2, h, { roof, foot: 5, win: 0.35 }); const [X, Z] = ring[(i + 1) % ring.length], dx = X - x, dz = Z - z, L = Math.hypot(dx, dz), nz = dx / L, nx = -dz / L, s = nx * x + nz * z < 0 ? -1 : 1, cols = Math.max(2, Math.round(L / 2.4)), H = 6.4, y0 = -5;
    wall({ moss: 0.10 }); b.skin(4, cols, (a, c) => { const u = c / cols; return { p: [x + dx * u + nx * s * 0.6, lerp(y0, H, a / 4), z + dz * u + nz * s * 0.6], uv: [L * u / CASTLE_BAY[0], (H - y0) * a / 4 / CASTLE_BAY[1]] }; }, () => [nx * s, 0, nz * s]);
    b.skin(3, cols, (a, c) => { const u = c / cols; return { p: [x + dx * u - nx * s * 0.6, lerp(0, H, a / 3), z + dz * u - nz * s * 0.6], uv: [L * u / CASTLE_BAY[0], H * a / 3 / CASTLE_BAY[1]] }; }, () => [-nx * s, 0, -nz * s]);
    wall(); const n = Math.round(L / 1.6); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; merlon(x + dx * u + nx * s * 0.45, H, z + dz * u + nz * s * 0.45, Math.atan2(nx, nz), 0.9, 1.05, 0.4); }
    for (let k = 1; k < 5; k++) solids.push({ x: x + dx * k / 5, z: z + dz * k / 5, r: 0.8, y0, y1: H });
    if (i % 2 === 0 || i === 3) lights.addWarm(x * 0.74, 1.6, z * 0.74, 11, 2.6);
  });
  // Gatehouse between the two front towers, and the burning yard behind it.
  hall(-0.25, 15.0, 2.0, 1.6, -3, 9.5, { crenel: true, win: 0 }); lights.addWarm(-0.25, 0.8, 19.6, 9, 0.9);
  for (const [x, z] of [[6, 10.5], [-7, 10.4], [0, 11.6], [13.5, 6.5], [-14.5, 6]]) lights.addWarm(x, 2.0, z, 12, 3.4);

  // ---- second ward and the halls ----
  hall(-11.4, 0.5, 4.4, 5.6, 0, 13.5, { roof: 7.5, along: 'z', pins: 4.2 });
  hall(12.4, 1.2, 4.6, 4.8, 0, 17.5, { roof: 8.0, along: 'z', pins: 4.6 });
  hall(8.4, 6.6, 3.2, 3.0, 0, 12.0, { roof: 5.8, along: 'z', pins: 3.0 });
  hall(-7.2, 6.8, 3.0, 2.8, 0, 11.0, { roof: 5.2, along: 'z', pins: 2.8 });
  hall(-15.6, -4.0, 2.6, 3.0, 0, 9.5, { roof: 5.0, along: 'x' });
  tower(15.8, 4.8, 1.7, 0, 23.5, { roof: 8.4 }); tower(-15.2, 3.6, 1.5, 0, 19.5, { roof: 7.6 }); tower(16.6, -3.4, 1.4, 0, 20.0, { roof: 7.0 });
  // ---- the keep: a tall block, its front building with the great window, turrets climbing it ----
  hall(0.4, -1.0, 8.0, 6.2, 0, 29.0, { roof: 9.5, along: 'x', win: 0.62, pins: 6.0 });
  hall(0.0, 6.4, 4.2, 3.2, 0, 21.0, { roof: 8.6, along: 'z', win: 0.0, pins: 5.2 });
  for (const x of [-6.4, 6.6]) for (const y of [20, 26]) buttress(x, 5.2, 0, 1, 0, y, y === 20 ? 2.2 : 1.2);
  for (const z of [-4.6, 0.2, 4.0]) { buttress(8.4, z, 1, 0, 0, 24, 2.0); buttress(-7.6, z, -1, 0, 0, 22, 2.0); }
  tower(8.2, 2.6, 2.0, 8, 34.5, { roof: 10.5, win: 0.55 }); tower(9.9, 4.6, 1.35, 6, 28.5, { roof: 8.0 }); tower(6.2, 5.4, 1.1, 12, 32.0, { roof: 7.0, sides: 10 });
  tower(-8.4, 0.4, 2.5, 6, 41.0, { roof: 12.0, win: 0.6 }); tower(-10.2, 2.6, 1.2, 10, 31.5, { roof: 7.2, sides: 10 }); tower(-6.4, 3.2, 1.1, 18, 37.0, { roof: 6.6, sides: 10 });
  tower(4.6, -5.8, 1.7, 14, 39.0, { roof: 9.0 }); tower(-3.8, -6.2, 1.6, 14, 37.5, { roof: 8.4 });
  // ---- the crown: the high tower under the moon ----
  tower(0.6, -1.4, 4.1, 24, 46.5, { sides: 16, win: 0.75, gallery: 1.20 });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, x = 0.6 + Math.sin(a) * 4.5, z = -1.4 + Math.cos(a) * 4.5; wall(); b.lathe(x, 40, z, [[0.05, -1.6], [0.62, 0], [0.62, 4], [0.62, 7.6], [0.76, 8.0]], 6, { u: 2, v: 3 }); spire(x, 48, z, 0.62, 5.4, 6); }
  tower(0.6, -1.4, 3.05, 46, 52.5, { sides: 14, win: 1, foot: 0.5, gallery: 1.12 }); spire(0.6, 52.6, -1.4, 3.05, 13.2, 14);
  for (let i = 0; i < 4; i++) { const a = (i + 0.25) / 4 * TAU; slate(); const x = 0.6 + Math.sin(a) * 2.2, z = -1.4 + Math.cos(a) * 2.2; b.lathe(x, 53.6, z, [[0.55, 0], [0.55, 1.2], [0.66, 1.3], [0.04, 3.6]], 5, {}); }
  // Small turrets hanging on the walls wherever there is room for one more.
  for (let i = 0; i < 9; i++) { const s = rng() < 0.5 ? -1 : 1, x = 0.4 + s * (2.5 + rng() * 5.2), y = 15 + rng() * 11, z = 5.3; wall({ moss: 0.4 }); if (Math.abs(x) < 4.8) continue; b.lathe(x, y, z, [[0.05, -1.8], [0.75, 0], [0.75, 2.2], [0.75, 4.4], [0.9, 4.8]], 8, { u: 3, v: CASTLE_BAY[1] }); spire(x, y + 4.8, z, 0.76, 4.4, 8); }
  for (const [x, y, z, p] of [[0, 24, 9.6, 1.5], [6, 13, 9, 1.4], [-6, 12, 9.4, 1.4], [0, 47, 4, 1.2], [-9, 20, 5, 1.0], [11, 20, 6, 1.0]]) lights.addWarm(x, y, z, 8.5, p);

  // ---- light: sun and sky traced against the solids, embers summed ----
  b.bake(lights, 0.30); return { batch: b, solids };
}

/** Ray against one solid; only asks whether it is hit. */
function blocked(s, x, y, z, dx, dy, dz) {
  let t0 = 0.05, t1 = 90;
  if (dy > 1e-6) { t0 = Math.max(t0, (s.y0 - y) / dy); t1 = Math.min(t1, (s.y1 - y) / dy); } else if (dy < -1e-6) { t0 = Math.max(t0, (s.y1 - y) / dy); t1 = Math.min(t1, (s.y0 - y) / dy); } else if (y < s.y0 || y > s.y1) return false;
  if (t0 >= t1) return false; const px = x - s.x, pz = z - s.z;
  if (s.r) { const a = dx * dx + dz * dz, h = px * dx + pz * dz, c = px * px + pz * pz - s.r * s.r, D = h * h - a * c; if (D <= 0 || a < 1e-9) return a < 1e-9 && c < 0; const q = Math.sqrt(D); return Math.max(t0, (-h - q) / a) < Math.min(t1, (-h + q) / a); }
  for (const [p, d, e] of [[px, dx, s.hx], [pz, dz, s.hz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > e) return false; continue; } const u = (-e - p) / d, v = (e - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  return t0 < t1;
}

/** Writes sky openness and sun visibility into the vertices (`aux.x`, `aux.y`). */
export function lightCastle({ batch: b, solids }, sun) {
  const DIRS = []; for (let i = 0; i < 7; i++) { const y = (i + 0.5) / 7, a = i * 2.39996, r = Math.sqrt(1 - y * y); DIRS.push([Math.cos(a) * r, y * 1.0 - 0.12, Math.sin(a) * r]); }
  const seen = new Map(), shade = [...solids].sort((p, q) => q.y1 - p.y1);
  for (let i = 0; i < b.n; i++) {
    const k = i * 3, nx = b.nor[k], ny = b.nor[k + 1], nz = b.nor[k + 2], x = b.pos[k] + nx * 0.35, y = b.pos[k + 1] + ny * 0.35, z = b.pos[k + 2] + nz * 0.35, key = `${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 2)},${Math.round(nx * 2)},${Math.round(nz * 2)}`; let v = seen.get(key);
    if (!v) {
      const near = []; for (const s of solids) if (s.y1 > y && s.y0 < y + 16 && (s.x - x) * nx + (s.z - z) * nz > -(s.r ?? 5) * 1.2 && Math.abs(s.x - x) < 15 && Math.abs(s.z - z) < 15) near.push(s); let open = 0, all = 0;
      for (const [dx, dy, dz] of DIRS) { const w = nx * dx + ny * dy + nz * dz; if (w <= 0.02) continue; all += w; if (!near.some((s) => blocked(s, x, y, z, dx, dy, dz))) open += w; }
      const lit = nx * sun[0] + ny * sun[1] + nz * sun[2] > -0.05 && !shade.some((s) => blocked(s, x, y, z, sun[0], sun[1], sun[2])) ? 1 : 0; v = [all ? open / all : 0.3, lit]; seen.set(key, v);
    }
    b.aux[i * 4] = Math.round((0.12 + 0.88 * v[0]) * 255); b.aux[i * 4 + 1] = v[1] * 255;
  }
  return b;
}
