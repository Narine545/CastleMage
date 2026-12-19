import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { roomVertexAO } from './archMath.js';

/**
 * Indexed triangle accumulator with guaranteed Babylon.js left-handed CCW front-face winding,
 * exact unit normals, UVs, and baked RGB vertex AO colors.
 *
 * Verified against Babylon.js 9.40.0 VertexData.ComputeNormals:
 * For triangle (a, b, c), outward front-face normal is (c - a) x (b - a).
 */
export class GeoBuilder {
  constructor(name, defaultAoFn = roomVertexAO) {
    this.name = name;
    this.defaultAoFn = defaultAoFn;
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.indices = [];
    this.tint = [1, 1, 1];
    this.aoScale = 1.0;
  }

  get vertexCount() {
    return this.positions.length / 3;
  }

  get triangleCount() {
    return this.indices.length / 3;
  }

  setTint(r, g, b, aoScale = 1.0) {
    this.tint = [r, g, b];
    this.aoScale = aoScale;
    return this;
  }

  resetTint() {
    this.tint = [1, 1, 1];
    this.aoScale = 1.0;
    return this;
  }

  addVertex(x, y, z, nx, ny, nz, u, v, col = null, aoFn = this.defaultAoFn) {
    const idx = this.positions.length / 3;
    const nlen = Math.hypot(nx, ny, nz) || 1;
    const nnx = nx / nlen;
    const nny = ny / nlen;
    const nnz = nz / nlen;
    this.positions.push(x, y, z);
    this.normals.push(nnx, nny, nnz);
    this.uvs.push(u, v);
    if (col) {
      this.colors.push(col[0] * this.tint[0], col[1] * this.tint[1], col[2] * this.tint[2], 1);
    } else if (aoFn) {
      const [ar, ag, ab] = aoFn(x, y, z, nnx, nny, nnz);
      const s = this.aoScale;
      this.colors.push(ar * s * this.tint[0], ag * s * this.tint[1], ab * s * this.tint[2], 1);
    } else {
      this.colors.push(this.tint[0], this.tint[1], this.tint[2], 1);
    }
    return idx;
  }

  /**
   * Push triangle from raw vertex indices, optionally enforcing facing direction.
   */
  pushTri(i0, i1, i2, facing = null) {
    if (facing) {
      const ax = this.positions[i0 * 3], ay = this.positions[i0 * 3 + 1], az = this.positions[i0 * 3 + 2];
      const bx = this.positions[i1 * 3], by = this.positions[i1 * 3 + 1], bz = this.positions[i1 * 3 + 2];
      const cx = this.positions[i2 * 3], cy = this.positions[i2 * 3 + 1], cz = this.positions[i2 * 3 + 2];
      // Babylon front-face normal = (c - a) x (b - a)
      const ux = cx - ax, uy = cy - ay, uz = cz - az;
      const vx = bx - ax, vy = by - ay, vz = bz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (nx * facing[0] + ny * facing[1] + nz * facing[2] < 0) {
        this.indices.push(i0, i2, i1);
        return;
      }
    }
    this.indices.push(i0, i1, i2);
  }

  /**
   * Add a flat quad (p0, p1, p2, p3 in perimeter order) facing roughly `facing`.
   * Automatically computes unit normal and world-scale or explicit UVs.
   */
  addQuad(p0, p1, p2, p3, facing, uvs = null, colMul = null) {
    const ux = p2[0] - p0[0], uy = p2[1] - p0[1], uz = p2[2] - p0[2];
    const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    let nlen = Math.hypot(nx, ny, nz);
    if (nlen < 1e-7) return;
    nx /= nlen; ny /= nlen; nz /= nlen;
    let flip = false;
    if (facing && nx * facing[0] + ny * facing[1] + nz * facing[2] < 0) {
      nx = -nx; ny = -ny; nz = -nz;
      flip = true;
    }
    const pts = [p0, p1, p2, p3];
    const base = this.vertexCount;
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      let u, v;
      if (uvs) {
        [u, v] = uvs[i];
      } else {
        // World-space triplanar-style UV (1 tile = 2.6m x 2.6m)
        if (Math.abs(ny) > 0.7) { u = p[0] / 2.6; v = p[2] / 2.6; }
        else if (Math.abs(nz) > Math.abs(nx)) { u = p[0] / 2.6; v = p[1] / 2.6; }
        else { u = p[2] / 2.6; v = p[1] / 2.6; }
      }
      const c = colMul ? this._evalMulAO(p[0], p[1], p[2], nx, ny, nz, colMul) : null;
      this.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, c);
    }
    if (flip) {
      this.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    } else {
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  /**
   * Add a flat triangle (p0, p1, p2) facing roughly `facing`.
   */
  addTri(p0, p1, p2, facing, uvs = null, colMul = null) {
    const ux = p2[0] - p0[0], uy = p2[1] - p0[1], uz = p2[2] - p0[2];
    const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nlen = Math.hypot(nx, ny, nz);
    if (nlen < 1e-7) return;
    nx /= nlen; ny /= nlen; nz /= nlen;
    let flip = false;
    if (facing && nx * facing[0] + ny * facing[1] + nz * facing[2] < 0) {
      nx = -nx; ny = -ny; nz = -nz;
      flip = true;
    }
    const pts = [p0, p1, p2];
    const base = this.vertexCount;
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      let u, v;
      if (uvs) [u, v] = uvs[i];
      else if (Math.abs(ny) > 0.7) { u = p[0] / 2.6; v = p[2] / 2.6; }
      else if (Math.abs(nz) > Math.abs(nx)) { u = p[0] / 2.6; v = p[1] / 2.6; }
      else { u = p[2] / 2.6; v = p[1] / 2.6; }
      const c = colMul ? this._evalMulAO(p[0], p[1], p[2], nx, ny, nz, colMul) : null;
      this.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, c);
    }
    if (flip) this.indices.push(base, base + 2, base + 1);
    else this.indices.push(base, base + 1, base + 2);
  }

  _evalMulAO(x, y, z, nx, ny, nz, mul) {
    const base = this.defaultAoFn ? this.defaultAoFn(x, y, z, nx, ny, nz) : [1, 1, 1];
    return [base[0] * mul[0], base[1] * mul[1], base[2] * mul[2]];
  }

  /**
   * Add a beveled/chamfered block (never a sharp primitive box unless chamfer = 0)
   * oriented around Y by `rotY` (radians), centered at (cx, cy, cz).
   */
  addBox(cx, cy, cz, w, h, d, rotY = 0, uvScale = 2.6, chamfer = 0, mask = 0b111111) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    const xf = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const nf = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
    const c = Math.min(chamfer, hw * 0.35, hh * 0.35, hd * 0.35);

    if (c <= 1e-4) {
      const p = (sx, sy, sz) => xf(sx * hw, sy * hh, sz * hd);
      const su = (a, b) => [[0, 0], [a / uvScale, 0], [a / uvScale, b / uvScale], [0, b / uvScale]];
      if (mask & 1) this.addQuad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), nf(0, 0, 1), su(w, h));
      if (mask & 2) this.addQuad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), nf(0, 0, -1), su(w, h));
      if (mask & 4) this.addQuad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), nf(1, 0, 0), su(d, h));
      if (mask & 8) this.addQuad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), nf(-1, 0, 0), su(d, h));
      if (mask & 16) this.addQuad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), nf(0, 1, 0), su(w, d));
      if (mask & 32) this.addQuad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), nf(0, -1, 0), su(w, d));
      return;
    }

    // 3-slice beveled prism (chamfered top & bottom edges, crisp stone silhouette)
    const iw = hw - c, id = hd - c;
    const rings = [
      { y: -hh, rw: iw, rd: id },
      { y: -hh + c, rw: hw, rd: hd },
      { y: hh - c, rw: hw, rd: hd },
      { y: hh, rw: iw, rd: id },
    ];
    const ringPts = rings.map(({ y, rw, rd }) => [
      xf(-rw, y, -rd), xf(rw, y, -rd), xf(rw, y, rd), xf(-rw, y, rd),
    ]);
    const normals = [nf(0, 0, -1), nf(1, 0, 0), nf(0, 0, 1), nf(-1, 0, 0)];
    const sideMasks = [2, 4, 1, 8];
    for (let r = 0; r < 3; r++) {
      const a = ringPts[r], b = ringPts[r + 1];
      const rh = (rings[r + 1].y - rings[r].y) / uvScale;
      for (let i = 0; i < 4; i++) {
        if (!(mask & sideMasks[i])) continue;
        const j = (i + 1) % 4;
        const sw = ((i % 2 === 0) ? w : d) / uvScale;
        const f = [normals[i][0], r === 0 ? -0.6 : r === 2 ? 0.6 : 0, normals[i][2]];
        this.addQuad(a[i], a[j], b[j], b[i], f, [[0, 0], [sw, 0], [sw, rh], [0, rh]]);
      }
    }
    const top = ringPts[3], bot = ringPts[0];
    if (mask & 16) this.addQuad(top[0], top[3], top[2], top[1], nf(0, 1, 0), [[0, 0], [d / uvScale, 0], [d / uvScale, w / uvScale], [0, w / uvScale]]);
    if (mask & 32) this.addQuad(bot[0], bot[1], bot[2], bot[3], nf(0, -1, 0), [[0, 0], [w / uvScale, 0], [w / uvScale, d / uvScale], [0, d / uvScale]]);
  }

  /**
   * Sculpted surface of revolution (columns, bases, capitals, chalices, flasks, candles, urns, statues).
   * `profile` is an array of [radius, y] pairs ordered bottom-to-top.
   */
  addLathe(cx, cy, cz, profile, segs = 12, { rotY = 0, uvScaleU = 1.0, uvScaleV = 2.0, capTop = true, capBottom = true, scaleX = 1, scaleZ = 1, smooth = true, creaseDeg = 52 } = {}) {
    if (profile.length < 2) return;
    const rings = [];
    const ringV = [];
    let arc = 0;
    for (let i = 0; i < profile.length; i++) {
      const [r, y] = profile[i];
      if (i > 0) arc += Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]);
      ringV.push(arc / uvScaleV);
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const a = rotY + (s / segs) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r * scaleX, cy + y, cz + Math.sin(a) * r * scaleZ]);
      }
      rings.push(pts);
    }

    if (!smooth) {
      for (let i = 0; i < profile.length - 1; i++) {
        const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
        const dr = r1 - r0, dy = y1 - y0;
        for (let s = 0; s < segs; s++) {
          const a = rotY + ((s + 0.5) / segs) * Math.PI * 2;
          const out = [Math.cos(a) * dy, -dr, Math.sin(a) * dy];
          const u0 = (s / segs) * uvScaleU, u1 = ((s + 1) / segs) * uvScaleU;
          this.addQuad(
            rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s],
            out, [[u0, ringV[i]], [u1, ringV[i]], [u1, ringV[i + 1]], [u0, ringV[i + 1]]]
          );
        }
      }
    } else {
      // Smooth radially around every segment, while splitting vertically across sharp creases > creaseDeg
      // so turned bowls, columns & rims look silky smooth without mushy lighting across ledges!
      const cosThresh = Math.cos((creaseDeg * Math.PI) / 180);
      const segN = [];
      for (let i = 0; i < profile.length - 1; i++) {
        const dr = profile[i + 1][0] - profile[i][0];
        const dy = profile[i + 1][1] - profile[i][1];
        const l = Math.hypot(dr, dy) || 1;
        segN.push([dy / l, -dr / l]); // (nr, ny) outward profile normal
      }
      const stride = segs + 1;
      for (let i = 0; i < profile.length - 1; i++) {
        let [nr0, ny0] = segN[i];
        let [nr1, ny1] = segN[i];
        if (i > 0 && segN[i - 1][0] * segN[i][0] + segN[i - 1][1] * segN[i][1] >= cosThresh) {
          nr0 += segN[i - 1][0]; ny0 += segN[i - 1][1];
        }
        if (i < profile.length - 2 && segN[i + 1][0] * segN[i][0] + segN[i + 1][1] * segN[i][1] >= cosThresh) {
          nr1 += segN[i + 1][0]; ny1 += segN[i + 1][1];
        }
        const base = this.vertexCount;
        for (const [ri, nr, ny] of [[i, nr0, ny0], [i + 1, nr1, ny1]]) {
          for (let s = 0; s <= segs; s++) {
            const a = rotY + (s / segs) * Math.PI * 2;
            const p = rings[ri][s];
            this.addVertex(p[0], p[1], p[2], Math.cos(a) * nr / scaleX, ny, Math.sin(a) * nr / scaleZ, (s / segs) * uvScaleU, ringV[ri]);
          }
        }
        const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
        const r0Tiny = r0 < 1e-4, r1Tiny = r1 < 1e-4;
        for (let s = 0; s < segs; s++) {
          const i0 = base + s;
          const i1 = i0 + 1;
          const i2 = i0 + stride + 1;
          const i3 = i0 + stride;
          const a = rotY + ((s + 0.5) / segs) * Math.PI * 2;
          const out = [Math.cos(a) * (y1 - y0), -(r1 - r0), Math.sin(a) * (y1 - y0)];
          if (!r0Tiny) this.pushTri(i0, i1, i2, out);
          if (!r1Tiny) this.pushTri(i0, i2, i3, out);
        }
      }
    }

    if (capBottom && profile[0][0] > 1e-4) {
      const y = cy + profile[0][1];
      const center = [cx, y, cz];
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        this.addTri(center, rings[0][s], rings[0][s + 1], [0, -1, 0],
          [[0.5, 0.5], [0.5 + 0.48 * Math.cos(a0), 0.5 + 0.48 * Math.sin(a0)], [0.5 + 0.48 * Math.cos(a1), 0.5 + 0.48 * Math.sin(a1)]]);
      }
    }
    if (capTop && profile[profile.length - 1][0] > 1e-4) {
      const y = cy + profile[profile.length - 1][1];
      const last = rings[profile.length - 1];
      const center = [cx, y, cz];
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        this.addTri(center, last[s + 1], last[s], [0, 1, 0],
          [[0.5, 0.5], [0.5 + 0.48 * Math.cos(a1), 0.5 + 0.48 * Math.sin(a1)], [0.5 + 0.48 * Math.cos(a0), 0.5 + 0.48 * Math.sin(a0)]]);
      }
    }
  }

  /**
   * Sweep a closed 2D cross-section profile along a 3D polyline (for Gothic vault ribs,
   * molded archivolts, carved mullions, rose tracery, chandelier arms, candelabra scrolls, chains).
   * `profile2D` is array of [right, up] offsets (defaults to sculpted polygonal Gothic pear-rib / octagon!).
   */
  addSweptTube(path, radius = 0.1, { sides = 6, profile2D = null, closed = false, uvScaleV = 2.0, uvScaleU = 1.0, refUp = null, capEnds = !closed, radiusEnd = null, radiusFn = null, smooth = false } = {}) {
    if (path.length < 2) return;
    const prof = profile2D || Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return [Math.cos(a) * radius, Math.sin(a) * radius];
    });
    const m = prof.length;
    const n = path.length;

    // Parallel transport frame along path to avoid twist flips!
    const tangents = [];
    for (let i = 0; i < n; i++) {
      const p0 = closed ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)];
      const p1 = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)];
      const tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tangents.push([tx / tl, ty / tl, tz / tl]);
    }

    const t0 = tangents[0];
    let up = refUp ? [...refUp] : (Math.abs(t0[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0]);
    if (Math.abs(up[0] * t0[0] + up[1] * t0[1] + up[2] * t0[2]) > 0.96) {
      up = Math.abs(t0[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1];
    }
    // right = up x t
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    let right = norm(cross(up, t0));
    up = norm(cross(t0, right));

    const rings = [];
    const ringNormals = [];
    const vCoords = [];
    let dist = 0;

    for (let i = 0; i < n; i++) {
      if (i > 0) dist += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
      vCoords.push(dist / uvScaleV);
      const t = tangents[i];
      // Re-orthogonalize (parallel transport)
      const dotRU = right[0] * t[0] + right[1] * t[1] + right[2] * t[2];
      right = [right[0] - t[0] * dotRU, right[1] - t[1] * dotRU, right[2] - t[2] * dotRU];
      if (Math.hypot(...right) < 1e-4) {
        const fb = Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
        right = cross(fb, t);
      }
      right = norm(right);
      up = norm(cross(t, right));

      const p = path[i];
      const frac = n > 1 ? i / (n - 1) : 0;
      let sc = 1.0;
      if (radiusFn) sc = Math.max(0.04, radiusFn(frac) / (radius || 1));
      else if (radiusEnd !== null && radius > 1e-6) sc = Math.max(0.04, (radius + (radiusEnd - radius) * frac) / radius);
      const ring = [];
      const rn = [];
      for (let j = 0; j < m; j++) {
        const ox = prof[j][0] * sc;
        const oy = prof[j][1] * sc;
        ring.push([
          p[0] + right[0] * ox + up[0] * oy,
          p[1] + right[1] * ox + up[1] * oy,
          p[2] + right[2] * ox + up[2] * oy,
        ]);
        rn.push(norm([right[0] * ox + up[0] * oy, right[1] * ox + up[1] * oy, right[2] * ox + up[2] * oy]));
      }
      rings.push(ring);
      ringNormals.push(rn);
    }

    const segCount = closed ? n : n - 1;
    if (smooth) {
      const stride = m + 1;
      for (let i = 0; i < segCount; i++) {
        const iNext = (i + 1) % n;
        const v0 = vCoords[i];
        const v1 = (closed && i === n - 1) ? vCoords[n - 1] + Math.hypot(path[0][0] - path[n - 1][0], path[0][1] - path[n - 1][1], path[0][2] - path[n - 1][2]) / uvScaleV : vCoords[iNext];
        const base = this.vertexCount;
        for (const [ri, vv] of [[i, v0], [iNext, v1]]) {
          for (let j = 0; j <= m; j++) {
            const jj = j % m;
            const pt = rings[ri][jj], nn = ringNormals[ri][jj];
            this.addVertex(pt[0], pt[1], pt[2], nn[0], nn[1], nn[2], (j / m) * uvScaleU, vv);
          }
        }
        for (let j = 0; j < m; j++) {
          const jNext = (j + 1) % m;
          const out = [
            ringNormals[i][j][0] + ringNormals[i][jNext][0],
            ringNormals[i][j][1] + ringNormals[i][jNext][1],
            ringNormals[i][j][2] + ringNormals[i][jNext][2],
          ];
          this.pushTri(base + j, base + j + 1, base + stride + j + 1, out);
          this.pushTri(base + j, base + stride + j + 1, base + stride + j, out);
        }
      }
    } else {
      for (let i = 0; i < segCount; i++) {
        const iNext = (i + 1) % n;
        const v0 = vCoords[i];
        const v1 = (closed && i === n - 1) ? vCoords[n - 1] + Math.hypot(path[0][0] - path[n - 1][0], path[0][1] - path[n - 1][1], path[0][2] - path[n - 1][2]) / uvScaleV : vCoords[iNext];
        for (let j = 0; j < m; j++) {
          const jNext = (j + 1) % m;
          const p0 = rings[i][j], p1 = rings[i][jNext], p2 = rings[iNext][jNext], p3 = rings[iNext][j];
          const out = [
            ringNormals[i][j][0] + ringNormals[i][jNext][0],
            ringNormals[i][j][1] + ringNormals[i][jNext][1],
            ringNormals[i][j][2] + ringNormals[i][jNext][2],
          ];
          const u0 = (j / m) * uvScaleU, u1 = ((j + 1) / m) * uvScaleU;
          this.addQuad(p0, p1, p2, p3, out, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
        }
      }
    }

    // Seal open tube ends with centroid triangle fans so viewing ends up close shows zero holes
    if (capEnds && !closed) {
      const capRing = (ring, center, facing) => {
        for (let j = 0; j < m; j++) {
          const jNext = (j + 1) % m;
          const a0 = (j / m) * Math.PI * 2;
          const a1 = ((j + 1) / m) * Math.PI * 2;
          this.addTri(center, ring[j], ring[jNext], facing,
            [[0.5, 0.5], [0.5 + 0.45 * Math.cos(a0), 0.5 + 0.45 * Math.sin(a0)], [0.5 + 0.45 * Math.cos(a1), 0.5 + 0.45 * Math.sin(a1)]]);
        }
      };
      capRing(rings[0], path[0], [-tangents[0][0], -tangents[0][1], -tangents[0][2]]);
      capRing(rings[n - 1], path[n - 1], tangents[n - 1]);
    }
  }

  /**
   * Sculpted Gothic pear/filleted vault rib cross-section (authentic medieval molding!).
   */
  static gothicRibProfile(r = 0.14) {
    return [
      [0.0, -r * 1.15],
      [r * 0.52, -r * 0.85],
      [r * 0.92, -r * 0.2],
      [r * 0.72, r * 0.22],
      [r * 0.98, r * 0.65],
      [r * 0.55, r * 0.95],
      [-r * 0.55, r * 0.95],
      [-r * 0.98, r * 0.65],
      [-r * 0.72, r * 0.22],
      [-r * 0.92, -r * 0.2],
      [-r * 0.52, -r * 0.85],
    ];
  }

  /**
   * Add a rotated cylinder/prism between two 3D points.
   */
  addStrut(a, b, r0, r1 = r0, sides = 8, uvScaleV = 2.0, capA = true, capB = true) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;
    const t = [dx / len, dy / len, dz / len];
    const fb = Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const norm = (u) => { const l = Math.hypot(...u) || 1; return [u[0] / l, u[1] / l, u[2] / l]; };
    const right = norm(cross(fb, t));
    const up = norm(cross(t, right));
    const ring = (p, r) => Array.from({ length: sides + 1 }, (_, i) => {
      const ang = (i / sides) * Math.PI * 2;
      return [
        p[0] + (right[0] * Math.cos(ang) + up[0] * Math.sin(ang)) * r,
        p[1] + (right[1] * Math.cos(ang) + up[1] * Math.sin(ang)) * r,
        p[2] + (right[2] * Math.cos(ang) + up[2] * Math.sin(ang)) * r,
      ];
    });
    const rA = ring(a, r0), rB = ring(b, r1);
    for (let i = 0; i < sides; i++) {
      const ang = ((i + 0.5) / sides) * Math.PI * 2;
      const out = [right[0] * Math.cos(ang) + up[0] * Math.sin(ang), right[1] * Math.cos(ang) + up[1] * Math.sin(ang), right[2] * Math.cos(ang) + up[2] * Math.sin(ang)];
      this.addQuad(rA[i], rA[i + 1], rB[i + 1], rB[i], out, [[i / sides, 0], [(i + 1) / sides, 0], [(i + 1) / sides, len / uvScaleV], [i / sides, len / uvScaleV]]);
    }
    if (capA && r0 > 1e-4) {
      const nA = [-t[0], -t[1], -t[2]];
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
        this.addTri(a, rA[i], rA[i + 1], nA,
          [[0.5, 0.5], [0.5 + 0.45 * Math.cos(a0), 0.5 + 0.45 * Math.sin(a0)], [0.5 + 0.45 * Math.cos(a1), 0.5 + 0.45 * Math.sin(a1)]]);
      }
    }
    if (capB && r1 > 1e-4) {
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
        this.addTri(b, rB[i], rB[i + 1], t,
          [[0.5, 0.5], [0.5 + 0.45 * Math.cos(a0), 0.5 + 0.45 * Math.sin(a0)], [0.5 + 0.45 * Math.cos(a1), 0.5 + 0.45 * Math.sin(a1)]]);
      }
    }
  }

  /**
   * Build a Babylon.js Mesh from the accumulated geometry.
   */
  toMesh(scene, material = null) {
    if (this.indices.length === 0) return null;
    const mesh = new Mesh(this.name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.uvs = this.uvs;
    vd.colors = this.colors;
    vd.indices = this.indices;
    vd.applyToMesh(mesh, false);
    if (material) mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
}
