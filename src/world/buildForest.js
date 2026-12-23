// «Шепчущий Бор» — assembly, atmosphere and per-frame state.
//
// One static moon shadow map (rendered once on arrival) feeds the ground, trunks,
// foliage, dust and the volumetric shafts, so every beam is a real gap in the canopy.
// A one-shot cube probe gives the spring true reflections. Both cost nothing afterwards.
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { createRng } from '../utils/rng.js';
import {
  FOREST, FOREST_ORIGIN, FOREST_MOON, FOREST_GRID, FOREST_STREAM, FOREST_TRAILS, ELDER, CHAPEL, chapelToWorld, getForestRelief,
  getForestPlan, getForestSoilHeight, forestTrailInfo, forestStreamInfo, forestPoolDistance, forestRimDistance, forestNoise,
} from './forestState.js';
import { registerForestShaders } from './forest/forestShaders.js';
import { Batch, CellSet, LightField } from './forest/forestBatch.js';
import { growTrees, growUndergrowth, layLogs, scatterStone } from './forest/forestFlora.js';
import { buildLandmarks } from './forest/forestLandmarks.js';

const TAU = Math.PI * 2, OX = FOREST_ORIGIN.x, OZ = FOREST_ORIGIN.z;
const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const SHADOW_SIZE = 2048;
/** Tree cells closer than this keep full geometry; beyond it the mist hides painted spires. */
const LOD_NEAR = 30;

/** World → moon-space matrices: `uv` maps to 0..1 (sampling), `clip` to -1..1 (rendering). */
function moonMatrices() {
  const m = FOREST_MOON;
  const rl = Math.hypot(m[2], m[0]), r = [-m[2] / rl, 0, m[0] / rl];
  const u = [r[1] * m[2] - r[2] * m[1], r[2] * m[0] - r[0] * m[2], r[0] * m[1] - r[1] * m[0]];
  if (u[1] < 0) { u[0] *= -1; u[1] *= -1; u[2] *= -1; }
  const c = [OX - 1, 0, OZ - 20], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const HX = 60, HY = 48, HZ = 80, cy = dot(c, u) + 13, cz = dot(c, m) + 6, cx = dot(c, r);
  const build = (sx, ox, sy, oy, sz, oz) => Matrix.FromValues(
    r[0] * sx, u[0] * sy, -m[0] * sz, 0, r[1] * sx, u[1] * sy, -m[1] * sz, 0, r[2] * sx, u[2] * sy, -m[2] * sz, 0,
    -cx * sx + ox, -cy * sy + oy, cz * sz + oz, 1);
  return { uv: build(0.5 / HX, 0.5, 0.5 / HY, 0.5, 0.5 / HZ, 0.5), clip: build(1 / HX, 0, 1 / HY, 0, 1 / HZ, 0) };
}

function noiseTexture(scene) {
  // Four independent tileable fBm channels.
  const N = 128, d = new Uint8Array(N * N * 4), rng = createRng(4411);
  for (let ch = 0; ch < 4; ch++) {
    const lat = [4, 8, 16, 32].map((P) => ({ P, g: Float32Array.from({ length: P * P }, () => rng()) }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = 0.53, s = 0;
      for (const { P, g } of lat) {
        const fx = x / N * P, fy = y / N * P, ix = fx | 0, iy = fy | 0, u = smooth(0, 1, fx - ix), w = smooth(0, 1, fy - iy);
        const G = (i, j) => g[(j % P) * P + (i % P)];
        v += a * ((G(ix, iy) * (1 - u) + G(ix + 1, iy) * u) * (1 - w) + (G(ix, iy + 1) * (1 - u) + G(ix + 1, iy + 1) * u) * w); s += a; a *= 0.5;
      }
      d[(y * N + x) * 4 + ch] = Math.max(0, Math.min(255, ((v / s - 0.5) * 1.7 + 0.5) * 255));
    }
  }
  const t = RawTexture.CreateRGBATexture(d, N, N, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}

/** Ground control maps: (trail, moss, contact AO, lantern light) and (foxfire, wetness, variation, –). */
function bakeGroundMaps(scene, lights) {
  const N = 512, size = (FOREST_GRID.N - 1) * FOREST_GRID.STEP, x0 = OX + FOREST_GRID.X0, z0 = OZ + FOREST_GRID.Z0, px = size / N;
  const A = new Float32Array(N * N * 4), B = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + (i + 0.5) * px, z = z0 + (j + 0.5) * px, k = (j * N + i) * 4;
    const rim = forestRimDistance(x, z);
    const n = forestNoise(x / 4.6 + 12, z / 4.6 - 7), n2 = forestNoise(x / 1.7, z / 1.7 + 33);
    B[k + 2] = Math.min(1, Math.max(0, (forestNoise(x / 6.2 - 31, z / 6.2 + 9) - 0.5) * 1.5 + 0.5));
    A[k + 2] = 1;
    if (rim > 14) { A[k + 1] = n; continue; }
    const tr = forestTrailInfo(x, z), st = forestStreamInfo(x, z), pd = forestPoolDistance(x, z);
    let trail = smooth(0.75, -0.55, tr + (n2 - 0.5) * 0.9);
    const g = FOREST.CLEARINGS;
    trail = Math.max(trail, smooth(5.2, 1.6, Math.hypot(x - g.gate.x, z - g.gate.z + 0.8) + (n2 - 0.5) * 2.4) * 0.92, smooth(3.4, 1.2, Math.hypot(x - g.elder.x + 4.4, z - g.elder.z) + (n2 - 0.5) * 2) * 0.8);
    const damp = Math.max(st ? smooth(3.8, 0.6, st.d - st.hw) : 0, smooth(1.55, 1.0, pd));
    A[k] = trail;
    A[k + 1] = Math.min(1, smooth(0.36, 0.74, n + (n2 - 0.5) * 0.3) * 0.82 + damp * 0.55 + smooth(-3, 6, rim) * 0.2) * (1 - trail * 0.6);
    B[k + 1] = Math.min(1, damp * 0.95 + trail * 0.22 * n2);
  }
  const stamp = (x, z, r, fn) => {
    const i0 = Math.max(0, Math.floor((x - r - x0) / px)), i1 = Math.min(N - 1, Math.ceil((x + r - x0) / px));
    const j0 = Math.max(0, Math.floor((z - r - z0) / px)), j1 = Math.min(N - 1, Math.ceil((z + r - z0) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const qx = x0 + (i + 0.5) * px, qz = z0 + (j + 0.5) * px, d = Math.hypot(qx - x, qz - z);
      if (d < r) fn((j * N + i) * 4, d, qx, qz);
    }
  };
  const { trees, rocks } = getForestPlan();
  for (const t of trees) {
    const r = t.kind === 'sapling' ? 0.9 * t.scale : t.r * 2.2 + 1.1, k0 = t.kind === 'titan' ? 0.70 : 0.45;
    stamp(t.x, t.z, r, (k, d) => { A[k + 2] *= 1 - k0 * (1 - smooth(t.r * 0.6, r, d)); if (t.kind === 'titan') A[k + 1] = Math.max(A[k + 1], 0.85 * (1 - smooth(t.r, r * 0.9, d))); });
  }
  for (const r of rocks) stamp(r.x, r.z, r.scale * 1.7 + 0.4, (k, d) => { A[k + 2] *= 1 - 0.55 * (1 - smooth(r.scale * 0.6, r.scale * 1.7 + 0.4, d)); });
  stamp(ELDER.x, ELDER.z, 8, (k, d) => { A[k + 2] *= 1 - 0.55 * (1 - smooth(2.2, 8, d)); });
  for (const [u, v] of CHAPEL.walls.flatMap(([a, b, c, d]) => Array.from({ length: 12 }, (_, i) => [a + (c - a) * i / 11, b + (d - b) * i / 11]))) { const [x, z] = chapelToWorld(u, v); stamp(x, z, 1.5, (k, d) => { A[k + 2] *= 1 - 0.11 * (1 - smooth(0.3, 1.5, d)); }); }
  // Lantern pools on the ground, with trunks throwing real shadows.
  for (const l of lights.warm) {
    const near = trees.filter((t) => t.r > 0.1 && Math.hypot(t.x - l[0], t.z - l[2]) < l[3]);
    stamp(l[0], l[2], l[3], (k, d, x, z) => {
      const dy = l[1] - getForestSoilHeight(x, z), d2 = d * d + dy * dy, r2 = l[3] * l[3]; if (d2 > r2) return;
      let v = l[4] * (1 - d2 / r2) ** 2 * (0.2 + 0.8 * Math.max(0, dy) / Math.sqrt(d2)) / (1 + d2 * 0.22);
      for (const t of near) {
        const ex = x - l[0], ez = z - l[2], q = ((t.x - l[0]) * ex + (t.z - l[2]) * ez) / (d * d || 1);
        if (q > 0.02 && q < 0.98) v *= 0.12 + 0.88 * smooth(t.r * 0.75, t.r * 1.35, Math.hypot(t.x - l[0] - ex * q, t.z - l[2] - ez * q));
      }
      A[k + 3] += v;
    });
  }
  for (const l of lights.fox) stamp(l[0], l[2], l[3], (k, d) => { const f = 1 - (d * d) / (l[3] * l[3]); B[k] += l[4] * f * f / (1 + d * d * 0.22); });
  const pack = (F) => {
    const d = new Uint8Array(F.length); for (let i = 0; i < F.length; i++) d[i] = Math.max(0, Math.min(255, F[i] * 255));
    const t = RawTexture.CreateRGBATexture(d, N, N, scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t;
  };
  return { splat: pack(A), fox: pack(B), rect: new Vector4(x0, z0, 1 / size, 1 / size) };
}

export function buildForest(scene, sharedTex) {
  registerForestShaders(FOREST_MOON);
  const engine = scene.getEngine(), meshes = [], M = moonMatrices();

  // ---- textures ----
  const load = (url, clamp = false) => {
    const t = new Texture(`./textures/${url}`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    t.wrapU = t.wrapV = clamp ? Texture.CLAMP_ADDRESSMODE : Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = clamp ? 2 : 8;
    return t;
  };
  const share = (key, url, clamp) => sharedTex?.[key] ?? load(url, clamp);
  const T = {
    bark: load('forest_oldbark.jpg'), litter: load('forest_litter.jpg'), trail: load('forest_trail.jpg'), moss: load('necro_grave_moss.jpg'),
    stone: load('necro_carved_limestone.jpg'), masonry: load('necropolis_ashlar.jpg'), frieze: load('necro_carved_frieze.jpg'),
    bough: load('forest_bough.webp', true), frond: load('forest_frond.webp', true), sedge: load('forest_sedge.webp', true), bramble: load('forest_bramble.webp', true),
    vine: load('forest_vine.webp', true), lichen: load('forest_lichen.webp', true), spruce: load('forest_spruce_far.webp', true), flower: load('necro_night_flowers.png', true),
    glass: load('stained_glass.png'), iron: share('necroWroughtIron', 'necro_wrought_iron.jpg'), bronze: share('necroBell', 'necropolis_bell.jpg'),
    frame: share('necroPortalFrame', 'necro_portal_frame.jpg'), glyphs: share('necroPortalGlyphs', 'necro_portal_glyphs.jpg', true), slate: share('necroSlate', 'necropolis_paving.jpg'),
    white: RawTexture.CreateRGBATexture(new Uint8Array(16).fill(255), 2, 2, scene, false, false, Texture.NEAREST_SAMPLINGMODE), noise: noiseTexture(scene),
  };

  // ---- static moon shadow map ----
  const shadow = new RenderTargetTexture('forest_moonShadow', SHADOW_SIZE, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Texture.NEAREST_SAMPLINGMODE, generateDepthBuffer: true });
  shadow.clearColor = new Color4(1, 1, 1, 1);
  shadow.wrapU = shadow.wrapV = Texture.CLAMP_ADDRESSMODE;
  shadow.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  shadow.renderList = [];
  shadow.ignoreCameraViewport = true;

  // ---- materials ----
  const VTX = ['position', 'normal', 'uv', 'color', 'aux'];
  const FRAME = ['viewProjection', 'uCam', 'uTime', 'uLightVP', 'uTorch', 'uFlick', 'uHush'];
  const live = [];
  const make = (name, shader, { attributes = VTX, uniforms = [], samplers = [], blend = null, twoSided = false, depthWrite = true } = {}) => {
    const m = new ShaderMaterial(name, scene, { vertex: shader, fragment: shader }, { attributes, uniforms: [...FRAME, 'view', ...uniforms], samplers, needAlphaBlending: blend !== null });
    m.backFaceCulling = !twoSided;
    if (blend !== null) m.alphaMode = blend;
    if (!depthWrite) m.disableDepthWrite = true;
    m.setMatrix('uLightVP', M.uv);
    m.setVector4('uTorch', new Vector4(0, 0, 0, 0)); m.setVector3('uCam', Vector3.Zero()); m.setFloat('uTime', 0); m.setFloat('uFlick', 1); m.setFloat('uHush', 0);
    if (samplers.includes('uShadow')) m.setTexture('uShadow', shadow);
    if (samplers.includes('uNoise')) m.setTexture('uNoise', T.noise);
    live.push(m);
    return m;
  };
  /** surf: uv scale, gain (tints are stored at half range), relief, moon gloss. */
  const solid = (name, map, surf) => {
    const m = make(`mat_forest_${name}`, 'wbSolid', { uniforms: ['uSurf'], samplers: ['uMap', 'uMoss', 'uShadow'] });
    m.setTexture('uMap', map); m.setTexture('uMoss', T.moss); m.setVector4('uSurf', new Vector4(...surf));
    return m;
  };
  const leaf = (name, map, { trans = 1, gain = 2, fade = [0, 1], size = 512, cut = 0.42 } = {}) => {
    const m = make(`mat_forest_${name}`, 'wbLeaf', { uniforms: ['uLeaf', 'uTexSize', 'uCut'], samplers: ['uMap', 'uShadow'], twoSided: true });
    m.setTexture('uMap', map); m.setVector4('uLeaf', new Vector4(trans, gain, fade[0], fade[1])); m.setFloat('uTexSize', size); m.setFloat('uCut', cut);
    return m;
  };
  const mat = {
    bark: solid('bark', T.bark, [1, 2.5, 0.048, 0.0]), stone: solid('stone', T.stone, [1, 3.5, 0.045, 0.02]), masonry: solid('masonry', T.masonry, [1, 2.6, 0.035, 0.015]),
    frieze: solid('frieze', T.frieze, [1, 1.75, 0.05, 0.05]), iron: solid('iron', T.iron, [1, 2.4, 0.03, 0.30]), bronze: solid('bronze', T.bronze, [1, 2.6, 0.02, 0.5]),
    wax: solid('wax', T.white, [1, 0.80, 0, 0.03]), portalFrame: solid('portalFrame', T.frame, [1, 2.7, 0.05, 0.10]), portalGlyphs: solid('portalGlyphs', T.glyphs, [1, 2.7, 0.05, 0.10]), portalSlate: solid('portalSlate', T.slate, [1, 2.5, 0.06, 0.06]),
    leaf: leaf('needles', T.bough, { trans: 0.26, gain: 2.05 }), farLeaf: leaf('spires', T.spruce, { trans: 0.16, gain: 1.9, cut: 0.38, size: 720 }),
    lichen: leaf('lichen', T.lichen, { trans: 0.30, gain: 1.3, cut: 0.36 }), fern: leaf('fern', T.frond, { trans: 0.55, gain: 2.3, fade: [25, 12], size: 360 }), sedge: leaf('sedge', T.sedge, { trans: 0.42, gain: 1.55, fade: [21, 11] }),
    bramble: leaf('bramble', T.bramble, { trans: 0.0, gain: 1.4, cut: 0.40 }), vine: leaf('ivy', T.vine, { trans: 0.40, gain: 2.4 }), flower: leaf('moonflower', T.flower, { trans: 0.5, gain: 2.0, fade: [24, 10] }),
    cloth: leaf('ribbons', T.white, { trans: 0.5, gain: 1.0 }), glass: leaf('glass', T.glass, { trans: 1.9, gain: 2.3, cut: 0.02 }),
  };
  mat.bone = mat.wax; mat.fungi = mat.wax;

  // ---- grow the forest into batches ----
  const lights = new LightField(), glows = [];
  const cellSet = () => new CellSet(26, OX - 104, OZ - 124);
  const cells = Object.fromEntries(['bark', 'leaf', 'lichen', 'farBark', 'farLeaf', 'rimBark', 'rimLeaf', 'stone', 'fern', 'sedge', 'bramble', 'flower', 'fungi', 'vine'].map((k) => [k, cellSet()]));
  const single = Object.fromEntries(['bark', 'stone', 'masonry', 'frieze', 'iron', 'bronze', 'wax', 'bone', 'cloth', 'glass', 'vine', 'lichen', 'sedge', 'portalFrame', 'portalGlyphs', 'portalSlate'].map((k) => [k, new Batch()]));
  const { veil } = buildLandmarks(single, cells, lights, glows);
  growTrees(cells, lights, glows);
  layLogs(cells);
  scatterStone(cells);
  growUndergrowth(cells, lights, glows);

  const nearLod = [], farLod = [], casters = { solid: [], bough: [], spruce: [], bramble: [], vine: [], lichen: [], glass: [] };
  const matOf = { farBark: mat.bark, rimBark: mat.bark, rimLeaf: mat.farLeaf };
  const LEAFY = new Set(['leaf', 'lichen', 'farLeaf', 'rimLeaf', 'fern', 'sedge', 'bramble', 'flower', 'vine', 'cloth', 'glass']);
  const castAs = { bark: 'solid', stone: 'solid', masonry: 'solid', frieze: 'solid', iron: 'solid', bronze: 'solid', portalFrame: 'solid', portalSlate: 'solid', leaf: 'bough', rimLeaf: 'spruce', bramble: 'bramble', vine: 'vine', lichen: 'lichen', cloth: 'solid', glass: null };
  const register = (k, list) => {
    for (const m of list) {
      meshes.push(m);
      if (castAs[k]) casters[castAs[k]].push(m);
      if (k === 'farBark' || k === 'farLeaf') farLod.push(m);
      if (k === 'bark' || k === 'leaf') nearLod.push(m);
    }
  };
  for (const [k, set] of Object.entries(cells)) register(k, set.toMeshes(`forest_${k}`, scene, matOf[k] ?? mat[k], { lights, wrap: LEAFY.has(k) ? 0.55 : 0.12 }));
  const landmark = [];
  for (const [k, b] of Object.entries(single)) { const m = b.toMesh(`forest_mark_${k}`, scene, mat[k], { lights, wrap: LEAFY.has(k) ? 0.55 : 0.12 }); if (m) { meshes.push(m); landmark.push(m); if (castAs[k]) casters[castAs[k]].push(m); } }

  // ---- forest floor ----
  const maps = bakeGroundMaps(scene, lights);
  const groundMat = make('mat_forest_ground', 'wbGround', { attributes: ['position', 'normal'], uniforms: ['uSplatRect'], samplers: ['uLitter', 'uTrail', 'uMoss', 'uSplat', 'uFox', 'uShadow'] });
  groundMat.setTexture('uLitter', T.litter); groundMat.setTexture('uTrail', T.trail); groundMat.setTexture('uMoss', T.moss); groundMat.setTexture('uSplat', maps.splat); groundMat.setTexture('uFox', maps.fox); groundMat.setVector4('uSplatRect', maps.rect);
  {
    const { N, STEP, X0, Z0 } = FOREST_GRID, g = getForestRelief(), CH = 34, H = (i, j) => g[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
    for (let cj = 0; cj < N - 1; cj += CH) for (let ci = 0; ci < N - 1; ci += CH) {
      const w = Math.min(CH, N - 1 - ci), h = Math.min(CH, N - 1 - cj), pos = [], nor = [], idx = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const a = ci + i, b = cj + j, gx = (H(a + 1, b) - H(a - 1, b)) / (2 * STEP), gz = (H(a, b + 1) - H(a, b - 1)) / (2 * STEP), l = Math.hypot(gx, 1, gz);
        pos.push(OX + X0 + a * STEP, H(a, b), OZ + Z0 + b * STEP); nor.push(-gx / l, 1 / l, -gz / l);
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = b + w + 1, d = a + w + 1; idx.push(a, b, c, a, c, d); }
      const m = new Mesh(`forest_ground_${ci}_${cj}`, scene), vd = new VertexData();
      vd.positions = pos; vd.normals = nor; vd.indices = idx; vd.applyToMesh(m); m.material = groundMat; m.isPickable = false; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true;
      meshes.push(m); casters.solid.push(m);
    }
  }

  // ---- sky ----
  const skyMat = make('mat_forest_sky', 'wbSky', { attributes: ['position'], samplers: ['uNoise'], twoSided: true, depthWrite: false });
  const sky = new Mesh('forest_skyDome', scene);
  {
    const pos = [], idx = [], la = 20, lo = 36;
    for (let i = 0; i <= la; i++) for (let j = 0; j <= lo; j++) { const t = i / la * Math.PI, p = j / lo * TAU; pos.push(Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); }
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const a = i * (lo + 1) + j, b = a + lo + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.applyToMesh(sky);
    sky.material = skyMat; sky.isPickable = false; sky.alwaysSelectAsActiveMesh = true; sky.freezeWorldMatrix(); meshes.push(sky);
  }

  // ---- water: spring + brook share one surface material ----
  const probe = new ReflectionProbe('forest_springProbe', 256, scene, true, false, false);
  probe.position = new Vector3(FOREST.SPRING_POOL.x, FOREST.SPRING_POOL.y + 0.55, FOREST.SPRING_POOL.z);
  probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  const waterMat = make('mat_forest_water', 'wbWater', { attributes: ['position', 'uv', 'color'], uniforms: ['uCubePos'], samplers: ['uCube', 'uNoise', 'uShadow'], blend: Constants.ALPHA_COMBINE, twoSided: true });
  waterMat.setTexture('uCube', probe.cubeTexture); waterMat.setVector3('uCubePos', probe.position);
  {
    const P = FOREST.SPRING_POOL, b = new Batch(), soil = getForestSoilHeight, warmAt = (x, y, z) => Math.min(1, LightField.sum(lights.warm, x, y, z, 0, 1, 0, 0.6));
    const put = (x, y, z, u, v, flow, dep) => { b.set({ tint: [flow * 2, Math.min(1, Math.max(0, dep)) * 2, warmAt(x, y, z) * 2] }); return b.v(x, y, z, 0, 1, 0, u, v); };
    const S = 44, R = 9, base = b.n;
    for (let r = 0; r <= R; r++) for (let s = 0; s <= S; s++) { const a = s / S * TAU, q = r / R * 1.42, x = P.x + Math.cos(a) * P.rx * q, z = P.z + Math.sin(a) * P.rz * q; put(x, P.y, z, x * 0.42, z * 0.42, 0, (P.y - soil(x, z)) / 0.8); }
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) { const a = base + r * (S + 1) + s, c = a + S + 1; b.t(a, a + 1, c + 1); b.t(a, c + 1, c); }
    const L = FOREST_STREAM, K = 6, sb = b.n; let along = 0;
    L.forEach(([x, z, y, w], i) => {
      const p = L[Math.max(0, i - 1)], n = L[Math.min(L.length - 1, i + 1)], dx = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dx, dz); if (i) along += Math.hypot(x - p[0], z - p[1]);
      for (let k = 0; k <= K; k++) { const o = (k / K * 2 - 1) * (w + 1.1), qx = x - dz / l * o, qz = z + dx / l * o; put(qx, y, qz, o * 0.5, along * 0.5, smooth(0, 6, i), (y - soil(qx, qz)) / 0.32); }
    });
    for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < K; k++) { const a = sb + i * (K + 1) + k, c = a + K + 1; b.t(a, a + 1, c + 1); b.t(a, c + 1, c); }
    const w = b.toMesh('forest_water', scene, waterMat); w.alphaIndex = 1; meshes.push(w);
  }

  // ---- moon shafts ----
  const rng = createRng(88017);
  const shaftMat = make('mat_forest_shafts', 'wbShaft', { attributes: ['position', 'normal', 'uv'], samplers: ['uShadow', 'uNoise'], blend: Constants.ALPHA_ADD, twoSided: true, depthWrite: false });
  {
    const pos = [], nor = [], uv = [], idx = [];
    const add = (x, y, z, w, len) => { const b = pos.length / 3, ph = rng(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x, y, z); nor.push(w, len, ph); uv.push(u, v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const t of FOREST_TRAILS) for (let i = 2; i < t.line.length; i += 4) { const p = t.line[i], a = rng() * TAU, d = 0.5 + rng() * 5; const x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d; add(x, getForestSoilHeight(x, z), z, 2.6 + rng() * 2.6, 19 + rng() * 8); }
    for (const c of Object.values(FOREST.CLEARINGS)) for (let i = 0; i < 4; i++) { const a = rng() * TAU, d = c.r * (0.3 + rng() * 0.8), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; add(x, getForestSoilHeight(x, z), z, 2.8 + rng() * 3, 20 + rng() * 8); }
    // Five beams fall through the great window onto the altar floor.
    for (const [u, h] of [[-1.6, 3.8], [0, 4.0], [1.6, 3.8], [-0.4, 6.6], [0.5, 6.4]]) { const [x, z] = chapelToWorld(u, CHAPEL.v1), k = h / FOREST_MOON[1]; add(x - FOREST_MOON[0] * k, 0.95, z - FOREST_MOON[2] * k, 1.9, k + 7); }
    const m = new Mesh('forest_moonShafts', scene), vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(m);
    m.material = shaftMat; m.alphaIndex = 6; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); meshes.push(m);
  }

  // ---- mist lying in the hollows ----
  const mistMat = make('mat_forest_mist', 'wbMist', { attributes: ['position', 'color'], samplers: ['uNoise'], blend: Constants.ALPHA_COMBINE, twoSided: true, depthWrite: false });
  {
    const pos = [], col = [], idx = [], ST = 2.4;
    for (const [level, power] of [[-1.7, 0.9], [-1.2, 0.9], [-0.72, 0.85], [-0.28, 0.75], [0.2, 0.6], [0.72, 0.42], [1.35, 0.26]]) {
      const id = new Map(), at = (i, j) => {
        const k = i * 1000 + j; if (id.has(k)) return id.get(k);
        const x = OX - 62 + i * ST, z = OZ - 82 + j * ST, d = level - getForestSoilHeight(x, z), v = pos.length / 3;
        pos.push(x, level, z); col.push(1, 1, 1, power * smooth(0, 0.6, d) * Math.exp(-Math.max(0, d) * 0.45) * smooth(8, -4, forestRimDistance(x, z))); id.set(k, v); return v;
      };
      for (let j = 0; j < 52; j++) for (let i = 0; i < 52; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (q.some((v) => col[v * 4 + 3] > 0.01)) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    }
    const m = new Mesh('forest_mist', scene), vd = new VertexData(); vd.positions = pos; vd.colors = col; vd.indices = idx; vd.applyToMesh(m);
    m.material = mistMat; m.alphaIndex = 4; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); meshes.push(m);
  }

  // ---- flames, halos, fireflies, wisps, eyes and drifting dust in one additive batch ----
  const glowMat = make('mat_forest_glow', 'wbGlow', { attributes: ['position', 'normal', 'uv', 'color'], uniforms: ['uLampOn'], samplers: ['uShadow'], blend: Constants.ALPHA_ADD, twoSided: true, depthWrite: false });
  glowMat.setFloat('uLampOn', 0);
  {
    const soil = getForestSoilHeight;
    for (let i = 0; i < 190; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * 46, x = OX - 1 + Math.cos(a) * d, z = OZ - 20 + Math.sin(a) * d; if (Math.hypot(x - FOREST.CLEARINGS.circle.x, z - FOREST.CLEARINGS.circle.z) < 10) continue; glows.push({ x, y: soil(x, z) + 0.4 + rng() * 2.2, z, size: 0.05 + rng() * 0.05, kind: 2, c: i % 3 ? [0.95, 0.86, 0.36] : [0.52, 1.0, 0.60], a: 0.5 + rng() * 0.9 }); }
    // Wisps: a wordless procession from the gate, past the spring, to the chapel.
    const road = [...FOREST_TRAILS[0].line, ...FOREST_TRAILS[1].line];
    road.forEach(([x, z], i) => { if (i % 2) return; const s = i % 4 ? 1.5 : -1.5; glows.push({ x: x + s, y: soil(x + s, z) + 1.05 + rng() * 0.7, z, size: 0.36, kind: 3, c: [0.40, 0.95, 0.92] }); });
    for (let i = 0; i < 6; i++) { const [x, z] = chapelToWorld((i % 2 ? 1 : -1) * 2.6, -5 + i * 1.8); glows.push({ x, y: soil(x, z) + 1.5 + rng(), z, size: 0.32, kind: 3, c: [0.40, 0.95, 0.92] }); }
    for (let i = 0, n = 0; i < 900 && n < 16; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * 46, x = OX - 1 + Math.cos(a) * d, z = OZ - 20 + Math.sin(a) * d, tr = forestTrailInfo(x, z); if (tr < 6 || tr > 15 || Object.values(FOREST.CLEARINGS).some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1)) continue; glows.push({ x, y: soil(x, z) + (rng() < 0.4 ? 3.4 + rng() * 2 : 0.55 + rng() * 0.9), z, size: 0.17, kind: 5, c: rng() < 0.6 ? [0.95, 0.74, 0.26] : [0.60, 0.92, 0.72] }); n++; }
    for (let i = 0; i < 340; i++) glows.push({ x: rng() * 22, y: rng() * 9, z: rng() * 22, size: 0.012 + rng() * 0.016, kind: 6, c: [0.72, 0.92, 0.95] });
    const pos = [], nor = [], uv = [], col = [], idx = [];
    for (const g of glows) { const b = pos.length / 3, ph = rng(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(g.x, g.y, g.z); nor.push(g.size, g.kind, ph); uv.push(u, v); col.push(...g.c, g.a ?? 1); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const m = new Mesh('forest_glows', scene), vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.colors = col; vd.indices = idx; vd.applyToMesh(m);
    m.material = glowMat; m.alphaIndex = 8; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); meshes.push(m);
  }

  // ---- return veil (shared necropolis portal shader) ----
  const returnVeilMat = new ShaderMaterial('mat_forestReturnVeil', scene, 'necroWater', { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility', 'uPortalLive', 'uTintA', 'uTintB'], samplers: ['uPortalTex'] });
  returnVeilMat.backFaceCulling = false;
  returnVeilMat.setFloat('uStarVisibility', 1); returnVeilMat.setFloat('uPortalLive', 0);
  returnVeilMat.setColor3('uTintA', Color3.FromHexString('#124e8a')); returnVeilMat.setColor3('uTintB', Color3.FromHexString('#38b8e0')); returnVeilMat.setTexture('uPortalTex', T.litter);
  const veilMesh = veil.toMesh(scene, returnVeilMat); if (veilMesh) { veilMesh.freezeWorldMatrix(); meshes.push(veilMesh); }

  // ---- shadow casters ----
  const castMats = [];
  const caster = (name, tex, cut, list) => {
    if (!list.length) return;
    const m = new ShaderMaterial(`mat_forest_cast_${name}`, scene, { vertex: 'wbCast', fragment: 'wbCast' }, { attributes: ['position', 'uv'], uniforms: ['uLightClip', 'uCut'], samplers: ['uMap'] });
    m.backFaceCulling = false; m.setMatrix('uLightClip', M.clip); m.setFloat('uCut', cut); m.setTexture('uMap', tex);
    shadow.setMaterialForRendering(list, m); shadow.renderList.push(...list); castMats.push([m, list[0]]);
  };
  caster('solid', T.white, 0, casters.solid); caster('bough', T.bough, 0.45, casters.bough); caster('spruce', T.spruce, 0.45, casters.spruce);
  caster('bramble', T.bramble, 0.45, casters.bramble); caster('vine', T.vine, 0.45, casters.vine); caster('lichen', T.lichen, 0.5, casters.lichen);
  probe.renderList.push(...meshes.filter((m) => /_(bark|leaf|rimBark|rimLeaf|ground|mark|skyDome|stone)/.test(m.name)));

  const torch = new Vector4(0, 0, 0, 0), cam = new Vector3();
  const setAll = (fn) => { for (const m of live) fn(m); };
  probe.cubeTexture.onBeforeRenderObservable.add(() => setAll((m) => m.setVector3('uCam', probe.position)));
  probe.cubeTexture.onAfterRenderObservable.add(() => setAll((m) => m.setVector3('uCam', cam)));

  // Compile ahead of the first crossing so stepping through the veil does not stall.
  for (const m of meshes) m.setEnabled(true);
  const warmed = new Set();
  for (const m of meshes) if (m.material && !warmed.has(m.material)) { warmed.add(m.material); m.material.forceCompilation?.(m); }
  for (const [m, first] of castMats) m.forceCompilation(first);

  let stage = 0, wait = 0, lodClock = 0, hush = 0, last = null;
  const gate = [T.bough, T.spruce, T.bramble, T.vine, T.lichen];
  const triangles = meshes.reduce((n, m) => n + m.getTotalIndices() / 3, 0);

  function prepare() {
    if (stage === 0) {
      if ((gate.every((t) => t.isReady()) && castMats.every(([m, f]) => m.isReadyForSubMesh(f, f.subMeshes[0], false))) || ++wait > 600) { scene.customRenderTargets.push(shadow); shadow.resetRefreshCounter(); stage = 1; wait = 0; }
    } else if (stage === 1 && ++wait > 2) {
      scene.customRenderTargets.splice(scene.customRenderTargets.indexOf(shadow), 1);
      scene.customRenderTargets.push(probe.cubeTexture); probe.cubeTexture.resetRefreshCounter(); stage = 2; wait = 0;
    } else if (stage === 2 && ++wait > 2) {
      scene.customRenderTargets.splice(scene.customRenderTargets.indexOf(probe.cubeTexture), 1); stage = 3;
    }
  }

  function updateLod(p) {
    const dist = (m) => { const b = m.getBoundingInfo().boundingBox, dx = Math.max(b.minimumWorld.x - p.x, 0, p.x - b.maximumWorld.x), dz = Math.max(b.minimumWorld.z - p.z, 0, p.z - b.maximumWorld.z); return Math.hypot(dx, dz); };
    const near = new Set();
    for (const m of nearLod) { const cell = m.name.split('_').slice(-2).join('_'); m.isVisible = lodCell(cell, dist, near); }
    for (const m of farLod) m.isVisible = !near.has(m.name.split('_').slice(-2).join('_'));
  }
  // A cell switches as a whole: trunks and crowns never disagree.
  const cellBox = new Map();
  for (const m of nearLod) { const c = m.name.split('_').slice(-2).join('_'); if (!cellBox.has(c) || m.name.includes('bark')) cellBox.set(c, m); }
  function lodCell(cell, dist, near) {
    if (near.has(cell)) return true;
    const ok = dist(cellBox.get(cell)) < LOD_NEAR; if (ok) near.add(cell); return ok;
  }

  return {
    meshes, returnVeilMat,
    stats: { triangles, drawCalls: meshes.length },
    /** 0..1: how deeply the wood listens. Rises when the torch is put out. */
    get hush() { return hush; },
    get ready() { return stage === 3; },
    update(time, cameraPos, light = null) {
      prepare();
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)); last = time;
      cam.copyFrom(cameraPos);
      if (light) torch.set(light.x, light.y, light.z, light.intensity * 0.92); else torch.w = Math.max(0, torch.w - dt * 7);
      hush += ((light ? 0 : 1) - hush) * (1 - Math.exp(-dt * (light ? 2.2 : 0.42)));
      const flick = 0.95 + 0.035 * Math.sin(time * 9.1) + 0.03 * Math.sin(time * 5.3 + 1.2) + 0.02 * Math.sin(time * 17.7);
      setAll((m) => { m.setFloat('uTime', time); m.setVector3('uCam', cam); m.setVector4('uTorch', torch); m.setFloat('uFlick', flick); m.setFloat('uHush', hush); });
      glowMat.setFloat('uLampOn', light ? 1 : 0);
      returnVeilMat.setFloat('uTime', time); returnVeilMat.setVector3('uCameraPos', cam);
      if (stage >= 3 && (lodClock -= dt) <= 0) { lodClock = 0.25; updateLod(cam); }
    },
  };
}
