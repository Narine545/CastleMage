import { type V, type Paint, type Pig, Ink, TAU, random, tint } from './geometry';
import { floor as F, shell, up, down, footZ, stairY, bottom, counter, vault } from './plan';
import { frame, plate, archRing } from './masonry';
import { pendants, sconces, candles } from './lighting';
const rand = random;
const wood = 0xb08b68,
  edge = 0xd4a666,
  brass = 0xb29861,
  green = 0x435f4a,
  stone: V = [1.38, 1.32, 1.16];
function ring(b: Ink, c: V, r: number, w: number, col: Pig, n = 20) {
  for (let i = 0; i < n; i++) {
    const at = (j: number): V => [
      c[0] + r * Math.cos((j / n) * TAU),
      c[1] + r * Math.sin((j / n) * TAU),
      c[2],
    ];
    b.tube(at(i), at(i + 1), w, w, col, 6);
  }
}
function boards(p: Paint) {
  const w = p('room:wood'),
    s = p('room:stone'),
    pl = p('room:plaster'),
    R = rand(5533);
  // Re-used flagstone landing BELOW and a real opening ABOVE; no floor spans the stairwell.
  function floorboards(x0: number, x1: number, z0: number, z1: number, y: number) {
    const n = Math.ceil((x1 - x0) / 0.247);
    for (let i = 0; i < n; i++) {
      const dx = (x1 - x0) / n,
        xc = x0 + (i + 0.5) * dx;
      let z = z0;
      while (z < z1 - 0.001) {
        const end = Math.min(z1, z + 1.6 + R() * 2.2);
        w.box(
          xc,
          y - 0.073,
          (z + end) / 2,
          dx - 0.004,
          0.145,
          end - z - 0.006,
          tint([1.16, 1.02, 0.86], 0.76 + R() * 0.24),
          1.42,
        );
        z = end;
      }
    }
  }
  floorboards(shell.left + 0.12, shell.right - 0.12, 0.055, down.start, F);
  floorboards(shell.left + 0.12, down.left, down.start, shell.end - 0.1, F);
  floorboards(up.x + up.width + 0.12, shell.right - 0.1, 0.12, shell.end - 0.1, shell.ceiling);
  floorboards(shell.left + 0.1, up.x + up.width + 0.12, 0.12, up.start, shell.ceiling);
  floorboards(shell.left + 0.1, up.x + up.width + 0.12, 8.15, shell.end - 0.1, shell.ceiling);
  for (const z of [0.43, 2.76, 5.16, 7.65, 10.33, 11.43]) {
    const left = z > up.start && z < 8.15 ? up.x + up.width + 0.09 : shell.left + 0.12;
    w.box((shell.right + left) / 2, shell.ceiling - 0.18, z, shell.right - left, 0.22, 0.19, 0xb38e66);
  }
  w.box(up.x + up.width + 0.06, 4.34, 4.88, 0.16, 0.25, 6.58, wood);
  // Lower wainscot ends before either side of the door. No painted shells behind panes.
  for (const x of [shell.left + 0.235, shell.right - 0.235]) {
    w.box(x, 1.18, 5.75, 0.069, 0.54, 11.35, 0x997c56);
    w.box(x, 1.48, 5.75, 0.12, 0.085, 11.4, edge);
  }
  for (const [a, b] of [
    [-4.24, -0.95],
    [0.95, 3.24],
  ]) {
    w.box((a + b) / 2, 1.18, 0.252, b - a, 0.54, 0.072, 0x997451);
    w.box((a + b) / 2, 1.48, 0.255, b - a, 0.07, 0.11, edge);
  }
  // Dark continuous backing under the joinery, cut to both stair wells.
  for (const [x0, x1, z0, z1, y] of [
    [shell.left + 0.13, shell.right - 0.13, 0.08, down.start, F],
    [shell.left + 0.13, down.left, down.start, shell.end - 0.13, F],
    [up.x + up.width + 0.1, shell.right - 0.13, 0.14, shell.end - 0.13, shell.ceiling],
    [shell.left + 0.13, up.x + up.width + 0.1, 0.14, up.start, shell.ceiling],
    [shell.left + 0.13, up.x + up.width + 0.1, 8.15, shell.end - 0.13, shell.ceiling],
  ])
    w.box((x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.075, z1 - z0, 0x5c4837);
  const rug = p('room:rug');
  rug.quad(
    [-1.83, F + 0.012, 1.02],
    [1.86, F + 0.012, 1.02],
    [1.86, F + 0.012, 4.5],
    [-1.83, F + 0.012, 4.5],
    0xffffff,
    1,
    1,
    [0, 1, 0],
  );
  // Domestic stair: balustered flight, hinged latched spindle gate at its foot,
  // and a real landing with an inset private door at the upper end.
  const rail = p('room:plain'),
    top = shell.ceiling,
    start = up.start,
    rise = (top - F) / up.count,
    xe = up.x + up.width;
  for (let i = 0; i < up.count; i++) {
    const h = F + (i + 1) * rise,
      z = start + (i + 0.5) * up.run;
    w.box(up.x + up.width / 2, h - 0.106, z, up.width, 0.212, up.run + 0.006, wood);
    w.box(up.x + up.width / 2, h - 0.026, z - 0.033, up.width + 0.035, 0.055, up.run + 0.02, edge);
    if (i % 2 === 0) {
      w.pot(
        xe,
        h,
        z,
        [
          [0, 0.04],
          [0.09, 0.055],
          [0.24, 0.03],
          [0.38, 0.055],
          [0.52, 0.031],
          [0.83, 0.027],
        ],
        wood,
        7,
      );
    }
  }
  for (const x of [up.x, xe]) {
    w.beam([x, F - 0.15, start], [x, top - 0.15, start + up.count * up.run], 0.14, 0.23, wood);
    w.beam([x, F + 0.97, start], [x, top + 0.97, start + up.count * up.run], 0.11, 0.1, edge);
    w.pot(
      x,
      F,
      start,
      [
        [0, 0.095],
        [0.73, 0.068],
        [0.85, 0.088],
        [0.98, 0.087],
        [1.04, 0.123],
        [1.15, 0.08],
        [1.19, 0.0],
      ],
      wood,
      10,
    );
  }
  for (const y of [F + 0.12, F + 0.83]) w.beam([up.x, y, start], [xe, y, start], 0.087, 0.087, edge);
  for (let i = 1; i < 9; i++) {
    const x = up.x + (up.width * i) / 9;
    rail.box(x, F + 0.48, start, 0.046, 0.67, 0.041, green);
  }
  rail.box(xe - 0.12, F + 0.83, start - 0.058, 0.23, 0.055, 0.05, brass);
  w.box(up.x + up.width / 2, top - 0.074, 7.98, up.width, 0.148, 0.88, wood);
  pl.box(up.x + up.width / 2, top + 1.27, 8.33, up.width + 0.2, 2.55, 0.18);
  w.box(up.x + up.width / 2, top + 1.04, 8.202, 0.91, 2.08, 0.12, 0x946c4b);
  w.box(up.x + 0.37, top + 1.03, 8.11, 0.066, 0.11, 0.05, brass);
  // Well: cheeks, bullnoses, and rail all follow the *same* tread count.
  const mid = (down.left + down.right) / 2,
    width = down.right - down.left;
  for (let i = 0; i < down.count; i++) {
    const z = down.start + (i + 0.5) * down.run,
      h = stairY(z);
    s.box(mid, h - 0.153, z, width, 0.214, down.run + 0.004, stone, 1.24);
    const top = p('room:rock');
    top.box(
      mid,
      h - 0.027,
      z + 0.017,
      width + 0.012,
      0.054,
      down.run + 0.029,
      tint(stone, 1.08 + 0.045 * Math.cos(i * 1.82)),
      1.35,
    );
  }
  for (const x of [down.left - 0.053, down.right + 0.061]) {
    s.box(
      x,
      (F + bottom) / 2,
      (down.start + down.door) / 2,
      0.14,
      F - bottom + 0.13,
      down.door - down.start + 0.17,
      stone,
    );
  }
  for (let i = 0; i < 5; i++) {
    const z = down.start + 0.06 + i * 0.81;
    w.pot(
      down.left - 0.048,
      F,
      z,
      [
        [0, 0.074],
        [0.14, 0.087],
        [0.26, 0.05],
        [0.64, 0.046],
        [0.73, 0.07],
        [0.85, 0.072],
      ],
      wood,
      8,
    );
  }
  w.beam(
    [down.left - 0.05, F + 0.84, down.start - 0.06],
    [down.left - 0.05, F + 0.84, 10.78],
    0.101,
    0.096,
    edge,
  );
  for (const sgn of [0, 1]) {
    const x = sgn ? down.right - 0.1 : down.left + 0.1;
    w.beam([x, F + 0.83, down.start - 0.05], [x, bottom + 0.83, footZ], 0.064, 0.072, edge);
    w.beam([x, bottom + 0.83, footZ], [x, bottom + 0.83, down.door - 0.11], 0.064, 0.072, edge);
  }
  // A masonry vault below the back stock-room floor. Its far door is the only handoff.
  const tunnel = vault.front,
    cy = vault.spring,
    rx = width / 2,
    ry = vault.rise,
    z1 = down.door + 0.13;
  s.box(mid, bottom - 0.1, (footZ + z1) / 2, width, 0.2, z1 - footZ + 0.03, stone);
  for (let i = 0; i < 18; i++) {
    const at = (j: number, z: number): V => [
      mid + rx * Math.cos((j * Math.PI) / 18),
      cy + ry * Math.sin((j * Math.PI) / 18),
      z,
    ];
    s.quad(
      at(i, tunnel),
      at(i + 1, tunnel),
      at(i + 1, z1),
      at(i, z1),
      tint(stone, 0.9 + (i % 2) * 0.1),
      0.29,
      1.25,
      [-Math.cos(((i + 0.5) * Math.PI) / 18), -Math.sin(((i + 0.5) * Math.PI) / 18), 0],
    );
  }
  // Wall over entrance to vault, not a slab through the player's head.
  for (let i = 0; i < 18; i++) {
    const x0 = mid + rx * Math.cos((i * Math.PI) / 18),
      x1 = mid + rx * Math.cos(((i + 1) * Math.PI) / 18),
      y0 = cy + ry * Math.sin((i * Math.PI) / 18),
      y1 = cy + ry * Math.sin(((i + 1) * Math.PI) / 18);
    s.quad([x0, y0, tunnel], [x1, y1, tunnel], [x1, F, tunnel], [x0, F, tunnel], stone, 1, 0.7, [0, 0, -1]);
  }
  s.box(mid, F - 0.064, (tunnel + z1) / 2, width, 0.128, z1 - tunnel + 0.006, stone);
  s.box(mid, -0.79, z1, width + 0.19, 2.89, 0.18, stone);
  for (const x of [down.left - 0.06, down.right + 0.06])
    s.box(x, -0.53, (footZ + z1) / 2, 0.16, 3.41, z1 - footZ + 0.08, stone);
  const z = down.door,
    r = 0.72,
    spring = bottom + 1.45;
  for (let i = 0; i < 10; i++) {
    const a = -r + (2 * r * i) / 10,
      b = a + (2 * r) / 10 - 0.004,
      y1 = spring + Math.sqrt(Math.max(0, r * r - a * a)),
      y2 = spring + Math.sqrt(Math.max(0, r * r - b * b));
    w.quad(
      [mid + a, bottom, z],
      [mid + b, bottom, z],
      [mid + b, y2, z],
      [mid + a, y1, z],
      tint([0.86, 0.55, 0.43], 0.85 + (i % 3) * 0.08),
      0.26,
      1.25,
      [0, 0, -1],
    );
  }
  // The recessed core behind the boarding is wood, not lit stone leaking between boards.
  for (let i = 0; i < 16; i++) {
    const a = -r * Math.cos((i * Math.PI) / 16),
      b = -r * Math.cos(((i + 1) * Math.PI) / 16),
      cap = (x: number) => spring + Math.sqrt(Math.max(0, r * r - x * x));
    w.quad(
      [mid + a, bottom, z + 0.013],
      [mid + b, bottom, z + 0.013],
      [mid + b, cap(b), z + 0.013],
      [mid + a, cap(a), z + 0.013],
      0x453429,
    );
  }
  archRing(s, frame(mid, z), 0, spring, r, 0.115, -0.064, 0.05, stone, false, 13);
  for (const k of [-1, 1]) s.box(mid + k * (r + 0.057), bottom + 0.74, z, 0.115, 1.48, 0.13, stone);
  rail.box(mid + 0.46, bottom + 0.92, z - 0.047, 0.126, 0.26, 0.06, brass);
  ring(rail, [mid + 0.46, bottom + 0.93, z - 0.089], 0.065, 0.013, brass);
  plate(p('room:directions'), frame(mid, z - 0.02), 0, bottom + 1.58, 0.56, 0.31, -0.02, 0xffffff);
}
const dyes = [0x6a493a, 0x926344, 0x4d6a58, 0x754d48, 0x4d6066, 0x846b43, 0x62506a, 0x475842];
function book(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number, k: number) {
  const b = p('room:plain'),
    c = dyes[k % dyes.length],
    front = z - d * 0.5;
  b.box(x, y + h * 0.5, z, w * 0.86, h - 0.027, d - 0.017, 0xcfb98d);
  for (const s of [-1, 1]) b.box(x + s * w * 0.466, y + h * 0.5, z, w * 0.068, h, d, c);
  b.box(x, y + h * 0.5, front, w, h, 0.029, c);
  for (const t of [0.12, 0.19, 0.77, 0.84])
    b.box(x, y + h * t, front - 0.018, w * 0.98, 0.012, 0.008, tint(0xcead71, k % 3 ? 0.89 : 1.06));
  if (k % 4) b.box(x, y + h * 0.6, front - 0.019, w * 0.67, h * 0.117, 0.008, 0xb49b66);
}
function folio(p: Paint, x: number, y: number, z: number, w: number, d: number, h: number, c: number) {
  const b = p('room:plain');
  b.box(x, y + h * 0.52, z, w * 0.98, h * 0.77, d * 0.96, 0xd9c8a7);
  for (const t of [0.048, 0.96]) b.box(x, y + h * t, z, w, h * 0.107, d, c);
  b.box(x - w * 0.485, y + h * 0.5, z, w * 0.034, h, d, c);
  b.box(x + w * 0.14, y + h + 0.003, z, 0.027, 0.005, d + 0.017, 0xb88d52);
}
function bottle(p: Paint, x: number, y: number, z: number, k: number, s = 1) {
  const b = p('room:plain'),
    tones = [0x374b42, 0x336365, 0x915c42, 0x576946];
  b.pot(
    x,
    y,
    z,
    [
      [0, 0.084 * s],
      [0.018 * s, 0.102 * s],
      [0.16 * s, 0.1 * s],
      [0.214 * s, 0.057 * s],
      [0.25 * s, 0.046 * s],
      [0.265 * s, 0.06 * s],
      [0.282 * s, 0.058 * s],
    ],
    tones[k % 4],
    10,
  );
  b.tube([x, y + 0.275 * s, z], [x, y + 0.316 * s, z], 0.041 * s, 0.044 * s, 0xb39465, 8);
  b.box(x, y + 0.11 * s, z - 0.097 * s, 0.096 * s, 0.072 * s, 0.008 * s, 0xd7c598);
}
function stock(p: Paint) {
  const w = p('room:wood'),
    b = p('room:plain'),
    R = rand(8531),
    { left: l, right: r, front: f, back: k } = counter,
    cx = (r + l) / 2,
    cz = (f + k) / 2,
    W = r - l,
    top = F + 0.977;
  w.box(cx, F + 0.46, cz, W - 0.085, 0.92, k - f - 0.055, 0x8c7154);
  w.box(cx, top - 0.052, cz, W + 0.07, 0.104, k - f + 0.09, [1.19, 1.04, 0.84]);
  for (const y of [F + 0.1, F + 0.8]) w.box(cx, y, f - 0.003, W + 0.025, 0.1, 0.1, edge);
  for (let i = 0; i < 4; i++) {
    const width = (W - 0.13) / 4,
      x = l + 0.065 + width * (i + 0.5);
    w.box(x, F + 0.45, f - 0.001, width - 0.12, 0.56, 0.055, 0x584c3c);
    w.box(x, F + 0.45, f - 0.042, width - 0.2, 0.46, 0.051, 0xc5a57c);
    w.box(x, F + 0.45, f - 0.072, width - 0.3, 0.35, 0.024, 0x937952);
    plate(p('room:inlay'), frame(x, f), 0, F + 0.45, width - 0.31, 0.352, -0.087, 0xfff1d1);
  }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      const x = l + ((i + 0.5) * W) / 6,
        y = F + 0.27 + j * 0.37;
      w.box(x, y, k + 0.011, W / 6 - 0.05, 0.29, 0.045, 0xab8966);
      b.box(x, y, k + 0.049, 0.125, 0.043, 0.044, brass);
    }
  folio(p, -0.84, top, cz, 0.49, 0.38, 0.085, 0x4b6152);
  folio(p, -0.8, top + 0.085, cz + 0.016, 0.43, 0.34, 0.07, 0x824d42);
  // An open sample book: two gatherings swept up into a sewn central fold.
  const sx = 0.56,
    sz = cz - 0.024;
  for (const sg of [-1, 1]) {
    const a = sx + sg * 0.02,
      c = sx + sg * 0.37,
      cover = top + 0.021;
    b.quad(
      [a, cover, sz - 0.23],
      [c, cover, sz - 0.23],
      [c, cover, sz + 0.23],
      [a, cover, sz + 0.23],
      0x734a3a,
    );
    for (let i = 0; i < 6; i++) {
      const pt = (j: number, z: number): V => [
        a + ((c - a) * j) / 6,
        top + 0.052 + 0.04 * Math.sin((j * Math.PI) / 6),
        z,
      ];
      p(sg < 0 ? 'room:proof' : 'room:plaster').quad(
        pt(i, sz - 0.203),
        pt(i + 1, sz - 0.203),
        pt(i + 1, sz + 0.203),
        pt(i, sz + 0.203),
        0xf6e7c9,
        1,
        1,
        [0, 1, 0],
        [
          [i / 6, 0],
          [(i + 1) / 6, 0],
          [(i + 1) / 6, 1],
          [i / 6, 1],
        ],
      );
    }
    if (sg > 0)
      for (let i = 0; i < 9; i++)
        b.box(
          a + 0.159,
          top + 0.091,
          sz - 0.14 + i * 0.034,
          0.19 + (i % 3) * 0.025,
          0.003,
          0.005,
          0x957e63,
        );
  }
  bottle(p, 1.85, top, cz + 0.13, 0, 0.78);
  for (let j = 0; j < 3; j++) {
    const x = 1.84 + j * 0.017,
      yy = top + 0.21;
    b.beam([x, yy, cz + 0.13], [x - 0.08 + j * 0.09, yy + 0.28, cz + 0.17], 0.009, 0.009, 0xb39e72);
    b.beam(
      [x - 0.052 + j * 0.06, yy + 0.2, cz + 0.162],
      [x - 0.1 + j * 0.11, yy + 0.36, cz + 0.18],
      0.04,
      0.012,
      0xdfd3ae,
    );
  }
  // Built-in east apothecary of pigments, folio drawers and rolls of paper.
  w.box(3.19, 1.33, 2.68, 0.44, 0.84, 3.78, wood);
  for (const y of [1.77, 2.23, 2.76, 3.35]) w.box(3.17, y, 2.68, 0.46, 0.063, 3.79, edge);
  for (const z of [0.82, 2.72, 4.54]) w.box(3.2, 2.61, z, 0.44, 1.97, 0.079, wood);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 11; i++) {
      const z = 1.01 + i * 0.316,
        y = [1.805, 2.262, 2.795][j];
      if ((i + j) % 6 === 0) continue;
      if ((j + i) % 4 === 0) {
        for (let k = 0; k < 3; k++)
          b.tube(
            [2.985, y + 0.042 + k * 0.057, z],
            [3.31, y + 0.042 + k * 0.057, z + 0.018],
            0.042,
            0.039,
            0xd5c29d,
            9,
          );
      } else bottle(p, 3.12, y, z, i + j, 0.68 + R() * 0.51);
    }
  // Wall cupboard and the aunt's own screw press. Set type lives here; she does not.
  const a = -4.19,
    end = -1.4;
  w.box((a + end) / 2, 1.25, 11.32, end - a, 0.7, 0.59, wood);
  for (const x of [a + 0.06, end - 0.06, -2.74]) w.box(x, 2.66, 11.34, 0.115, 2.17, 0.54, wood);
  for (const y of [1.64, 2.2, 2.8, 3.47]) w.box((a + end) / 2, y, 11.35, end - a + 0.02, 0.083, 0.6, edge);
  for (let j = 0; j < 3; j++) {
    let x = a + 0.155;
    while (x < end - 0.23) {
      const h = 0.26 + R() * 0.22,
        ww = 0.083 + R() * 0.082;
      if (Math.abs(x + 2.74) < 0.12 || (j === 1 && x > -2.47)) {
        x += 0.145;
        continue;
      }
      book(p, x, [1.684, 2.244, 2.844][j], 11.29, ww, h, 0.25 + R() * 0.15, Math.floor(R() * 66));
      x += ww + 0.012;
    }
  }
  for (let j = 0; j < 5; j++)
    folio(p, -1.91, 2.245 + j * 0.055, 11.25, 0.52 - j * 0.019, 0.36, 0.055, dyes[j]);
  const X = -3.88,
    Z = 9.47;
  for (const x of [X - 0.39, X + 0.39])
    for (const z of [Z - 0.55, Z + 0.55]) w.box(x, 1.26, z, 0.09, 0.73, 0.11, wood);
  w.box(X, 1.66, Z, 0.96, 0.12, 1.46, edge);
  for (const z of [Z - 0.38, Z + 0.38]) {
    w.box(X, 2.11, z, 0.15, 0.82, 0.13, wood);
    w.beam([X, 1.74, z], [X, 1.95, z + (z < Z ? 0.22 : -0.22)], 0.078, 0.078, wood);
  }
  w.box(X, 2.48, Z, 0.23, 0.14, 0.95, edge);
  w.box(X, 1.78, Z, 0.63, 0.12, 0.62, wood);
  w.box(X, 1.99, Z, 0.6, 0.11, 0.57, wood);
  b.tube([X, 2.03, Z], [X, 2.72, Z], 0.069, 0.069, 0x584738, 12);
  for (let j = 0; j < 43; j++) {
    const pt = (k: number): V => [
      X + 0.079 * Math.cos(k * 0.57),
      2.11 + k * 0.013,
      Z + 0.079 * Math.sin(k * 0.57),
    ];
    b.tube(pt(j), pt(j + 1), 0.015, 0.015, brass, 5);
  }
  w.beam([X - 0.23, 2.72, Z - 0.11], [X + 0.23, 2.72, Z + 0.11], 0.053, 0.055, edge);
  // Framed master proof and a drying string over the press.
  plate(p('room:proof'), frame(-4.19, 9.49, Math.PI / 2), 0, 3.22, 0.72, 1.08, 0.032, 0xfcebd1);
  const a0: V = [-3.92, 3.72, 10.69],
    a1: V = [-0.53, 3.72, 11.49];
  for (let i = 0; i < 10; i++) {
    const at = (t: number): V => [
      a0[0] + (a1[0] - a0[0]) * t,
      3.72 - 0.14 * Math.sin(t * Math.PI),
      a0[2] + (a1[2] - a0[2]) * t,
    ];
    b.beam(at(i / 10), at((i + 1) / 10), 0.013, 0.013, 0x827352);
    if (i % 2 === 1) {
      const [x, y, z] = at(i / 10),
        ff = frame(x, z, -0.19);
      plate(
        p(i === 5 ? 'room:folio' : i % 4 === 1 ? 'room:proof' : 'room:folio'),
        ff,
        0,
        y - 0.194,
        0.238,
        0.378,
        0,
        0xe6d9b8,
      );
      w.box(x, y - 0.006, z - 0.017, 0.026, 0.082, 0.03, 0xc8a685);
    }
  }
  // Two framed impressions on the return wall above the stair cheek. Their backs sit on the plaster.
  for (const [x, y, k, width, height] of [
    [-0.54, 2.88, 'folio', 0.88, 1.25],
    [0.48, 3.05, 'proof', 0.52, 0.76],
  ] as const) {
    const ff = frame(x, shell.end - 0.254);
    plate(p('room:' + k), ff, 0, y, width, height, -0.013, 0xfff6e5);
    for (const sg of [-1, 1]) {
      w.box(x + sg * (width / 2 + 0.016), y, shell.end - 0.27, 0.053, height + 0.08, 0.083, wood);
      w.box(x, y + sg * (height / 2 + 0.016), shell.end - 0.27, width + 0.08, 0.054, 0.083, edge);
    }
  }
  const q = frame(down.left - 0.057, down.start + 0.04, -Math.PI / 2);
  plate(p('room:directions'), q, 0, F + 0.54, 0.41, 0.231, -0.072, 0xfde5a6);
  // The more legible plaque faces the working aisle, over the actual descent.
  plate(p('room:directions'), frame(2.71, 6.67, 0.08), 0, 2.56, 0.66, 0.369, 0.016, 0xfff6d9);
  w.beam([2.71, 2.75, 6.7], [3.22, 2.84, 6.7], 0.043, 0.064, edge);
}
function lamps(p: Paint) {
  const b = p('room:plain'),
    light = p('ember:plain');
  for (const [x, y, z] of pendants) {
    const ceil = shell.ceiling - 0.29;
    b.pot(
      x,
      ceil - 0.102,
      z,
      [
        [0, 0.059],
        [0.04, 0.11],
        [0.078, 0.17],
        [0.105, 0.168],
      ],
      brass,
      14,
    );
    b.tube([x, y + 0.34, z], [x, ceil - 0.095, z], 0.022, 0.022, brass, 8);
    b.pot(
      x,
      y + 0.22,
      z,
      [
        [0, 0.213],
        [0.036, 0.248],
        [0.12, 0.12],
        [0.17, 0.045],
      ],
      0x8b724b,
      12,
    );
    b.pot(
      x,
      y - 0.26,
      z,
      [
        [0, 0.036],
        [0.05, 0.119],
        [0.083, 0.184],
        [0.112, 0.185],
      ],
      brass,
      12,
    );
    light.pot(
      x,
      y - 0.165,
      z,
      [
        [0, 0.155],
        [0.092, 0.178],
        [0.34, 0.21],
        [0.39, 0.201],
      ],
      0xffcf87,
      8,
    );
    for (let k = 0; k < 8; k++) {
      const a = (k * TAU) / 8;
      b.beam(
        [x + 0.158 * Math.cos(a), y - 0.16, z + 0.158 * Math.sin(a)],
        [x + 0.213 * Math.cos(a), y + 0.23, z + 0.213 * Math.sin(a)],
        0.021,
        0.02,
        brass,
      );
    }
  }
  for (const [x, y, z] of sconces) {
    const wall = x < 0 ? shell.left + 0.229 : y < 0 ? down.right - 0.01 : shell.right - 0.229;
    // A cantilever and two screws carry the oil cup clear of the plaster.
    const side = x < wall ? -1 : 1;
    for (const h of [-0.32, -0.055])
      b.tube([wall + side * 0.034, y + h, z], [wall + side * 0.06, y + h, z], 0.02, 0.022, brass, 7);
    b.beam([wall + side * 0.035, y - 0.17, z], [x, y - 0.17, z], 0.034, 0.045, 0x806338);
    b.box(wall, y - 0.19, z, 0.074, 0.38, 0.19, 0x78603f);
    b.beam([wall, y - 0.29, z], [x, y - 0.16, z], 0.05, 0.056, brass);
    b.pot(
      x,
      y - 0.2,
      z,
      [
        [0, 0.075],
        [0.06, 0.127],
        [0.1, 0.113],
        [0.13, 0.07],
      ],
      brass,
    );
    light.pot(
      x,
      y - 0.078,
      z,
      [
        [0, 0.05],
        [0.042, 0.078],
        [0.159, 0.081],
        [0.223, 0.051],
      ],
      0xffcc88,
      10,
    );
    for (let k = 0; k < 5; k++) {
      const a = (TAU * k) / 5;
      b.beam(
        [x + 0.076 * Math.cos(a), y - 0.07, z + 0.076 * Math.sin(a)],
        [x + 0.081 * Math.cos(a), y + 0.13, z + 0.081 * Math.sin(a)],
        0.012,
        0.012,
        0x967544,
      );
    }
    b.pot(
      x,
      y + 0.128,
      z,
      [
        [0, 0.085],
        [0.026, 0.094],
        [0.054, 0.06],
        [0.084, 0.043],
        [0.098, 0.048],
      ],
      0x876c43,
      10,
    );
  }
  for (const [x, y, z] of candles) {
    const base = z < 6 ? F + 0.977 : 1.72; // small brass drip tray beneath beeswax
    b.pot(
      x,
      base,
      z,
      [
        [0, 0.137],
        [0.028, 0.155],
        [0.07, 0.06],
        [0.14, 0.051],
        [0.172, 0.111],
      ],
      brass,
    );
    b.tube([x, base + 0.15, z], [x, y - 0.061, z], 0.043, 0.046, 0xf4d9a2, 9);
    light.pot(
      x,
      y - 0.067,
      z,
      [
        [0, 0.011],
        [0.029, 0.027],
        [0.093, 0.017],
        [0.143, 0],
      ],
      0xffda8c,
      8,
    );
  }
}
export function shop(p: Paint) {
  boards(p);
  stock(p);
  lamps(p);
}
