import { type Paint, type V, type Pig, Ink, TAU, plus, mix, norm, tint, random } from './geometry';
import { soil, trailHalf, trailY, inHouse, gateZ, stepCenter, stepHalf } from './plan';
const gold = 2.39996;
/** Fold one spray along its midrib. Its bent, lit surface and darker foot are
 * shared by fir needles, lime fans and individual fern fronds. Not camera cards. */
export function spray(
  b: Ink,
  p: V,
  a: number,
  len: number,
  w: number,
  rise: number,
  drop: number,
  col: Pig,
  uv: [number, number, number, number] = [0.005, 0.005, 0.995, 0.995],
  wind = 0.65,
  roll = 0,
) {
  const base = b.pos.length / 3,
    dx = Math.cos(a),
    dz = Math.sin(a);
  for (let j = 0; j < 4; j++)
    for (let i = -1; i <= 1; i++) {
      const t = j / 3,
        side = i * w * 0.5,
        fold = Math.abs(side) * (0.23 + 0.2 * t) + side * roll,
        slope = rise - 2 * drop * t;
      b.vertex(
        [
          p[0] + dx * len * t - dz * side,
          p[1] + len * (rise * t - drop * t * t) - fold,
          p[2] + dz * len * t + dx * side,
        ],
        norm([-dx * slope - dz * i * 0.48, 1, -dz * slope + dx * i * 0.48]),
        [uv[0] + ((uv[2] - uv[0]) * (i + 1)) / 2, uv[1] + (uv[3] - uv[1]) * t],
        tint(col, 0.73 + 0.27 * t),
        wind * t,
      );
      if (j < 3 && i < 1) {
        const k = base + j * 3 + i + 1;
        b.idx.push(k, k + 1, k + 4, k, k + 4, k + 3);
      }
    }
}
function trunk(
  b: Ink,
  x: number,
  y: number,
  z: number,
  H: number,
  R: number,
  dx: number,
  dz: number,
  col: Pig,
  phase: number,
) {
  const ht = [-0.06, 0.04, 0.17, 0.55, 0.88, 1],
    rs = [1.55, 1.09, 0.84, 0.57, 0.22, 0.026],
    base = b.pos.length / 3,
    N = 9;
  for (let j = 0; j < ht.length; j++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU + phase,
        t = ht[j],
        lobe = 1 + Math.cos(5 * a + 0.6) * 0.22 * (1 - Math.max(0, t) * 1.05),
        r = R * rs[j] * lobe;
      b.vertex(
        [x + dx * t * t + r * Math.cos(a), y + H * t, z + dz * t * t + r * Math.sin(a)],
        norm([Math.cos(a), 0.07, Math.sin(a)]),
        [(i / N) * Math.max(1, Math.round(R * 4.1)), (H * t) / 2.8],
        tint(col, 0.83 + 0.17 * Math.min(1, t * 4)),
      );
      if (j && i) {
        let n = base + j * (N + 1) + i;
        b.idx.push(n - N - 2, n - N - 1, n, n - N - 2, n, n - 1);
      }
    }
}
function tree(
  paint: Paint,
  x: number,
  z: number,
  H: number,
  R: number,
  kind: 'lime' | 'pine',
  rand: () => number,
  near: boolean,
) {
  const y = soil(x, z) - 0.07,
    dx = (rand() - 0.5) * H * 0.14,
    dz = (rand() - 0.5) * H * 0.14,
    az = rand() * TAU;
  const bark = paint('out:bark'),
    col = kind === 'pine' ? 0xb7a38d : 0xcebc9c;
  trunk(bark, x, y, z, H, R, dx, dz, col, az);
  if (near) {
    for (let j = 0; j < 6; j++) {
      const a = az + j * gold,
        r = R * (1.9 + rand() * 1.7),
        mx = x + Math.cos(a) * r,
        mz = z + Math.sin(a) * r;
      if (Math.abs(mx) < trailHalf(mz) + 0.12) continue;
      const knee: V = [x + Math.cos(a) * r * 0.49, y + 0.25 * R, z + Math.sin(a) * r * 0.49];
      bark.tube(
        [x + 0.41 * R * Math.cos(a), y + 1.04 * R, z + 0.41 * R * Math.sin(a)],
        knee,
        0.36 * R,
        0.29 * R,
        col,
        7,
        1,
        1,
      );
      bark.tube(knee, [mx, soil(mx, mz) - 0.12, mz], 0.29 * R, 0.045, col, 6);
    }
  }
  const along = (f: number): V => [x + dx * f * f, y + H * f, z + dz * f * f];
  if (kind === 'pine') {
    const needles = paint('leaf:pine'),
      n = near ? 58 : 34,
      base = 0.19 + rand() * 0.18,
      wide = H * (0.135 + rand() * 0.045);
    for (let j = 0; j < n; j++) {
      const t = (j + rand() * 0.65) / n,
        f = base + (1 - base) * t,
        a = az + j * gold + 0.39 * rand(),
        l = wide * (0.11 + Math.pow(1 - t, 0.79)) * (0.77 + rand() * 0.48),
        p = along(f),
        color = tint([1.25, 1.48, 1.44], 0.84 + 0.3 * t + 0.17 * rand());
      if (near && j < 21)
        bark.tube(
          p,
          plus(p, [Math.cos(a) * l * 0.74, -l * 0.12, Math.sin(a) * l * 0.74]),
          0.05 * R + 0.036,
          0.023,
          col,
          5,
        );
      spray(
        needles,
        p,
        a,
        l,
        l * 1.35,
        0.13 + rand() * 0.14,
        0.48 + rand() * 0.23,
        color,
        [0.51, 0.012, 0.993, 0.985],
        0.78,
        0.2 * (rand() - 0.5),
      );
    }
  } else {
    const leaves = paint('leaf:lime'),
      n = near ? 25 : 15,
      wide = H * (0.21 + rand() * 0.07),
      warm = rand();
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        f = 0.27 + t * 0.67,
        a = az + j * gold + (rand() - 0.5) * 0.67,
        l = wide * (0.35 + 0.74 * Math.sin((0.11 + t * 0.86) * Math.PI)),
        p = along(f),
        lift = H * (0.09 + 0.075 * rand()),
        q: V = [p[0] + Math.cos(a) * l * 0.61, p[1] + lift * 0.38, p[2] + Math.sin(a) * l * 0.61],
        end: V = [p[0] + Math.cos(a) * l, p[1] + lift, p[2] + Math.sin(a) * l];
      const r = R * (0.37 - 0.24 * t);
      bark.tube(p, q, r, r * 0.66, col, near ? 8 : 5, 1, 1.5);
      bark.tube(q, end, r * 0.68, r * 0.12, col, 6, 1, 1.4);
      const color = tint(
        warm > 0.43 ? [1.42, 1.23, 0.72] : [1.05, 1.22, 0.82],
        0.78 + 0.22 * t + 0.21 * rand(),
      );
      for (let k = 0; k < (near ? 9 : 6); k++) {
        const b = a + (k - 3) * 0.69 + (rand() - 0.5) * 0.4,
          from = mix(q, end, 0.24 + 0.97 * rand()),
          L = l * (0.38 + 0.42 * rand()) + 0.48;
        spray(
          leaves,
          from,
          b,
          L,
          L * (1.04 + 0.28 * rand()),
          0.76 + rand() * 0.73,
          0.75 + 0.35 * rand(),
          color,
          undefined,
          1,
          (rand() - 0.5) * 0.68,
        );
      }
    }
  }
}
export function grassCard(
  b: Ink,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle: number,
  c: Pig,
  uv: [number, number, number, number] = [0.005, 0.005, 0.995, 0.995],
) {
  const dx = Math.cos(angle) * w * 0.5,
    dz = Math.sin(angle) * w * 0.5,
    k = b.pos.length / 3;
  for (const [s, t] of [
    [-1, 0],
    [1, 0],
    [1, 1],
    [-1, 1],
  ])
    b.vertex(
      [x + dx * s + t * 0.08, y + t * h, z + dz * s],
      norm([Math.sin(angle) * 0.47, 0.87, -Math.cos(angle) * 0.47]),
      [s < 0 ? uv[0] : uv[2], t ? uv[3] : uv[1]],
      tint(c, 0.7 + 0.3 * t),
      0.6 * t,
    );
  b.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
export function mushroom(paint: Paint, x: number, y: number, z: number, size: number, rand: () => number) {
  const b = paint('out:plain'),
    h = size * 0.64;
  b.tube([x, y - 0.02, z], [x + 0.03 * size, y + h, z], size * 0.16, size * 0.095, 0xe1cf9f, 8);
  const cx = x + 0.03 * size,
    tone = rand() < 0.32 ? 0xe5a044 : 0xc2582e;
  b.pot(
    cx,
    y + h - 0.03 * size,
    z,
    [
      [0, 0.08 * size],
      [0.04 * size, 0.48 * size],
      [0.18 * size, 0.43 * size],
      [0.32 * size, 0.28 * size],
      [0.37 * size, 0.09 * size],
      [0.375 * size, 0],
    ],
    tone,
    11,
  );
  for (let i = 0; i < 7; i++) {
    const a = rand() * TAU,
      r = 0.1 + rand() * 0.29,
      yy = (0.37 - r * r * 1.24) * size;
    b.tube(
      [cx + Math.cos(a) * r * size, y + h - 0.027 * size + yy, z + Math.sin(a) * r * size],
      [cx + Math.cos(a) * r * size, y + h - 0.012 * size + yy, z + Math.sin(a) * r * size],
      size * 0.04,
      size * 0.03,
      0xeacf93,
      5,
    );
  }
}
function land(paint: Paint) {
  const b = paint('land:moss'),
    N = 88,
    M = 94,
    dx = 1.35,
    dz = 1.28;
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const x = (i - N / 2) * dx,
        z = -55 + j * dz,
        y = soil(x, z);
      b.vertex(
        [x, y - 0.045, z],
        norm([soil(x - 0.19, z) - soil(x + 0.19, z), 0.38, soil(x, z - 0.19) - soil(x, z + 0.19)]),
        [x * 0.55, z * 0.55],
        tint(0xfff4dc, 0.94 + 0.06 * Math.sin(x * 0.31 + z * 0.43)),
      );
      if (j && i) {
        const k = j * (N + 1) + i;
        b.idx.push(k - N - 2, k, k - N - 1, k - N - 2, k - 1, k);
      }
    }
}
/** Flush forest belts independently, so their backs disappear inside the shop. */
export function woodlands(lot: (z: number) => Paint) {
  const rand = random(57216),
    fixed = lot(-60);
  land(fixed);
  const used: { x: number; z: number }[] = [];
  function plant(x: number, z: number, h: number, r: number, k: 'pine' | 'lime', near: boolean) {
    const q = inHouse(x, z);
    if (q.x > -9.7 && q.x < 9.4 && q.z > -5 && q.z < 16.1) return;
    if (used.some((p) => Math.hypot(p.x - x, p.z - z) < (near ? 2.9 : 3.3))) return;
    used.push({ x, z });
    tree(lot(z), x, z, h, r, k, rand, near);
  }
  for (const [x, z, h, r, k] of [
    [-4.8, -28, 16, 0.61, 1],
    [4.9, -30.7, 17, 0.72, 0],
    [-5.62, -17, 20, 0.77, 0],
    [5.2, -12.9, 16, 0.6, 1],
    [-11, -0.76, 20, 0.79, 0],
    [8.95, 2.2, 19, 0.85, 1],
    [-10, 13, 17, 0.78, 1],
    [1.3, 18.4, 24, 0.91, 0],
  ])
    plant(x, z, h, r, k ? 'lime' : 'pine', true);
  for (let j = 0; j < 196; j++) {
    const z = -44 + rand() * 82,
      side = rand() < 0.5 ? -1 : 1,
      x = side * (3.15 + rand() * 33),
      near = Math.abs(x) < 14 && z < 20;
    plant(
      x,
      z,
      near ? 11 + rand() * 12 : 11 + rand() * 15,
      0.37 + rand() * 0.5,
      rand() < (near ? 0.44 : 0.22) ? 'lime' : 'pine',
      near,
    );
  }
  const meadow = (x: number, z: number) => {
    const q = inHouse(x, z);
    return (
      !(q.x > -8.6 && q.x < 7.5 && q.z > -0.89 && q.z < 13) &&
      !(Math.abs(q.x - stepCenter(q.z)) < stepHalf(q.z) + 0.29 && q.z > -4.8 && q.z < 1)
    );
  };
  for (let i = 0; i < 5750; i++) {
    const z = -43 + rand() * 69,
      side = rand() < 0.5 ? -1 : 1,
      x = side * (trailHalf(z) + 0.23 + rand() ** 1.43 * 16);
    if (!meadow(x, z)) continue;
    const y = soil(x, z) - 0.055,
      p = lot(z),
      k = rand(),
      s = 0.31 + rand() * 0.54;
    if (k < 0.17) {
      for (let j = 0; j < 5; j++)
        spray(
          p('herb:fern'),
          [x, y + 0.04, z],
          rand() * TAU,
          s,
          s * 0.44,
          1.73,
          0.99,
          tint([1.04, 1.37, 0.8], 0.85 + rand() * 0.36),
        );
    } else {
      const m = k < 0.43 ? 'herb:sedge' : 'herb:herbs',
        flower = k > 0.89,
        uv: [number, number, number, number] = flower
          ? [0.505, 0.012, 0.743, 0.492]
          : [0.507, 0.514, 0.744, 0.986],
        a = rand() * TAU;
      for (let j = 0; j < 2; j++)
        grassCard(
          p(m),
          x,
          y,
          z,
          s * (flower ? 0.99 : 1.14),
          s * (flower ? 0.92 : 0.77),
          a + j * Math.PI * 0.5,
          tint(flower ? 0xfff1c4 : [1.12, 1.29, 0.85], 0.87 + rand() * 0.29),
          m === 'herb:sedge' ? undefined : uv,
        );
    }
  }
  for (let i = 0; i < 59; i++) {
    const z = -33 + rand() * 33,
      x = (rand() < 0.5 ? -1 : 1) * (trailHalf(z) + 0.5 + rand() * 1.8);
    if (!meadow(x, z)) continue;
    for (let j = 0; j < 1 + (i % 3); j++) {
      const xx = x + j * 0.17,
        zz = z + rand() * 0.28;
      mushroom(lot(z), xx, soil(xx, zz) - 0.02, zz, 0.16 + rand() * 0.27, rand);
    }
  }
  // Flattened single stones, not miniature brick platforms. The bottom third
  // is buried; off-centre tips break up the margins without growing into the track.
  for (let i = 0; i < 97; i++) {
    const z = -35 + rand() * 31.5,
      x = (rand() - 0.5) * 2.3,
      p = lot(z)('out:rock'),
      rx = 0.09 + rand() * 0.34,
      rz = 0.075 + rand() * 0.235,
      y = trailY(z) - 0.051,
      col = tint([1.21, 1.17, 0.96], 0.82 + rand() * 0.33),
      off = rand() * TAU,
      c: V = [x + 0.08 * rx, y + 0.054, z],
      pts: V[] = [];
    for (let j = 0; j < 7; j++) {
      const a = off + (j / 7) * TAU,
        k = 0.74 + rand() * 0.3;
      pts.push([x + rx * k * Math.cos(a), y + 0.024 + rand() * 0.014, z + rz * k * Math.sin(a)]);
    }
    for (let j = 0; j < 7; j++) {
      const a = pts[j],
        b = pts[(j + 1) % 7];
      p.tri(
        c,
        a,
        b,
        col,
        norm([0.08, 1, 0.04]),
        [c, a, b].map((v) => [v[0], v[2]]),
      );
      p.quad(
        [x + (a[0] - x) * 1.03, y - 0.017, z + (a[2] - z) * 1.04],
        [x + (b[0] - x) * 1.03, y - 0.017, z + (b[2] - z) * 1.04],
        b,
        a,
        tint(col, 0.8),
        0.3,
        0.1,
      );
    }
  }
  for (let i = 0; i < 83; i++) {
    const z = -38 + rand() * 49,
      x = (rand() < 0.5 ? -1 : 1) * (2.36 + rand() * 6.3);
    if (!meadow(x, z)) continue;
    const y = soil(x, z) - 0.11,
      rx = 0.22 + rand() * 0.81,
      rz = rx * (0.61 + rand() * 0.41),
      h = rx * (0.36 + rand() * 0.42),
      b = lot(z)('out:rock'),
      moss = lot(z)('out:moss'),
      phase = rand() * TAU,
      n = 8;
    const point = (j: number, t: number): V => {
      const a = phase + (j / n) * TAU,
        r = 0.95 + 0.09 * Math.cos(3 * a);
      return [
        x + rx * Math.cos(a) * r * (1 - 0.67 * t) + 0.12 * rx * t,
        y + h * (t + 0.16 * Math.sin(a * 2) * (1 - 0.66 * t)),
        z + rz * Math.sin(a) * r * (1 - 0.58 * t),
      ];
    };
    for (let j = 0; j < n; j++) {
      const A = point(j, 0),
        B = point(j + 1, 0),
        C = point(j + 1, 0.77),
        D = point(j, 0.77),
        U = point(j, 1),
        W = point(j + 1, 1),
        center: V = [x + 0.08 * rx, y + h * 1.05, z];
      b.quad(A, B, C, D, 0xc1bda2, 0.75, 0.56, norm([A[0] - x, 0.17, A[2] - z]));
      (j % 4 ? moss : b).quad(D, C, W, U, 0xc9c99e, 0.49, 0.26, [0.19, 0.95, 0.16]);
      moss.tri(
        center,
        U,
        W,
        0xd0d0a2,
        [0, 1, 0],
        [center, U, W].map((v) => [v[0], v[2]]),
      );
    }
  }
  // Low woven edging ties the bank to the single right-of-way, terminating at the porch.
  for (const side of [-1, 1]) {
    const p = lot(-18)('out:bark');
    for (let i = 0; i < 17; i++) {
      const z = -35 + i * 1.88,
        x = side * (trailHalf(z) + 0.17),
        y = soil(x, z) - 0.03;
      p.tube([x, y - 0.04, z], [x + 0.035 * side, y + 0.54, z], 0.053, 0.04, 0xb9a17e, 7);
      if (i === 16) continue;
      for (let j = 0; j < 3; j++) {
        let a: V = [x, y + 0.12 + j * 0.123, z];
        for (let k = 1; k <= 4; k++) {
          const zz = z + k * 0.47,
            xx = side * (trailHalf(zz) + 0.17 + 0.067 * Math.sin(i * 3.14 + k * 0.78 + j * 3.14)),
            b: V = [xx, soil(xx, zz) + 0.11 + j * 0.12 + Math.sin(k * 0.78) * 0.03, zz];
          p.tube(a, b, 0.024, 0.022, 0xd3b993, 5);
          a = b;
        }
      }
    }
  }
  seal(lot(-40));
  // The Verge's layered skyline, here all wooded ridges: no ruins or distant destination.
  const ridge = fixed('ridge:plain');
  for (let layer = 0; layer < 2; layer++) {
    const N = 152,
      r = 56 + layer * 30;
    const at = (i: number, top: boolean): V => {
      const a = (i / N) * TAU;
      return [
        r * Math.cos(a),
        top
          ? 5 +
            layer * 4.7 +
            2.3 * Math.sin(a * 5 + layer) +
            1.53 * Math.cos(a * 9.0 - layer) +
            0.63 * Math.sin(a * 21)
          : -2,
        r * Math.sin(a) - 9,
      ];
    };
    for (let i = 0; i < N; i++)
      ridge.quad(
        at(i, false),
        at(i + 1, false),
        at(i + 1, true),
        at(i, true),
        layer ? 0x75929a : 0x587973,
        1,
        1,
        [0, 0.8, 0],
      );
  }

  // Serrated fir horizon in two washes. Colour changes with height rather
  // than a cut-paper silhouette against a strip of empty sky behind the seal.
  for (let i = 0; i < 530; i++) {
    const a = (i * TAU) / 530 + 0.004 * rand(),
      r = 57 + rand() * 9,
      layer = i % 3 === 0 ? 1 : 0,
      d = r + 21 * layer,
      x = Math.cos(a) * d,
      z = -9 + Math.sin(a) * d,
      y =
        4.3 +
        layer * 4.7 +
        2.3 * Math.sin(a * 5 + layer) +
        1.53 * Math.cos(a * 9 - layer) +
        0.63 * Math.sin(a * 21),
      h = 1.1 + 3.2 * rand(),
      w = h * (0.16 + 0.12 * rand()),
      dx = -Math.sin(a) * w,
      dz = Math.cos(a) * w;
    for (let j = 0; j < 3; j++) {
      const f = 1 - j * 0.235,
        yy = y + j * h * 0.265;
      ridge.tri(
        [x - dx * f, yy, z - dz * f],
        [x + dx * f, yy, z + dz * f],
        [x, yy + h * f * 0.71, z],
        tint(layer ? 0x69858a : 0x446762, 0.93 + rand() * 0.12),
        [0, 0.77, -0.24],
      );
    }
  }
}
function seal(p: Paint) {
  const b = p('out:rock'),
    band = p('out:plain'),
    x = 0,
    z = gateZ,
    y = trailY(z),
    r = 1.62,
    h = 2.19;
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      b.box(
        x + sign * (r + 0.23),
        y + (h / 5) * (j + 0.5),
        z,
        0.55 + (j === 0 ? 0.24 : 0),
        h / 5 - 0.012,
        0.7,
        0xd7cfad,
      );
    b.box(sign * (r + 0.23), y + h - 0.06, z, 0.73, 0.18, 0.85, 0xdee0c1);
  }
  const pt = (a: number, R: number, d: number): V => [Math.cos(a) * R, y + h + Math.sin(a) * R, z + d];
  // An unbroken bedding ring behind the individual voussoirs. Looking up
  // between two keys must reveal lime mortar, not a slit of bright sky.
  for (let i = 0; i < 32; i++) {
    const a = (Math.PI * i) / 32,
      v = (Math.PI * (i + 1)) / 32;
    b.quad(
      pt(a, r + 0.004, 0.309),
      pt(v, r + 0.004, 0.309),
      pt(v, r + 0.46, 0.309),
      pt(a, r + 0.46, 0.309),
      0x837e68,
      0.39,
      0.46,
      [0, 0, 1],
    );
  }
  for (let i = 0; i < 19; i++) {
    const a = (i / 19) * Math.PI + 0.005,
      f = ((i + 1) / 19) * Math.PI - 0.005,
      R = r + (i === 9 ? 0.76 : 0.47);
    b.quad(
      pt(a, r, 0.36),
      pt(f, r, 0.36),
      pt(f, R, 0.36),
      pt(a, R, 0.36),
      tint(0xdedcc3, 0.84 + 0.1 * Math.cos(i)),
      1,
      0.45,
      [0, 0, 1],
    );
    b.quad(pt(a, r, -0.36), pt(a, r, 0.36), pt(f, r, 0.36), pt(f, r, -0.36), 0xa9a997);
    b.quad(pt(a, R, 0.36), pt(f, R, 0.36), pt(f, R, -0.36), pt(a, R, -0.36), 0xcecaab);
  }
  const seal = p('gate:plain'),
    top = y + h + r;
  function q(a: V, b: V, c: V, d: V) {
    const pts = [a, b, c, d];
    seal.quad(
      a,
      b,
      c,
      d,
      0xffffff,
      1,
      1,
      [0, 0, 1],
      pts.map((v) => [(v[0] + r) / (2 * r), (v[1] - y) / (top - y)]),
    );
  }
  q([-r, y, z], [r, y, z], [r, y + h, z], [-r, y + h, z]);
  for (let i = 0; i < 24; i++) {
    const a = pt((i * Math.PI) / 24, r, 0),
      v = pt(((i + 1) * Math.PI) / 24, r, 0);
    q([v[0], y + h, z], [a[0], y + h, z], a, v);
  }
  // A recessed brass seal, rather than a prompt or trigger.
  const cy = y + 1.88;
  for (let j = 0; j < 2; j++) {
    const R = 0.4 + j * 0.12;
    for (let i = 0; i < 32; i++) {
      const u = (i * TAU) / 32,
        v = ((i + 1) * TAU) / 32;
      band.tube(
        [R * Math.cos(u), cy + R * Math.sin(u), z + 0.026],
        [R * Math.cos(v), cy + R * Math.sin(v), z + 0.026],
        0.014,
        0.014,
        0xc9b68c,
        4,
      );
    }
  }
  band.beam([0, cy - 0.29, z + 0.03], [0, cy + 0.29, z + 0.03], 0.035, 0.035, 0xd4c498);
  for (const s of [-1, 1])
    band.beam([0, cy - 0.13, z + 0.03], [s * 0.2, cy + 0.1, z + 0.03], 0.025, 0.025, 0xd4c498);
}
