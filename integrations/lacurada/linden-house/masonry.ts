import { type Paint, type V, type Pig, Ink, TAU, tint, norm, minus } from './geometry';
export type Frame = (u: number, y: number, d: number) => V;
export const frame =
  (x: number, z: number, a = 0): Frame =>
  (u, y, d) => [x + u * Math.cos(a) + d * Math.sin(a), y, z - u * Math.sin(a) + d * Math.cos(a)];
export interface Opening {
  x: number;
  r: number;
  spring: number;
  foot: number;
  circle?: boolean;
  door?: boolean;
  clear?: boolean;
}
const bounds = (o: Opening, u: number) => {
  const dy = Math.sqrt(Math.max(0, o.r ** 2 - (u - o.x) ** 2));
  return [o.circle ? o.spring - dy : o.foot, o.spring + dy];
};
const outward = (f: Frame) => norm(minus(f(0, 0, -1), f(0, 0, 0)));
export function plate(b: Ink, f: Frame, x: number, y: number, w: number, h: number, d: number, c: Pig) {
  b.quad(
    f(x - w / 2, y - h / 2, d),
    f(x + w / 2, y - h / 2, d),
    f(x + w / 2, y + h / 2, d),
    f(x - w / 2, y + h / 2, d),
    c,
    1,
    1,
    outward(f),
  );
}
/** Sweep both wall skins, including the spandrels between stacked openings.
 * Each reveal is occupied by its own stone, daylight or door, not a black decal. */
export function wall(
  p: Paint,
  f: Frame,
  left: number,
  right: number,
  foot: number,
  top: (x: number) => number,
  holes: Opening[],
  thickness = 0.23,
  inner = 'room:plaster',
  ridge?: number,
) {
  const ext = p('out:plaster'),
    ins = p(inner),
    cuts = new Set<number>([left, right]);
  if (ridge !== undefined) cuts.add(ridge);
  for (let x = left + 0.7; x < right; x += 0.7) cuts.add(x);
  for (const h of holes) for (let i = 0; i <= 16; i++) cuts.add(h.x - h.r * Math.cos((i * Math.PI) / 16));
  const X = [...cuts].filter((x) => x >= left && x <= right).sort((a, b) => a - b),
    n = outward(f);
  for (let i = 1; i < X.length; i++) {
    const a = X[i - 1],
      b = X[i],
      mid = (a + b) / 2;
    if (b - a < 1e-6) continue;
    const H = holes.filter((o) => Math.abs(mid - o.x) < o.r).sort((v, w) => v.spring - w.spring);
    let low = [foot, foot];
    function skin(high: number[]) {
      for (const [mesh, d, k, N] of [
        [ext, 0, [1.04, 1.02, 0.98], n],
        [ins, thickness, [1.05, 1.01, 0.93], n.map((q) => -q)],
      ] as const) {
        const uv: [number, number][] = [
          [a, low[0]],
          [b, low[1]],
          [b, high[1]],
          [a, high[0]],
        ].map(([x, y]) => [x * 0.57, y * 0.57]);
        mesh.quad(
          f(a, low[0], d),
          f(b, low[1], d),
          f(b, high[1], d),
          f(a, high[0], d),
          k as V,
          1,
          1,
          N as V,
          uv,
        );
      }
    }
    for (const h of H) {
      const A = bounds(h, a),
        B = bounds(h, b);
      skin([A[0], B[0]]);
      low = [A[1], B[1]];
    }
    skin([top(a), top(b)]);
  }
  for (const h of holes) {
    dressOpening(p, f, h, thickness);
  }
}
export function archRing(
  b: Ink,
  f: Frame,
  x: number,
  spring: number,
  r: number,
  width: number,
  d0: number,
  d1: number,
  col: Pig,
  full = false,
  count = 13,
) {
  const end = full ? TAU : Math.PI,
    n = outward(f),
    pt = (a: number, R: number, d: number) => f(x + Math.cos(a) * R, spring + Math.sin(a) * R, d);
  for (let i = 0; i < count; i++) {
    const a = (i * end) / count + 0.004,
      v = ((i + 1) * end) / count - 0.004,
      R = r + width * (i === Math.floor(count / 2) && !full ? 1.23 : 1),
      c = tint(col, 0.92 + 0.077 * Math.sin(i * 4.23));
    b.quad(pt(a, r, d0), pt(a, R, d0), pt(v, R, d0), pt(v, r, d0), c, 0.45, 0.52, n);
    b.quad(pt(a, r, d0), pt(v, r, d0), pt(v, r, d1), pt(a, r, d1), tint(c, 0.91));
    b.quad(pt(a, R, d0), pt(a, R, d1), pt(v, R, d1), pt(v, R, d0), c);
    b.quad(pt(a, r, d0), pt(a, r, d1), pt(a, R, d1), pt(a, R, d0), tint(c, 0.8));
  }
}
function dressOpening(p: Paint, f: Frame, h: Opening, t: number) {
  const { x, spring, r, foot } = h,
    stone = p('out:rock'),
    wood = p('out:wood'),
    iron = p('room:plain'),
    W = h.door ? 0.216 : Math.min(0.115, r * 0.25),
    c: V = [1.62, 1.56, 1.38],
    d = t * 0.51;
  // The casing OWNS the cut, from outside arris to indoor return. Sweep
  // one closed profile through both uprights and the arch; no second plaster
  // soffit, no stone boxes sharing a plane with the wall or the glazing bead.
  type Seat = [number, number]; // radius, reveal depth
  const profile: Seat[] = [
    [r + W - 0.025, -0.079],
    [r + W - 0.008, -0.063],
    [r + W, 0.016],
    [r + W, t - 0.022],
    [r + W * 0.64, t + 0.034],
    [r - 0.012, t + 0.034],
    [r - 0.022, t + 0.022],
    [r - 0.022, t * 0.7],
    [r - 0.026, t * 0.6],
    [r - 0.026, t * 0.34],
    [r - 0.017, 0.015],
    [r - 0.013, -0.057],
    [r + 0.009, -0.079],
  ];
  // Only rim sides whose surface is visible (incl. both ends inside the wall).
  function course(path: (radius: number, depth: number, end: boolean) => V, k: number) {
    for (let j = 0; j < profile.length; j++) {
      const A = profile[j],
        B = profile[(j + 1) % profile.length];
      const a = path(...A, false),
        b = path(...A, true),
        v = path(...B, true),
        d = path(...B, false);
      stone.quad(
        a,
        b,
        v,
        d,
        tint(c, (0.93 + 0.05 * Math.sin(k * 2.8)) * (j === 8 ? 0.83 : 1)),
        Math.hypot(...minus(a, b)) / 0.66,
        Math.max(0.09, Math.hypot(...minus(a, d)) / 0.63),
      );
    }
  }
  function bay(fn: (R: number, z: number, t: number) => V, start: number, end: number, i: number) {
    const joint = end - (end - start) * 0.039;
    course((R, z, k) => fn(R, z, k ? joint : start), i);
    course((R, z, k) => fn(R, z, k ? end : joint), i + 0.65);
  }
  const parts = h.circle ? 36 : 32;
  for (let i = 0; i < parts; i++)
    bay(
      (R, z, a) => f(x + R * Math.cos(a), spring + R * Math.sin(a), z),
      (i * (h.circle ? TAU : Math.PI)) / parts,
      ((i + 1) * (h.circle ? TAU : Math.PI)) / parts,
      Math.floor(i / 2),
    );
  if (!h.circle) {
    for (const sign of [-1, 1]) {
      const count = Math.ceil((spring - foot) / 0.36);
      for (let i = 0; i < count; i++)
        bay(
          (R, z, y) => f(x + sign * R, y, z),
          foot + ((spring - foot) * i) / count,
          foot + ((spring - foot) * (i + 1)) / count,
          i + sign,
        );
    }
    // The top of the sill sits ABOVE the cut, the return overhangs both skins.
    const y = foot + (h.door ? 0.002 : 0.026),
      a = x - r - W * 0.68,
      b = x + r + W * 0.68;
    stone.quad(
      f(a, y, -0.085),
      f(b, y, -0.085),
      f(b, y, t + 0.039),
      f(a, y, t + 0.039),
      c,
      1,
      0.35,
      [0, 1, 0],
    );
    for (const z of [-0.085, t + 0.039])
      stone.quad(f(a, y - 0.083, z), f(b, y - 0.083, z), f(b, y, z), f(a, y, z), c, 1, 0.2);
  }
  if (h.door) {
    // A continuous rabbet covers the running clearance behind the exterior
    // arch. Hinge pin is on the ROOM side, clear of this stationary stop.
    const outR = r - 0.02,
      inR = r - 0.088,
      z = 0.132,
      face = 0.164;
    for (let i = 0; i < 40; i++) {
      const pt = (j: number, R: number, d: number) =>
        f(x + R * Math.cos((j * Math.PI) / 40), spring + R * Math.sin((j * Math.PI) / 40), d);
      for (const dep of [z, face])
        wood.quad(pt(i, inR, dep), pt(i + 1, inR, dep), pt(i + 1, outR, dep), pt(i, outR, dep), 0xc9a47a);
      wood.quad(pt(i, inR, z), pt(i + 1, inR, z), pt(i + 1, inR, face), pt(i, inR, face), 0xab875b);
    }
    for (const sg of [-1, 1]) {
      const a = x + sg * inR,
        b = x + sg * outR;
      for (const dep of [z, face])
        wood.quad(f(a, foot, dep), f(b, foot, dep), f(b, spring, dep), f(a, spring, dep), 0xc9a47a);
      wood.quad(f(a, foot, z), f(a, spring, z), f(a, spring, face), f(a, foot, face), 0xab875b);
    }
    return;
  }
  const inside = p('pane:plain'),
    glaze = (u: number, v: number): V => f(u, v, d + 0.012);
  if (!h.clear)
    for (let i = 0; i < 32; i++) {
      const a = x - r * Math.cos((i * Math.PI) / 32),
        b = x - r * Math.cos(((i + 1) * Math.PI) / 32),
        A = bounds(h, a),
        B = bounds(h, b);
      inside.quad(
        glaze(a, A[0]),
        glaze(b, B[0]),
        glaze(b, B[1]),
        glaze(a, A[1]),
        tint(h.circle ? 0x50827f : 0x729799, 0.9 + 0.06 * Math.cos(i * 0.63)),
      );
    }
  const munt = (a: V, b: V, w = 0.035) => wood.tube(a, b, w, w, 0xe2af68, 7);
  archRing(wood, f, x, spring, r - 0.064, 0.029, d - 0.032, d + 0.034, 0xb68b55, h.circle, 20);
  if (!h.circle)
    for (const s of [-1, 1]) munt(f(x + s * (r - 0.051), foot, d), f(x + s * (r - 0.051), spring, d), 0.029);
  const yy = h.circle ? spring - r : foot;
  munt(f(x, yy, d), f(x, spring + r, d), 0.026);
  munt(f(x - r, spring, d), f(x + r, spring, d), 0.025);
  if (!h.circle) {
    const y = foot + (spring - foot) * 0.51;
    munt(f(x - r, y, d), f(x + r, y, d), 0.026);
  } else
    for (const k of [-1, 1])
      iron.beam(
        f(x - r * 0.704, spring + k * r * 0.704, d),
        f(x + r * 0.704, spring - k * r * 0.704, d),
        0.018,
        0.019,
        0x60472c,
      );
  // Small diagonal lead cames, clipped to the actual lights.
  if (!h.circle) {
    for (const s of [-1, 1])
      for (let j = -2; j < 6; j++) {
        let line: V | null = null;
        for (let i = 0; i <= 30; i++) {
          const u = x - r + (2 * r * i) / 30,
            y = foot + j * 0.46 + (u - x) * s * 1.38,
            A = bounds(h, u);
          if (y < A[0] + 0.04 || y > A[1] - 0.04) {
            line = null;
            continue;
          }
          const v = f(u, y, d - 0.012);
          if (line === null) line = v;
          else if (
            i === 30 ||
            y + ((2 * r) / 30) * s * 1.38 > A[1] - 0.04 ||
            y + ((2 * r) / 30) * s * 1.38 < A[0] + 0.04
          ) {
            iron.beam(line, v, 0.013, 0.013, 0x765e41);
            line = null;
          }
        }
      }
  }
}
