import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ARCADE, arcadeCentre, DUSK, DUSK_ORIGIN, DUSK_SWORDS, DUSK_TRAIL, duskFloorLocal, duskMovementLayer, getDuskFloorHeight, getDuskSurface, getDuskZoneName, isPointInDusk, resolveDuskMove,
  DUSK_SUN,
} from '../src/world/duskState.js';
import { createDuskEncounter, DUSK_RULES, inDuskCourt, OFFERINGS, VIGIL } from '../src/gameplay/duskEncounter.js';
import { BearerActor, CANDLE_TIPS, PACE } from '../src/world/dusk/duskBearer.js';
import { buildFarCastle, cragRadius, lightCastle } from '../src/world/dusk/duskCastle.js';
import { puffVolume } from '../src/world/dusk/duskClouds.js';
import { buildDuskStatues } from '../src/world/dusk/duskFigures.js';
import { buildDuskArchitecture } from '../src/world/dusk/duskArchitecture.js';
import { KnightActor } from '../src/world/dusk/duskKnight.js';
import { parseFigure } from '../src/world/figure/figureRig.js';
import { Batch, LightField } from '../src/world/forest/forestBatch.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { LORE_ENTRIES } from '../src/config.js';
import { isPointInForest } from '../src/world/forestState.js';

const { x: OX, z: OZ } = DUSK_ORIGIN;
/** Walk a polyline through the real movement layer; returns where it ended. */
function walk(points, wade = 0) {
  let [x, z] = points[0].map((v, i) => v + (i ? OZ : OX)), y = getDuskFloorHeight(x, z), slow = 0;
  for (const [lx, lz] of points.slice(1)) {
    const tx = lx + OX, tz = lz + OZ;
    for (let guard = 0; guard < 900 && Math.hypot(tx - x, tz - z) > 0.4; guard++) {
      const d = Math.hypot(tx - x, tz - z), s = Math.min(0.09, d), [nx, nz] = resolveDuskMove(x + (tx - x) / d * s, z + (tz - z) / d * s, { posX: x, posZ: z });
      const ny = getDuskFloorHeight(nx, nz);
      assert.ok(Math.abs(ny - y) < 0.36, `step of ${(ny - y).toFixed(2)} m at ${(nx - OX).toFixed(1)}, ${(nz - OZ).toFixed(1)}`);
      if (Math.hypot(nx - x, nz - z) < 0.01) slow++; x = nx; z = nz; y = ny;
    }
    assert.ok(Math.hypot(tx - x, tz - z) < 0.9, `blocked on the way to ${lx.toFixed(1)}, ${lz.toFixed(1)}: stood at ${(x - OX).toFixed(1)}, ${(z - OZ).toFixed(1)}`);
  }
  assert.ok(slow < 60); return [x - OX, z - OZ];
}

test('the pilgrim road leads from the portal to the balcony without a jump', () => {
  assert.ok(isPointInDusk(DUSK.SPAWN.x, DUSK.SPAWN.z)); assert.ok(!isPointInForest(DUSK.SPAWN.x, DUSK.SPAWN.z));
  walk([...DUSK_TRAIL.filter((_, i) => i % 6 === 4), [0, -36], [0, -69], [0, -83], [0, -99.5], [3.4, -104], [8.6, -112], [8.6, -128], [0, -132], [0, -139], [0, -143.6]]);
  // Out of the court, into each aisle and back.
  const mid = arcadeCentre(2);
  for (const s of [-1, 1]) walk([[s * 8, mid], [s * 14.4, mid], [s * 14.4, arcadeCentre(4)], [s * 8, arcadeCentre(4)]]);
});

test('nobody falls into the abyss', () => {
  for (const [x, z] of [[14, -40], [-14, -40], [3.5, -52], [-3.5, -52], [0, -146.5], [6.5, -143], [26, -90], [-40, -30]]) {
    const [rx, rz] = resolveDuskMove(x + OX, z + OZ);
    assert.ok(duskFloorLocal(rx - OX, rz - OZ) > -1.2, `${x}, ${z} leads to ${duskFloorLocal(rx - OX, rz - OZ).toFixed(1)} m`);
  }
  assert.equal(typeof getDuskZoneName(OX, OZ), 'string'); assert.notEqual(getDuskZoneName(OX, OZ), getDuskZoneName(OX, OZ - 115));
  assert.ok(getDuskSurface(OX, OZ - 104)); assert.ok(duskMovementLayer);
});

const step = (e, seconds, player, lit, each = null) => { for (let t = 0; t < seconds; t += 1 / 30) { e.update(1 / 30, typeof player === 'function' ? player() : player, lit); each?.(e); } };

test('the Свечница walks her whole round and never gets stuck', () => {
  const e = createDuskEncounter(), legs = new Set(), away = { x: OX, z: OZ + 20 }; let still = 0, worst = 0, last = [e.state.x, e.state.z];
  step(e, 420, away, true, ({ state: s }) => { legs.add(s.leg); const moved = Math.hypot(s.x - last[0], s.z - last[1]); last = [s.x, s.z]; still = moved < 0.002 ? still + 1 / 30 : 0; worst = Math.max(worst, still); assert.ok(inDuskCourt(s.x + OX, s.z + OZ)); });
  assert.equal(legs.size, VIGIL.length); assert.ok(worst < 7, `stood for ${worst.toFixed(1)} s`); assert.equal(e.state.mode, 'vigil');
});

test('she is blind without a flame, slow to start, and takes only the fire', () => {
  const e = createDuskEncounter(), me = { x: OX - 4, z: OZ - 106 };
  step(e, 60, me, false); assert.equal(e.thefts, 0); assert.ok(!['notice', 'chase', 'take'].includes(e.state.mode));
  e.drain();
  step(e, 0.2, me, true); assert.equal(e.state.mode, 'notice'); assert.ok(e.drain().includes('notice'));
  let moved = false; step(e, 40, me, true, () => { moved ||= e.takeCaught(); });
  assert.ok(moved, 'a pilgrim who stands still is caught'); assert.ok(e.thefts >= 1); assert.ok(e.drain().includes('mercy'));
  assert.ok(e.state.candleGoal > 3); assert.ok(DUSK_RULES.chase[1] < 4.35, 'one can always outrun her');
  assert.ok(!inDuskCourt(DUSK.MERCY.x, DUSK.MERCY.z));
});

test('three fires wake the bowl and let her put out her candles', () => {
  const e = createDuskEncounter(), bowl = e.actions.find((a) => a.id === 'dusk-bowl'), rest = e.actions.find((a) => a.id === 'dusk-bearer'), player = { x: OX + 6.2, z: OZ - 113 };
  let doused = 0; const ctx = { player, torchLit: false, toast() {}, douseTorch() { doused++; }, audio: null };
  assert.equal(bowl.activate(ctx).ok, false); assert.equal(e.offerings, 0);
  for (let i = 0; i < OFFERINGS; i++) { assert.ok(bowl.isEnabled()); assert.equal(rest.isEnabled(), false); assert.ok(bowl.activate({ ...ctx, torchLit: true }).ok); }
  assert.equal(doused, OFFERINGS); assert.equal(bowl.isEnabled(), false);
  step(e, 90, player, true); assert.equal(e.thefts, 0, 'she no longer hunts');
  assert.ok(e.glow > 0.98); assert.equal(e.state.candleGoal, 0); assert.ok(rest.isEnabled()); assert.ok(e.drain().includes('rest'));
  let spoken = null; rest.activate({ player, dialogue: (d) => { spoken = d; } }); assert.equal(spoken.speaker, 'СВЕЧНИЦА'); assert.ok(spoken.lines.length >= 3);
});

test('masonry and statues are finite, wound outwards and affordable', () => {
  const sound = (b, name) => {
    let turned = 0, n = 0; assert.ok(b.pos.every(Number.isFinite) || Array.from(b.pos.slice(0, b.n * 3)).every(Number.isFinite), name);
    for (let i = 0; i < b.m; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => b.idx[i + k]), P = (v, k) => b.pos[v * 3 + k], N = (v, k) => b.nor[v * 3 + k], u = [0, 1, 2].map((k) => P(r, k) - P(p, k)), w = [0, 1, 2].map((k) => P(q, k) - P(p, k));
      const c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...c); if (l < 1e-9) continue; n++;
      if (c.reduce((s, v, k) => s + v * (N(p, k) + N(q, k) + N(r, k)), 0) < 0) turned++;
    }
    return n ? turned / n : 0;
  };
  const tris = (o) => Object.values(o).reduce((s, b) => s + b.m / 3, 0);
  const lights = new LightField(), glows = [], B = new Proxy({}, { get: (o, k) => (o[k] ??= new Batch()) });
  buildDuskArchitecture(B, lights, glows); buildDuskStatues(B);
  assert.ok(tris(B) < 240000, `${tris(B)}`);
  for (const k of ['blocks', 'flags', 'rock', 'steps', 'stoneCut']) assert.ok(sound(B[k], k) < 0.06, `${k}: ${sound(B[k], k)}`);
});

import { gunzipSync } from 'node:zlib';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
await MeshoptDecoder.ready;
const figureBytes = name => gunzipSync(readFileSync(new URL(`../public/models/${name}.glb.gz`, import.meta.url)));
const figureFile = name => { const b = figureBytes(name); return parseFigure(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), MeshoptDecoder); };

test('the knight is a sound, affordable figure', () => {
  const f = figureFile('knight'), tris = (n) => f.meshes.get(n).indices.length / 3;
  assert.ok(tris('gear') + tris('hair') + tris('head') + tris('eyes') + tris('sword') < 118000); assert.ok(tris('gear_far') + tris('hair_far') < 30000);
  for (const c of ['vigil', 'rise', 'poise', 'offer', 'tell']) assert.ok(f.clips.has(c), c);
  for (const [n, m] of f.meshes) {
    const { POSITION: p, WEIGHTS_0: w, JOINTS_0: j } = m.streams; assert.ok(m.indices.every((i) => i < p.count), n);
    for (let i = 0; i < p.count; i += 7) { let s = 0; for (let k = 0; k < 4; k++) { s += w.data[i * w.stride / w.data.BYTES_PER_ELEMENT + k]; assert.ok(j.data[i * j.stride / j.data.BYTES_PER_ELEMENT + k] < f.bones.length); } assert.equal(s, 255, `${n} ${i}`); }
  }
});

test('the knight wakes, speaks with her hands and goes back to her vigil', () => {
  const a = new KnightActor(figureFile('knight')), seen = new Set(), cue = { awake: false, gaze: 0, act: null, id: 0, speaking: false }; let t = 0, flame = 0;
  const run = (s) => { for (const end = t + s; t < end; t += 1 / 30) { a.update(1 / 30, t, cue, 2.5, 0); seen.add(a.state); flame = Math.max(flame, a.flame); assert.ok(a.pose.palette.every(Number.isFinite)); } };
  run(1); assert.equal(a.state, 'vigil'); assert.ok(a.star < 0.01);
  Object.assign(cue, { awake: true, gaze: 0.6 }); run(4); assert.equal(a.state, 'poise'); assert.ok(a.star > 0.9); assert.ok(Math.abs(a.gaze[0] - 0.6 * 0.74) < 0.05);
  Object.assign(cue, { act: 'offer', id: 1, speaking: true }); run(6); assert.ok(seen.has('gesture')); assert.ok(flame > 0.9, 'fire on her palm'); assert.equal(a.state, 'poise'); assert.ok(a.flame < 0.05);
  // Leaving in the middle of the waking turns it round instead of jumping.
  Object.assign(cue, { awake: false, speaking: false }); run(1); assert.equal(a.state, 'sink'); cue.awake = true; run(0.1); assert.equal(a.state, 'rise'); run(4); assert.equal(a.state, 'poise');
  cue.awake = false; run(6); assert.equal(a.state, 'vigil'); assert.ok(a.star < 0.05);
});

test('the Свечница is a sound figure whose candles sit where the game lights them', () => {
  const f = figureFile('bearer'), tris = (n) => f.meshes.get(n).indices.length / 3, raw = figureBytes('bearer'), extras = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString()).asset.extras;
  assert.ok(['gear', 'hair', 'light', 'knife'].reduce((n, k) => n + tris(k), 0) < 72000); assert.ok(tris('gear_far') + tris('hair_far') < 24000);
  assert.deepEqual(CANDLE_TIPS.map((t) => [...t]), extras.tips); assert.deepEqual({ ...PACE }, extras.pace); for (const c of ['stand', 'search', 'walk', 'run', 'take', 'mourn']) assert.ok(f.clips.has(c), c);
});

test('the Свечница walks, hunts, takes and mourns without a jump', () => {
  const a = new BearerActor(figureFile('bearer')), h = { mode: 'vigil', x: 0, z: 0, wx: 0, wz: 0, y: 0, yaw: 0, speed: 0, gait: 0, reach: 0, strike: 0, tilt: 0, look: 0, candles: 3 }; let t = 0, last = null, worst = 0; const tip = {};
  const run = (s, change = {}) => { Object.assign(h, change); for (const end = t + s; t < end; t += 1 / 60) { h.wz += h.speed / 60; a.update(1 / 60, t, h); a.tip(0, tip); assert.ok(a.pose.palette.every(Number.isFinite)); if (last) worst = Math.max(worst, Math.hypot(tip.x - last.x, tip.y - last.y, tip.z - h.wz - last.z)); last = { x: tip.x, y: tip.y, z: tip.z - h.wz }; } return a.name; };
  assert.equal(run(1), 'stand'); assert.ok(tip.y > 1.1 && tip.y < 1.9); assert.equal(run(1, { speed: 0.78, gait: 0.56 }), 'walk'); assert.equal(run(1, { speed: 0, gait: 0, reach: 0.55 }), 'search');
  assert.equal(run(1, { mode: 'chase', speed: 2.6, gait: 1, reach: 1 }), 'run'); const z = tip.z - h.wz; assert.ok(z > 0.55, 'the light goes first'); assert.equal(run(0.6, { mode: 'take', speed: 0, strike: 1 }), 'take');
  assert.equal(run(3, { mode: 'mourn', strike: 0, reach: 0.35, gait: 0 }), 'mourn'); assert.ok(worst < 0.09, `${worst}`);
});

test('the sky has puffs that tile, and no shader comment that would break the preprocessor', () => {
  const v = puffVolume(), at = (x, y, z) => v[((z & 63) * 64 + (y & 63)) * 64 + (x & 63)]; let jump = 0; assert.ok(v.every((n) => n > -1.1 && n <= 1));
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) jump = Math.max(jump, Math.abs(at(63, i, j) - at(64, i, j)), Math.abs(at(i, 63, j) - at(i, 64, j)), Math.abs(at(i, j, 63) - at(i, j, 64)));
  assert.ok(jump < 0.45, `${jump}`);
  for (const f of ['duskShaders', 'peopleShaders', 'duskClouds']) for (const glsl of readFileSync(new URL(`../src/world/dusk/${f}.js`, import.meta.url), 'utf8').match(/= `[\s\S]*?`;/g)) for (const c of glsl.match(/\/\/[^\n]*/g) ?? []) assert.ok(!c.includes(';'), `${f}: ${c}`);
});

test('the far castle is a sound building: closed crag, lit yards, sun on one side only', () => {
  const { batch: b, solids } = buildFarCastle(); lightCastle({ batch: b, solids }, DUSK_SUN); let top = 0, sun = 0, warm = 0, dark = 0;
  assert.ok(b.m / 3 > 20000 && b.m / 3 < 48000, `${b.m / 3}`); assert.ok(b.n < 65536);
  for (let i = 0; i < b.n; i++) { const y = b.pos[i * 3 + 1]; assert.ok(Number.isFinite(y + b.pos[i * 3] + b.nor[i * 3])); top = Math.max(top, y); sun += b.aux[i * 4 + 1] > 0; warm += b.aux[i * 4 + 3] > 40; dark += b.aux[i * 4] < 90; }
  assert.ok(top > 60 && top < 72); assert.ok(sun > b.n * 0.1 && sun < b.n * 0.7); assert.ok(warm > 1500); assert.ok(dark > 500);
  for (let a = 0; a < 6.28; a += 0.2) assert.ok(cragRadius(a, -55) > cragRadius(a, 0) * 1.2 && cragRadius(a, 0) > 13, `${a}`);
});

test('the soundscape knows the verge from the Great Hall and the court from the meadow', () => {
  const audio = new DungeonSynthAudio();
  audio.setEnvironment(OX, OZ); assert.equal(audio.duskMix, 1); assert.ok(audio.duskCourt < 0.1);
  for (const k of ['greatMix', 'consMix', 'viaMix', 'obsMix', 'necroMix', 'cryptMix', 'cloisterMix', 'scriptoriumMix', 'forestMix']) assert.equal(audio[k], 0, k);
  audio.setEnvironment(OX, OZ - 113); assert.ok(audio.duskCourt > 0.8); assert.ok(audio.duskWater > 0.3);
  audio.setEnvironment(-40, -12); assert.equal(audio.duskMix, 0); assert.ok(audio.greatMix > 0.9);
  assert.doesNotThrow(() => audio.playDusk('take'));
});

test('dusk lore covers four places and the swords stand apart', () => {
  assert.deepEqual(LORE_ENTRIES.filter((e) => e.id.startsWith('dusk_')).map((e) => e.id).sort(), ['dusk_balcony', 'dusk_mourner', 'dusk_swords', 'dusk_tower']);
  assert.equal(DUSK_SWORDS.filter((s) => s.hat).length, 2); assert.equal(DUSK_SWORDS.length, 10); assert.ok(ARCADE.count >= 5);
});
