// Clouds of «Алый Предел», grown rather than painted.
//
// A field of cumulus stands over the whole horizon as real volume: heaps with flat feet, swollen by three sizes of
// billow. Rays march through it, find the surface, and work out sunlight, self-shadow and sky light there. That is far
// too much for every pixel of every frame, so it goes into a panorama a strip at a time; when a panorama is finished
// it dissolves into the next one, painted a little later. The heaps drift, swell and thin out without end.
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ToHalfFloat } from '@babylonjs/core/Misc/textureTools.js';
import { createRng } from '../../utils/rng.js';
import { CLOUD_BAND, COMMON } from './duskShaders.js';

/** Panorama size, and how many columns are painted in one frame once the realm is open. */
export const CLOUD_MAP = Object.freeze({ w: 4096, h: 480, strip: 4, hurry: 128 });
/** Drift round the horizon, radians per second, and how much a heap has swollen from one panorama to the next. */
const DRIFT = 0.00045, SWELL = 0.055, DISSOLVE = 24;

export const CLOUD_FIELD = `
    float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float soft2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), f.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + 1.0), f.x), f.y); }
    /** Round puffs with creases between them: 1 in the middle of a puff. Read from a small tileable volume. */
    uniform highp sampler3D uPuffs;
    float puffs(vec3 p) { return texture(uPuffs, p * .125).r; }
    uniform float uAge; uniform float uTurn;
    const float FOOT = .18;                        // kilometres. The pilgrim stands at the origin, the heaps rise out of the cloud sea
    /** Where heaps may stand, 0..1, and how the sky above the castle stays open. */
    float cover(vec2 p) {
      float c = soft2(p * .115 + 3.7) * .46 + soft2(p * .27 + 11.3) * .34 + soft2(p * .66 - 5.1) * .20;
      return c - .60 * smoothstep(9.5, 5.6, length(p));     // none of them comes near enough to stand overhead
    }
    float gate;
    float heapTop(float c) { float t = 11.5 * max(c - gate - .49, -.25); return t > 0.0 ? 4.1 * (1.0 - exp(-t * .52)) : t * .60; }
    /** Signed depth inside the cloud, kilometres (positive = inside). \`fine\` adds the small billows. */
    float heap(vec3 p, float fine) {
      float y = p.y - FOOT; if (y < -.5 || y > 4.9) return -max(abs(y - 2.2) - 2.6, .1) - .1;
      float c = cover(p.xz), top = heapTop(c); if (top - y < -7.0) return -1.6;
      // Walls are steep: dividing by the slope turns height into distance, and billows keep their depth on them.
      vec2 gr = vec2(heapTop(cover(p.xz + vec2(.22, 0.0))), heapTop(cover(p.xz + vec2(0.0, .22)))) - top;
      float f = min((top - y) * (y > top ? 1.7 : 1.0) / sqrt(1.0 + dot(gr, gr) / .0484 * .8), (y + .12) * 1.4); if (f < -1.15) return f + .55;
      float swell = smoothstep(-.12, .55, y); vec3 q = p + vec3(0.0, -uAge * .5, uAge * .12); q += (vec3(puffs(p * .41 + 4.1), puffs(p * .33 + 1.7), puffs(p * .37 + 6.3)) - .5) * .20;
      f += (puffs(q * vec3(.44, .50, .44) + 2.3) - .48) * mix(.20, 1.15, swell) + (puffs(q * vec3(.98, 1.10, .98)) - .50) * mix(.20, .80, swell);
      if (fine > .5 && f > -.50) { f += (puffs(q * 2.3 + 7.0) - .50) * mix(.12, .50, swell); if (f > -.24) f += (puffs(q * 5.3 + 3.0) - .50) * mix(.05, .235, swell); if (fine > 1.5 && f > -.09) f += (puffs(q * 12.0) - .50) * .095; }
      return f;
    }
    /** rgb = direct sun, light of the sky, fire along the rim; a = cover. */
    vec4 cloudAt(float turn, float el) {
      vec2 az = vec2(sin(turn), cos(turn)); vec3 rd = vec3(az.x * cos(el), sin(el), az.y * cos(el));
      // The field turns with the wind, the sun does not. No heap may hide the moon or the castle beneath it.
      vec3 ms = normalize(cross(MOON, vec3(0.0, 1.0, 0.0))); vec2 m = vec2(dot(az, normalize(ms.xz)), el); float ahead = smoothstep(-.1, .3, dot(az, normalize(MOON.xz)));
      gate = ahead * (.27 * exp(-(m.x * m.x) * 5.5) + .12 * exp(-(m.x * m.x) * 1.6)) - .055 * smoothstep(.2, -.8, dot(az, normalize(MOON.xz)));
      float ca = cos(uTurn), sa = sin(uTurn); mat3 w = mat3(ca, 0.0, sa, 0.0, 1.0, 0.0, -sa, 0.0, ca); vec3 r = w * rd, s = normalize(SUN + vec3(0.0, .50, 0.0) - .85 * normalize(vec3(SUN.z, 0.0, -SUN.x)) * smoothstep(.45, -.5, dot(az, SUN2))); s = w * s;   // a painter's sun: a little higher, and aslant for the heaps that face it
      float t1 = min((FOOT + 4.6) / max(rd.y, .030), 34.0), t = 5.2, last = t, f = -1.0, best = -9.0, bt = t; bool hit = false;
      for (int i = 0; i < 150; i++) {
        if (t > t1) break; f = heap(r * t, t < 16.0 ? 2.0 : 1.0); float px = f / t; if (px > best) { best = px; bt = t; } if (f > 0.0) { hit = true; break; }
        last = t; t += clamp(-f * .42, .020 + t * .0014, .75);
      }
      float a = hit ? 1.0 : smoothstep(-.0065, -.0006, best); if (a < .004) return vec4(0.0); if (!hit) t = bt;
      if (hit) for (int i = 0; i < 7; i++) { float h = (t + last) * .5; if (heap(r * h, 2.0) > 0.0) t = h; else last = h; }
      vec3 p = r * t; float e = .035 + t * .0022, f0 = heap(p, 2.0); vec3 n = normalize(-vec3(heap(p + vec3(e, 0.0, 0.0), 2.0) - f0, heap(p + vec3(0.0, e, 0.0), 2.0) - f0, heap(p + vec3(0.0, 0.0, e), 2.0) - f0) + 1e-5);
      float g = .34; vec3 n2 = normalize(-vec3(heap(p + vec3(g, 0.0, 0.0), 1.0) - heap(p - vec3(g, 0.0, 0.0), 1.0), heap(p + vec3(0.0, g, 0.0), 1.0) - heap(p - vec3(0.0, g, 0.0), 1.0), heap(p + vec3(0.0, 0.0, g), 1.0) - heap(p - vec3(0.0, 0.0, g), 1.0)) + 1e-5); n = normalize(n * .9 + n2 * 1.25);
      float thick = 0.0, st = .10; vec3 q = p + n * .05; for (int i = 0; i < 6; i++) { q += s * st; thick += max(heap(q, i < 3 ? 1.0 : 0.0) + .05, 0.0) * st; st *= 1.62; }
      float open = clamp(1.0 - max(heap(p + n * .22, 1.0) + .16, 0.0) * 1.9 - max(heap(p + n * .7 + vec3(0.0, .25, 0.0), 0.0) + .30, 0.0) * .55, 0.0, 1.0);
      float ndl = dot(n, s), high = clamp((p.y - FOOT) / 3.2, 0.0, 1.0), lit = smoothstep(-.12, 1.12, ndl) * exp(-thick * 4.6) * (.25 + .75 * open) * (.62 + .38 * sqrt(high));
      float sky = open * (.30 + .40 * smoothstep(-.6, .9, n.y) + .30 * high), graze = pow(1.0 - clamp(-dot(n, r), 0.0, 1.0), 2.4) * exp(-thick * 1.6) * open;
      return vec4(lit, sky, graze, 1.0) * a;
    }
  `;

export const CLOUD_PAINT_VERTEX = `precision highp float; attribute vec3 position; uniform vec2 uStrip; varying vec2 vUV; void main() { vUV = vec2(mix(uStrip.x, uStrip.y, position.x), position.y); gl_Position = vec4(vUV * 2.0 - 1.0, 0.0, 1.0); }`;
export const CLOUD_PAINT_FRAGMENT = `${COMMON} varying vec2 vUV; ${CLOUD_FIELD}
    void main() { gl_FragColor = cloudAt((vUV.x - .5) * 6.2831853, mix(${CLOUD_BAND[0].toFixed(4)}, ${CLOUD_BAND[1].toFixed(4)}, vUV.y)); }`;


/** Tileable field of round puffs, 8 cells a side: 1 in the middle of a puff, falling to creases between them. */
export function puffVolume(size = 64, cells = 8) {
  const rng = createRng(4711), n = cells ** 3, cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n), near = new Float32Array(size ** 3).fill(9), k = cells / size;
  for (let i = 0; i < n; i++) { cx[i] = rng() * 0.85; cy[i] = rng() * 0.85; cz[i] = rng() * 0.85; }
  // Splat each centre over the texels it can reach; every texel keeps the nearest.
  const reach = Math.ceil(1.25 / k);
  for (let c = 0; c < n; c++) {
    const x = (c % cells) + cx[c], y = (Math.floor(c / cells) % cells) + cy[c], z = Math.floor(c / cells / cells) + cz[c], ix = Math.round(x / k), iy = Math.round(y / k), iz = Math.round(z / k);
    for (let dz = -reach; dz <= reach; dz++) for (let dy = -reach; dy <= reach; dy++) {
      const ez = (iz + dz) * k - z, ey = (iy + dy) * k - y, e = ez * ez + ey * ey; if (e > 1.56) continue;
      const row = (((iz + dz + size) % size) * size + ((iy + dy + size) % size)) * size;
      for (let dx = -reach; dx <= reach; dx++) { const ex = (ix + dx) * k - x, d = e + ex * ex, at = row + ((ix + dx + size) % size); if (d < near[at]) near[at] = d; }
    }
  }
  for (let i = 0; i < near.length; i++) near[i] = 1 - 1.3 * near[i];                     // domes, not cones
  return near;
}

/** Keeps the sky supplied with panoramas: one shown, one dissolving in, one being painted a few columns at a time. */
export class CloudRoom {
  constructor(scene) {
    const engine = scene.getEngine(), raw = puffVolume(), half = new Uint16Array(raw.length); for (let i = 0; i < raw.length; i++) half[i] = ToHalfFloat(raw[i]);
    this.engine = engine;
    this.puffs = new RawTexture3D(half, 64, 64, 64, Constants.TEXTUREFORMAT_R, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT);
    this.puffs.wrapU = this.puffs.wrapV = this.puffs.wrapR = Texture.WRAP_ADDRESSMODE;
    this.maps = [0, 1, 2].map((i) => {
      const t = new RenderTargetTexture(`dusk_clouds_${i}`, { width: CLOUD_MAP.w, height: CLOUD_MAP.h }, scene, { generateMipMaps: false, generateDepthBuffer: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Texture.BILINEAR_SAMPLINGMODE });
      t.wrapU = Texture.WRAP_ADDRESSMODE; t.wrapV = Texture.CLAMP_ADDRESSMODE;
      t.anisotropicFilteringLevel = 1;                 // where the panorama closes, a stretched footprint would smear the whole sky into one column
      return { t, turn: 0 };
    });
    this.brush = new EffectRenderer(engine, { positions: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3] });
    this.paint = new EffectWrapper({ engine, name: 'dkClouds', vertexShader: CLOUD_PAINT_VERTEX, fragmentShader: CLOUD_PAINT_FRAGMENT, attributeNames: ['position'], uniformNames: ['uStrip', 'uAge', 'uTurn'], samplerNames: ['uPuffs'] });
    this.paint.onApplyObservable.add(() => { const e = this.paint.effect; e.setFloat2('uStrip', this.x / CLOUD_MAP.w, Math.min(1, (this.x + this.step) / CLOUD_MAP.w)); e.setFloat('uAge', this.age); e.setFloat('uTurn', this.sheet.turn); e.setTexture('uPuffs', this.puffs); });
    this.from = this.to = null; this.sheet = this.maps[0];
    this.x = 0; this.step = 0; this.age = 0; this.turn = 0; this.mix = 1; this.last = null; this.at = new Vector3();
  }

  get ready() { return this.to !== null; }

  /** Paint the next columns; the finished sheet joins the queue once the dissolve before it is over. */
  work(columns) {
    if (this.x >= CLOUD_MAP.w || !this.paint.effect.isReady() || !this.puffs.isReady()) return;
    if (this.x === 0) this.sheet.turn = this.turn;
    this.step = columns; this.brush.render(this.paint, this.sheet.t); this.x += columns;
    if (this.x >= CLOUD_MAP.w && !this.ready) this.next();
  }

  next() {
    this.from = this.to ?? this.sheet; this.to = this.sheet; this.mix = this.from === this.to ? 1 : 0;
    this.sheet = this.maps.find((m) => m !== this.from && m !== this.to); this.x = 0; this.age += SWELL;
  }

  /** Called every frame in the realm; hands the sky what it has to show. */
  update(time, sky) {
    const dt = this.last === null ? 0 : Math.min(0.1, Math.max(0, time - this.last)); this.last = time; this.turn += dt * DRIFT; this.mix = Math.min(1, this.mix + dt / DISSOLVE);
    this.work(this.ready ? CLOUD_MAP.strip : CLOUD_MAP.hurry); if (!this.ready) return;
    if (this.mix >= 1 && this.x >= CLOUD_MAP.w) this.next();
    sky.setTexture('uCloudA', this.from.t); sky.setTexture('uCloudB', this.to.t);
    this.at.set((this.from.turn - this.turn) / (Math.PI * 2), (this.to.turn - this.turn) / (Math.PI * 2), this.mix); sky.setVector3('uCloudAt', this.at);
  }
}
