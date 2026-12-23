// Authored places of the Бор: the return portal, the spring stele, the roofless chapel,
// the Ring of Silence, the Elder Pine with its hollow shrine, lantern posts and graves.
import { createRng } from '../../utils/rng.js';
import { GeoBuilder } from '../../utils/geoBuilder.js';
import { emitStarPortalArch } from '../buildNecropolis.js';
import {
  FOREST, ELDER, MENHIRS, CHAPEL, CHAPEL_FRAME, chapelToWorld, FOREST_LANTERNS, PILGRIM_GRAVES, FOREST_MOON,
  getForestSoilHeight, forestNoise,
} from '../forestState.js';
import { trunk, groundRoot, bough, hanging, bracket, boulder, mushroom, cards } from './forestFlora.js';

const PI = Math.PI, TAU = PI * 2, soil = getForestSoilHeight;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const wrapPi = (a) => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
const yawAxes = (yaw) => [[Math.cos(yaw), 0, Math.sin(yaw)], [0, 1, 0], [-Math.sin(yaw), 0, Math.cos(yaw)]];
/** Tilt an axis set slightly: weathered stones never stand plumb. */
const tilted = (yaw, a, b) => {
  const [r, , f] = yawAxes(yaw);
  const n = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  const u = n([r[0] * a + f[0] * b, 1, r[2] * a + f[2] * b]);
  const rr = n([r[0] - u[0] * a, -a, r[2] - u[2] * a]);
  const ff = [rr[1] * u[2] - rr[2] * u[1], rr[2] * u[0] - rr[0] * u[2], rr[0] * u[1] - rr[1] * u[0]];
  const s = ff[0] * f[0] + ff[2] * f[2] < 0 ? -1 : 1;
  return [rr, u, ff.map((c) => c * s)];
};

function candle(B, glows, lights, x, y, z, h, { r = 0.032, lit = true, power = 0 } = {}) {
  B.wax.set({ tint: [1.7, 1.5, 1.12], warm: lit ? 0.5 : 0 });
  B.wax.lathe(x, y, z, [[r * 1.5, 0], [r, 0.02], [r * 0.92, h - 0.01], [r * 0.6, h], [0.0001, h - 0.008]], 6);
  B.wax.set({});
  if (!lit) return;
  glows.push({ x, y: y + h + 0.045, z, size: 0.055, kind: 0, c: [1, 1, 1] });
  glows.push({ x, y: y + h + 0.05, z, size: 0.42, kind: 1, c: [0.34, 0.16, 0.05] });
  if (power) lights.addWarm(x, y + h + 0.25, z, 6.5, power);
}

/** Shepherd's-crook iron post with a hanging horn lantern. */
function lanternPost(B, glows, lights, p, rng) {
  const y = soil(p.x, p.z) - 0.08, ax = Math.cos(p.yaw), az = Math.sin(p.yaw), I = B.iron;
  const tilt = (rng() - 0.5) * 0.10, P = (r, h) => [p.x + ax * r + az * tilt * h, y + h, p.z + az * r - ax * tilt * h];
  B.stone.set({ tint: [0.7, 0.72, 0.72], moss: 0.75 });
  B.stone.lathe(p.x, y - 0.1, p.z, [[0.30, 0], [0.26, 0.20], [0.15, 0.27], [0.0001, 0.28]], 6, { rot: p.yaw });
  I.set({ tint: [0.95, 0.92, 0.9] });
  I.tube([P(0, 0), P(0, 1.3), P(0, 2.28), P(0.06, 2.62), P(0.24, 2.84), P(0.46, 2.82), P(0.56, 2.66)], [0.042, 0.032, 0.028, 0.026, 0.023, 0.02, 0.014], { sides: 6, u: 1, v: 0.6 });
  I.tube([P(0.02, 2.08), P(0.20, 2.22), P(0.32, 2.52), P(0.42, 2.74)], [0.012, 0.014, 0.012, 0.01], { sides: 4, u: 1, v: 0.6 });
  for (const h of [0.55, 1.45, 2.1]) I.lathe(...P(0, h), [[0.034, -0.03], [0.055, -0.012], [0.055, 0.012], [0.034, 0.03]], 6);
  const [lx, ly, lz] = P(0.56, 2.62);
  I.tube([[lx, ly, lz], [lx, ly - 0.10, lz]], [0.008, 0.008], { sides: 3 });
  const top = ly - 0.10;
  I.lathe(lx, top - 0.115, lz, [[0.165, 0], [0.15, 0.022], [0.055, 0.085], [0.028, 0.115]], 6);
  I.lathe(lx, top - 0.46, lz, [[0.05, -0.045], [0.135, 0], [0.135, 0.022], [0.10, 0.03]], 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a) * 0.118, s = Math.sin(a) * 0.118; I.tube([[lx + c, top - 0.445, lz + s], [lx + c * 1.1, top - 0.28, lz + s * 1.1], [lx + c, top - 0.11, lz + s]], [0.008, 0.008, 0.008], { sides: 3 }); }
  if (p.lit) {
    candle(B, glows, lights, lx, top - 0.43, lz, 0.13, { r: 0.035 });
    glows.push({ x: lx, y: top - 0.27, z: lz, size: 1.25, kind: 1, c: [0.42, 0.185, 0.055] });
    lights.addWarm(lx, top - 0.35, lz, 11.5, 1.05);
  } else {
    // Cold lantern: a moth-grey cocoon of lichen where the flame used to be.
    hanging(B.lichen, [lx - 0.12, top - 0.40, lz], [lx + 0.12, top - 0.40, lz], 0.5, [0.2, 0.02, 0.45, 0.99], { tint: [0.6, 0.7, 0.64], sway: 0.05 });
  }
}

const archY = (x, half, spring, apex, k = 0.55) => {
  const q = Math.min(1, Math.abs(x) / half), e = (v) => Math.sqrt(Math.max(0, 1 - ((v + k) / (1 + k)) ** 2));
  return spring + (apex - spring) * e(q) / e(0);
};

/** Ruined masonry wall with an optional pointed opening, built in the chapel's local frame. */
function ruinedWall(b, W, { a, c, y0, top, thick, opening = null, step = 0.34, moss = 0.45, tint = [1, 1, 1] }) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / len, dv = (c[1] - a[1]) / len, nx = -dv, nv = dx, h = thick * 0.5;
  const P = (s, y, side) => { const [x, z] = W(a[0] + dx * s + nx * side, a[1] + dv * s + nv * side); return [x, y, z]; };
  const dir = (u, v) => { const o = W(0, 0), p = W(u, v); return [p[0] - o[0], 0, p[1] - o[1]]; };
  const NF = dir(nx, nv), NB = dir(-nx, -nv), NT = dir(dx, dv), UV = 2.7;
  const cuts = new Set([0, len]);
  for (let s = step; s < len; s += step) cuts.add(s);
  const ops = opening ? (Array.isArray(opening) ? opening : [opening]) : [];
  for (const o of ops) for (const q of [-1, -0.86, -0.66, -0.42, -0.2, 0, 0.2, 0.42, 0.66, 0.86, 1]) cuts.add(o.c + q * o.half);
  let xs = [...cuts].sort((p, q) => p - q).filter((v, i, arr) => i === 0 || v - arr[i - 1] > 0.012);
  b.set({ tint, moss });
  // Rows follow one absolute grid: baked candlelight needs vertices, and shared rows leave no T-junction cracks.
  const face = (s0, s1, lo0, lo1, hi0, hi1) => {
    const ROW = 0.84, from = Math.max(lo0, lo1) + 0.06, to = Math.min(hi0, hi1) - 0.06;
    for (let y = Math.ceil(from / ROW) * ROW; y < to; y += ROW) { panel(s0, s1, lo0, lo1, y, y); lo0 = lo1 = y; }
    panel(s0, s1, lo0, lo1, hi0, hi1);
  };
  const panel = (s0, s1, lo0, lo1, hi0, hi1) => {
    if (hi0 - lo0 < 0.01 && hi1 - lo1 < 0.01) return;
    const aoAt = (y) => 0.5 + 0.5 * smooth(0, 1.5, y - y0);
    for (const [side, N] of [[h, NF], [-h, NB]]) {
      b.quad(P(s0, lo0, side), P(s1, lo1, side), P(s1, hi1, side), P(s0, hi0, side), N,
        [[s0 / UV, lo0 / UV], [s1 / UV, lo1 / UV], [s1 / UV, hi1 / UV], [s0 / UV, hi0 / UV]], { aos: [aoAt(lo0), aoAt(lo1), aoAt(hi1), aoAt(hi0)] });
    }
  };
  let prevTop = null;
  for (let i = 0; i < xs.length - 1; i++) {
    const s0 = xs[i], s1 = xs[i + 1], m = (s0 + s1) / 2;
    const tp = top(m / len, m);                                  // stepped by whole courses
    const o = ops.find((q) => m > q.c - q.half && m < q.c + q.half);
    let topVisible = tp;
    if (o) {
      const y = (s) => archY(s - o.c, o.half, o.spring, o.apex), l0 = y(s0), l1 = y(s1);
      if (o.sill > y0) face(s0, s1, y0, y0, Math.min(o.sill, tp), Math.min(o.sill, tp));
      if (o.sill > y0) b.quad(P(s0, o.sill, h), P(s1, o.sill, h), P(s1, o.sill, -h), P(s0, o.sill, -h), [0, 1, 0], [[s0 / UV, 0], [s1 / UV, 0], [s1 / UV, thick / UV], [s0 / UV, thick / UV]]);
      if (tp > Math.min(l0, l1) + 0.05) {
        face(s0, s1, l0, l1, Math.max(tp, l0), Math.max(tp, l1));
        b.quad(P(s0, l0, h), P(s1, l1, h), P(s1, l1, -h), P(s0, l0, -h), [0, -1, 0], [[s0 / UV, 0], [s1 / UV, 0], [s1 / UV, thick / UV], [s0 / UV, thick / UV]], { aos: [0.6, 0.6, 0.6, 0.6] });
      } else topVisible = null;
    } else face(s0, s1, y0, y0, tp, tp);
    if (topVisible !== null) b.quad(P(s0, tp, h), P(s1, tp, h), P(s1, tp, -h), P(s0, tp, -h), [0, 1, 0], [[s0 / UV, 0], [s1 / UV, 0], [s1 / UV, thick / UV], [s0 / UV, thick / UV]]);
    // Vertical step between neighbouring courses.
    const cur = topVisible ?? (o ? archY(m - o.c, o.half, o.spring, o.apex) : y0);
    if (prevTop !== null && Math.abs(prevTop - cur) > 0.01) {
      const lo = Math.min(prevTop, cur), hi = Math.max(prevTop, cur), n = prevTop > cur ? NT : NT.map((v) => -v);
      b.quad(P(s0, lo, h), P(s0, lo, -h), P(s0, hi, -h), P(s0, hi, h), n, [[0, lo / UV], [thick / UV, lo / UV], [thick / UV, hi / UV], [0, hi / UV]]);
    }
    prevTop = cur;
  }
  for (const [s, sg] of [[0, -1], [len, 1]]) {
    const tp = top(s / len * 0.98 + 0.01, s), n = NT.map((v) => v * sg);
    b.quad(P(s, y0, h), P(s, y0, -h), P(s, tp, -h), P(s, tp, h), n, [[0, y0 / UV], [thick / UV, y0 / UV], [thick / UV, tp / UV], [0, tp / UV]]);
  }
  for (const o of ops) {
    // Jambs.
    for (const s of [-1, 1]) {
      const e = o.c + s * o.half, n = NT.map((v) => -v * s);
      b.quad(P(e, Math.max(y0, o.sill), h), P(e, Math.max(y0, o.sill), -h), P(e, o.spring, -h), P(e, o.spring, h), n, [[0, 0], [thick / UV, 0], [thick / UV, (o.spring - o.sill) / UV], [0, (o.spring - o.sill) / UV]], { aos: [0.6, 0.6, 0.7, 0.7] });
    }
    // Roll moulding on both faces.
    if (o.roll) for (const side of [h + 0.03, -h - 0.03]) {
      const path = [], lo = Math.max(y0, o.sill);
      path.push(P(o.c - o.half - 0.06, lo, side), P(o.c - o.half - 0.06, o.spring, side));
      for (let q = -0.9; q <= 0.91; q += 0.15) path.push(P(o.c + q * (o.half + 0.06), archY(q * o.half, o.half, o.spring, o.apex) + 0.07, side));
      path.push(P(o.c + o.half + 0.06, o.spring, side), P(o.c + o.half + 0.06, lo, side));
      b.tube(path, path.map(() => o.roll), { sides: 6, u: 0.3, v: 2.7 });
    }
  }
  b.set({});
  return { P, NF, NB, NT };
}

function buildChapel(B, lights, glows, rng) {
  const y0 = 0.62, F = 0.94, W = chapelToWorld, b = B.masonry, C = CHAPEL, T = C.wall;
  const ragged = (base, amp, seed, fall = 0) => (t, s) => {
    const course = 0.42;
    return F + Math.max(0.35, Math.round((base + amp * (forestNoise(s * 0.62 + seed, seed * 3) - 0.5) * 2 - fall * t) / course) * course);
  };
  // West front: a pointed doorway under a broken gable.
  ruinedWall(b, W, {
    a: [-C.halfW - T / 2, C.v0], c: [C.halfW + T / 2, C.v0], y0, thick: T,
    top: (t) => F + Math.round((4.2 + 2.1 * (1 - Math.abs(t * 2 - 1)) - (t > 0.62 ? (t - 0.62) * 6.2 : 0) + (forestNoise(t * 9, 4) - 0.5)) / 0.42) * 0.42,
    opening: { c: C.halfW + T / 2, half: C.door.half, sill: y0, spring: F + C.door.spring, apex: F + C.door.apex, roll: 0.085 },
  });
  // Side walls with lancets; the east side has been breached by a root.
  const lancet = (c) => ({ c, half: 0.52, sill: F + 1.7, spring: F + 3.3, apex: F + 4.5, roll: 0.05 });
  ruinedWall(b, W, { a: [-C.halfW, C.v0], c: [-C.halfW, C.v1], y0, thick: T, top: ragged(5.6, 1.5, 3), opening: [lancet(3.2), lancet(6.8), lancet(10.4)] });
  ruinedWall(b, W, { a: [C.halfW, C.v0], c: [C.halfW, -1.4], y0, thick: T, top: ragged(4.6, 1.2, 11, 2.6), opening: [lancet(2.5)] });
  ruinedWall(b, W, { a: [C.halfW, 1.5], c: [C.halfW, C.v1], y0, thick: T, top: (t, s) => ragged(5.8, 1.0, 23)(t, s) - (1 - smooth(0, 0.35, t)) * 3.4, opening: [lancet(3.3)] });
  // The great window wall, still standing against the moon.
  const cx = C.halfW + T / 2, win = { c: cx, half: 2.35, sill: F + 2.3, spring: F + 5.2, apex: F + 9.0, roll: 0.10 };
  const wall = ruinedWall(b, W, {
    a: [-C.halfW - T / 2, C.v1], c: [C.halfW + T / 2, C.v1], y0, thick: T, step: 0.30, opening: win,
    top: (t) => { const q = Math.abs(t * 2 - 1); return F + Math.round((10.9 - 4.4 * q - (t < 0.3 ? (0.3 - t) * 4 : 0) + (forestNoise(t * 13, 9) - 0.5) * 0.9) / 0.42) * 0.42; },
  });
  // Tracery: twin mullions, three lights, a wheel and its cusps. All silhouette.
  b.set({ tint: [1.05, 1.05, 1.08], moss: 0.12 });
  const bar = (pts, r, u = 0.3) => b.tube(pts.map(([s, y]) => wall.P(cx + s, y, 0)), pts.map(() => r), { sides: 6, u, v: 2.7 });
  const arc = (c, half, spring, apex, r) => { const pts = []; for (let q = -1; q <= 1.001; q += 0.125) pts.push([c + q * half, archY(q * half, half, spring, apex)]); bar(pts, r); };
  for (const s of [-0.79, 0.79]) bar([[s, win.sill - 0.05], [s, win.spring + 0.62]], 0.085);
  for (const c of [-1.57, 0, 1.57]) arc(c, 0.76, F + 4.9, F + 6.05, 0.06);
  const wheelY = F + 7.02, ring = (r, t, n = 24) => { const pts = []; for (let i = 0; i <= n; i++) pts.push([Math.cos(i / n * TAU) * r, wheelY + Math.sin(i / n * TAU) * r]); bar(pts, t); };
  ring(0.90, 0.085); ring(0.24, 0.05, 14);
  for (let i = 0; i < 8; i++) { if (i === 5) continue; const a = i / 8 * TAU + 0.39; bar([[Math.cos(a) * 0.24, wheelY + Math.sin(a) * 0.24], [Math.cos(a) * 0.88, wheelY + Math.sin(a) * 0.88]], 0.042); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p = []; for (let q = 0; q <= 6; q++) { const e = a + (q / 6 - 0.5) * 0.7, r = 0.86 - Math.sin(q / 6 * PI) * 0.17; p.push([Math.cos(e) * r, wheelY + Math.sin(e) * r]); } bar(p, 0.028); }
  bar([[-0.92, F + 7.2], [-1.6, F + 6.5], [-2.02, F + 6.7]], 0.05); bar([[0.92, F + 7.2], [1.6, F + 6.5], [2.02, F + 6.7]], 0.05);
  // Splinters of glass that survived; the moon burns through them.
  const glass = B.glass, shard = (pts, tint) => {
    glass.set({ tint, ao: 1 });
    const base = glass.n, n = [-CHAPEL_FRAME.fx, 0.1, -CHAPEL_FRAME.fz];
    pts.forEach(([s, y]) => glass.v(...wall.P(cx + s, y, 0.0), ...n, 0.5 + s * 0.19, 0.12 + (y - win.sill) * 0.125));
    for (let i = 1; i < pts.length - 1; i++) glass.t(base, base + i, base + i + 1);
  };
  const hue = [[0.45, 0.95, 1.6], [1.5, 0.5, 0.42], [0.5, 1.35, 1.0], [1.5, 1.1, 0.5]];
  for (let i = 0; i < 8; i++) { if (i === 5 || i === 2) continue; const a0 = i / 8 * TAU + 0.41, a1 = a0 + 0.74; shard([[Math.cos(a0) * 0.27, wheelY + Math.sin(a0) * 0.27], [Math.cos(a0) * 0.80, wheelY + Math.sin(a0) * 0.80], [Math.cos((a0 + a1) / 2) * 0.72, wheelY + Math.sin((a0 + a1) / 2) * 0.72], [Math.cos(a1) * 0.80, wheelY + Math.sin(a1) * 0.80], [Math.cos(a1) * 0.27, wheelY + Math.sin(a1) * 0.27]], hue[i % 4]); }
  shard([[-2.3, F + 4.0], [-0.9, F + 4.7], [-0.92, F + 5.3], [-1.57, F + 5.98], [-2.25, F + 5.3]], hue[0]);
  shard([[-2.3, win.sill + 0.05], [-1.3, win.sill + 0.05], [-1.62, F + 3.1], [-2.3, F + 3.4]], hue[2]);
  shard([[0.9, F + 4.4], [1.5, F + 4.05], [2.25, F + 4.8], [2.2, F + 5.3], [1.57, F + 5.98], [0.95, F + 5.3]], hue[1]);
  shard([[-0.66, F + 5.0], [0.1, F + 4.7], [0.66, F + 5.15], [0, F + 5.98]], hue[3]);
  shard([[1.9, win.sill + 0.05], [2.32, win.sill + 0.05], [2.32, F + 3.6]], hue[0]);
  glass.set({});

  // Buttresses and transverse arches that no longer carry anything.
  const f = CHAPEL_FRAME, R = [f.rx, 0, f.rz], V = [f.fx, 0, f.fz], up = [0, 1, 0];
  const block = (u, v, y, hu, hy, hv, o = {}) => { const [x, z] = W(u, v); b.set({ tint: o.tint ?? [1, 1, 1], moss: o.moss ?? 0.4 }); b.box([x, y, z], [hu, hy, hv], o.ax ?? [R, up, V], 2.7, { ou: u * 0.37, ov: y * 0.37 }); };
  for (const [v, hh] of [[-3.0, 3.8], [1.2, 4.4], [5.0, 4.8]]) for (const s of [-1, 1]) {
    if (s > 0 && v === 1.2) continue;
    block(s * 4.78, v, F + hh * 0.36, 0.42, hh * 0.38, 0.40); block(s * 4.66, v, F + hh * 0.86, 0.30, hh * 0.14, 0.34);
    // Sloped weathering stone.
    const [x, z] = W(s * 4.72, v); b.set({ moss: 0.7, tint: [0.95, 0.95, 0.95] }); b.box([x, F + hh * 1.02, z], [0.36, 0.05, 0.40], [[R[0] * 0.86, -0.5 * s, R[2] * 0.86], [R[0] * 0.5 * s, 0.86, R[2] * 0.5 * s], V], 2.7);
  }
  const rib = (v, from, to, r) => {
    const pts = []; for (let q = from; q <= to + 0.001; q += (to - from) / 12) { const [x, z] = W(q * 3.62, v); pts.push([x, archY(q * 3.62, 3.62, F + 4.2, F + 8.1, 0.45), z]); }
    b.set({ tint: [1.0, 1.0, 1.03], moss: 0.3 }); b.tube(pts, pts.map(() => r), { sides: 6, u: 0.7, v: 2.7, capEnd: true, capStart: true });
  };
  rib(-3.0, -1, 1, 0.19); rib(1.2, -1, 0.14, 0.19); rib(5.0, -1, 1, 0.19); rib(1.2, 0.80, 1, 0.19);
  for (const v of [-3.0, 1.2, 5.0]) for (const s of [-1, 1]) { const [x, z] = W(s * 3.56, v); b.set({ tint: [1.02, 1.02, 1.04], moss: 0.25 }); b.lathe(x, F - 0.1, z, [[0.27, 0], [0.27, 0.22], [0.19, 0.32], [0.17, 3.9], [0.25, 4.12], [0.28, 4.32], [0.28, 4.4]], 8, { u: 1, v: 2.7 }); }

  // Pavement: slabs heaved by roots, half given back to grass.
  for (let i = -5; i <= 5; i++) for (let j = -9; j <= 10; j++) {
    const u = i * 0.72 + (j % 2 ? 0.18 : -0.18), v = j * 0.68; if (Math.abs(u) > 3.55 || v < -6.9 || v > 6.7) continue;
    const keep = forestNoise(u * 0.8 + 70, v * 0.8); if (keep < 0.34 && Math.abs(u) > 0.7) { if (rng() < 0.45) { const [x, z] = W(u, v); cards(B.sedge, x, soil(x, z) - 0.03, z, 0.6, 0.45 + rng() * 0.3, 2, rng() * PI, [0.01, 0.01, 0.99, 0.99], { sway: 0.1, tint: [0.62, 0.7, 0.58] }); } continue; }
    const [x, z] = W(u, v), k = 0.8 + rng() * 0.32;
    B.stone.set({ tint: [k * 1.06, k * 1.06, k * 1.08], moss: keep < 0.5 ? 0.55 : 0.14 });
    B.stone.box([x, soil(x, z) - 0.035 + rng() * 0.012, z], [0.345, 0.07, 0.325], tilted(Math.atan2(f.rz, f.rx) + (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.05), 1.3, { ou: rng(), ov: rng() });
  }
  // Rubble where the vault came down.
  for (let i = 0; i < 46; i++) {
    const inside = i < 15, u = inside ? (rng() < 0.5 ? -1 : 1) * (1.9 + rng() * 1.5) : (rng() < 0.6 ? 1 : -1) * (5.4 + rng() * 2.2), v = -5.5 + rng() * 12;
    if (inside && u > 1.5 && Math.abs(v) < 1.6) continue;
    const [x, z] = W(u, v), s = 0.14 + rng() * 0.24, ax = tilted(rng() * TAU, (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7), k = 0.8 + rng() * 0.3;
    b.set({ tint: [k, k, k], moss: 0.5 }); b.box([x, soil(x, z) + s * 0.45, z], [s * 1.25, s * 0.72, s * 0.85], ax, 2.7, { ou: rng(), ov: rng(), bottom: true });
  }
  // Altar.
  const A = FOREST.ALTAR, ay = 0.93;
  const altar = (u, y, v, hu, hy, hv, tint = [1, 1, 1], bb = B.frieze, uvm = 1.4) => { bb.set({ tint, moss: 0.16 }); bb.box([A.x + R[0] * u + V[0] * v, y, A.z + R[2] * u + V[2] * v], [hu, hy, hv], [R, up, V], uvm); };
  altar(0, ay + 0.06, 0.1, 1.75, 0.10, 1.0, [0.8, 0.8, 0.82], B.stone); altar(0, ay + 0.52, 0.12, 0.98, 0.40, 0.42); altar(0, ay + 0.97, 0.12, 1.18, 0.07, 0.56, [1.15, 1.15, 1.18], B.stone);
  const atop = (u, v) => [A.x + R[0] * u + V[0] * v, ay + 1.04, A.z + R[2] * u + V[2] * v];
  for (const [u, v, h, lit] of [[-0.98, 0.14, 0.30, 1], [-0.80, -0.10, 0.19, 1], [-0.64, 0.22, 0.12, 0], [0.96, 0.10, 0.26, 1], [0.76, 0.26, 0.15, 1], [0.86, -0.18, 0.10, 0]]) candle(B, glows, lights, ...atop(u, v), h, { lit: !!lit, r: 0.036 });
  lights.addWarm(...[0, 1, 2].map((i) => atop(-0.9, -0.2)[i] + (i === 1 ? 0.55 : 0)), 8, 0.7); lights.addWarm(...[0, 1, 2].map((i) => atop(0.9, -0.2)[i] + (i === 1 ? 0.5 : 0)), 8, 0.6);
  // The unringing bell, set down on the altar for the last time.
  B.bronze.set({ tint: [0.50, 0.50, 0.46] });
  B.bronze.lathe(...atop(0, 0.12), [[0.255, 0], [0.24, 0.035], [0.19, 0.11], [0.155, 0.26], [0.145, 0.36], [0.10, 0.43], [0.035, 0.455], [0.035, 0.50], [0.0001, 0.51]], 14, { u: 2, v: 0.6 });
  // Ivy over the shoulders of the walls.
  const ivy = (u0, v0, u1, v1, y, drop, off) => { const [x0, z0] = W(u0 + off[0], v0 + off[1]), [x1, z1] = W(u1 + off[0], v1 + off[1]), q = rng() < 0.5 ? [0.0, 0.42] : [0.36, 0.98]; hanging(B.vine, [x0, y, z0], [x1, y - 0.1, z1], drop, [q[0], 0.02, q[1], 0.99], { sway: 0.05, tint: [0.72, 0.88, 0.74] }); };
  for (let v = -6; v < 6.6; v += 0.95) for (const [u, s] of [[-4, -1], [-4, 1], [4, 1], [4, -1]]) {
    if (u > 0 && v > -2.2 && v < 1.6) continue; if (rng() < 0.36) continue;
    ivy(u, v, u, v + 1.15, F + 3.6 + rng() * 1.5, 1.4 + rng() * 1.8, [s * (T / 2 + 0.05), 0]);
  }
  for (const u of [-4.2, -3.2, -2.3, 1.5, 2.5, 3.4]) { ivy(u, C.v0, u + 1.1, C.v0, F + 3.9 + rng(), 1.6 + rng() * 1.6, [0, -T / 2 - 0.05]); if (rng() < 0.7) ivy(u, C.v1, u + 1.1, C.v1, F + 6.0 + rng(), 2.0 + rng() * 2, [0, -T / 2 - 0.05]); }
  // Root that broke the east wall.
  const [bx, bz] = W(6.8, 0.2), dir = Math.atan2(-R[2], -R[0]);
  B.bark.set({ tint: [0.9, 0.88, 0.86], moss: 0.6 });
  for (const [o, len, r] of [[-0.18, 5.6, 0.24], [0.16, 4.6, 0.19], [0.5, 3.6, 0.13]]) groundRoot(B.bark, bx, soil(bx, bz) + 0.2, bz, dir + o, 0.1, len, r, rng, { segs: 8, sides: 6, wander: 0.34, lift: 0.5 });
}

function buildElder(B, cells, lights, glows, rng) {
  const { x, z } = ELDER, y = soil(x, z) - 0.15, R = ELDER.trunkR, H = 41;
  // Angular samples crowd around the hollow so its lip stays crisp.
  const S = 44, angles = [];
  for (let s = 0; s < S; s++) { const t = s / S * TAU; angles.push(t - 0.30 * Math.sin(2 * t) * 0.55); }
  const hollow = (a, h) => {
    const d = Math.abs(wrapPi(a - PI)) / 0.46, hh = h < 1.25 ? Math.max(0, (0.28 - h) / 0.3) : (h - 1.25) / 1.95;
    return 1 - smooth(0.68, 1.02, Math.hypot(d * (1 + 0.35 * Math.max(0, hh)), Math.max(0, hh)));
  };
  const b = B.bark.set({ tint: [0.74, 0.70, 0.66] });
  const heights = [-0.6, 0, 0.2, 0.42, 0.7, 1.0, 1.35, 1.7, 2.05, 2.4, 2.75, 3.1, 3.5, 4.2, 5.4, 7.2, 9.6, 12.6, 16, 20, 24.5, 29, 34, H];
  const tr = trunk(b, {
    x, y, z, R: R * 0.92, H, sides: S, heights, angles, lobes: ELDER.roots.map((r) => r.a), lobeAmp: 0.36, flare: 0.34, bend: [0.012, -0.008], uRep: 12, twist: 0.012,
    carve: (a, h) => 1 - 0.56 * hollow(a, h),
    aoFn: (a, h) => (0.45 + 0.55 * smooth(0, 1.8, h)) * (1 - 0.62 * hollow(a, h)) * (h > 14 ? 0.75 : 1),
    mossFn: (a, h) => (0.9 * Math.exp(-Math.max(0, h) * 0.16) * (0.45 + 0.55 * Math.max(0, Math.cos(a - 5.0))) + 0.08) * (1 - hollow(a, h)),
  });
  b.set({ tint: [0.74, 0.70, 0.66], moss: 0.62 });
  for (const r of ELDER.roots) {
    const path = groundRoot(b, x, y + 1.15, z, r.a, R * 0.92, r.len + 2.4, r.r, rng, { sides: 9, segs: 9, wander: 0.28, lift: 0.55 });
    const k = path[5]; for (const s of [-0.6, 0.55]) groundRoot(b, k[0], k[1], k[2], r.a + s, 0.05, 2.4 + rng() * 1.6, r.r * 0.42, rng, { segs: 5, wander: 0.6 });
  }
  // Limbs the size of trees.
  for (let i = 0; i < 13; i++) {
    const h = 7.4 + i * 1.95 + rng() * 0.8, a = i * 2.39996 + 0.7, [cx, cz] = tr.centre(h), L = (9.5 - i * 0.42) * (0.85 + rng() * 0.25), r0 = 0.46 * (1 - i * 0.045);
    const dx = Math.cos(a), dz = Math.sin(a), kink = (rng() - 0.5) * 1.6, pts = [], rad = [];
    for (let q = 0; q <= 6; q++) { const t = q / 6; pts.push([cx + dx * L * t - dz * kink * Math.sin(t * 3.1), y + h + 1.3 * Math.sin(t * 2.3) - 1.0 * t * t + (q % 2 ? 0.14 : 0), cz + dz * L * t + dx * kink * Math.sin(t * 3.1)]); rad.push(r0 * (1 - t) ** 0.7 + 0.04); }
    b.set({ tint: [0.92, 0.88, 0.85], moss: 0.5 }); b.tube(pts, rad, { sides: 7, u: 2, v: 1.6, under: 0.4 });
    for (let q = 1; q <= 6; q++) for (let k = 0; k < 4; k++) {
      const p = pts[q], len = (1.9 + rng() * 1.7) * (q === 6 ? 0.9 : 1);
      bough(cells.leaf.at(p[0], p[2]), [p[0], p[1] + 0.1, p[2]], a + (k - 1.5) * 1.15 + (rng() - 0.5) * 0.6, len, len * 0.95, { rise: 0.2, droop: 0.42 + rng() * 0.16, rows: 3, ao: 0.62 + 0.3 * rng(), sway: 0.16, shade: 0.8 + 0.4 * rng(), tint: [0.86, 1.0, 0.92] });
      if (q > 1 && rng() < 0.34) { const w = 0.7 + rng() * 0.6, u = rng() * 0.6; hanging(cells.lichen.at(p[0], p[2]), [p[0] - dx * w / 2, p[1] - rad[q] * 0.7, p[2] - dz * w / 2], [p[0] + dx * w / 2, p[1] - rad[q] * 0.7, p[2] + dz * w / 2], 1.0 + rng() * 1.5, [u, 0.02, u + 0.4, 0.99], { sway: 0.22, tint: [0.66, 0.78, 0.70] }); }
    }
  }
  for (let i = 0; i < 70; i++) { const q = (i + rng()) / 70, h = lerp(24, H, q), [cx, cz] = tr.centre(h), len = lerp(5.6, 0.8, q ** 0.8) * (0.8 + rng() * 0.4); bough(cells.leaf.at(cx, cz), [cx, y + h, cz], i * 2.39996, len, len * 0.85, { rise: 0.12, droop: 0.42, rows: 3, ao: 0.6 + 0.4 * q, sway: 0.2, shade: 0.85 + 0.3 * rng(), tint: [0.86, 1.0, 0.92] }); }
  // Hollow shrine: a wooden niche-icon, resin embers and pilgrims' candles.
  const hx = x - R * 0.86, hy = soil(x - R, z) - 0.02;
  B.stone.set({ tint: [0.92, 0.92, 0.92], moss: 0.35 });
  B.stone.box([hx + 0.10, hy + 0.10, z], [0.55, 0.16, 0.78], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.2);
  B.stone.box([hx + 0.28, hy + 0.36, z], [0.30, 0.12, 0.52], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.2);
  // Three-faced idol carved from the same wood.
  b.set({ tint: [0.86, 0.70, 0.54], warm: 0.05 });
  b.lathe(hx + 0.32, hy + 0.48, z, [[0.17, 0], [0.18, 0.10], [0.13, 0.32], [0.16, 0.52], [0.15, 0.62], [0.075, 0.70], [0.115, 0.80], [0.13, 0.92], [0.09, 1.04], [0.02, 1.16]], 9, { u: 1, v: 0.9, sx: 0.8 });
  for (const s of [-1, 1]) b.tube([[hx + 0.30, hy + 1.36, z + s * 0.07], [hx + 0.24, hy + 1.56, z + s * 0.22], [hx + 0.26, hy + 1.80, z + s * 0.24], [hx + 0.20, hy + 1.98, z + s * 0.36]], [0.028, 0.022, 0.016, 0.004], { sides: 4, u: 1, v: 0.8 });
  for (const s of [-1, 1]) b.tube([[hx + 0.25, hy + 1.68, z + s * 0.24], [hx + 0.16, hy + 1.80, z + s * 0.14]], [0.014, 0.003], { sides: 3 });
  for (const [dx, dz, h, base, lit] of [[-0.10, -0.58, 0.24, 0.26, 1], [-0.24, -0.38, 0.13, 0.26, 1], [-0.20, 0.52, 0.20, 0.26, 1], [-0.05, 0.66, 0.11, 0.26, 1], [0.12, -0.38, 0.17, 0.48, 1], [0.12, 0.38, 0.14, 0.48, 1], [-0.32, 0.20, 0.07, 0.26, 0]]) candle(B, glows, lights, hx + dx, hy + base, z + dz, h, { lit: !!lit });
  glows.push({ x: hx - 0.05, y: hy + 1.0, z, size: 1.7, kind: 1, c: [0.30, 0.125, 0.035] });
  lights.addWarm(hx - 0.75, hy + 0.95, z, 8.5, 0.56);
  // Resin embers between the roots (the lore's three small lights).
  for (const a of [2.72, -2.80, 2.02]) { const q = 3.7, ex = x + Math.cos(a) * q, ez = z + Math.sin(a) * q, ey = soil(ex, ez); B.wax.set({ tint: [2, 1.0, 0.3], warm: 1 }); B.wax.lathe(ex, ey, ez, [[0.09, 0], [0.11, 0.05], [0.06, 0.13], [0.0001, 0.17]], 6); B.wax.set({}); glows.push({ x: ex, y: ey + 0.12, z: ez, size: 0.55, kind: 1, c: [0.42, 0.17, 0.035] }); lights.addWarm(ex, ey + 0.35, ez, 2.8, 0.6); }
  // Prayer ribbons on the lowest limbs and a rope belting the trunk.
  const rope = []; for (let i = 0; i <= 40; i++) { const a = angles[i * S / 40 % S | 0] ?? 0, t = i / 40 * TAU; void a; const h = 3.75 + 0.10 * Math.sin(t * 5), r = tr.radius(t, h) + 0.05, [cx, cz] = tr.centre(h); rope.push([cx + Math.cos(t) * r, y + h, cz + Math.sin(t) * r]); }
  B.cloth.set({ tint: [1.0, 0.9, 0.72] }); b.set({ tint: [1.5, 1.3, 1.0] }); b.tube(rope, rope.map(() => 0.055), { sides: 5, u: 1, v: 0.3 });
  for (let i = 0; i < 26; i++) {
    const t = PI + (i / 25 - 0.5) * 4.2, h = 3.7 + 0.10 * Math.sin(t * 5), r = tr.radius(t, h) + 0.13, [cx, cz] = tr.centre(h), px = cx + Math.cos(t) * r, pz = cz + Math.sin(t) * r;
    ribbon(B.cloth, px, y + h, pz, t, 0.10 + rng() * 0.05, 0.55 + rng() * 0.75, [[1.5, 0.34, 0.28], [1.35, 1.25, 1.05], [0.5, 0.62, 0.62]][i % 3]);
  }
  for (let i = 0; i < 9; i++) { const a = 2.0 + rng() * 2.4, h = 4.4 + rng() * 5, [cx, cz] = tr.centre(h), r = tr.radius(a, h); b.set({ tint: [1.4, 1.08, 0.74] }); bracket(b, [cx + Math.cos(a) * r * 0.96, y + h, cz + Math.sin(a) * r * 0.96], a, 0.26 + rng() * 0.3); }
}

function ribbon(b, x, y, z, a, w, len, tint) {
  b.set({ tint }); const sx = -Math.sin(a) * w * 0.5, sz = Math.cos(a) * w * 0.5, n = [Math.cos(a), 0.2, Math.sin(a)], base = b.n;
  for (let i = 0; i <= 4; i++) { const t = i / 4, bulge = Math.sin(t * PI * 1.5) * 0.05, ox = n[0] * bulge, oz = n[2] * bulge; b.v(x - sx + ox, y - len * t, z - sz + oz, ...n, 0.2, t, 0.95, 0.24 * t); b.v(x + sx + ox, y - len * t - (i === 4 ? w * 0.7 : 0), z + sz + oz, ...n, 0.4, t, 0.95, 0.24 * t); }
  for (let i = 0; i < 4; i++) { const q = base + i * 2; b.t(q, q + 1, q + 3); b.t(q, q + 3, q + 2); }
}

function buildCircle(B, lights, glows, rng) {
  const c = FOREST.CLEARINGS.circle;
  for (const m of MENHIRS) {
    const y = soil(m.x, m.z) - 0.35, k = 0.86 + rng() * 0.22, yaw = m.a + PI / 2, lean = (rng() - 0.5) * 0.12, w = m.r, d = m.r * 0.52, S = 10, b = B.stone.set({ tint: [k * 1.08, k * 1.08, k * 1.12], moss: 0.4 });
    // Slab-like megalith: superelliptic section, eroded top, waist and lean.
    const rows = [[0, 1.08], [0.35, 1.04], [m.h * 0.35, 1], [m.h * 0.62, 0.93], [m.h * 0.84, 0.78], [m.h * 0.95, 0.52], [m.h, 0.12]], base = b.n, cy = Math.cos(yaw), sy = Math.sin(yaw);
    rows.forEach(([h, q], i) => {
      for (let s = 0; s <= S; s++) {
        const a = (s % S) / S * TAU, ca = Math.cos(a), sa = Math.sin(a), sup = (v) => Math.sign(v) * Math.abs(v) ** 0.62, n = 0.9 + 0.22 * forestNoise(ca * 1.4 + m.a * 9, h * 1.1 + sa * 1.4);
        const lx = sup(ca) * w * q * n, lz = sup(sa) * d * q * n, top = i > 3 ? (ca * 0.16 * m.h * (0.4 + 0.2 * Math.sin(m.a * 7))) : 0, ox = lean * h;
        b.v(m.x + (lx + ox) * cy - lz * sy, y + h + top, m.z + (lx + ox) * sy + lz * cy, ca * cy / w - sa * sy / d, i > 3 ? 1.1 : 0.1, ca * sy / w + sa * cy / d, s / S * 2.4 + m.a, h / 1.5, 0.45 + 0.55 * smooth(0.2, 1.4, h));
      }
    });
    for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < S; s++) { const a = base + i * (S + 1) + s; b.t(a, a + 1, a + S + 2); b.t(a, a + S + 2, a + S + 1); }
    // Carved spiral-and-line glyph facing the centre: groove geometry, not glow.
    const f = [Math.cos(m.a + PI), Math.sin(m.a + PI)], r = [-f[1], f[0]], gx = m.x + f[0] * (d * 1.0), gz = m.z + f[1] * (d * 1.0), gy = y + m.h * 0.52;
    const G = (u, v) => [gx + r[0] * u + lean * (v + m.h * 0.5) * cy, gy + v, gz + r[1] * u + lean * (v + m.h * 0.5) * sy], spiral = [];
    for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU * 1.6, q = 0.03 + i / 18 * 0.17; spiral.push(G(Math.cos(a) * q, 0.18 + Math.sin(a) * q)); }
    b.set({ tint: [0.34, 0.36, 0.40], ao: 0.6 }); b.tube(spiral, spiral.map(() => 0.016), { sides: 4 }); b.tube([G(0, 0), G(0.02, -0.5)], [0.016, 0.012], { sides: 4 });
    for (const [v, s] of [[-0.14, 1], [-0.26, -1], [-0.38, 1]]) b.tube([G(0, v), G(s * 0.16, v + 0.09)], [0.013, 0.01], { sides: 4 });
  }
  // One stone has fallen and split.
  const fx = c.x + Math.cos(4.78) * 7.6, fz = c.z + Math.sin(4.78) * 7.6; void fx; void fz;
  // Offering table: capstone on three uprights with a rain-filled cup.
  const y = soil(c.x, c.z), st = B.stone;
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; st.set({ tint: [0.86, 0.86, 0.9], moss: 0.5 }); st.box([c.x + Math.cos(a) * 0.48, y + 0.24, c.z + Math.sin(a) * 0.48], [0.17, 0.36, 0.26], tilted(a, 0.08, 0.05), 1.4); }
  st.set({ tint: [1.04, 1.04, 1.08], moss: 0.34 });
  st.lathe(c.x, y + 0.56, c.z, [[0.78, 0], [0.92, 0.07], [0.88, 0.19], [0.34, 0.225], [0.27, 0.18], [0.0001, 0.14]], 11, { sz: 0.82, rot: 0.3, u: 3, v: 1.4 });
  // Skull of a stag with a broken antler, laid across the stone.
  const bn = B.bone.set({ tint: [1.55, 1.48, 1.28] }), sy2 = y + 0.79, sx = c.x + 0.10, sz = c.z + 0.42;
  bn.tube([[sx - 0.10, sy2 + 0.07, sz - 0.12], [sx, sy2 + 0.085, sz], [sx + 0.10, sy2 + 0.06, sz + 0.13], [sx + 0.20, sy2 + 0.035, sz + 0.27]], [0.05, 0.10, 0.075, 0.03], { sides: 7, capEnd: true, capStart: true, u: 1, v: 0.5 });
  for (const s of [-1, 1]) {
    const L = s > 0 ? 1 : 0.55, ax = -0.62, az = 0.78, px = az * s, pz = -ax * s * -1, q = (t, o, h) => [sx + (ax * -0.2 + px * o) * 1, sy2 + 0.12 + h, sz - 0.05 + (pz * o - 0.35 * t)];
    const beam = [q(0, 0.05, 0), q(0.2, 0.22, 0.14), q(0.6, 0.36, 0.34 * L), q(1.0, 0.36, 0.66 * L)];
    bn.set({ tint: [1.15, 0.98, 0.78] }); bn.tube(beam, [0.022, 0.02, 0.015, 0.005], { sides: 5 });
    if (s > 0) { bn.tube([beam[1], q(0.0, 0.34, 0.36)], [0.014, 0.003], { sides: 4 }); bn.tube([beam[2], q(0.3, 0.52, 0.60)], [0.012, 0.003], { sides: 4 }); }
  }
  bn.set({});
  void lights; void glows;
}

function buildSpring(B, lights, glows, rng) {
  const S = FOREST.STELE, y = soil(S.x, S.z) - 0.25, b = B.frieze, st = B.stone, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  // Shrine stele with a pointed head, a deep niche and one drop of amber.
  st.set({ tint: [0.94, 0.95, 0.98], moss: 0.62 });
  st.box([S.x, y + 0.18, S.z], [1.12, 0.22, 0.62], I, 1.4); st.box([S.x, y + 0.48, S.z - 0.02], [0.88, 0.12, 0.46], I, 1.4);
  const half = 0.62, z1 = S.z + 0.26, z0 = S.z - 0.26, top = (u) => archY(u, half, y + 2.0, y + 3.0, 0.35), n = 12;
  const nh = 0.24, nTop = (u) => archY(u, nh, y + 1.55, y + 2.0, 0.4), nz = S.z + 0.02;
  const xs = [-half, -0.5, -0.36, -nh, -0.12, 0, 0.12, nh, 0.36, 0.5, half]; void n;
  b.set({ tint: [1.02, 1.04, 1.08], moss: 0.42 });
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], c = xs[i + 1], X = (u) => S.x + u, uv = (u, v) => [u * 0.62 + 0.5, (v - y) * 0.62], inN = Math.abs((a + c) / 2) < nh, q = (u0, v0, u1, v1, v2, v3, z, f) => b.quad([X(u0), v0, z], [X(u1), v1, z], [X(u1), v2, z], [X(u0), v3, z], f, [uv(u0, v0), uv(u1, v1), uv(u1, v2), uv(u0, v3)]);
    if (inN) { q(a, y + 0.6, c, y + 0.6, y + 1.15, y + 1.15, z1, [0, 0, 1]); q(a, nTop(a), c, nTop(c), top(c), top(a), z1, [0, 0, 1]); b.ao = 0.4; q(a, y + 1.15, c, y + 1.15, nTop(c), nTop(a), nz, [0, 0, 1]); b.quad([X(a), y + 1.15, z1], [X(c), y + 1.15, z1], [X(c), y + 1.15, nz], [X(a), y + 1.15, nz], [0, 1, 0], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); b.quad([X(a), nTop(a), z1], [X(c), nTop(c), z1], [X(c), nTop(c), nz], [X(a), nTop(a), nz], [0, -1, 0], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); b.ao = 1; }
    else for (let r = 0; r < 6; r++) { const at = (u, k) => y + 0.6 + (top(u) - y - 0.6) * k / 6; q(a, at(a, r), c, at(c, r), at(c, r + 1), at(a, r + 1), z1, [0, 0, 1]); }
    q(a, y + 0.6, c, y + 0.6, top(c), top(a), z0, [0, 0, -1]);
    b.quad([X(a), top(a), z1], [X(c), top(c), z1], [X(c), top(c), z0], [X(a), top(a), z0], [(a + c) * 0.6, 1, 0], [[a, 0], [c, 0], [c, 0.3], [a, 0.3]]);
  }
  for (const s of [-1, 1]) { b.quad([S.x + s * half, y + 0.6, z1], [S.x + s * half, y + 0.6, z0], [S.x + s * half, y + 2.0, z0], [S.x + s * half, y + 2.0, z1], [s, 0, 0], [[0, 0], [0.3, 0], [0.3, 0.9], [0, 0.9]]); b.ao = 0.4; b.quad([S.x + s * nh, y + 1.15, z1], [S.x + s * nh, y + 1.15, nz], [S.x + s * nh, y + 1.55, nz], [S.x + s * nh, y + 1.55, z1], [-s, 0, 0], [[0, 0], [0.1, 0], [0.1, 0.3], [0, 0.3]]); b.ao = 1; }
  const mould = []; for (let q = -1; q <= 1.001; q += 0.125) mould.push([S.x + q * half * 0.88, archY(q * half, half, y + 1.95, y + 2.86, 0.35), z1 + 0.015]);
  mould.unshift([S.x - half * 0.88, y + 0.66, z1 + 0.015]); mould.push([S.x + half * 0.88, y + 0.66, z1 + 0.015]); b.set({ tint: [1.1, 1.12, 1.15], moss: 0.2 }); b.tube(mould, mould.map(() => 0.034), { sides: 5, u: 0.3, v: 1.4 });
  B.wax.set({ tint: [2, 1.05, 0.32], warm: 1 }); B.wax.lathe(S.x, y + 1.15, nz + 0.12, [[0.05, 0], [0.085, 0.06], [0.07, 0.14], [0.02, 0.22], [0.0001, 0.27]], 7); B.wax.set({});
  glows.push({ x: S.x, y: y + 1.32, z: z1 + 0.02, size: 0.85, kind: 1, c: [0.50, 0.21, 0.045] }); lights.addWarm(S.x, y + 1.4, z1 + 0.35, 5.5, 0.42);
  for (const s of [-1, 1]) candle(B, glows, lights, S.x + s * 0.74, y + 0.60, S.z + 0.22, 0.10 + rng() * 0.07, { r: 0.034 });
  hanging(B.vine, [S.x - 0.72, y + 2.5, z1 + 0.04], [S.x + 0.02, y + 2.95, z1 + 0.04], 1.25, [0.0, 0.02, 0.42, 0.99], { sway: 0.03, tint: [0.7, 0.86, 0.72] });
  // Worn kerb around the water, broken where pilgrims knelt.
  const P = FOREST.SPRING_POOL;
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * TAU + rng() * 0.08; if (a > 1.2 && a < 1.9) continue; if (rng() < 0.12) continue;
    const e = 1.02 + rng() * 0.05, x = P.x + Math.cos(a) * P.rx * e, z = P.z + Math.sin(a) * P.rz * e, s = 0.30 + rng() * 0.24;
    boulder(st.set({ tint: [0.82, 0.84, 0.86], moss: 0.7 }), x, soil(x, z) + 0.02, z, s, rng() * 6, rng() * 80, { flat: 0.6, detail: 1 });
  }
  // Two kneeling steps down to the water.
  for (let i = 0; i < 3; i++) { st.set({ tint: [0.9, 0.92, 0.94], moss: 0.24 }); st.box([P.x + 0.4, -1.02 - i * 0.07, P.z + P.rz * 1.07 - i * 0.30], [0.92 - i * 0.08, 0.08, 0.24], tilted(0.05 * (i - 1), 0.02, 0), 1.3, { ou: i * 0.3 }); }
  // Foxfire breathing up from the depths.
  lights.addFox(P.x, P.y + 0.4, P.z, 6.2, 0.34);
}

function buildGraves(B, rng) {
  for (const g of PILGRIM_GRAVES) {
    const y = soil(g.x, g.z) - 0.12, k = 0.84 + rng() * 0.26, ax = tilted(g.yaw, (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.22), at = (u, h, f = 0) => [0, 1, 2].map((i) => [g.x, y, g.z][i] + ax[0][i] * u + ax[1][i] * h + ax[2][i] * f);
    const st = B.stone.set({ tint: [k, k, k * 1.03], moss: 0.55 });
    if (g.kind === 0) { st.box(at(0, 0.62), [0.09, 0.62, 0.075], ax, 1.4); st.box(at(0, 0.86), [0.31, 0.085, 0.07], ax, 1.4); st.box(at(0, 0.06), [0.25, 0.12, 0.2], ax, 1.4); }
    else if (g.kind === 1) { st.box(at(0, 0.40), [0.29, 0.40, 0.075], ax, 1.4); st.box(at(0, 0.84), [0.21, 0.05, 0.075], ax, 1.4); st.box(at(0, 0.92), [0.11, 0.04, 0.07], ax, 1.4); }
    else { st.box(at(0, 0.10), [0.34, 0.14, 0.26], ax, 1.4); st.box(at(0, 0.46), [0.20, 0.26, 0.15], ax, 1.4); st.lathe(...at(0, 0.72), [[0.17, 0], [0.19, 0.04], [0.13, 0.14], [0.0001, 0.2]], 6); }
    // Low earth mound.
    const m = B.stone.set({ tint: [0.4, 0.38, 0.34], moss: 0.95 }), mx = g.x + ax[2][0] * 0.95, mz = g.z + ax[2][2] * 0.95;
    m.lathe(mx, soil(mx, mz) - 0.08, mz, [[0.95, 0], [0.7, 0.16], [0.35, 0.24], [0.0001, 0.26]], 10, { rot: 0.2, sx: 0.55 + Math.abs(ax[2][0]) * 0.4, sz: 0.55 + Math.abs(ax[2][2]) * 0.4 });
  }
}

/** Emits all landmarks. B: single batches per material + `cells` for foliage. */
export function buildLandmarks(B, cells, lights, glows) {
  const rng = createRng(60061);
  buildSpring(B, lights, glows, rng);
  buildChapel(B, lights, glows, rng);
  buildCircle(B, lights, glows, rng);
  buildElder(B, cells, lights, glows, rng);
  buildGraves(B, rng);
  for (const p of FOREST_LANTERNS) lanternPost(B, glows, lights, p, rng);

  // Return portal: the exact twin of the necropolis arch, standing in its own ruined niche.
  const RP = FOREST.RETURN_PORTAL, g = {};
  for (const k of ['necroPortalFrame', 'necroPortalGlyphs', 'necroWroughtIron', 'necroBell', 'necroSlate', 'necroWater']) g[k] = new GeoBuilder(`forest_${k}`, null);
  emitStarPortalArch(g, RP.x, RP.y, RP.z, -1, { backStele: false, withWater: true });
  B.portalFrame.set({ tint: [1, 1, 1], moss: 0.34 }).absorb(g.necroPortalFrame);
  B.portalGlyphs.set({ tint: [1, 1, 1], moss: 0.06 }).absorb(g.necroPortalGlyphs);
  B.iron.set({ tint: [1, 1, 1] }).absorb(g.necroWroughtIron);
  B.bronze.set({ tint: [1, 1, 1] }).absorb(g.necroBell);
  B.portalSlate.set({ tint: [1, 1, 1], moss: 0.42 }).absorb(g.necroSlate);
  for (const s of [-1, 1]) {
    glows.push({ x: RP.x + s * 1.96, y: RP.y + 1.06, z: RP.z - 0.64, size: 0.12, kind: 0, c: [1, 1, 1] }, { x: RP.x + s * 1.96, y: RP.y + 1.06, z: RP.z - 0.64, size: 1.0, kind: 1, c: [0.40, 0.17, 0.045] });
    lights.addWarm(RP.x + s * 1.96, RP.y + 1.35, RP.z - 0.9, 8, 0.75);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) hanging(B.vine, [RP.x + s * (0.9 + i * 0.7), RP.y + 3.74, RP.z - 0.36], [RP.x + s * (1.55 + i * 0.6), RP.y + 3.70, RP.z - 0.36], 0.9 + rng() * 0.9 + i * 0.4, i ? [0.0, 0.02, 0.42, 0.99] : [0.36, 0.02, 0.98, 0.99], { sway: 0.05, tint: [0.7, 0.86, 0.72] });
  // Roots gripping the arch from behind.
  B.bark.set({ tint: [0.86, 0.84, 0.82], moss: 0.6 });
  for (const s of [-1, 1]) for (const [o, h, e] of [[2.3, 2.9, 1.1], [2.7, 1.7, 2.1], [2.2, 3.9, 0.2]]) {
    B.bark.tube([[RP.x + s * (o + 1.6), soil(RP.x + s * (o + 1.6), RP.z + 1.9) - 0.1, RP.z + 1.9], [RP.x + s * o, RP.y + h * 0.55, RP.z + 0.75], [RP.x + s * 1.84, RP.y + h, RP.z + 0.42], [RP.x + s * (0.8 + e * 0.5), RP.y + h + (h > 3.5 ? 0.02 : -0.3), RP.z + 0.40]], [0.20, 0.15, 0.10, 0.02], { sides: 6, u: 1, v: 1.4 });
  }
  void mushroom; void FOREST_MOON;
  return { veil: g.necroWater };
}
