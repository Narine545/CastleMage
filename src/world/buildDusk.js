// «Алый Предел» — assembly, light and per-frame state of the realm where the sun never finishes setting.
//
// One static sun map (rendered once on arrival) lights stone, grass, ivy and haze; the walking Свечница
// adds a small print of her own that is cast down the same ray. The meadow is drawn as instanced cells of
// blades picked on the CPU each frame, so its cost follows the view and not the size of the field.
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe.js';
import { ToHalfFloat } from '@babylonjs/core/Misc/textureTools.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import { createRng } from '../utils/rng.js';
import { noiseTexture } from './buildForest.js';
import { AIR_HEIGHT, ForestAir } from './forest/forestAir.js';
import { Batch, LightField } from './forest/forestBatch.js';
import { duskMarchShader, FIGURE_MAP, registerDuskShaders, SUN_MAP } from './dusk/duskShaders.js';
import { buildDuskArchitecture } from './dusk/duskArchitecture.js';
import { buildBearer, buildDuskStatues, CANDLE_TIPS, mournerSpout } from './dusk/duskFigures.js';
import { createKnight } from './dusk/duskKnight.js';
import {
  DUSK, DUSK_ORIGIN, DUSK_ROCKS, DUSK_SUN, DUSK_TREES,
  duskFloorLocal, duskGroundInset, duskNoise, duskTerrain, duskTrailDistance,
} from './duskState.js';

const IDLE = Object.freeze({ awake: false, gaze: 0, act: null, id: 0, speaking: false });
const TAU = Math.PI * 2, OX = DUSK_ORIGIN.x, OZ = DUSK_ORIGIN.z;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** Area covered by the control maps, in local metres. */
const MAP = Object.freeze({ x0: -56, z0: -154, w: 112, h: 224, px: 384, py: 768 });

// ---- light space -----------------------------------------------------------------------------
const M3 = DUSK_SUN, RL = Math.hypot(M3[0], M3[2]), R3 = [-M3[2] / RL, 0, M3[0] / RL];
const U3 = (() => { const u = [R3[1] * M3[2] - R3[2] * M3[1], R3[2] * M3[0] - R3[0] * M3[2], R3[0] * M3[1] - R3[1] * M3[0]]; return u[1] < 0 ? u.map((v) => -v) : u; })();
const dot3 = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
/** Orthographic view along the sun ray; `clip` maps to -1..1, `uv` to 0..1. */
function lightMatrix(out, cx, cy, cz, hx, hy, hz, clip) {
  const k = clip ? 1 : 0.5, o = clip ? 0 : 0.5, sx = k / hx, sy = k / hy, sz = k / hz;
  return Matrix.FromValuesToRef(R3[0] * sx, U3[0] * sy, -M3[0] * sz, 0, R3[1] * sx, U3[1] * sy, -M3[1] * sz, 0, R3[2] * sx, U3[2] * sy, -M3[2] * sz, 0, -cx * sx + o, -cy * sy + o, cz * sz + o, 1, out), out;
}
function sunMatrices() {
  // Fit the box round everything that can throw or catch a shadow worth seeing.
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const [x0, x1, y0, y1, z0, z1] of [[-46, 46, -3, 6, -40, 46], [-24, 24, -6, 20, -146, -70], [8, 20, 0, 36, -89, -75], [-4, 4, -14, 5, -72, -32]]) for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
    [R3, U3, M3].forEach((a, i) => { const v = dot3(a, OX + x, y, OZ + z); lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
  }
  const c = lo.map((v, i) => (v + hi[i]) / 2), h = lo.map((v, i) => (hi[i] - v) / 2 + 1);
  return { uv: lightMatrix(new Matrix(), c[0], c[1], c[2], h[0], h[1], h[2], false), clip: lightMatrix(new Matrix(), c[0], c[1], c[2], h[0], h[1], h[2], true) };
}

// ---- control maps ----------------------------------------------------------------------------
function bakeMaps(scene, lights) {
  const { x0, z0, w, h, px: PX, py: PY } = MAP, sx = w / PX, sz = h / PY, N = PX * PY;
  const ctl = new Uint8Array(N * 4), air = new Uint8Array(N * 4), field = new Uint16Array(N * 4), b8 = (v) => clamp(Math.round(v * 255), 0, 255);
  const KX = DUSK.KNIGHT.x - OX, KZ = DUSK.KNIGHT.z - OZ, T = DUSK.TOWER, solids = [...DUSK_ROCKS.map((r) => [r.x, r.z, r.r]), ...DUSK_TREES.map((t) => [t.x, t.z, 0.3])];
  const glow = (list, x, y, z) => { let s = 0; for (const l of list) { const dx = l[0] - x, dz = l[2] - z, dy = l[1] - y, d2 = dx * dx + dy * dy + dz * dz, r2 = l[3] * l[3]; if (d2 < r2) s += l[4] * (1 - d2 / r2) ** 2 * (0.2 + 0.8 * Math.max(0, dy) / Math.sqrt(d2 + 0.01)) / (1 + d2 * 0.22); } return s; };
  for (let j = 0; j < PY; j++) for (let i = 0; i < PX; i++) {
    const x = x0 + (i + 0.5) * sx, z = z0 + (j + 0.5) * sz, k = (j * PX + i) * 4, inset = duskGroundInset(x, z);
    const floor = inset > -1.5 || Math.abs(x) < 2.6 ? duskFloorLocal(x, z) : -9, court = z < DUSK.TERRACE.z0;
    air[k] = b8((floor - AIR_HEIGHT.min) / AIR_HEIGHT.span);
    if (inset < -3) { air[k + 3] = b8(0.5 * smooth(-14, -3, inset)); continue; }
    const n = duskNoise(x * 0.75, z * 0.75), n2 = duskNoise(x * 0.21 + 30, z * 0.21), meadow = z > -52, y = duskTerrain(x, z), td = meadow ? duskTrailDistance(x, z) : 99;
    let trod = smooth(1.75, 0.55, td + (n - 0.5) * 1.1);
    trod = Math.max(trod, smooth(3.0, 1.6, Math.hypot(x, z - 31) + (n - 0.5)), smooth(1.35, 0.6, Math.hypot(x - KX, z - KZ) + (n - 0.5) * 0.5) * 0.8);
    let rock = Math.max(smooth(1.7, 0.4, inset + (n - 0.5) * 1.4), smooth(3.4, 1.0, z > -40 ? Math.hypot(x, z + 34) : 9) * 0.6);
    if (!meadow) { trod = Math.max(smooth(2.6, 1.4, Math.abs(x) + (n - 0.5) * 1.2), smooth(3.6, 2, Math.hypot(Math.max(0, Math.abs(x - 6)), z + 81.5) + n)) * 0.9; rock = Math.max(rock, smooth(0.42, 0.66, n2 * 0.7 + n * 0.3 + 0.10)); }
    let ao = 1; for (const [rx, rz, r] of solids) { const d = Math.hypot(x - rx, z - rz); if (d < r * 2.4 + 0.3) ao *= 0.45 + 0.55 * smooth(r * 0.6, r * 2.4 + 0.3, d); }
    if (!meadow) { const d = Math.max(Math.abs(x - T.x), Math.abs(z - T.z)) - T.half; ao *= 0.35 + 0.65 * smooth(-0.2, 2.6, d); ao *= 0.45 + 0.55 * smooth(0, 1.6, z - DUSK.TERRACE.z0); }
    const ember = glow(lights.warm, OX + x, y + 0.05, OZ + z), room = court ? glow(lights.warm, OX + x, DUSK.TERRACE.y + 1.6, OZ + z) + 0.3 * ember : ember;
    ctl.set([b8(trod), b8(rock), b8(ao), b8(ember)], k);
    const inWard = !meadow && Math.max(Math.abs(x - T.x), Math.abs(z - T.z)) < T.half + 0.4;
    const dense = clamp((1 - trod) ** 1.5 * (1 - smooth(0.25, 0.8, rock)), 0, 1) * smooth(0.9, 2.4, inset) * (0.55 + 0.6 * smooth(0.25, 0.7, n2)) * (meadow ? 1 : court || inWard ? 0 : 0.62 * smooth(-97.6, -96, z)) * (Math.abs(x) < 3.2 && z < -30.5 && meadow ? 0 : 1);
    field[k] = ToHalfFloat(y); field[k + 1] = ToHalfFloat(clamp(dense, 0, 1)); field[k + 2] = ToHalfFloat(ember); field[k + 3] = ToHalfFloat(1);
    air[k + 1] = b8(room * 0.9); air[k + 2] = b8(glow(lights.fox, OX + x, DUSK.TERRACE.y + 0.4, OZ + z) * (court ? 1 : 0));
    air[k + 3] = b8(court ? 0.16 : meadow ? (0.16 + 0.62 * smooth(0.5, -0.8, y)) * (0.4 + 0.9 * n2) + 0.5 * smooth(6, 0, inset) : 0.42);
  }
  const raw = (d, type, mode) => { const t = RawTexture.CreateRGBATexture(d, PX, PY, scene, false, false, mode, type); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t; };
  return {
    ctl: raw(ctl, Constants.TEXTURETYPE_UNSIGNED_BYTE, Texture.BILINEAR_SAMPLINGMODE), air: raw(air, Constants.TEXTURETYPE_UNSIGNED_BYTE, Texture.BILINEAR_SAMPLINGMODE), field: raw(field, Constants.TEXTURETYPE_HALF_FLOAT, Texture.BILINEAR_SAMPLINGMODE),
    rect: new Vector4(OX + x0, OZ + z0, 1 / w, 1 / h),
    density: (x, z) => { const i = clamp(Math.floor((x - x0) / sx), 0, PX - 1), j = clamp(Math.floor((z - z0) / sz), 0, PY - 1); return field[(j * PX + i) * 4 + 1] > 0x2c00; },
  };
}

// ---- meadow ----------------------------------------------------------------------------------
const CELL = 2, REACH = Object.freeze({ dense: [7.5, 12.5], fine: 17, last: [38, 50] });
function buildMeadow(scene, mat, maps) {
  const rng = createRng(60613);
  /** One 2 m tile of blades; `seg` pairs of vertices below the tip. */
  const tile = (name, count, rank, seg, seed) => {
    const r = createRng(seed), pos = [], col = [], idx = [];
    for (let i = 0; i < count; i++) {
      const g = Math.ceil(Math.sqrt(count)), x = ((i % g) + r()) / g - 0.5, z = (Math.floor(i / g) + r()) / g - 0.5, h = r(), ph = r(), o = pos.length / 3;
      for (let s = 0; s < seg; s++) for (const side of [-1, 1]) { pos.push(x, s / seg * 0.86, z); col.push(side, h, ph, rank); }
      pos.push(x, 1, z); col.push(0, h, ph, rank);
      for (let s = 0; s < seg - 1; s++) { const a = o + s * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      const a = o + (seg - 1) * 2; idx.push(a, a + 1, o + seg * 2);
    }
    const m = new Mesh(`dusk_grass_${name}`, scene), vd = new VertexData(); vd.positions = pos; vd.colors = col; vd.indices = idx; vd.applyToMesh(m);
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    const buffer = new Float32Array(16 * 900); m.thinInstanceSetBuffer('matrix', buffer, 16, false); m.thinInstanceCount = 0;
    return { mesh: m, buffer, n: 0, tris: idx.length / 3 };
  };
  const far = tile('far', 300, 1, 1, 11), fine = tile('fine', 300, 1, 3, 11), dense = tile('dense', 620, 0, 2, 12);
  const cells = [];
  for (let z = -98; z < 46; z += CELL) for (let x = -46; x < 46; x += CELL) {
    let any = false; for (let a = 0; a < 3 && !any; a++) for (let b = 0; b < 3; b++) if (maps.density(x + a * CELL / 2, z + b * CELL / 2)) { any = true; break; }
    if (!any) continue;
    const q = Math.floor(rng() * 4), c = [1, 0, -1, 0][q] * CELL, s = [0, 1, 0, -1][q] * CELL;
    cells.push({ x: OX + x + CELL / 2, y: duskTerrain(x + CELL / 2, z + CELL / 2) + 0.4, z: OZ + z + CELL / 2, m: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, OX + x + CELL / 2, 0, OZ + z + CELL / 2, 1] });
  }
  const planes = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0)), vp = new Matrix(), sets = [far, fine, dense];
  return {
    meshes: sets.map((s) => s.mesh),
    get triangles() { return sets.reduce((n, s) => n + s.n * s.tris, 0); },
    pick(camera) {
      camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(), vp); Frustum.GetPlanesToRef(vp, planes);
      const p = camera.globalPosition; for (const s of sets) s.n = 0;
      for (const c of cells) {
        const dx = c.x - p.x, dz = c.z - p.z, d = Math.sqrt(dx * dx + dz * dz); if (d > REACH.last[1] + 1.5) continue;
        let seen = true; for (let i = 0; i < 6; i++) { const q = planes[i]; if (q.normal.x * c.x + q.normal.y * c.y + q.normal.z * c.z + q.d < -1.9) { seen = false; break; } }
        if (!seen) continue;
        const add = (s) => { if (s.n < 900) s.buffer.set(c.m, s.n++ * 16); };
        add(d > REACH.fine ? far : fine); if (d < REACH.dense[1] + 3) add(dense);
      }
      for (const s of sets) { s.mesh.thinInstanceCount = s.n; s.mesh.isVisible = s.n > 0; if (s.n) s.mesh.thinInstanceBufferUpdated('matrix'); }
    },
  };
}

// ---- skeletons -------------------------------------------------------------------------------
/** Eight 4×4 matrices in one buffer: root placement, then local turns about authored joints. */
class Rig {
  constructor(joints) { this.joints = joints; this.data = new Float32Array(128); this.root = new Matrix(); this.local = new Matrix(); this.tmp = new Matrix(); this.bones = Array.from({ length: 8 }, () => new Matrix()); this.place(0, 0, 0, 0); for (let i = 0; i < 8; i++) this.turn(i, 0, 0, 0); }
  place(x, y, z, yaw, pitch = 0, roll = 0) { Matrix.RotationYawPitchRollToRef(yaw, pitch, roll, this.root); this.root.setTranslationFromFloats(x, y, z); }
  turn(i, pitch, yaw, roll, dx = 0, dy = 0, dz = 0) {
    const [px, py, pz] = this.joints[i] ?? [0, 0, 0]; Matrix.TranslationToRef(-px, -py, -pz, this.local); Matrix.RotationYawPitchRollToRef(yaw, pitch, roll, this.tmp); this.tmp.setTranslationFromFloats(px + dx, py + dy, pz + dz);
    this.local.multiplyToRef(this.tmp, this.bones[i]); this.bones[i].multiplyToRef(this.root, this.bones[i]); this.data.set(this.bones[i].m, i * 16);
  }
}

export function buildDusk(scene, sharedTex) {
  registerDuskShaders();
  const engine = scene.getEngine(), meshes = [], sun = sunMatrices();

  const load = (url, cut = false, wrapV = !cut) => {
    const t = new Texture(`./textures/${url}`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    t.wrapU = cut ? Texture.CLAMP_ADDRESSMODE : Texture.WRAP_ADDRESSMODE; t.wrapV = wrapV ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = cut ? 2 : 8; return t;
  };
  const share = (key, url, cut) => sharedTex?.[key] ?? load(url, cut);
  const T = {
    blocks: load('dusk_blocks.jpg'), flags: load('dusk_flags.jpg'), cliff: load('dusk_cliff.jpg'), grass: load('dusk_grass.jpg'), cloth: load('dusk_cloth.jpg'), hair: load('dusk_hair.jpg'), shawl: load('dusk_shawl.jpg'),
    clouds: load('dusk_clouds.jpg', false, false), castle: load('dusk_castle.webp', true), carved: load('necro_carved_limestone.jpg'), rubble: load('cw_rubble_blocks.jpg'), slate: load('skyline_slate.jpg'), bark: load('necro_bark.jpg'), wood: load('forest_oldbark.jpg'),
    trail: load('forest_trail.jpg'), moss: load('necro_grave_moss.jpg'), vine: load('forest_vine.webp', true), flower: load('necro_night_flowers.png', true),
    iron: share('necroWroughtIron', 'necro_wrought_iron.jpg'), bronze: share('necroBell', 'necropolis_bell.jpg'), frame: share('necroPortalFrame', 'necro_portal_frame.jpg'), glyphs: share('necroPortalGlyphs', 'necro_portal_glyphs.jpg', true), paving: share('necroSlate', 'necropolis_paving.jpg'),
    white: RawTexture.CreateRGBATexture(new Uint8Array(16).fill(255), 2, 2, scene, false, false, Texture.NEAREST_SAMPLINGMODE), noise: noiseTexture(scene),
  };

  // ---- shadow maps: the still world once, the walking figure while she is near ----
  const target = (name, size) => {
    const t = new RenderTargetTexture(name, size, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Texture.NEAREST_SAMPLINGMODE, generateDepthBuffer: true });
    t.clearColor = new Color4(1, 1, 1, 1); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.renderList = []; t.ignoreCameraViewport = true; return t;
  };
  const shadow = target('dusk_sunShadow', { width: SUN_MAP.w, height: SUN_MAP.h }); shadow.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  const print = target('dusk_figureShadow', FIGURE_MAP), figUV = lightMatrix(new Matrix(), 1e5, 1e5, 0, 1, 1, 1, false), figClip = new Matrix();

  // ---- materials ----
  const VTX = ['position', 'normal', 'uv', 'color', 'aux'], live = [], candle = new Vector4(0, 0, 0, 0), feet = new Vector4(0, -99, 0, 0), torch = new Vector4(0, 0, 0, 0);
  const FRAME = ['viewProjection', 'view', 'uCam', 'uTime', 'uLightVP', 'uTorch', 'uFlick', 'uGlow', 'uCandle', 'uFigVP', 'uFeet'];
  const make = (name, shader, { attributes = VTX, uniforms = [], samplers = [], blend = null, twoSided = false, depthWrite = true } = {}) => {
    const m = new ShaderMaterial(`mat_dusk_${name}`, scene, { vertex: shader, fragment: shader }, { attributes, uniforms: [...FRAME, ...uniforms], samplers: ['uShadow', 'uNoise', 'uFig', ...samplers], needAlphaBlending: blend !== null });
    m.backFaceCulling = !twoSided; if (blend !== null) m.alphaMode = blend; if (!depthWrite) m.disableDepthWrite = true;
    m.setMatrix('uLightVP', sun.uv); m.setMatrix('uFigVP', figUV); m.setVector4('uTorch', torch); m.setVector4('uCandle', candle); m.setVector4('uFeet', feet); m.setVector3('uCam', Vector3.Zero());
    m.setFloat('uTime', 0); m.setFloat('uFlick', 1); m.setFloat('uGlow', 0); m.setTexture('uShadow', shadow); m.setTexture('uNoise', T.noise); m.setTexture('uFig', print);
    live.push(m); return m;
  };
  const solid = (name, map, surf, twoSided = false) => { const m = make(name, 'dkSolid', { uniforms: ['uSurf'], samplers: ['uMap', 'uMoss'], twoSided }); m.setTexture('uMap', map); m.setTexture('uMoss', T.moss); m.setVector4('uSurf', new Vector4(...surf)); return m; };
  const leaf = (name, map, { trans = 1, gain = 2, fade = [0, 1], size = [512, 512], cut = 0.42 } = {}) => { const m = make(name, 'dkLeaf', { uniforms: ['uLeaf', 'uTexSize', 'uCut'], samplers: ['uMap'], twoSided: true }); m.setTexture('uMap', map); m.setVector4('uLeaf', new Vector4(trans, gain, ...fade)); m.setVector2('uTexSize', new Vector2(...size)); m.setFloat('uCut', cut); return m; };
  const mat = {
    rock: solid('rock', T.cliff, [1, 2.2, 0.05, 0.02]), stone: solid('stone', T.cliff, [0.45, 2.3, 0.03, 0.02]), stoneCut: solid('stoneCut', T.carved, [1, 3.1, 0.010, 0.03]), field: solid('field', T.rubble, [1, 2.3, 0.03, 0.02]),
    blocks: solid('blocks', T.blocks, [1, 1.75, 0.028, 0.03]), flags: solid('flags', T.flags, [1, 1.55, 0.022, 0.07]), steps: solid('steps', T.carved, [1, 2.3, 0.018, 0.05]), trim: solid('trim', T.carved, [1, 2.3, 0.018, 0.03]), slate: solid('slate', T.slate, [1, 2.1, 0.03, 0.10]), vault: solid('vault', T.blocks, [1, 2.1, 0.028, 0.02]),
    iron: solid('iron', T.iron, [1, 2.0, 0.03, 0.35]), bronze: solid('bronze', T.bronze, [1, 2.6, 0.02, 0.5]), black: solid('black', T.white, [1, 0.03, 0, 0]), wood: solid('wood', T.wood, [1, 2.0, 0.03, 0.02]), cloth: solid('banner', T.cloth, [1, 2.4, 0.004, 0], true), coal: solid('coal', T.white, [1, 0.26, 0, 0]),
    bark: solid('bark', T.bark, [1, 1.7, 0.03, 0.0]), stream: make('stream', 'dkStream', { attributes: ['position', 'normal', 'uv'], blend: Constants.ALPHA_COMBINE, twoSided: true }), rusted: solid('rusted', T.iron, [1, 2.2, 0.01, 0.45]), felt: solid('felt', T.cloth, [1, 1.3, 0.004, 0], true),
    portalFrame: solid('portalFrame', T.frame, [1, 2.7, 0.05, 0.10]), portalGlyphs: solid('portalGlyphs', T.glyphs, [1, 2.7, 0.05, 0.10]), portalSlate: solid('portalSlate', T.paving, [1, 2.5, 0.06, 0.06]),
    vine: leaf('ivy', T.vine, { trans: 0.9, gain: 2.5 }), flower: leaf('nightlily', T.flower, { trans: 0.8, gain: 2.1, fade: [30, 12] }),
  };

  // ---- masonry, rock and statues ----
  const lights = new LightField(), glows = [], B = Object.fromEntries(Object.keys(mat).map((k) => [k, new Batch()]));
  const { veil } = buildDuskArchitecture(B, lights, glows);
  buildDuskStatues(B);
  const LEAFY = new Set(['vine', 'flower', 'cloth', 'felt']), casters = { solid: [], vine: [] };
  for (const [k, b] of Object.entries(B)) { const m = b.toMesh(`dusk_${k}`, scene, mat[k], { lights, wrap: LEAFY.has(k) ? 0.5 : 0.12 }); if (!m) continue; meshes.push(m); if (k === 'vine') casters.vine.push(m); else if (!['flower', 'black', 'stream', 'coal'].includes(k)) casters.solid.push(m); }

  // ---- ground ----
  const maps = bakeMaps(scene, lights);
  const groundMat = make('ground', 'dkGround', { attributes: ['position', 'normal'], uniforms: ['uRect'], samplers: ['uGrass', 'uTrail', 'uRock', 'uCtl'] });
  groundMat.setTexture('uGrass', T.grass); groundMat.setTexture('uTrail', T.trail); groundMat.setTexture('uRock', T.cliff); groundMat.setTexture('uCtl', maps.ctl); groundMat.setVector4('uRect', maps.rect);
  for (const [x0, x1, z0, z1] of [[-96, -32, -48, 88], [-32, 32, -48, 20], [-32, 32, 20, 88], [32, 96, -48, 88], [-32, 32, -164, -62]]) {
    const w = x1 - x0, h = z1 - z0, pos = [], nor = [], idx = [], slot = new Int32Array((w + 1) * (h + 1)).fill(-1);
    const at = (i, j) => { const k = j * (w + 1) + i; if (slot[k] < 0) { const x = x0 + i, z = z0 + j, e = 0.35, gx = (duskTerrain(x + e, z) - duskTerrain(x - e, z)) / (2 * e), gz = (duskTerrain(x, z + e) - duskTerrain(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); slot[k] = pos.length / 3; pos.push(OX + x, duskTerrain(x, z), OZ + z); nor.push(-gx / l, 1 / l, -gz / l); } return slot[k]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = x0 + i + 0.5, z = z0 + j + 0.5; if (duskGroundInset(x, z) < -1.4 || (Math.abs(x) < 16 && z < -100 && z > -137)) continue;
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); idx.push(a, b, c, a, c, d);
    }
    if (!idx.length) continue;
    const m = new Mesh(`dusk_ground_${x0}_${z0}`, scene), vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.indices = idx; vd.applyToMesh(m); m.material = groundMat; m.isPickable = false; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; meshes.push(m); casters.solid.push(m);
  }
  const grassMat = make('grass', 'dkGrass', { attributes: ['position', 'color'], uniforms: ['uRect', 'uReach', 'uPixel'], samplers: ['uField'], twoSided: true });
  grassMat.setTexture('uField', maps.field); grassMat.setVector4('uRect', maps.rect); grassMat.setVector4('uReach', new Vector4(...REACH.dense, ...REACH.last)); grassMat.setFloat('uPixel', 0.0011);
  const meadow = buildMeadow(scene, grassMat, maps); meshes.push(...meadow.meshes);

  // ---- people ----
  const people = (name, batches, surfaces, rig, drag) => {
    const list = [];
    for (const [k, b] of Object.entries(batches)) {
      const m = make(`${name}_${k}`, 'dkFigure', { attributes: [...VTX, 'pivot'], uniforms: ['uSurf', 'uBones', 'uDrag'], samplers: ['uMap', 'uMoss'], twoSided: true }), [map, surf] = surfaces[k];
      m.setTexture('uMap', map); m.setTexture('uMoss', T.moss); m.setVector4('uSurf', new Vector4(...surf)); m.setVector3('uDrag', drag); m.onBindObservable.add(() => m.getEffect().setMatrices('uBones', rig.data));
      const mesh = b.toMesh(`dusk_${name}_${k}`, scene, m); if (mesh) { list.push(mesh); meshes.push(mesh); }
    }
    return list;
  };
  const SURF = { plate: [T.iron, [1, 2.0, 0.004, 0.62]], cloth: [T.cloth, [1, 1.15, 0.005, 0.0]], hair: [T.hair, [1, 1.15, 0.006, 0.12]], pale: [T.white, [1, 0.60, 0, 0.05]], shawl: [T.shawl, [1, 2.0, 0.003, 0.0]] };
  const K = DUSK.KNIGHT, ky = duskTerrain(K.x - OX, K.z - OZ) - 0.02, drag = Vector3.Zero(), knight = createKnight(scene, make, { ...K, y: ky, clip: figClip });
  const bearerRig = new Rig([[0, 0, 0], [0, 1.80, 0], [0.15, 1.36, 0.05], [-0.25, 1.20, 0.09], [-0.092, 0.92, 0], [0.092, 0.92, 0]]);
  const bearer = people('bearer', buildBearer(), SURF, bearerRig, drag);
  for (const m of bearer) m.alwaysSelectAsActiveMesh = true;

  // ---- sky, the castle, birds ----
  const plain = (name, m, data) => { const mesh = new Mesh(`dusk_${name}`, scene), vd = new VertexData(); Object.assign(vd, data); vd.applyToMesh(mesh); mesh.material = m; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.freezeWorldMatrix(); meshes.push(mesh); return mesh; };
  const skyMat = make('sky', 'dkSky', { attributes: ['position'], samplers: ['uClouds'], twoSided: true, depthWrite: false }); skyMat.setTexture('uClouds', T.clouds);
  {
    const pos = [], idx = [], la = 20, lo = 36;
    for (let i = 0; i <= la; i++) for (let j = 0; j <= lo; j++) { const t = i / la * Math.PI, p = j / lo * TAU; pos.push(Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); }
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const a = i * (lo + 1) + j, b = a + lo + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    plain('skyDome', skyMat, { positions: pos, indices: idx });
  }
  const castleMat = make('castle', 'dkCastle', { attributes: ['position', 'uv'], samplers: ['uMap'], blend: Constants.ALPHA_COMBINE, twoSided: true, depthWrite: false }); castleMat.setTexture('uMap', T.castle);
  {
    const cx = -164, cz = -92, y0 = -40, H = 124, W = H * 595 / 1049 / 2;
    plain('farCastle', castleMat, { positions: [cx - W, y0, cz, cx + W, y0, cz, cx + W, y0 + H, cz, cx - W, y0 + H, cz], uvs: [1, 0, 0, 0, 0, 1, 1, 1], indices: [0, 1, 2, 0, 2, 3] }).alphaIndex = 0;
  }
  const birdMat = make('birds', 'dkBird', { attributes: ['position', 'normal', 'color'], twoSided: true });
  {
    const rng = createRng(5150), pos = [], nor = [], col = [], idx = [];
    for (let i = 0; i < 26; i++) {
      const c = i < 14 ? [DUSK.TOWER.x, 24, DUSK.TOWER.z] : [6, 10, -178], s = 0.55 + rng() * 0.25, q = [rng(), rng(), rng(), rng()], o = pos.length / 3;
      for (const [x, z] of [[0, 0.20], [0, -0.26], [s * 0.55, 0.12], [s * 0.55, -0.10], [s * 1.15, -0.16], [-s * 0.55, 0.12], [-s * 0.55, -0.10], [-s * 1.15, -0.16]]) { pos.push(x, 0, z); nor.push(OX + c[0], c[1], OZ + c[2]); col.push(...q); }
      idx.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4, o, o + 1, o + 6, o, o + 6, o + 5, o + 5, o + 6, o + 7);
    }
    plain('birds', birdMat, { positions: pos, normals: nor, colors: col, indices: idx });
  }

  // ---- the bowl ----
  const P = DUSK.POOL, probe = new ReflectionProbe('dusk_bowlProbe', 256, scene, true, false, false);
  probe.position = new Vector3(OX + P.x, P.y + 1.0, OZ + P.z); probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  const waterMat = make('water', 'dkWater', { attributes: ['position', 'uv', 'color'], uniforms: ['uCubePos', 'uFall', 'uWade'], samplers: ['uCube'], blend: Constants.ALPHA_COMBINE, twoSided: true });
  const wade = new Vector4(0, 0, 0, 0); waterMat.setTexture('uCube', probe.cubeTexture); waterMat.setVector3('uCubePos', probe.position); waterMat.setVector3('uFall', new Vector3(mournerSpout.x, 0, mournerSpout.z)); waterMat.setVector4('uWade', wade);
  {
    const pos = [], uv = [], col = [], idx = [], S = 56, R = 10;
    for (let r = 0; r <= R; r++) for (let s = 0; s <= S; s++) { const a = s / S * TAU, q = r / R, x = P.x + Math.cos(a) * P.rx * q, z = P.z + Math.sin(a) * P.rz * q; pos.push(OX + x, P.y, OZ + z); uv.push(x, z); col.push(0, clamp((P.y - duskFloorLocal(x, z)) / 0.8, 0, 1), 0, 1); }
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) { const a = r * (S + 1) + s, c = a + S + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); }
    const w = plain('water', waterMat, { positions: pos, uvs: uv, colors: col, indices: idx }); w.alphaIndex = 1;
  }

  // ---- flames, ash, sparks and wisps in one additive batch ----
  const glowMat = make('glow', 'dkGlow', { attributes: ['position', 'normal', 'uv', 'color'], uniforms: ['uHand', 'uCandles', 'uPalm'], blend: Constants.ALPHA_ADD, twoSided: true, depthWrite: false });
  glowMat.setMatrix('uHand', bearerRig.bones[2]); glowMat.setFloat('uCandles', 3); const palm = new Vector4(0, 0, 0, 0); glowMat.setVector4('uPalm', palm);
  {
    const rng = createRng(90210);
    CANDLE_TIPS.forEach(([x, y, z], i) => glows.push({ x, y, z, size: 0.040, kind: 10, c: [1, 1, 1], a: i }, { x, y, z, size: 0.30, kind: 11, c: [0.62, 0.24, 0.07], a: i }));
    glows.push({ x: 0, y: 0.075, z: 0, size: 0.060, kind: 20, c: [1, 1, 1] }, { x: 0.012, y: 0.05, z: -0.01, size: 0.036, kind: 20, c: [1, 1, 1] }, { x: -0.014, y: 0.045, z: 0.012, size: 0.031, kind: 20, c: [1, 1, 1] }, { x: 0, y: 0.06, z: 0, size: 0.30, kind: 21, c: [0.42, 0.12, 0.035] });
    for (let i = 0; i < 260; i++) glows.push({ x: rng() * 24, y: rng() * 10, z: rng() * 24, size: 0.010 + rng() * 0.016, kind: 2, c: rng() < 0.7 ? [1.0, 0.42, 0.18] : [0.85, 0.62, 0.52] });
    for (let i = 0; i < 38; i++) { const a = rng() * TAU, r = 1.5 + rng() * 13; glows.push({ x: OX + P.x + Math.cos(a) * Math.min(r, 10.4), y: DUSK.TERRACE.y + 0.5 + rng() * 2.4, z: OZ + P.z + Math.sin(a) * r, size: 0.20 + rng() * 0.16, kind: 4, c: [0.16, 0.92, 0.95] }); }
    const pos = [], nor = [], uv = [], col = [], idx = [];
    for (const g of glows) { const b = pos.length / 3, ph = rng(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(g.x, g.y, g.z); nor.push(g.size, g.kind, ph); uv.push(u, v); col.push(...g.c, g.a ?? 1); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    plain('glows', glowMat, { positions: pos, normals: nor, uvs: uv, colors: col, indices: idx }).alphaIndex = 8;
  }

  // ---- return veil (shared necropolis portal shader) ----
  const returnVeilMat = new ShaderMaterial('mat_duskReturnVeil', scene, 'necroWater', { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility', 'uPortalLive', 'uTintA', 'uTintB'], samplers: ['uPortalTex'] });
  returnVeilMat.backFaceCulling = false; returnVeilMat.setFloat('uStarVisibility', 1); returnVeilMat.setFloat('uPortalLive', 0); returnVeilMat.setTexture('uPortalTex', T.white);
  returnVeilMat.setColor3('uTintA', Color3.FromHexString('#124e8a')); returnVeilMat.setColor3('uTintB', Color3.FromHexString('#38b8e0'));
  const veilMesh = veil.toMesh(scene, returnVeilMat); if (veilMesh) { veilMesh.freezeWorldMatrix(); meshes.push(veilMesh); }

  // ---- shadow casters ----
  const castMats = [];
  const caster = (name, map, list, { tex = T.white, cut = 0, clip = sun.clip, rig = null, sway = null } = {}) => {
    if (!list.length) return;
    const s = rig ? 'dkCastFigure' : 'dkCast', m = new ShaderMaterial(`mat_dusk_cast_${name}`, scene, { vertex: s, fragment: s }, { attributes: rig ? ['position', 'uv', 'pivot', 'aux'] : ['position', 'uv'], uniforms: ['uLightClip', 'uCut', 'uBones', 'uDrag'], samplers: ['uMap'] });
    m.backFaceCulling = false; m.setMatrix('uLightClip', clip); m.setFloat('uCut', cut); m.setTexture('uMap', tex); if (rig) { m.setVector3('uDrag', sway); m.onBindObservable.add(() => m.getEffect().setMatrices('uBones', rig.data)); }
    map.setMaterialForRendering(list, m); map.renderList.push(...list); castMats.push([m, list[0]]);
  };
  caster('solid', shadow, casters.solid); caster('vine', shadow, casters.vine, { tex: T.vine, cut: 0.45 }); caster('bearer', print, bearer, { rig: bearerRig, sway: drag, clip: figClip });
  // Whoever is near the pilgrim, the knight or the Свечница, owns the small moving print.
  let printed = bearer; const printFor = (list) => { if (printed === list) return; printed = list; print.renderList = [...list]; };
  knight.load((shader, attributes, lightClip) => { const m = new ShaderMaterial('mat_dusk_cast_knight', scene, { vertex: shader, fragment: shader }, { attributes, uniforms: ['uLightClip', 'uCut', 'uPal'], samplers: ['uMap'] }); m.backFaceCulling = false; m.setMatrix('uLightClip', lightClip); m.setFloat('uCut', 0); m.setTexture('uMap', T.white); return m; }).then(() => {
    print.setMaterialForRendering(knight.casters, knight.castMaterial); meshes.push(...knight.meshes); for (const m of knight.meshes) m.setEnabled(meshes[0].isEnabled());
  }).catch((e) => { knight.failed = true; console.error('Рыцарь Заката не загрузилась', e); });
  probe.renderList.push(...meshes.filter((m) => !/_(water|glows|grass|bearer|flower)/.test(m.name)));

  const cam = new Vector3(), setAll = (fn) => { for (const m of live) fn(m); };
  probe.cubeTexture.onBeforeRenderObservable.add(() => setAll((m) => m.setVector3('uCam', probe.position)));
  probe.cubeTexture.onAfterRenderObservable.add(() => setAll((m) => m.setVector3('uCam', cam)));
  const warmed = new Set(); for (const m of meshes) if (m.material && !warmed.has(m.material)) { warmed.add(m.material); m.material.forceCompilation?.(m); }
  for (const [m, first] of castMats) m.forceCompilation(first);

  const air = new ForestAir(scene, { shadow, noise: T.noise, map: maps.air, rect: maps.rect, lightVP: sun.uv, name: 'dusk', shader: duskMarchShader() });
  const triangles = meshes.reduce((n, m) => n + (m.name.includes('grass') ? 0 : m.getTotalIndices() / 3), 0);
  let stage = 0, wait = 0, last = null, glow = 0, bearerOn = true;
  const queue = scene.customRenderTargets, push = (t) => { queue.push(t); t.resetRefreshCounter(); }, drop = (t) => { const i = queue.indexOf(t); if (i >= 0) queue.splice(i, 1); };
  function prepare() {
    if (stage === 0) { if ((T.vine.isReady() && castMats.every(([m, f]) => m.isReadyForSubMesh(f, f.subMeshes[0], false))) || ++wait > 600) { push(shadow); stage = 1; wait = 0; } }
    else if (stage === 1 && ++wait > 2) { drop(shadow); push(probe.cubeTexture); stage = 2; wait = 0; }
    else if (stage === 2 && ++wait > 2) { drop(probe.cubeTexture); stage = 3; }
  }
  /** Fit the little print round the walking figure; parked far away while she is not there. */
  function followFigure(x, y, z, on) {
    const c = [R3, U3, M3].map((a) => dot3(a, x, y + 1.25, z)), at = on ? c[0] : 1e5;
    lightMatrix(figUV, at, c[1], c[2] - 14, 1.55, 1.75, 17, false); lightMatrix(figClip, c[0], c[1], c[2] - 14, 1.55, 1.75, 17, true);
    const i = queue.indexOf(print); if (on && i < 0) queue.push(print); else if (!on && i >= 0) queue.splice(i, 1);
  }

  return {
    meshes, returnVeilMat, air, knight, bearerRig, candle, wade,
    stats: { triangles, drawCalls: meshes.length },
    get ready() { return stage === 3 && (knight.ready || knight.failed); },
    get meadowTriangles() { return meadow.triangles; },
    /** How brightly the bowl burns, 0..1. */
    get glow() { return glow; }, set glow(v) { glow = v; },
    /** Whoever leaves before the first prints are done finds the queue clean; they are drawn again on return. */
    leave() { drop(print); drop(shadow); drop(probe.cubeTexture); if (stage < 3) stage = wait = 0; last = null; },
    /** `pose` is what the encounter decided for this frame (see duskEncounter.js). */
    update(time, camera, light = null, pose = null) {
      prepare();
      const dt = last === null ? 0 : clamp(time - last, 0, 0.1); last = time;
      cam.copyFrom(camera.position); meadow.pick(camera);
      if (light) torch.set(light.x, light.y, light.z, light.intensity * 0.92); else torch.w = Math.max(0, torch.w - dt * 7);
      const h = pose?.bearer, hx = OX + (h?.x ?? 0), hz = OZ + (h?.z ?? 0), near = !!h && Math.hypot(hx - cam.x, hz - cam.z) < 90;
      if (near !== bearerOn) { bearerOn = near; for (const m of bearer) m.isVisible = near; }
      if (near) {
        const s = Math.sin(h.stride), c = Math.cos(h.stride), g = h.gait, bob = Math.abs(c) * 0.022 * g, sway = Math.sin(time * 0.8) * 0.02;
        bearerRig.place(hx, h.y + bob - 0.01, hz, h.yaw, 0.03 * g, s * 0.035 * g + sway);
        bearerRig.turn(0, 0.05 + 0.05 * h.reach, 0.05 * s * g, 0); bearerRig.turn(1, 0.12 - 0.20 * h.reach + 0.02 * Math.sin(time * 0.7), h.look, 0.05 * Math.sin(time * 0.47) + 0.30 * h.tilt);
        bearerRig.turn(2, -0.05 - 0.34 * h.reach + 0.03 * Math.sin(time * 1.3), -0.06 * s * g, 0.02 * c * g, 0, 0.012 * Math.sin(time * 1.1), 0); bearerRig.turn(3, 0.05 - 0.5 * h.strike + 0.02 * Math.sin(time * 1.9), 0.1 * s * g, 0);
        bearerRig.turn(4, -0.42 * s * g, 0, 0, 0, Math.max(0, c) * 0.05 * g, 0); bearerRig.turn(5, 0.42 * s * g, 0, 0, 0, Math.max(0, -c) * 0.05 * g, 0);
        drag.set(-Math.sin(h.yaw) * h.speed * 0.17, 0.02 * h.speed, -Math.cos(h.yaw) * h.speed * 0.17);
        const t = CANDLE_TIPS[0], q = bearerRig.bones[2].m, w = 0.93 + 0.05 * Math.sin(time * 11.3) + 0.04 * Math.sin(time * 6.1 + 2);
        candle.set(q[0] * t[0] + q[4] * t[1] + q[8] * t[2] + q[12], q[1] * t[0] + q[5] * t[1] + q[9] * t[2] + q[13], q[2] * t[0] + q[6] * t[1] + q[10] * t[2] + q[14], (0.55 + 0.42 * Math.min(5, h.candles)) * Math.min(1, h.candles) * w);
        glowMat.setFloat('uCandles', h.candles); wade.set(hx, 0, hz, h.wading); feet.set(hx, h.y, hz, 1 - h.wading);
      } else { candle.w = 0; wade.w = 0; feet.w = 0; glowMat.setFloat('uCandles', 0); }
      const kd = Math.hypot(K.x - cam.x, K.z - cam.z), closer = kd < Math.hypot(hx - cam.x, hz - cam.z), up = knight.update(dt, time, pose?.knight ?? IDLE, cam, true);
      if (up && closer) {
        // The fire on her palm takes the place of the candle light, which nobody else needs here.
        const f = knight.flame, w = 0.92 + 0.06 * Math.sin(time * 12.1) + 0.05 * Math.sin(time * 7.3 + 1); palm.set(knight.palm.x, knight.palm.y, knight.palm.z, f * w);
        candle.set(knight.palm.x, knight.palm.y + 0.10, knight.palm.z, 0.42 * f * w); printFor(knight.casters);
      } else { palm.w = 0; printFor(bearer); }
      if (up && closer) followFigure(K.x, ky - 0.2, K.z, kd < 46); else followFigure(hx, h?.y ?? 0, hz, near && Math.hypot(hx - cam.x, hz - cam.z) < 46);
      const flick = 0.95 + 0.04 * Math.sin(time * 9.1) + 0.035 * Math.sin(time * 5.3 + 1.2) + 0.025 * Math.sin(time * 17.7);
      grassMat.setFloat('uPixel', 2 * Math.tan(camera.fov / 2) / Math.max(200, engine.getRenderHeight()) * 0.5);
      setAll((m) => { m.setFloat('uTime', time); m.setVector3('uCam', cam); m.setFloat('uFlick', flick); m.setFloat('uGlow', glow); });
      returnVeilMat.setFloat('uTime', time); returnVeilMat.setVector3('uCameraPos', cam);
      if (stage >= 1) air.sync(time, dt, torch, flick, glow);
    },
  };
}
