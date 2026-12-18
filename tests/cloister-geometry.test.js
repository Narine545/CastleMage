import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { LORE_ENTRIES } from '../src/config.js';
import { WalkController } from '../src/gameplay/controller.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon, roomVertexAO } from '../src/utils/archMath.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { createRng } from '../src/utils/rng.js';
import { buildCloister } from '../src/world/buildCloister.js';
import { CLOISTER, isPointInCloister, isPointInCloisterGarth } from '../src/world/cloisterState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';

function makeCloisterBuilders() {
  const keys = [
    'cloisterStone', 'cloisterCarved', 'cloisterFlagstone', 'cloisterGravel', 'cloisterMoss',
    'cloisterSlate', 'cloisterTimber', 'cloisterIron', 'cloisterYew', 'cloisterHerb',
    // Forbidden decoration buckets — included to assert ZERO geometry is ever added to them!
    'brass', 'obsCopper', 'wax', 'iron',
  ];
  const b = {};
  for (const k of keys) b[k] = new GeoBuilder(`test_${k}`);
  b.cloisterYew.defaultAoFn = null;
  b.cloisterHerb.defaultAoFn = null;
  return b;
}

test('Open Cloister uses strictly zero brass/copper/wax/candles and populates all 10 unique buckets', () => {
  const src = readFileSync(new URL('../src/world/buildCloister.js', import.meta.url), 'utf8');
  assert.equal(/\bb\.(brass|obsCopper|wax|iron)\b/.test(src), false, 'buildCloister must not reference brass/copper/wax/iron');
  assert.equal(/\bcandleSpots\b/.test(src), false, 'buildCloister must not spawn candles');

  const b = makeCloisterBuilders();
  const colliders = [];
  const lanternAnchors = [];
  const res = buildCloister(null, b, {}, colliders, lanternAnchors, createRng(0x7c105));

  assert.equal(b.brass.positions.length, 0);
  assert.equal(b.obsCopper.positions.length, 0);
  assert.equal(b.wax.positions.length, 0);
  assert.equal(b.iron.positions.length, 0);
  assert.equal(lanternAnchors.length, 2, 'Only NE & SW corner oil-wick lanterns should be lit');
  assert.equal(res.lightDefs.length, 6);

  for (const k of [
    'cloisterStone', 'cloisterCarved', 'cloisterFlagstone', 'cloisterGravel', 'cloisterMoss',
    'cloisterSlate', 'cloisterTimber', 'cloisterIron', 'cloisterYew', 'cloisterHerb',
  ]) {
    assert.ok(b[k].indices.length > 0, `Expected non-empty geometry for ${k}`);
  }
});

test('Open Cloister room polygon is simple, CCW, non-intersecting, and stays strictly at y=0', () => {
  const poly = getRoomPolygon();
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    area2 += ax * bz - bx * az;
  }
  assert.ok(area2 > 0, `Expected positive CCW signed area, got ${area2}`);

  const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    for (let j = i + 2; j < poly.length; j++) {
      if (i === 0 && j === poly.length - 1) continue;
      const c = poly[j], d = poly[(j + 1) % poly.length];
      const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
      const proper = ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
      assert.equal(proper, false, `Polygon edge ${i} intersects edge ${j}`);
    }
  }

  for (const [x, z, expectedGarth] of [
    [-8.2, CLOISTER.CZ, false],
    [-10.2, CLOISTER.CZ, false],
    [CLOISTER.CX, CLOISTER.Z_N - 0.8, false],
    [CLOISTER.CX, CLOISTER.Z_S + 0.8, false],
    [CLOISTER.X_W + 0.9, CLOISTER.CZ, false],
    [CLOISTER.CX + 1.8, CLOISTER.CZ, true],
    [CLOISTER.CX, CLOISTER.CZ + 1.8, true],
  ]) {
    assert.equal(isPointInCloister(x, z), true);
    assert.equal(isPointInCloisterGarth(x, z), expectedGarth);
    assert.equal(isPointInPolygon(x, z, poly), true, `(${x},${z}) must be inside room polygon`);
    assert.equal(getFloorHeight(x, z), 0.0, `(${x},${z}) must not leak West Wing ramp height`);
  }

  // Verify neighboring West Wing ramp at z=-12.2 is unaffected
  assert.ok(getFloorHeight(-18.0, -12.2) > 1.0);
  assert.equal(isPointInCloister(-18.0, -12.2), false);

  // Verify cool slate vertex AO (no warm Great Hall shift inside Cloister at x = -18, z = -22.2)
  const [r, , bl] = roomVertexAO(-18.0, 1.0, -22.2, 0, 1, 0);
  assert.ok(bl > r, `Expected cool moonlight-slate AO inside cloister (r=${r}, b=${bl})`);
});

test('Open Cloister exterior walls clear every adjacent castle wing and skirt to y=-32', () => {
  const wt = CLOISTER.WALL_T;
  assert.ok(CLOISTER.Z_N + wt < -15.62, 'North exterior must clear Upper Landing (-15.62)');
  assert.ok(CLOISTER.Z_N + wt < -15.44, 'North exterior must clear Corridor south buttress (-15.44)');
  assert.ok(CLOISTER.X_W - wt > -23.42, 'West exterior must clear Great Hall (-23.42)');
  assert.ok(CLOISTER.X_E + wt < -7.74, 'East exterior must clear Conservatory pilaster (-7.74)');

  const b = makeCloisterBuilders();
  buildCloister(null, b, {}, [], [], createRng(0x7c105));
  let minY = Infinity;
  for (let i = 1; i < b.cloisterStone.positions.length; i += 3) {
    if (b.cloisterStone.positions[i] < minY) minY = b.cloisterStone.positions[i];
  }
  assert.ok(minY <= -31.99, `Expected exterior foundation skirts to reach y=-32, got ${minY}`);
});

test('Player can walk from Conservatory across the East throat into the Cloister and reach the well', () => {
  const b = makeCloisterBuilders();
  const colliders = [];
  buildCloister(null, b, {}, colliders, [], createRng(0x7c105));

  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const noop = () => {};
  globalThis.window = { addEventListener: noop, removeEventListener: noop };
  globalThis.document = { addEventListener: noop, removeEventListener: noop, pointerLockElement: null };
  try {
    const camera = { position: { set() {} }, rotation: { x: 0, y: 0, set() {} } };
    const canvas = { addEventListener: noop, requestPointerLock: noop };
    const ctrl = new WalkController(camera, canvas, colliders, noop);
    ctrl.enabled = true;
    ctrl.posX = -6.0;
    ctrl.posZ = CLOISTER.CZ;

    let t = 0;
    const walkUntil = (yaw, done, maxSteps = 220) => {
      for (let i = 0; i < maxSteps && !done(); i++) {
        ctrl.keys.clear();
        ctrl.yaw = yaw;
        ctrl.keys.add('KeyW');
        ctrl.update(t, 0.05);
        t += 0.05;
      }
    };
    // Step straight west (-X) from Conservatory (-6.0) toward the well (-15.4)
    walkUntil(-Math.PI / 2, () => ctrl.posX <= -14.1, 200);
    assert.ok(ctrl.posX < -13.0, `Expected player to reach central well from Conservatory, stopped at x=${ctrl.posX}`);
    assert.ok(ctrl.posX > CLOISTER.WELL_X + CLOISTER.WELL_R, 'Well collider must stop player before entering shaft');

    // Verify player can walk the full covered ambulatory centerline loop (E -> N -> W -> S) past benches & piers
    ctrl.posX = -10.12; ctrl.posZ = CLOISTER.CZ;
    walkUntil(0, () => ctrl.posZ >= -17.72); // North to North-walk centerline
    assert.ok(ctrl.posZ >= -17.80, `Expected NE corner centerline, z=${ctrl.posZ}`);
    walkUntil(-Math.PI / 2, () => ctrl.posX <= -20.68); // West along North ambulatory past both benches
    assert.ok(ctrl.posX <= -20.55, `Expected NW corner along North ambulatory, x=${ctrl.posX}`);
    walkUntil(Math.PI, () => ctrl.posZ <= -22.20); // South along West ambulatory to West memorial niche
    assert.ok(ctrl.posZ <= -22.05, `Expected player to reach West memorial niche walk, z=${ctrl.posZ}`);
    walkUntil(Math.PI, () => ctrl.posZ <= -26.68); // Continue South to SW corner centerline
    assert.ok(ctrl.posZ <= -26.55, `Expected SW corner, z=${ctrl.posZ}`);
    walkUntil(Math.PI / 2, () => ctrl.posX >= -10.20); // East along South viewing loggia back to SE corner
    assert.ok(ctrl.posX >= -10.35, `Expected SE corner along South loggia, x=${ctrl.posX}`);
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test('Cloister lore entries and audio zone isolation are wired', () => {
  const ids = new Set(LORE_ENTRIES.map((e) => e.id));
  assert.ok(ids.has('cloister_well'));
  assert.ok(ids.has('cloister_epitaph'));
  assert.ok(ids.has('cloister_sundial'));
  assert.equal(LORE_ENTRIES.length, 26);

  const audio = new DungeonSynthAudio();
  audio.setEnvironment(-18.0, -22.2);
  assert.ok(audio.cloisterMix > 0.99);
  assert.equal(audio.greatMix, 0);
  assert.equal(audio.consMix, 0);

  audio.setEnvironment(-3.0, -22.2);
  assert.equal(audio.cloisterMix, 0);
  assert.ok(audio.consMix > 0.99);
});
