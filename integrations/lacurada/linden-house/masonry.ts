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
      ext.quad(f(a, A[1], 0), f(b, B[1], 0), f(b, B[1], thickness), f(a, A[1], thickness), 0xa7a18b);
      if (h.circle)
        ext.quad(f(a, A[0], 0), f(b, B[0], 0), f(b, B[0], thickness), f(a, A[0], thickness), 0xc4b79b);
    }
    skin([top(a), top(b)]);
  }
  for (const h of holes) {
    if (!h.circle) {
      for (const s of [-1, 1]) {
        const x = h.x + h.r * s;
        ext.quad(
          f(x, h.foot, 0),
          f(x, h.spring, 0),
          f(x, h.spring, thickness),
          f(x, h.foot, thickness),
          0xcbb99b,
        );
      }
      ext.quad(
        f(h.x - h.r, h.foot, 0),
        f(h.x + h.r, h.foot, 0),
        f(h.x + h.r, h.foot, thickness),
        f(h.x - h.r, h.foot, thickness),
        0xdfcdae,
      );
    }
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
  archRing(stone, f, x, spring, r, W, -0.104, 0.075, c, h.circle, h.circle ? 20 : h.door ? 15 : 11);
  if (!h.circle) {
    for (const s of [-1, 1])
      for (let y = foot; y < spring - 0.001; y += 0.36) {
        const hi = Math.min(spring, y + 0.36);
        stone.beam(f(x + s * (r + W / 2), y + 0.006, -0.01), f(x + s * (r + W / 2), hi, -0.01), W, 0.21, c);
      }
    stone.beam(
      f(x - r - W - 0.062, foot - 0.033, -0.034),
      f(x + r + W + 0.062, foot - 0.033, -0.034),
      0.14,
      0.29,
      c,
    );
  }
  if (h.door) {
    // The rebated stop is on the weather side; the leaf opens away from it.
    archRing(wood, f, x, spring, r - 0.065, 0.077, -0.067, -0.03, 0xa88357, false, 24);
    for (const sign of [-1, 1])
      wood.beam(
        f(x + sign * (r - 0.024), foot, -0.049),
        f(x + sign * (r - 0.024), spring, -0.049),
        0.078,
        0.04,
        0xaa8662,
      );
    return;
  }
  // Sunlit casements look out into the same woods. The upper storey's glass
  // is bottle-green crown glass, not a view into an unfurnished roof void.
  const inside = p('pane:plain'),
    glaze = (u: number, v: number): V => f(u, v, d + 0.014);
  if (!h.clear) {
    for (let i = 0; i < 16; i++) {
      const a = x - r * Math.cos((i * Math.PI) / 16),
        b = x - r * Math.cos(((i + 1) * Math.PI) / 16),
        A = bounds(h, a),
        B = bounds(h, b),
        col = tint(h.circle ? 0x518483 : 0x709295, 0.86 + 0.13 * Math.sin(i * 0.68));
      inside.quad(glaze(a, A[0]), glaze(b, B[0]), glaze(b, B[1]), glaze(a, A[1]), col, 1, 1, outward(f));
    }
  }
  const munt = (a: V, b: V, w = 0.035) => wood.tube(a, b, w, w, 0xe2af68, 7);
  archRing(wood, f, x, spring, r - 0.039, 0.045, d - 0.038, d + 0.046, 0xb68b55, h.circle, 20);
  if (!h.circle)
    for (const s of [-1, 1])
      munt(f(x + s * (r - 0.028), foot, d), f(x + s * (r - 0.028), spring, d), 0.029);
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
