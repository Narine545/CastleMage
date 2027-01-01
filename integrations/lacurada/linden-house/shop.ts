import { type V, type Paint, type Pig, Ink, TAU, random, tint } from './geometry';
import { floor as F, shell, up, down, footZ, stairY, bottom, vault, service } from './plan';
import { frame, plate, archRing } from './masonry';
import { dispensary } from './dispensary';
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
  floorboards(shell.left + 0.12, shell.right - 0.12, 0.055, down.start - 0.14, F);
  floorboards(shell.left + 0.12, down.left, down.start - 0.14, down.start, F);
  floorboards(shell.left + 0.12, down.left, down.start, shell.end - 0.1, F);
  floorboards(up.x + up.width + 0.12, shell.right - 0.1, 0.12, shell.end - 0.1, shell.ceiling);
  floorboards(shell.left + 0.1, up.x + up.width + 0.12, 0.12, up.start, shell.ceiling);
  floorboards(shell.left + 0.1, up.x + up.width + 0.12, 8.15, shell.end - 0.1, shell.ceiling);
  for (const z of [0.43, 2.76, 5.16, 7.88, 9.2, 11.65, 14.5]) {
    const left = z > up.start && z < 8.15 ? up.x + up.width + 0.09 : shell.left + 0.12;
    w.box((shell.right + left) / 2, shell.ceiling - 0.18, z, shell.right - left, 0.22, 0.19, 0xb38e66);
  }
  w.box(up.x + up.width + 0.06, 4.34, 4.88, 0.16, 0.25, 6.58, wood);
  // Lower wainscot ends before either side of the door. No painted shells behind panes.
  for (const x of [shell.left + 0.235, shell.right - 0.235]) {
    const end = x < 0 ? shell.end - 0.22 : service.wall;
    w.box(x, 1.18, end / 2, 0.069, 0.54, end, 0x997c56);
    w.box(x, 1.48, end / 2, 0.12, 0.085, end, edge);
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
    [shell.left + 0.13, shell.right - 0.13, 0.08, down.start - 0.14, F],
    [shell.left + 0.13, down.left, down.start - 0.14, shell.end - 0.13, F],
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
  // Cross section through the TOP riser (#43). Recessed load-bearing apron
  // closes the whole subfloor, including edge-on views up between cheek & tread.
  // ONE owner at every height: the masonry stops at the soffit of the oak.
  // Even the concealed floorboard backing ends at the back of the threshold.
  const stoneHead = F - 0.158,
    stoneFoot = bottom - 0.08;
  s.box(
    mid,
    (stoneHead + stoneFoot) / 2,
    down.start - 0.135,
    width + 0.14,
    stoneHead - stoneFoot,
    0.27,
    stone,
  );
  w.box(
    (down.left + shell.right - 0.12) / 2,
    F - 0.079,
    down.start - 0.07,
    shell.right - 0.12 - down.left,
    0.158,
    0.14,
    wood,
  );
  for (const sgn of [0, 1]) {
    const x = sgn ? down.right - 0.126 : down.left + 0.201,
      z0 = down.start - 0.05;
    // The rail seats into a newel at the landing. Each run is screwed back
    // to the cheek, rather than hanging in space alongside the staircase.
    w.pot(
      x,
      F - 0.006,
      z0,
      [
        [0, 0.077],
        [0.091, 0.077],
        [0.111, 0.06],
        [0.655, 0.052],
        [0.704, 0.07],
        [0.802, 0.052],
        [0.852, 0.072],
        [0.895, 0.046],
        [0.921, 0],
      ],
      edge,
      10,
    );
    const iron = p('metal:iron');
    for (const f of [0.18, 0.51, 0.83, 1]) {
      const z = z0 + (footZ - z0) * f,
        y = F + 0.83 + (bottom - F) * f,
        wall = sgn ? shell.right - 0.135 : down.left - 0.006;
      iron.tube([wall, y - 0.134, z], [x, y - 0.134, z], 0.021, 0.017, 0xb8ab96, 8);
      iron.tube([x, y - 0.134, z], [x, y - 0.027, z], 0.018, 0.016, 0xc6b8a0, 8);
    }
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

function partitions(p: Paint) {
  const { wall: z, lo, hi, side, opening, endOpening } = service,
    top = shell.ceiling - 0.12;
  const plank = p('room:oak'),
    plaster = p('room:plaster');
  function screen(x0: number, x1: number, z0: number, z1: number, base = F) {
    plaster.box((x0 + x1) / 2, (base + top) / 2, (z0 + z1) / 2, x1 - x0, top - base, z1 - z0, 0xf1e6c7, 2.1);
    if (base > F + 0.01) return;
    const long = x1 - x0 > z1 - z0;
    for (const [y, h] of [
      [F + 0.34, 0.68],
      [F + 0.71, 0.075],
      [top - 0.105, 0.21],
    ])
      plank.box(
        (x0 + x1) / 2,
        y,
        (z0 + z1) / 2,
        x1 - x0 + (long ? 0 : 0.053),
        h,
        z1 - z0 + (long ? 0.053 : 0),
        wood,
        1.8,
      );
    const n = Math.max(1, Math.ceil((long ? x1 - x0 : z1 - z0) / 1.48));
    for (let i = 0; i <= n; i++) {
      const t = (i + 0.03) / (n + 0.06);
      plank.box(
        long ? x0 + (x1 - x0) * t : (x0 + x1) / 2,
        (F + top) / 2,
        long ? (z0 + z1) / 2 : z0 + (z1 - z0) * t,
        long ? 0.085 : x1 - x0 + 0.033,
        top - F,
        long ? z1 - z0 + 0.033 : 0.085,
        wood,
      );
    }
  }
  screen(up.x + up.width + 0.02, lo, z - 0.09, z + 0.09);
  screen(hi, shell.right - 0.2, z - 0.09, z + 0.09);
  screen(lo, hi, z - 0.09, z + 0.09, F + 2.35);
  for (const x of [lo, hi]) plank.box(x, F + 1.18, z, 0.112, 2.36, 0.245, edge);
  plank.box((lo + hi) / 2, F + 2.35, z, hi - lo + 0.15, 0.13, 0.27, edge);
  screen(side - 0.095, side + 0.095, z + 0.09, opening);
  screen(side - 0.095, side + 0.095, endOpening, shell.end - 0.19);
  screen(side - 0.095, side + 0.095, opening, endOpening, F + 2.28);
  for (const zz of [opening, endOpening]) plank.box(side, F + 1.16, zz, 0.24, 2.32, 0.1, edge);
  plank.box(side, F + 2.29, (opening + endOpening) / 2, 0.245, 0.12, endOpening - opening + 0.13, edge);
  // Plaque sits on the screen, by the side entrance, never floats over the well.
  const q = frame(side - 0.113, endOpening + 0.36, Math.PI / 2);
  plate(p('room:directions'), q, 0, F + 1.47, 0.52, 0.29, -0.005, 0xf5e7c6);
}
export function shop(p: Paint) {
  boards(p);
  partitions(p);
  dispensary(p);
}
