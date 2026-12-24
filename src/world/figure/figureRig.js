// Skinned figures without a renderer: reads the GLB written by tools/figures, plays and blends its clips,
// turns head and eyes, and packs the bones into rows of vec4 for the vertex shader.
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Read raw or meshopt-packed GLB: decode each compressed view once, then share its buffer across streams. */
export function parseFigure(buffer, decoder) {
  const head = new DataView(buffer); if (head.getUint32(0, true) !== 0x46546c67) throw new Error('figure: not a GLB');
  const jl = head.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jl))), bin = 28 + jl;
  const unpacked = new Map();
  const read = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], w = WIDTH[a.type], stride = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : w;
    let store = buffer, start = bin + (v.byteOffset ?? 0);
    const ext = v.extensions?.EXT_meshopt_compression;
    if (ext) {
      if (!unpacked.has(v)) {
        const bytes = new Uint8Array(v.byteLength), source = new Uint8Array(buffer, bin + ext.byteOffset, ext.byteLength);
        decoder.decodeGltfBuffer(bytes, ext.count, ext.byteStride, source, ext.mode, ext.filter);
        unpacked.set(v, bytes.buffer);
      }
      store = unpacked.get(v); start = 0;
    }
    return { data: new T(store, start + (a.byteOffset ?? 0), a.count * stride), size: w, stride, count: a.count, type: a.componentType, normalized: !!a.normalized, min: a.min, max: a.max };
  };
  const joints = g.skins[0].joints, bones = joints.map((n) => ({ name: g.nodes[n].name, parent: -1, offset: g.nodes[n].translation ?? [0, 0, 0] })), index = new Map(bones.map((b, i) => [b.name, i]));
  joints.forEach((n, i) => { for (const c of g.nodes[n].children ?? []) { const k = joints.indexOf(c); if (k >= 0) bones[k].parent = i; } });
  // Rest positions come back out of the inverse bind matrices.
  const ib = read(g.skins[0].inverseBindMatrices).data; bones.forEach((b, i) => { b.rest = [-ib[i * 16 + 12], -ib[i * 16 + 13], -ib[i * 16 + 14]]; });
  const meshes = new Map(g.meshes.map((m) => {
    const p = m.primitives[0], streams = {}; for (const [k, i] of Object.entries(p.attributes)) streams[k] = read(i);
    return [m.name, { streams, indices: read(p.indices).data, morphs: (m.extras?.morphs ?? []).map((q) => ({ name: q.name, scale: q.scale, position: read(q.position).data, normal: read(q.normal).data })) }];
  }));
  const clips = new Map((g.animations ?? []).map((a) => {
    let length = 0; const tracks = a.channels.map((c) => { const s = a.samplers[c.sampler], t = read(s.input).data, v = read(s.output); length = Math.max(length, t[t.length - 1]); return { bone: c.target.node, turn: c.target.path === 'rotation', t, v: v.data, k: v.normalized ? 1 / 32767 : 1 }; });
    return [a.name, { name: a.name, length, tracks }];
  }));
  return { bones, index, meshes, clips };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const eased = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));

/** One figure's pose: `fade` starts a clip, `advance` moves time, `solve` fills `palette` with world matrices. */
export class FigurePose {
  constructor(figure) {
    this.figure = figure; const n = figure.bones.length; this.count = n;
    this.q = new Float32Array(n * 4); this.p = new Float32Array(n * 3); this.gq = new Float32Array(n * 4); this.gp = new Float32Array(n * 3);
    this.palette = new Float32Array(n * 12); this.layers = []; this.extra = new Map(); this.root = { x: 0, y: 0, z: 0, yaw: 0, scale: 1 };
  }
  /** Play a clip, fading over `time` seconds. `at` is the start time, `speed` may be negative, `loop` wraps round. */
  fade(name, { time = 0.35, at = 0, speed = 1, loop = true } = {}) {
    const clip = this.figure.clips.get(name); if (!clip) throw new Error(`figure: no clip ${name}`);
    this.layers.push({ clip, t: at, speed, loop, w: time > 0 && this.layers.length ? 0 : 1, rate: time > 0 ? 1 / time : 1e6 }); return this;
  }
  get playing() { return this.layers.at(-1); }
  get done() { const l = this.playing; return !l || (!l.loop && (l.speed >= 0 ? l.t >= l.clip.length : l.t <= 0)); }
  advance(dt) {
    for (const l of this.layers) { l.t += dt * l.speed; l.t = l.loop ? ((l.t % l.clip.length) + l.clip.length) % l.clip.length : clamp(l.t, 0, l.clip.length); l.w = Math.min(1, l.w + dt * l.rate); }
    // Whatever lies under a layer that has come all the way in is never seen again.
    for (let i = this.layers.length - 1; i > 0; i--) if (this.layers[i].w >= 1) { this.layers.splice(0, i); break; }
  }
  /** Extra turn in the figure's own axes for one bone (head and eyes): pitch, yaw, roll. */
  aim(bone, pitch, yaw, roll = 0) { const i = this.figure.index.get(bone); let e = this.extra.get(i); if (!e) this.extra.set(i, e = [0, 0, 0]); e[0] = pitch; e[1] = yaw; e[2] = roll; }
  sample(layer, w, first) {
    const { q, p } = this;
    for (const k of layer.clip.tracks) {
      const n = k.t.length, i4 = k.bone * 4, i3 = k.bone * 3; let a = 0, f = 0;
      if (n > 1) { const step = k.t[1] - k.t[0], x = layer.t / step; a = Math.min(n - 2, Math.floor(x)); f = clamp(x - a, 0, 1); }
      const v = k.v, b = Math.min(n - 1, a + 1), s = 1 - f;
      if (k.turn) {
        const A = a * 4, B = b * 4; let x = (v[A] * s + v[B] * f) * k.k, y = (v[A + 1] * s + v[B + 1] * f) * k.k, z = (v[A + 2] * s + v[B + 2] * f) * k.k, c = (v[A + 3] * s + v[B + 3] * f) * k.k;
        if (!first) { const u = x * q[i4] + y * q[i4 + 1] + z * q[i4 + 2] + c * q[i4 + 3] < 0 ? -w : w, r = 1 - w; x = q[i4] * r + x * u; y = q[i4 + 1] * r + y * u; z = q[i4 + 2] * r + z * u; c = q[i4 + 3] * r + c * u; }
        const l = 1 / Math.hypot(x, y, z, c); q[i4] = x * l; q[i4 + 1] = y * l; q[i4 + 2] = z * l; q[i4 + 3] = c * l;
      } else for (let c = 0; c < 3; c++) { const x = v[a * 3 + c] * s + v[b * 3 + c] * f; p[i3 + c] = first ? x : p[i3 + c] * (1 - w) + x * w; }
    }
  }
  solve() {
    const { q, p, gq, gp, palette: M, count: n } = this, B = this.figure.bones, r = this.root;
    for (let i = 0; i < n; i++) { q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = 0; q[i * 4 + 3] = 1; const o = B[i].offset; p[i * 3] = o[0]; p[i * 3 + 1] = o[1]; p[i * 3 + 2] = o[2]; }
    this.layers.forEach((l, i) => this.sample(l, l.w * l.w * (3 - 2 * l.w), i === 0));
    for (let i = 0; i < n; i++) {
      const o = B[i].parent, a = i * 4, b = i * 3; let px, py, pz, pw, tx, ty, tz;
      if (o < 0) { px = py = pz = tx = ty = tz = 0; pw = 1; } else { px = gq[o * 4]; py = gq[o * 4 + 1]; pz = gq[o * 4 + 2]; pw = gq[o * 4 + 3]; tx = gp[o * 3]; ty = gp[o * 3 + 1]; tz = gp[o * 3 + 2]; }
      const x = p[b], y = p[b + 1], z = p[b + 2], cx = 2 * (py * z - pz * y), cyy = 2 * (pz * x - px * z), cz = 2 * (px * y - py * x);
      gp[b] = tx + x + pw * cx + py * cz - pz * cyy; gp[b + 1] = ty + y + pw * cyy + pz * cx - px * cz; gp[b + 2] = tz + z + pw * cz + px * cyy - py * cx;
      let qx = q[a], qy = q[a + 1], qz = q[a + 2], qw = q[a + 3]; const e = this.extra.get(i);
      if (e && (e[0] || e[1] || e[2])) {                                    // yaw · pitch · roll in front of the authored turn
        const y2 = e[1] / 2, x2 = e[0] / 2, z2 = e[2] / 2, sa = Math.sin(y2), ca = Math.cos(y2), sb = Math.sin(x2), cb = Math.cos(x2), sc = Math.sin(z2), cc = Math.cos(z2);
        const ex = ca * sb * cc + sa * cb * sc, ey = sa * cb * cc - ca * sb * sc, ez = ca * cb * sc - sa * sb * cc, ew = ca * cb * cc + sa * sb * sc, X = qx, Y = qy, Z = qz, W = qw;
        qx = ew * X + ex * W + ey * Z - ez * Y; qy = ew * Y - ex * Z + ey * W + ez * X; qz = ew * Z + ex * Y - ey * X + ez * W; qw = ew * W - ex * X - ey * Y - ez * Z;
      }
      const X = pw * qx + px * qw + py * qz - pz * qy, Y = pw * qy - px * qz + py * qw + pz * qx, Z = pw * qz + px * qy - py * qx + pz * qw, W = pw * qw - px * qx - py * qy - pz * qz;
      gq[a] = X; gq[a + 1] = Y; gq[a + 2] = Z; gq[a + 3] = W;
      const m = i * 12, R = B[i].rest, m0 = 1 - 2 * (Y * Y + Z * Z), m1 = 2 * (X * Y - Z * W), m2 = 2 * (X * Z + Y * W), m4 = 2 * (X * Y + Z * W), m5 = 1 - 2 * (X * X + Z * Z), m6 = 2 * (Y * Z - X * W), m8 = 2 * (X * Z - Y * W), m9 = 2 * (Y * Z + X * W), m10 = 1 - 2 * (X * X + Y * Y);
      M[m] = m0; M[m + 1] = m1; M[m + 2] = m2; M[m + 3] = gp[b] - (m0 * R[0] + m1 * R[1] + m2 * R[2]);
      M[m + 4] = m4; M[m + 5] = m5; M[m + 6] = m6; M[m + 7] = gp[b + 1] - (m4 * R[0] + m5 * R[1] + m6 * R[2]);
      M[m + 8] = m8; M[m + 9] = m9; M[m + 10] = m10; M[m + 11] = gp[b + 2] - (m8 * R[0] + m9 * R[1] + m10 * R[2]);
    }
    // Out into the world. The file is right-handed and the engine left-handed, so x changes sign on the way.
    const c = Math.cos(r.yaw) * r.scale, s = Math.sin(r.yaw) * r.scale;
    for (let m = 0; m < n * 12; m += 12) for (let k = 0; k < 4; k++) { const x = -M[m + k], z = M[m + 8 + k], o = k === 3; M[m + k] = x * c + z * s + (o ? r.x : 0); M[m + 4 + k] = M[m + 4 + k] * r.scale + (o ? r.y : 0); M[m + 8 + k] = z * c - x * s + (o ? r.z : 0); }
    return M;
  }
  /** World position of a point given in rest space and carried by `bone`. */
  point(bone, x, y, z, out = {}) { const m = this.figure.index.get(bone) * 12, M = this.palette; out.x = M[m] * x + M[m + 1] * y + M[m + 2] * z + M[m + 3]; out.y = M[m + 4] * x + M[m + 5] * y + M[m + 6] * z + M[m + 7]; out.z = M[m + 8] * x + M[m + 9] * y + M[m + 10] * z + M[m + 11]; return out; }
}

/** Blend expression morphs on the CPU: a head has under five thousand vertices and rarely more than two at work. */
export class FaceMorphs {
  constructor(mesh) {
    const { POSITION: P, NORMAL: N } = mesh.streams; this.base = P.data; this.n = N.data; this.stride = N.stride; this.count = P.count; this.morphs = mesh.morphs; this.weights = new Float32Array(mesh.morphs.length); this.drawn = new Float32Array(mesh.morphs.length).fill(-1);
    this.out = new Float32Array(this.count * 6); this.names = new Map(mesh.morphs.map((m, i) => [m.name, i]));
  }
  set(name, w) { const i = this.names.get(name); if (i !== undefined) this.weights[i] = clamp(w, 0, 1); }
  /** Interleaved position + normal; returns false when nothing moved. */
  apply() {
    let moved = false; for (let i = 0; i < this.weights.length; i++) if (Math.abs(this.weights[i] - this.drawn[i]) > 0.003) moved = true; if (!moved) return false;
    const { out, base, n, stride, count } = this; for (let i = 0; i < count; i++) { const o = i * 6, b = i * 3, k = i * stride; out[o] = base[b]; out[o + 1] = base[b + 1]; out[o + 2] = base[b + 2]; out[o + 3] = n[k] / 127; out[o + 4] = n[k + 1] / 127; out[o + 5] = n[k + 2] / 127; }
    this.morphs.forEach((m, j) => {
      const w = this.drawn[j] = this.weights[j]; if (w < 0.003) return; const a = w * m.scale / 127, b = w / 127, P = m.position, N = m.normal;
      for (let i = 0; i < count; i++) { const o = i * 6, k = i * 4; out[o] += P[k] * a; out[o + 1] += P[k + 1] * a; out[o + 2] += P[k + 2] * a; out[o + 3] += N[k] * b; out[o + 4] += N[k + 1] * b; out[o + 5] += N[k + 2] * b; }
    }); return true;
  }
}
