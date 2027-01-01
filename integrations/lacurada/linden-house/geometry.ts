/** Write directly into material batches; even the letters, hinges, book ribs and
 * leaf sprays cost no individual draw call. V is up (images load with invertY). */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
export type V = [number, number, number];
export type UV = [number, number];
export type Pig = number | V;
export const TAU = Math.PI * 2;
export const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: V): V => times(a, 1 / (Math.hypot(...a) || 1));
export const mix = (a: V, b: V, t: number): V => plus(a, times(minus(b, a), t));
export const tint = (c: Pig, k = 1): V =>
  typeof c === 'number'
    ? [((c >>> 16) / 255) * k, (((c >>> 8) & 255) / 255) * k, ((c & 255) / 255) * k]
    : times(c, k);
export function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class Ink {
  pos: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  joint: number[] = [];
  grain = false;
  wind = 0;
  vertex(p: V, n: V, uv: UV, color: Pig, wind = this.wind) {
    this.pos.push(...p);
    this.n.push(...n);
    this.uv.push(...uv);
    this.col.push(...tint(color), wind);
    return this.pos.length / 3 - 1;
  }
  quad(a: V, b: V, c: V, d: V, color: Pig = 0xffffff, u = 1, v = 1, normal?: V, uv?: UV[]) {
    const n = normal ?? norm(cross(minus(b, a), minus(d, a))),
      i = this.vertex(a, n, uv?.[0] ?? [0, 0], color);
    this.vertex(b, n, uv?.[1] ?? [u, 0], color);
    this.vertex(c, n, uv?.[2] ?? [u, v], color);
    this.vertex(d, n, uv?.[3] ?? [0, v], color);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(
    a: V,
    b: V,
    c: V,
    color: Pig,
    n?: V,
    uv: UV[] = [
      [0, 0],
      [1, 0],
      [0.5, 1],
    ],
  ) {
    const normal = n ?? norm(cross(minus(b, a), minus(c, a))),
      i = this.vertex(a, normal, uv[0], color);
    this.vertex(b, normal, uv[1], color);
    this.vertex(c, normal, uv[2], color);
    this.idx.push(i, i + 1, i + 2);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: Pig = 0xffffff, scale = 1.6) {
    this.block([x, y, z], [w / 2, 0, 0], [0, h / 2, 0], [0, 0, d / 2], color, scale);
  }
  block(o: V, r: V, h: V, f: V, c: Pig, s = 1.6) {
    const pt = (i: number, j: number, k: number) =>
      plus(plus(o, times(r, i)), plus(times(h, j), times(f, k)));
    const face = (a: V, b: V, e: V, g: V, n: V) => {
      const u = Math.hypot(...minus(b, a)) / s,
        v = Math.hypot(...minus(g, a)) / s;
      this.quad(
        a,
        b,
        e,
        g,
        c,
        u,
        v,
        norm(n),
        this.grain && u > v
          ? [
              [0, 0],
              [0, u],
              [v, u],
              [v, 0],
            ]
          : undefined,
      );
    };
    face(pt(-1, -1, -1), pt(1, -1, -1), pt(1, 1, -1), pt(-1, 1, -1), times(f, -1));
    face(pt(1, -1, 1), pt(-1, -1, 1), pt(-1, 1, 1), pt(1, 1, 1), f);
    face(pt(-1, -1, 1), pt(-1, -1, -1), pt(-1, 1, -1), pt(-1, 1, 1), times(r, -1));
    face(pt(1, -1, -1), pt(1, -1, 1), pt(1, 1, 1), pt(1, 1, -1), r);
    face(pt(-1, 1, -1), pt(1, 1, -1), pt(1, 1, 1), pt(-1, 1, 1), h);
    face(pt(1, -1, 1), pt(-1, -1, 1), pt(-1, -1, -1), pt(1, -1, -1), times(h, -1));
  }
  beam(a: V, b: V, w: number, d: number, c: Pig, s = 1) {
    const delta = minus(b, a),
      axis = norm(delta),
      r = norm(cross(axis, Math.abs(axis[1]) > 0.94 ? [0, 0, 1] : [0, 1, 0]));
    this.block(mix(a, b, 0.5), times(r, w / 2), times(delta, 0.5), times(norm(cross(r, axis)), d / 2), c, s);
  }
  /** Arbitrary-axis tapered, smoothly lit shaft, with closed end grain. */
  tube(a: V, b: V, r: number, s: number, c: Pig, n = 8, rep = 1, vt = 1, spin = 0) {
    const axis = norm(minus(b, a)),
      u = norm(cross(axis, Math.abs(axis[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0])),
      v = cross(axis, u),
      first = this.pos.length / 3;
    const ns: V[] = [],
      p: V[] = [],
      q: V[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU + spin,
        j = plus(times(u, Math.cos(t)), times(v, Math.sin(t)));
      ns.push(j);
      p.push(plus(a, times(j, r)));
      q.push(plus(b, times(j, s)));
      this.vertex(p[i], j, [(i / n) * rep, 0], c);
      this.vertex(q[i], j, [(i / n) * rep, vt], c);
      if (i) {
        const k = first + i * 2;
        this.idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
      }
    }
    for (let i = 0; i < n; i++) {
      if (s > 0.001) this.tri(b, q[i], q[i + 1], c, axis);
      if (r > 0.001) this.tri(a, p[i + 1], p[i], c, times(axis, -1));
    }
  }
  pot(x: number, y: number, z: number, profile: number[][], c: Pig, sides = 12) {
    // one turned object, including shoulders, neck and lip
    const base = this.pos.length / 3;
    for (let j = 0; j < profile.length; j++) {
      const [h, r] = profile[j],
        lo = profile[Math.max(0, j - 1)],
        hi = profile[Math.min(profile.length - 1, j + 1)],
        ny = lo[1] - hi[1],
        nr = hi[0] - lo[0];
      for (let i = 0; i <= sides; i++) {
        const a = (i * TAU) / sides,
          co = Math.cos(a),
          si = Math.sin(a),
          k = base + j * (sides + 1) + i;
        this.vertex([x + r * co, y + h, z + r * si], norm([co * nr, ny, si * nr]), [i / sides, h], c);
        if (i && j) this.idx.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
      }
    }
    for (const j of [0, profile.length - 1]) {
      const [h, r] = profile[j];
      if (r < 0.001) continue;
      const n: V = [0, j ? 1 : -1, 0],
        k = this.vertex([x, y + h, z], n, [0.5, 0.5], c);
      for (let i = 0; i < sides; i++)
        this.idx.push(k, base + j * (sides + 1) + i, base + j * (sides + 1) + i + 1);
    }
  }
  flush(name: string, scene: Scene, mat: Material, parent?: TransformNode) {
    const m = new Mesh(name, scene),
      v = new VertexData();
    v.positions = this.pos;
    v.normals = this.n;
    v.uvs = this.uv;
    v.colors = this.col;
    v.indices = this.idx;
    v.applyToMesh(m);
    if (this.joint.length) {
      m.setVerticesData('joint', new Float32Array(this.joint), false, 4);
      this.joint = [];
    }
    m.material = mat;
    m.isPickable = false;
    if (parent) m.parent = parent;
    this.pos = this.n = this.uv = this.col = this.idx = [];
    return m;
  }
}
export type Paint = (surface: string) => Ink;
export function layers() {
  const map = new Map<string, Ink>();
  return {
    map,
    ink: (key: string) => {
      let v = map.get(key);
      if (!v) {
        map.set(key, (v = new Ink()));
        v.grain = key.endsWith(':wood') || key.endsWith(':oak');
      }
      return v;
    },
  };
}
