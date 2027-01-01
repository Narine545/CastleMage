import { TAU, type V, type Paint, Ink, random } from './geometry';
import { counter, floor as F } from './plan';
import { frame, plate } from './masonry';
const honey: V = [1.32, 1.1, 0.81],
  gilt = 0xd2ad72;
function bunch(
  g: Ink,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  a: number,
  col: number,
) {
  for (let i = 0; i < 3; i++) {
    const rot = a + (i * Math.PI) / 3,
      c = Math.cos(rot) * width * 0.5,
      s = Math.sin(rot) * width * 0.5,
      tilt = 0.048 * (i - 1);
    g.quad(
      [x - c, y, z - s],
      [x + c, y, z + s],
      [x + c + tilt, y + height, z + s + 0.042],
      [x - c + tilt, y + height, z - s + 0.042],
      col,
      1,
      1,
      [Math.sin(rot) * 0.68, 0.52, -Math.cos(rot) * 0.68],
    );
  }
}
export const beds = [
  [-2.83, 0.782, -0.7, 0.35, 0.51, 'lilac'],
  [3.19, 0.885, -1.67, 0.29, 0.4, 'roses'],
  [4.72, 0.885, -1.77, 0.33, 0.48, 'blossom'],
  [6.14, 0.885, -1.54, 0.25, 0.36, 'herbleaf'],
] as const;
export function planters(p: Paint) {
  for (const [x, y, z, r, h, plant] of beds) {
    // The conservatory crock has a return lip. Close the hole with EARTH,
    // not with the automatic top cap of a solid terracotta primitive.
    const g = p('out:clay'),
      prof = [
        [0, 0.62],
        [0.12, 0.69],
        [0.72, 0.95],
        [0.8, 1.06],
        [0.94, 1.08],
        [1, 0.99],
        [0.97, 0.89],
        [0.86, 0.87],
      ];
    const at = (i: number, j: number): V => [
      x + r * prof[j][1] * Math.cos((i * TAU) / 22),
      y + prof[j][0] * h,
      z + r * prof[j][1] * Math.sin((i * TAU) / 22),
    ];
    for (let i = 0; i < 22; i++)
      for (let j = 1; j < prof.length; j++)
        g.quad(at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), at(i, j), [1.4, 1.16, 0.97], 1, 1, undefined, [
          [i / 11, prof[j - 1][0]],
          [(i + 1) / 11, prof[j - 1][0]],
          [(i + 1) / 11, prof[j][0]],
          [i / 11, prof[j][0]],
        ]);
    p('out:soil').pot(
      x,
      y,
      z,
      [
        [h * 0.857, r * 0.869],
        [h * 0.886, r * 0.87],
      ],
      0xd4c9a9,
      22,
    );
    bunch(
      p('herb:' + plant),
      x,
      y + h * 0.875,
      z,
      r * (plant === 'roses' ? 3.4 : 2.78),
      h * (plant === 'roses' ? 1.46 : 1.53),
      x,
      0xfff9dc,
    );
  }
}
function vessel(
  p: Paint,
  x: number,
  y: number,
  z: number,
  s: number,
  kind: number,
  a: number,
  label: number,
) {
  const glass = p('vessel:plain'),
    ceramic = p('ceramic:faience'),
    wood = p('room:oak'),
    brass = p('metal:brass');
  const ceramicJar = kind === 2;
  const profile =
    kind === 0
      ? [
          [0, 0.084],
          [0.022, 0.1],
          [0.085, 0.117],
          [0.166, 0.095],
          [0.208, 0.04],
          [0.282, 0.028],
          [0.287, 0.041],
          [0.302, 0.04],
        ]
      : kind === 1
        ? [
            [0, 0.056],
            [0.018, 0.065],
            [0.112, 0.079],
            [0.196, 0.074],
            [0.226, 0.035],
            [0.33, 0.026],
            [0.332, 0.035],
            [0.349, 0.036],
          ]
        : [
            [0, 0.106],
            [0.02, 0.116],
            [0.054, 0.094],
            [0.18, 0.094],
            [0.222, 0.117],
            [0.249, 0.111],
            [0.267, 0.088],
            [0.286, 0.093],
          ];
  const col = ceramicJar ? 0xfff3da : [0x315f56, 0x497275, 0x887240, 0x744343, 0x465672, 0x675372][label % 6];
  const shape = (b: Ink, P: number[][], c: number) =>
    b.pot(
      x,
      y,
      z,
      P.map(([h, r]) => [h * s, r * s]),
      c,
      kind === 1 ? 12 : 18,
    );
  shape(ceramicJar ? ceramic : glass, profile, col);
  const h = profile.at(-1)![0];
  if (ceramicJar) {
    shape(
      ceramic,
      [
        [h, 0.099],
        [h + 0.014, 0.107],
        [h + 0.038, 0.06],
        [h + 0.049, 0.016],
        [h + 0.067, 0.026],
        [h + 0.08, 0.013],
      ],
      col,
    );
    for (const yy of [0.031, 0.21])
      shape(
        brass,
        [
          [yy, yy > 0.2 ? 0.115 : 0.113],
          [yy + 0.008, yy > 0.2 ? 0.116 : 0.109],
        ],
        0x9d9d71,
      );
  } else
    shape(
      wood,
      [
        [h - 0.005, 0.025],
        [h + 0.026, 0.03],
        [h + 0.032, 0.028],
      ],
      0xdbb587,
    );
  // Small curved paper ticket, follows the bottle rather than hovering before it.
  const rad = (ceramicJar ? 0.095 : kind === 1 ? 0.08 : 0.115) * s,
    u = (label % 6) / 6;
  const pt = (j: number, dy: number): V => [
    x + rad * Math.sin(a + (j / 6 - 0.5) * 1.43),
    y + (0.09 + dy) * s,
    z + rad * Math.cos(a + (j / 6 - 0.5) * 1.43),
  ];
  for (let i = 0; i < 6; i++)
    p('room:labels').quad(pt(i, 0), pt(i + 1, 0), pt(i + 1, 0.061), pt(i, 0.061), 0xf9f1d1, 1, 1, undefined, [
      [u + i / 36, 0],
      [u + (i + 1) / 36, 0],
      [u + (i + 1) / 36, 1],
      [u + i / 36, 1],
    ]);
}
function balance(p: Paint, x: number, y: number, z: number) {
  const m = p('metal:brass'),
    iron = p('metal:iron');
  m.pot(
    x,
    y,
    z,
    [
      [0, 0.145],
      [0.025, 0.15],
      [0.049, 0.102],
      [0.062, 0.043],
      [0.137, 0.039],
      [0.161, 0.06],
      [0.187, 0.028],
      [0.53, 0.017],
      [0.545, 0.032],
      [0.572, 0.018],
      [0.613, 0.03],
      [0.638, 0.006],
    ],
    gilt,
    16,
  );
  m.tube([x - 0.286, y + 0.51, z], [x + 0.287, y + 0.557, z], 0.013, 0.008, gilt, 9);
  for (const d of [-1, 1]) {
    const xx = x + d * 0.276,
      yy = y + 0.212 + d * 0.022;
    m.pot(
      xx,
      yy,
      z,
      [
        [0, 0.016],
        [0.016, 0.066],
        [0.032, 0.095],
        [0.052, 0.127],
        [0.059, 0.128],
        [0.056, 0.119],
        [0.04, 0.09],
        [0.012, 0.012],
        [0.011, 0],
      ],
      gilt,
      22,
    );
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3 + 0.53;
      iron.tube(
        [xx + 0.122 * Math.cos(a), yy + 0.054, z + 0.122 * Math.sin(a)],
        [xx, y + 0.531 + d * 0.022, z],
        0.003,
        0.003,
        0xb3aa92,
        5,
      );
    }
  }
}
function still(p: Paint, x: number, y: number, z: number) {
  const copper = p('metal:copper'),
    earthen = p('ceramic:clay'),
    glass = p('vessel:plain');
  earthen.pot(
    x,
    y,
    z,
    [
      [0, 0.224],
      [0.041, 0.238],
      [0.077, 0.225],
      [0.205, 0.206],
      [0.244, 0.225],
      [0.264, 0.184],
    ],
    0xdac1a6,
    18,
  );
  copper.pot(
    x,
    y + 0.248,
    z,
    [
      [0, 0.142],
      [0.055, 0.197],
      [0.139, 0.215],
      [0.201, 0.175],
      [0.235, 0.111],
      [0.259, 0.105],
      [0.274, 0.121],
      [0.284, 0.118],
      [0.335, 0.162],
      [0.397, 0.158],
      [0.462, 0.116],
      [0.53, 0.052],
      [0.561, 0.018],
    ],
    0xe7b287,
    24,
  );
  const pts: V[] = [
    [x, y + 0.7, z + 0.057],
    [x + 0.02, y + 0.75, z + 0.16],
    [x + 0.056, y + 0.739, z + 0.28],
    [x + 0.12, y + 0.585, z + 0.49],
    [x + 0.132, y + 0.468, z + 0.57],
  ];
  for (let i = 1; i < pts.length; i++)
    copper.tube(pts[i - 1], pts[i], 0.043 - i * 0.006, 0.041 - i * 0.006, 0xdbab79, 12);
  glass.pot(
    x + 0.132,
    y,
    z + 0.57,
    [
      [0, 0.102],
      [0.03, 0.12],
      [0.174, 0.132],
      [0.26, 0.087],
      [0.3, 0.047],
      [0.425, 0.044],
      [0.43, 0.054],
      [0.447, 0.051],
    ],
    0x5f8e7c,
    20,
  );
}
/** Wall dispensatory. The central phial lives behind blown
 * glass, flanked by ticketed jars above the drawers for weighed herbs. */
function prescriptionCabinet(p: Paint) {
  const x = 1.58,
    back = 7.71,
    z = 7.4,
    w = 2.79,
    wood = p('room:oak'),
    rail = p('room:wood'),
    g = p('metal:brass'),
    paint: V = [0.77, 1.02, 0.91],
    blue = p('room:plain');
  wood.box(x, F + 0.39, z, w, 0.78, 0.58, [1.24, 1.12, 0.91]);
  rail.box(x, F + 0.817, z, w + 0.08, 0.084, 0.66, honey);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const xx = x - w / 2 + 0.244 + i * 0.458,
        yy = F + 0.162 + j * 0.224;
      blue.box(xx, yy, 7.096, 0.43, 0.194, 0.029, [0.18 + 0.017 * ((i + j) % 3), 0.31, 0.286]);
      g.box(xx, yy + 0.018, 7.071, 0.103, 0.058, 0.014, gilt);
      g.tube([xx, yy - 0.024, 7.08], [xx, yy - 0.029, 7.042], 0.019, 0.026, gilt, 9);
    }
  const base = F + 0.86,
    head = F + 2.41;
  blue.box(x, (base + head) / 2, back, w, head - base, 0.078, [0.14, 0.28, 0.272]);
  for (const d of [-1, 1]) {
    const xx = x + d * 0.9;
    for (const h of [base + 0.48, base + 1.02]) rail.box(xx, h, z, 0.9, 0.048, 0.49, paint);
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 3; k++) {
        const ix = xx + (k - 1) * 0.259,
          yy = row === 0 ? base : base + (row === 1 ? 0.504 : 1.044);
        vessel(
          p,
          ix,
          yy,
          7.34,
          (row === 0 ? 1.12 : 0.94) + 0.03 * ((k + row) % 3),
          row === 1 ? 1 : 2,
          Math.PI + (k - 1) * 0.12,
          row * 2 + k + (d > 0 ? 3 : 0),
        );
      }
  }
  for (const dx of [-w / 2, -0.451, 0.451, w / 2]) {
    wood.box(x + dx, (base + head) / 2, z + 0.036, 0.077, head - base, 0.52, [1.31, 1.2, 1.03]);
    rail.pot(
      x + dx,
      base,
      7.139,
      [
        [0, 0.061],
        [0.057, 0.061],
        [0.09, 0.041],
        [0.15, 0.049],
        [0.2, 0.033],
        [head - base - 0.18, 0.032],
        [head - base - 0.12, 0.05],
        [head - base - 0.047, 0.061],
        [head - base, 0.061],
      ],
      0xb4ab83,
      10,
    );
  }
  // Shell-gold wash inside the arched niche; radial ribs start on its curved lintel.
  const far = frame(x, 7.644);
  plate(p('room:wood'), far, 0, base + 0.68, 0.793, 1.34, -0.015, 0x85865d);
  for (let i = 0; i < 16; i++) {
    const pt = (j: number): V => [
      x + 0.417 * Math.cos((j * Math.PI) / 16),
      base + 1.026 + 0.39 * Math.sin((j * Math.PI) / 16),
      7.59,
    ];
    rail.tube(pt(i), pt(i + 1), 0.021, 0.021, 0xc3ac74, 7);
    if (i % 2 === 0) g.tube([x, base + 1.005, 7.612], pt(i), 0.007, 0.009, gilt, 6);
  }
  wood.pot(
    x,
    base,
    7.35,
    [
      [0, 0.194],
      [0.023, 0.199],
      [0.042, 0.175],
      [0.071, 0.173],
    ],
    0x92734e,
    22,
  );
  vessel(p, x, base + 0.071, 7.35, 1.62, 1, Math.PI, 0);
  p('cover:plain').pot(
    x,
    base + 0.067,
    7.35,
    [
      [0, 0.178],
      [0.018, 0.18],
      [0.39, 0.174],
      [0.5, 0.153],
      [0.565, 0.102],
      [0.605, 0.046],
      [0.615, 0.021],
      [0.65, 0.021],
      [0.667, 0.037],
      [0.688, 0.021],
      [0.699, 0],
    ],
    0xffffff,
    26,
  );
  rail.box(x, head + 0.049, z, w + 0.13, 0.095, 0.63, honey);
  blue.box(x, head + 0.234, z, w + 0.094, 0.285, 0.567, [0.15, 0.28, 0.26]);
  plate(p('room:cornice'), frame(x, z - 0.297), 0, head + 0.234, w + 0.01, 0.252, 0, 0xfff2d7);
  rail.box(x, head + 0.403, z, w + 0.18, 0.068, 0.65, honey);
  g.box(x, head + 0.375, z - 0.299, w + 0.13, 0.023, 0.038, gilt);
}

export function dispensary(p: Paint) {
  const w = p('room:oak'),
    m = p('metal:brass'),
    trim = p('room:wood'),
    R = random(8842),
    { front, back, left, right } = counter,
    cz = (front + back) / 2,
    cx = (left + right) / 2,
    W = right - left,
    top = F + 0.977;
  w.box(cx, F + 0.47, cz, W - 0.08, 0.94, back - front - 0.074, [1.22, 1.08, 0.94], 1.6);
  for (const [y, h, d, extra] of [
    [F + 0.064, 0.115, 0.016, 0.016],
    [F + 0.139, 0.038, 0.034, 0.041],
    [top - 0.081, 0.061, 0.041, 0.058],
    [top - 0.031, 0.062, 0.068, 0.079],
  ])
    trim.box(cx, y, cz, W + extra, h, back - front + d, honey, 1.6);
  // Deep framed panels, edge mouldings, cupped hardware; no repeated posters on panels.
  for (let i = 0; i < 3; i++) {
    const bay = W / 3,
      x = left + (i + 0.5) * bay;
    w.box(x, F + 0.501, front + 0.008, bay - 0.18, 0.578, 0.058, [1.22, 1, 0.76]);
    const prof = [
      [0.0, 0.017],
      [0.036, 0.047],
      [0.052, 0.052],
      [0.071, 0.025],
    ];
    const at = (j: number, g: number, d: number): V => [
      x + [-1, 1, 1, -1][j] * (bay / 2 - 0.086 - g),
      F + 0.505 + [-1, -1, 1, 1][j] * (0.292 - g),
      front - d,
    ];
    for (let j = 0; j < 4; j++)
      for (let k = 1; k < prof.length; k++)
        trim.quad(
          at(j, ...(prof[k - 1] as [number, number])),
          at((j + 1) % 4, ...(prof[k - 1] as [number, number])),
          at((j + 1) % 4, ...(prof[k] as [number, number])),
          at(j, ...(prof[k] as [number, number])),
          honey,
          1,
          0.24,
        );
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 2; k++) {
        const xx = x + (j - 0.5) * bay * 0.49,
          yy = F + 0.341 + k * 0.318;
        w.box(xx, yy, back - 0.015, bay * 0.47, 0.28, 0.067, 0xcaa781);
        m.tube([xx - 0.058, yy, back + 0.026], [xx, yy - 0.018, back + 0.061], 0.013, 0.013, gilt, 7);
        m.tube([xx, yy - 0.018, back + 0.061], [xx + 0.058, yy, back + 0.026], 0.013, 0.013, gilt, 7);
      }
  }
  balance(p, -0.74, top, cz - 0.051);
  vessel(p, 1.85, top, cz + 0.046, 1.28, 0, Math.PI, 4);
  vessel(p, 2.15, top, cz + 0.17, 1, 1, Math.PI, 2);
  // Display dresser. Front rows of faience canisters; carry blue rail through the cornice.
  w.box(3.17, 1.32, 2.69, 0.47, 0.84, 3.73, honey);
  w.box(3.199, 2.565, 2.69, 0.064, 1.7, 3.71, 0xad9077);
  for (const [y, h, d] of [
    [1.755, 0.09, 0.52],
    [2.26, 0.064, 0.52],
    [2.81, 0.064, 0.52],
    [3.364, 0.098, 0.56],
    [3.446, 0.066, 0.59],
  ])
    w.box(3.15, y, 2.69, d, h, 3.77, honey);
  for (const z of [0.848, 2.66, 4.53]) {
    w.box(3.145, 2.56, z, 0.49, 1.7, 0.069, honey);
    m.box(2.898, 2.56, z, 0.019, 1.65, 0.018, gilt);
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 11; i++) {
      if (i === 5 || (i === 9 && j === 2)) continue;
      const z = 1.06 + i * 0.322,
        y = [1.8, 2.292, 2.842][j];
      vessel(
        p,
        3.066,
        y,
        z,
        (j === 0 ? 1.22 : 1.07) + 0.09 * R(),
        j === 0 ? 2 : (i + j) % 3,
        -Math.PI * 0.5 + 0.14 * (R() - 0.5),
        i + j * 3,
      );
    }
  prescriptionCabinet(p);
  // Workroom bench assets are CastleMage meshes. Their still is a copper cucurbit,
  // removable head and descending beak over a receiver. No press or printing line.
  still(p, -3.67, F + 0.874, 11.52);
  vessel(p, -3.68, F + 0.867, 10.69, 1.08, 2, 1.58, 5);
  for (let i = 0; i < 3; i++) {
    const x = -3.62 + i * 0.46,
      z = 14.39;
    w.box(x, F + 0.83, z, 0.45, 1.65, 0.44, honey);
    w.box(x, F + 1.69, z, 0.47, 0.069, 0.52, honey);
    vessel(p, x, F + 1.727, z, 1.18, i, Math.PI, i + 1);
  }
  // Dried herb bundles on a wall peg fitted to the rear plaster.
  for (let i = 0; i < 4; i++) {
    const x = -3.67 + i * 0.58,
      z = 14.66,
      y = 3.43 + Math.sin(i * 12) * 0.09;
    w.beam([x, y + 0.1, z + 0.13], [x, y, z - 0.035], 0.046, 0.044, honey);
    const b = p('roomherb:lavender');
    b.quad(
      [x - 0.14, y, z - 0.038],
      [x + 0.14, y, z - 0.038],
      [x + 0.14, y - 0.64, z - 0.063],
      [x - 0.14, y - 0.64, z - 0.063],
      0xe0cdac,
    );
  }
  // One pinned botanical, once: the other surface art is an independent recipe, not a reused picture.
  plate(p('room:folio'), frame(-2.32, 7.766), 0, 2.59, 0.38, 0.55, -0.008, 0xffe9bd);
}
