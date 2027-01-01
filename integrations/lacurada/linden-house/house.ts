import { type V, type Paint, Ink, TAU, tint, norm } from './geometry';
import { shell, sill, steps, stepHalf, stepCenter, floor, down, vault } from './plan';
import { frame, plate, wall, archRing, type Frame, type Opening } from './masonry';
import { planters } from './dispensary';
const { left: L, right: R, end: D } = shell,
  center = (L + R) / 2;
const cream: V = [1.52, 1.48, 1.26],
  bronze = 0x947740;
const roofY = (x: number) => 6.38 + 5.19 * Math.max(0, 1 - Math.abs(x - center) / 4.6) ** 1.27;
function roof(
  p: Paint,
  f: Frame,
  c: number,
  half: number,
  front: number,
  end: number,
  height: (x: number) => number,
  rep = 2.7,
) {
  const tile = p('out:roof'),
    fascia = p('out:wood'),
    batten = p('out:plain');
  for (const s of [-1, 1]) {
    let arc = 0;
    for (let j = 0; j < 10; j++) {
      const x = c + (s * half * j) / 10,
        xx = c + (s * half * (j + 1)) / 10,
        y = height(x),
        yy = height(xx),
        l = Math.hypot(xx - x, yy - y),
        n = norm([-(yy - y) / (xx - x), 1, 0]),
        normal = norm(f(n[0], n[1], 0).map((v, i) => v - f(0, 0, 0)[i]) as V);
      tile.quad(
        f(xx, yy, front),
        f(xx, yy, end),
        f(x, y, end),
        f(x, y, front),
        tint([1.27, 1.18, 0.98], 1 - j * 0.009),
        1,
        1,
        normal,
        [
          [0, -(arc + l) / rep],
          [(end - front) / rep, -(arc + l) / rep],
          [(end - front) / rep, -arc / rep],
          [0, -arc / rep],
        ],
      );
      for (const z of [front, end]) {
        fascia.beam(f(x, y - 0.1, z), f(xx, yy - 0.1, z), 0.19, 0.22, 0x795439);
        batten.beam(f(x, y + 0.019, z), f(xx, yy + 0.019, z), 0.072, 0.16, 0xc78e4d);
      }
      arc += l;
    }
    const x = c + s * half,
      y = height(x);
    fascia.beam(f(x, y - 0.07, front), f(x, y - 0.07, end), 0.17, 0.17, 0x855c38);
    for (let z = front + 0.19; z < end; z += 0.53) {
      fascia.beam(f(x - s * 0.59, y - 0.05, z), f(x, y - 0.17, z), 0.095, 0.13, 0xad895b);
    }
  }
  for (let z = front; z < end; z += 0.45) {
    const len = Math.min(0.44, end - z);
    tile.tube(
      f(c, height(c) + 0.009, z),
      f(c, height(c) + 0.009, z + len),
      0.121,
      0.134,
      [1.23, 1.04, 0.81],
      9,
    );
  }
}
function finial(b: Ink, x: number, y: number, z: number, s: number) {
  b.pot(
    x,
    y,
    z,
    [
      [0, 0.19 * s],
      [0.06 * s, 0.23 * s],
      [0.12 * s, 0.17 * s],
      [0.27 * s, 0.09 * s],
      [0.36 * s, 0.16 * s],
      [0.46 * s, 0.18 * s],
      [0.58 * s, 0.07 * s],
      [0.71 * s, 0.055 * s],
      [0.77 * s, 0.11 * s],
      [0.88 * s, 0.085 * s],
      [1.07 * s, 0],
    ],
    bronze,
    12,
  );
}
function shellwork(p: Paint) {
  const out = p('out:stone'),
    tim = p('out:wood'),
    iron = p('out:plain'),
    H = (x: number) => roofY(x) + 0.003;
  const door: Opening = { x: 0, r: 0.944, foot: floor, spring: sill.spring, door: true };
  const front: Opening[] = [
    door,
    { x: -2.81, r: 0.42, foot: 1.62, spring: 2.48, clear: true },
    ...[-1.27, -0.48, 0.31].map((x) => ({ x, r: 0.314, foot: 4.8, spring: 5.83 })),
    { x: center, r: 0.42, foot: 0, spring: 8.32, circle: true },
    { x: center, r: 0.19, foot: 0, spring: 9.99, circle: true },
  ];
  wall(p, frame(0, 0), L, R, -0.08, H, front, 0.23, 'room:plaster', center);
  wall(p, frame(0, D, Math.PI), -R, -L, floor - 0.075, (x) => H(-x), [], 0.22, 'room:plaster', -center);
  for (const [x, az, s] of [
    [L, Math.PI / 2, -1],
    [R, -Math.PI / 2, 1],
  ]) {
    const holes: Opening[] = [];
    for (const z of [1.14, 6.83, 11.66])
      holes.push({
        x: s * z,
        r: 0.4,
        foot: z === 6.83 ? 3.01 : s > 0 && z === 1.14 ? 3.5 : 1.67,
        spring: z === 6.83 ? 3.66 : s > 0 && z === 1.14 ? 3.96 : 2.52,
        clear: true,
      });
    for (const z of [2.65, 7.75]) holes.push({ x: s * z, r: 0.36, foot: 4.95, spring: 5.75 });
    wall(p, frame(x, 0, az), s < 0 ? -D : 0, s < 0 ? 0 : D, -0.09, () => H(x), holes);
  }
  // Foundation stones stop at the door; the basement and air above it are not filled in.
  for (const [a, b] of [
    [L, -0.955],
    [0.955, R],
  ])
    out.box((a + b) / 2, 0.4, -0.014, b - a, 0.86, 0.39, cream, 1.78);
  for (const x of [L, R]) out.box(x, 0.39, D / 2, 0.43, 0.91, D + 0.28, cream, 1.78);
  // The rear of the house straddles the vault. A full-width plinth here
  // would hang a sheet of plaster through the barrel and conceal its far door.
  const west = down.left - 0.065,
    east = down.right + 0.025,
    soffit = vault.spring + vault.rise + 0.035;
  for (const [a, b] of [
    [L - 0.16, west],
    [east, R + 0.16],
  ])
    out.box((a + b) / 2, 0.405, D, b - a, 0.93, 0.4, cream);
  out.box((west + east) / 2, (soffit + floor + 0.01) / 2, D, east - west, floor + 0.01 - soffit, 0.4, cream);
  for (const x of [L, R]) {
    tim.box(x, 6.45, D / 2, 0.23, 0.17, D + 0.4, 0xba9670);
    for (const z of [0, D]) {
      for (let k = 0; k < 13; k++) {
        const extent = k % 2 ? 0.48 : 0.34;
        out.box(
          x,
          0.97 + k * 0.411,
          z,
          extent,
          0.394,
          0.38,
          tint(cream, 0.91 + 0.07 * Math.sin(k * 3.1)),
          1.9,
        );
      }
    }
  }
  for (const [a, b] of [
    [-1.78, 0.82],
    [-3.36, -2.28],
  ]) {
    const y = a < -3 ? 1.54 : 4.7;
    out.box((a + b) / 2, y, -0.11, b - a, 0.12, 0.34, cream);
    for (const u of [a + 0.18, b - 0.18])
      out.beam([u, y - 0.25, 0.04], [u, y - 0.07, -0.21], 0.12, 0.13, cream);
  }
  roof(p, frame(0, 0), center, 4.6, -0.59, D + 0.52, roofY, 3.35);
  finial(iron, center, roofY(center) + 0.07, -0.54, 0.85);
  // Dormer and lead flashing on the visible (west) slope.
  const dorm = frame(-3.67, 5.48, Math.PI / 2),
    roofD = (u: number) => 8.41 + 1.04 * (1 - Math.abs(u) / 1.08);
  wall(
    p,
    dorm,
    -0.85,
    0.85,
    7.03,
    roofD,
    [{ x: 0, r: 0.39, foot: 7.24, spring: 8.07 }],
    0.16,
    'out:plaster',
    0,
  );
  for (const s of [-1, 1])
    p('out:plaster').quad(
      dorm(s * 0.85, 7.08, 0),
      dorm(s * 0.85, 8.67, 1.3),
      dorm(s * 0.85, 8.69, 1.3),
      dorm(s * 0.85, 8.6, 0),
      0xe1ce9f,
    );
  roof(p, dorm, 0, 1.08, -0.19, 1.65, roofD, 2.1);
  // A flue of dressed stone, stepped cap, two hollow salt-glazed pots.
  const cx = -2.49,
    cz = 7.8;
  out.box(cx, 9.85, cz, 1.06, 4.68, 0.88, cream, 1.54);
  for (const [y, w, h] of [
    [11.92, 1.19, 0.14],
    [12.13, 1.1, 0.2],
    [12.28, 1.3, 0.14],
  ])
    out.box(cx, y, cz, w, h, w * 0.82, tint(cream, 1.04));
  for (const x of [cx - 0.255, cx + 0.255]) {
    p('out:plain').pot(
      x,
      12.32,
      cz,
      [
        [0, 0.19],
        [0.13, 0.2],
        [0.32, 0.144],
        [0.4, 0.19],
        [0.46, 0.19],
      ],
      0xa57148,
    );
    p('out:plain').tube([x, 12.782, cz], [x, 12.785, cz], 0.128, 0.128, 0x393427, 12);
  }
}
function wing(p: Paint) {
  // Herb drying room on the left; separate roof intersects the main wall.
  const c = -6.03,
    w = 1.57,
    z = 3.0,
    end = 7.53,
    h = (x: number) => 2.2 + 1.63 * (1 - Math.abs(x - c) / w),
    f = frame(0, z);
  wall(
    p,
    f,
    c - w + 0.21,
    c + w - 0.03,
    -0.1,
    h,
    [{ x: c, r: 0.3, spring: 1.55, foot: 0, circle: true }],
    0.17,
    'out:plaster',
    c,
  );
  wall(
    p,
    frame(c - w + 0.21, z, Math.PI / 2),
    z - end,
    0,
    -0.09,
    () => 2.34,
    [{ x: -2.35, r: 0.29, foot: 1.05, spring: 1.61 }],
    0.13,
    'out:plaster',
  );
  p('out:plaster').box(c, 1.17, end, w * 1.86, 2.56, 0.2);
  roof(p, frame(0, 0), c, w, z - 0.23, end + 0.24, h, 2.32);
}
function balcony(p: Paint) {
  const out = p('out:stone'),
    t = p('out:wood'),
    metal = p('out:plain'),
    f = frame(0, -0.11),
    a = 3.43,
    b = 6.44;
  out.box((a + b) / 2, 0.5, 2.15, b - a + 0.35, 0.96, 5.57, cream);
  out.box((a + b) / 2, 3.69, 2.6, b - a + 0.24, 0.28, 5.53, cream);
  for (const x of [a + 0.13, b - 0.11])
    for (const z of [0.01, 2.5, 5.18]) {
      out.box(x, 1.15, z, 0.54, 0.37, 0.51, cream);
      out.tube([x, 1.31, z], [x, 2.54, z], 0.145, 0.128, cream, 10, 1, 0.85);
      out.box(x, 2.54, z, 0.44, 0.16, 0.42, cream);
    }
  const arcade = (F: Frame, x: number, r: number) => {
    archRing(out, F, x, 2.5, r, 0.174, -0.15, 0.15, cream, false, 15);
    for (let i = 0; i < 18; i++) {
      const u = x - r * Math.cos((i * Math.PI) / 18),
        v = x - r * Math.cos(((i + 1) * Math.PI) / 18);
      const y = (u: number) => 2.5 + 0.71 * Math.sqrt(Math.max(0, r * r - (u - x) ** 2));
      p('out:plaster').quad(
        F(u, y(u), 0.04),
        F(v, y(v), 0.04),
        F(v, 3.69, 0.04),
        F(u, 3.69, 0.04),
        0xeddfbb,
        1,
        1,
        [0, 0.08, -1],
      );
    }
  };
  // Slightly higher keystone built into the front fascia.
  arcade(f, 4.94, 1.21);
  for (const z of [1.25, 3.85]) arcade(frame(b - 0.11, 0, -Math.PI / 2), z, 1.08);
  for (const x of [a + 0.16, b - 0.15])
    for (const z of [0.01, 2.55, 5.18]) {
      t.box(x, 4.9, z, 0.15, 2.32, 0.15, 0xa97b4e);
      for (const s of [-1, 1]) t.beam([x, 5.56, z], [x, 5.98, z + s * 0.42], 0.1, 0.14, 0xad8754);
    }
  for (const [A, B] of [
    [
      [a, 0],
      [b, 0],
    ],
    [
      [b, 0],
      [b, 5.18],
    ],
  ]) {
    const dx = B[0] - A[0],
      dz = B[1] - A[1],
      n = Math.round(Math.hypot(dx, dz) / 0.29);
    for (const y of [3.94, 4.51]) t.beam([A[0], y, A[1]], [B[0], y, B[1]], 0.09, 0.115, 0xbb945a);
    for (let j = 1; j < n; j++) {
      const x = A[0] + (dx * j) / n,
        z = A[1] + (dz * j) / n;
      t.pot(
        x,
        3.98,
        z,
        [
          [0, 0.042],
          [0.11, 0.036],
          [0.26, 0.071],
          [0.39, 0.029],
          [0.51, 0.046],
        ],
        0xd9b27c,
        7,
      );
    }
  }
  const r = p('out:roof');
  r.quad(
    [b + 0.31, 5.78, -0.4],
    [b + 0.31, 5.78, 5.66],
    [a - 0.16, 6.68, 5.66],
    [a - 0.16, 6.68, -0.4],
    0xffebb4,
    2.48,
    1.65,
    [0.23, 0.967, 0],
  );
  t.box(b + 0.24, 5.69, 2.64, 0.18, 0.19, 6.04, 0xa98159);
  t.beam([a, 6.59, -0.39], [b + 0.33, 5.72, -0.39], 0.17, 0.17, 0xb28d55);
  // Polished timber terrace rail and little pots on the flagged retaining wall.
  out.box(4.54, 0.2, -1.35, 4.34, 1.18, 2.28, cream);
  out.box(4.54, 0.82, -1.35, 4.46, 0.13, 2.38, cream);
  for (const x of [2.43, 3.83, 5.22, 6.66]) {
    out.box(x, 1.29, -2.51, 0.21, 0.89, 0.22, cream);
    finial(metal, x, 1.73, -2.51, 0.31);
  }
  t.box(4.54, 1.58, -2.51, 4.24, 0.1, 0.11, 0xbda375);
}
function garden(p: Paint) {
  planters(p);
  // One rooted trained climber on the blank strip west of the front casement.
  // A real willow frame stands off the plaster on four pins, the first leader
  // starts UNDER the earth and forks follow the trellis, not the window glass.
  const twig = p('out:bark'),
    iron = p('out:iron'),
    x0 = -3.81;
  p('out:rock').box(x0, 0.19, -0.32, 0.79, 0.78, 0.57, cream);
  p('out:soil').box(x0, 0.587, -0.32, 0.7, 0.039, 0.48, 0xaeaf91);
  for (const x of [x0 - 0.25, x0 + 0.24]) {
    twig.tube([x, 0.6, -0.22], [x, 5.2, -0.16], 0.022, 0.014, 0xab9574, 7);
    for (const y of [1.16, 4.81]) iron.tube([x, y, 0.018], [x, y, -0.187], 0.022, 0.019, 0x968a70, 7);
  }
  for (let i = 0; i < 10; i++) {
    const y = 1 + i * 0.44;
    twig.tube([x0 - 0.27, y, -0.192], [x0 + 0.263, y + 0.086, -0.183], 0.018, 0.013, 0xc1a07c, 6);
  }
  let prev: V = [x0, 0.55, -0.25];
  const run = p('herb:runner');
  for (let i = 0; i < 8; i++) {
    const h = 0.6 + i * 0.546,
      x = x0 + 0.125 * Math.sin(i * 1.41),
      tip: V = [x, h + 0.56, -0.216];
    twig.tube(prev, tip, 0.025 - i * 0.002, 0.023 - i * 0.002, 0xa48d67, 7);
    prev = tip;
    const sg = i % 2 ? 1 : -1,
      dx = 0.2 * sg;
    run.quad(
      [x - 0.18, h - 0.1, -0.251],
      [x + 0.18, h - 0.1, -0.251],
      [x + 0.18 + dx, h + 0.76, -0.232],
      [x - 0.18 + dx, h + 0.76, -0.232],
      [1.56, 1.62, 1.2],
      1,
      1,
      [0.05, 0.25, -0.96],
    );
  }
  // A sill box is an actual soil bed. All the hanging runners disappear
  // behind its lip; the two formerly floating tufts on bare plaster are gone.
  const w = p('out:wood'),
    d = p('out:soil'),
    ivy = p('herb:ivy');
  w.box(-0.48, 4.805, -0.166, 2.51, 0.16, 0.222, 0x987451);
  d.box(-0.48, 4.887, -0.165, 2.35, 0.021, 0.164, 0xa4a98b);
  for (const [x, h, b] of [
    [-1.44, 0.85, 0.59],
    [-0.88, 0.51, 0.41],
    [-0.29, 0.72, 0.54],
    [0.36, 1.01, 0.55],
  ]) {
    ivy.quad(
      [x - b / 2, 4.86 - h, -0.302],
      [x + b / 2, 4.86 - h * 0.95, -0.306],
      [x + b / 2, 4.89, -0.259],
      [x - b / 2, 4.89, -0.255],
      [1.3, 1.4, 1.03],
      1,
      1,
      [0, 0.1, -0.98],
    );
  }
}
function fittings(p: Paint) {
  const s = p('out:rock'),
    w = p('out:wood'),
    b = p('out:plain');
  for (let j = 0; j < steps.count; j++) {
    const h = (j + 1) * steps.rise,
      z = steps.front + (j + 0.5) * steps.run,
      x = stepCenter(z),
      half = stepHalf(z);
    s.box(x, (h - 0.054) / 2 - 0.15, z, 2 * half, h - 0.054 + 0.3, steps.run + 0.005, cream);
    let at = x - half - 0.024;
    for (let k = 0; k < 3; k++) {
      const width =
        (2 * half + 0.048) * [0.32 + 0.06 * Math.sin(j * 3), 0.36, 0.32 - 0.06 * Math.sin(j * 3)][k];
      s.box(
        at + width / 2,
        h - 0.031,
        z - 0.019,
        width - 0.005,
        0.062,
        steps.run + 0.028,
        tint(cream, 1.01 + 0.045 * Math.cos(j + k * 2)),
      );
      at += width;
    }
  }
  const end = steps.front + steps.count * steps.run;
  s.box(0, 0.25, end / 2, 3.09, 1.3, -end + 0.06, cream);
  // A separate flag under the herb crock, clear of every tread and nosing.
  s.box(-2.83, 0.17, -0.7, 1.02, 1.1, 1.02, cream);
  s.box(-2.83, 0.751, -0.7, 1.09, 0.062, 1.09, cream);
  const pintle = p('metal:iron');
  for (const y of [floor + 0.004 + 0.7, floor + 0.004 + 2.46]) {
    pintle.box(sill.x - 0.076, y, sill.z + 0.009, 0.1, 0.24, 0.019, 0x908879);
    for (const sg of [-1, 1]) {
      pintle.beam(
        [sill.x - 0.086, y + sg * 0.084, sill.z + 0.018],
        [sill.x, y + sg * 0.084, sill.z],
        0.029,
        0.027,
        0x968e82,
      );
      pintle.tube(
        [sill.x, y + sg * 0.076 - 0.023, sill.z],
        [sill.x, y + sg * 0.076 + 0.023, sill.z],
        0.026,
        0.026,
        0xa49276,
        10,
      );
    }
  }
  // Enamelled trade board with two fastened links and a scroll bracket.
  w.box(2.39, 2.83, -0.26, 1.28, 0.78, 0.16, 0x8e633a);
  plate(p('out:sign'), frame(2.39, -0.26), 0, 2.83, 1.23, 0.72, -0.085, 0xffffff);
  for (const x of [1.94, 2.84]) {
    b.box(x, 3.54, -0.05, 0.14, 0.27, 0.1, 0x806640);
    b.beam([x, 3.61, -0.06], [x, 3.61, -0.34], 0.054, 0.06, 0x765e3b);
    for (let j = 0; j < 3; j++) {
      const yy = 3.54 - j * 0.135;
      for (let k = 0; k < 8; k++) {
        const ring = (l: number): V => [
          x + Math.cos((l * TAU) / 8) * 0.046 * (j % 2 ? 0.28 : 1),
          yy + Math.sin((l * TAU) / 8) * 0.079,
          -0.31 + Math.cos((l * TAU) / 8) * 0.037 * (j % 2),
        ];
        b.tube(ring(k), ring(k + 1), 0.013, 0.013, 0x988050, 5);
      }
    }
  }
}
export function house(p: Paint) {
  shellwork(p);
  wing(p);
  balcony(p);
  garden(p);
  fittings(p);
}
/** Built at its hinge, not the centre: the contact uses this very same pivot. */
export function entranceDoor(p: Paint) {
  const wood = p('room:oak'),
    trim = p('room:wood'),
    brass = p('metal:brass'),
    iron = p('metal:iron'),
    r = sill.width / 2,
    spring = sill.spring,
    base = floor + 0.004;
  // One solid, full-depth, close-boarded arched leaf (including end grain).
  // Grain is mapped in leaf coordinates, not restarted in every triangle.
  const outline = (u: number) => spring + Math.sqrt(Math.max(0, r * r - (u - r) ** 2)),
    zs = [-0.047, 0.047];
  for (let j = 0; j < 48; j++) {
    const a = r - r * Math.cos((j * Math.PI) / 48),
      b = r - r * Math.cos(((j + 1) * Math.PI) / 48),
      A = outline(a),
      B = outline(b);
    for (const z of zs)
      wood.quad(
        [a, base, z],
        [b, base, z],
        [b, B, z],
        [a, A, z],
        [1.46, 1.24, 0.92],
        1,
        1,
        [0, 0, Math.sign(z)],
        [
          [0.04 + a * 0.5, 0.04],
          [0.04 + b * 0.5, 0.04],
          [0.04 + b * 0.5, 0.04 + (B - base) * 0.29],
          [0.04 + a * 0.5, 0.04 + (A - base) * 0.29],
        ],
      );
    wood.quad([a, A, zs[0]], [b, B, zs[0]], [b, B, zs[1]], [a, A, zs[1]], 0xb39972);
  }
  for (const x of [0, sill.width])
    wood.quad([x, base, zs[0]], [x, spring, zs[0]], [x, spring, zs[1]], [x, base, zs[1]], 0xa69378);
  wood.quad(
    [0, base, zs[0]],
    [sill.width, base, zs[0]],
    [sill.width, base, zs[1]],
    [0, base, zs[1]],
    0x8c7354,
  );
  // Raised field, two profiled rails and a carved upper tablet on the street side.
  function field(x: number, y: number, w: number, h: number, side: number, carved = false) {
    const rect = (i: number, expand: number, depth: number): V => [
      x + [-1, 1, 1, -1][i] * (w / 2 + expand),
      y + [-1, -1, 1, 1][i] * (h / 2 + expand),
      side * depth,
    ];
    const lip = [
      [0.055, 0.049],
      [0.046, 0.065],
      [0.036, 0.067],
      [0.028, 0.057],
      [0.017, 0.057],
      [0, 0.075],
    ];
    for (let k = 1; k < lip.length; k++)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          [e, z] = lip[k - 1],
          [E, Z] = lip[k];
        trim.quad(rect(i, e, z), rect(j, e, z), rect(j, E, Z), rect(i, E, Z), [1.16, 1.0, 0.82]);
      }
    const m = carved ? p('room:carving') : wood;
    m.quad(
      rect(0, 0, 0.075),
      rect(1, 0, 0.075),
      rect(2, 0, 0.075),
      rect(3, 0, 0.075),
      carved ? 0xffffff : 0xc9ac87,
      1,
      1,
      [0, 0, side],
    );
  }
  for (const side of [-1, 1]) {
    for (const x of [r - 0.39, r + 0.39]) field(x, base + 0.37, 0.63, 0.48, side);
    if (side < 0) field(r, base + 1.64, 0.87, 1.65, side, true);
    else for (const x of [r - 0.39, r + 0.39]) field(x, base + 1.62, 0.63, 1.63, side);
    // Curved raised bolection follows the arched head, not a flat diagonal brace.
    for (let i = 0; i < 32; i++) {
      const at = (j: number, R: number): V => [
        r + R * Math.cos((j * Math.PI) / 32),
        spring + R * Math.sin((j * Math.PI) / 32),
        side * 0.064,
      ];
      trim.tube(at(i, r - 0.114), at(i + 1, r - 0.114), 0.024, 0.024, 0xbca17c, 7);
    }
    const xx = sill.width - 0.185,
      y = base + 1.13;
    brass.tube([xx, y, side * 0.047], [xx, y, side * 0.087], 0.105, 0.077, 0xd6b777, 16);
    for (let i = 0; i < 16; i++) {
      const at = (j: number): V => [
        xx + 0.065 * Math.cos((j * TAU) / 16),
        y - 0.07 + 0.081 * Math.sin((j * TAU) / 16),
        side * (0.121 + 0.018 * Math.cos((j * TAU) / 16)),
      ];
      brass.tube(at(i), at(i + 1), 0.012, 0.012, 0xddba78, 8);
    }
    brass.tube([xx, y, side * 0.076], [xx, y, side * 0.135], 0.027, 0.023, 0xf4d59a, 10);
  }
  for (const y of [base + 0.7, base + 2.46]) {
    iron.tube([0, y - 0.047, sill.inset], [0, y + 0.047, sill.inset], 0.024, 0.025, 0xaea797, 12);
    iron.beam([0.04, y, 0.058], [0.55, y, 0.058], 0.043, 0.02, 0x9b9388);
    for (const x of [0.12, 0.36, 0.53]) brass.tube([x, y, 0.064], [x, y, 0.079], 0.015, 0.01, 0xc1a777, 8);
  }
}
