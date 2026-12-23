// Distance-field sculpting for the few things a player bends down to look at.
// Fields take plain scalars: they run a few hundred thousand times while the forest is built.
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** Math.hypot is an order of magnitude slower here. */
export const len3 = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? Math.min(a, b) : Math.min(a, b) - h * h * 0.25 / k; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ball = (x, y, z, cx, cy, cz, r) => len3(x - cx, y - cy, z - cz) - r;
export const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz, k0 = len3(px, py, pz), k1 = len3(px / rx, py / ry, pz / rz);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
/** Tapered rod from a to b. */
export const rod = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => {
  const ex = bx - ax, ey = by - ay, ez = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const t = clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  return len3(px - ex * t, py - ey * t, pz - ez * t) - ra - (rb - ra) * t;
};

const EDGES = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]];

/** Naive surface nets: one vertex per crossing cell, shaded with the field gradient. */
export function polygonise(field, lo, hi, step) {
  const [nx, ny, nz] = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / step) + 1), sy = nx, sz = nx * ny, id = (i, j, k) => k * sz + j * sy + i;
  const F = new Float32Array(sz * nz), cell = new Int32Array(sz * nz).fill(-1), P = [], quads = [];
  // Probe the middle of every 4-cube first: most of the volume is far from the surface.
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) {
    const d = field(lo[0] + (i + 1.5) * step, lo[1] + (j + 1.5) * step, lo[2] + (k + 1.5) * step), far = Math.abs(d) > step * 6;
    for (let c = k; c < Math.min(nz, k + 4); c++) for (let b = j; b < Math.min(ny, j + 4); b++) for (let a = i; a < Math.min(nx, i + 4); a++) F[id(a, b, c)] = far ? d : field(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step);
  }
  const off = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], v = new Float32Array(8), s = [0, 0, 0];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k); let inside = 0;
    for (let q = 0; q < 8; q++) { v[q] = F[o + off[q]]; if (v[q] <= 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let n = 0; s[0] = s[1] = s[2] = 0;
    for (const [a, b, axis] of EDGES) if ((v[a] > 0) !== (v[b] > 0)) {
      s[0] += a & 1; s[1] += (a >> 1) & 1; s[2] += a >> 2; s[axis] += v[a] / (v[a] - v[b]); n++;
    }
    cell[o] = P.length; P.push([lo[0] + (i + s[0] / n) * step, lo[1] + (j + s[1] / n) * step, lo[2] + (k + s[2] / n) * step]);
  }
  // Wound by the sign of the crossing, never by shading normals: sharp cuts would open holes.
  const quad = (a, b, c, d, keep) => { if (cell[a] >= 0 && cell[b] >= 0 && cell[c] >= 0 && cell[d] >= 0) quads.push(keep ? [cell[a], cell[b], cell[c], cell[d]] : [cell[a], cell[d], cell[c], cell[b]]); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), a = F[o] > 0;
    if (a !== F[o + 1] > 0) quad(o - sy - sz, o - sz, o, o - sy, a);
    if (a !== F[o + sy] > 0) quad(o - 1 - sz, o - sz, o, o - 1, !a);
    if (a !== F[o + sz] > 0) quad(o - 1 - sy, o - sy, o, o - 1, a);
  }
  // Tetrahedral gradient: four samples instead of six.
  const e = step * 0.6, G = P.map(([x, y, z]) => {
    const a = field(x + e, y - e, z - e), b = field(x - e, y - e, z + e), c = field(x - e, y + e, z - e), d = field(x + e, y + e, z + e);
    const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = len3(gx, gy, gz) || 1;
    return [gx / l, gy / l, gz / l];
  });
  return { P, G, quads };
}

/**
 * Emit a sculpted form into a batch. `place(p)` and `turn(n)` map local points and normals to the world,
 * `skin(p, ao, g)` returns { tint, uv, moss?, fox?, warm? }; `drop(p, g)` skips faces nobody can ever see.
 */
export function emitSculpt(b, { P, G, quads }, field, place, turn, skin, { near = 0.013, far = 0.04, drop = null } = {}) {
  const gone = drop ? P.map((p, i) => drop(p, G[i])) : null;
  if (gone) quads = quads.filter((q) => !q.every((i) => gone[i]));
  const used = new Set(quads.flat()), slot = new Int32Array(P.length);
  P.forEach((p, i) => {
    if (!used.has(i)) return;
    slot[i] = b.n;
    const g = G[i], w = place(p), n = turn(g), reach = (d) => clamp(field(p[0] + g[0] * d, p[1] + g[1] * d, p[2] + g[2] * d) / d, 0, 1);
    const ao = clamp(0.22 + 0.42 * reach(near) + 0.40 * reach(far), 0, 1), s = skin(p, ao, g);
    b.tint = s.tint; b.fox = s.fox ?? 0; b.warm = s.warm ?? 0;
    b.v(...w, ...n, s.uv[0], s.uv[1], ao, 0, s.moss ?? 0);
  });
  // A mirrored placement turns the winding over.
  const [X, Y, Z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(turn);
  const flip = X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) - X[1] * (Y[0] * Z[2] - Y[2] * Z[0]) + X[2] * (Y[0] * Z[1] - Y[1] * Z[0]) < 0;
  for (const [i, j, k, l] of quads) { const e = slot[i], f = slot[flip ? l : j], m = slot[k], n = slot[flip ? j : l]; b.t(e, f, m); b.t(e, m, n); }
  b.set({});
}

/** Catmull-Rom through sparse authored points. */
export function curve(pts, sub = 4) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < sub; s++) { const t = s / sub; out.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
