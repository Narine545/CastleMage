import test from 'node:test';
import assert from 'node:assert/strict';

import { ARCH, LORE_ENTRIES } from '../src/config.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { WalkController } from '../src/gameplay/controller.js';
import { findNearestTarget } from '../src/gameplay/proximity.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { LORE_ANCHORS } from '../src/world/buildScene.js';
import { buildNecropolis } from '../src/world/buildNecropolis.js';
import {
  NECROPOLIS,
  getNecropolisFloorHeight,
  getNecropolisStairLinearY,
  isPointInNecropolisLanding,
} from '../src/world/necropolisState.js';

function makeFixture() {
  const keys = [
    'necroStone', 'necroSlate', 'necroSoil', 'necroInscription', 'necroMoss',
    'necroWeed', 'necroFog', 'iron', 'wax', 'ember',
  ];
  const builders = {};
  for (const key of keys) builders[key] = new GeoBuilder(`test_${key}`);
  builders.necroFog.defaultAoFn = null;
  builders.necroWeed.defaultAoFn = null;
  builders.ember.defaultAoFn = null;
  const colliders = [];
  const lanternAnchors = [];
  const result = buildNecropolis(builders, colliders, lanternAnchors);
  return { builders, colliders, lanternAnchors, result };
}

function makeController(colliders) {
  const controller = Object.create(WalkController.prototype);
  controller.poly = getRoomPolygon();
  controller.colliders = colliders;
  controller.posX = 22.35;
  controller.posZ = -12.15;
  return controller;
}

function isValidStandingPoint(controller, x, z, fromX = 22.35, fromZ = -11.80) {
  if (!isPointInPolygon(x, z, controller.poly)) return false;
  // Keep the previous valid position during resolution. If the controller's
  // safety fallback returns that previous position, the candidate was blocked;
  // comparing against a candidate that was already assigned would hide it.
  controller.posX = fromX;
  controller.posZ = fromZ;
  const [rx, rz] = controller._resolveCollisions(x, z);
  return Math.hypot(rx - x, rz - z) < 1e-6 && isPointInPolygon(rx, rz, controller.poly);
}

test('Lower Necropolis stair meets the deck and has a flat intermediate landing', () => {
  const n = NECROPOLIS;
  assert.equal(n.STAIR_TOP_Z, -13.95, 'top riser must meet the Viaduct deck edge');
  assert.equal(n.STAIR_UPPER_STEPS + n.STAIR_LOWER_STEPS, 40);
  assert.equal(n.STAIR_STEPS, 40);
  assert.ok(n.STAIR_LANDING_Z1 > n.STAIR_LANDING_Z0);
  assert.ok(Math.abs(n.STAIR_LANDING_DEPTH - 1.25) < 1e-9);
  assert.ok(Math.abs(n.STAIR_LANDING_Y + 3.24) < 1e-9);

  const landingZ = (n.STAIR_LANDING_Z0 + n.STAIR_LANDING_Z1) * 0.5;
  assert.equal(isPointInNecropolisLanding(22.4, landingZ), true);
  assert.ok(Math.abs(getNecropolisFloorHeight(22.4, landingZ) - n.STAIR_LANDING_Y) < 1e-9);
  assert.ok(Math.abs(getNecropolisStairLinearY(landingZ) - n.STAIR_LANDING_Y) < 1e-9);
  assert.ok(Math.abs(getFloorHeight(22.4, n.STAIR_TOP_Z - 0.15) + 0.18) < 1e-9);
  assert.ok(Math.abs(getFloorHeight(22.4, n.STAIR_LANDING_Z0 - 0.15) + 3.42) < 1e-9);
  assert.ok(Math.abs(getFloorHeight(22.4, -32.0) + 7.20) < 1e-9);
});

test('Lower Necropolis emits bespoke geometry, real obstacles, fog and warm braziers', () => {
  const { builders, colliders, lanternAnchors, result } = makeFixture();
  for (const key of Object.keys(builders)) {
    assert.ok(builders[key].indices.length > 0, `empty geometry bucket: ${key}`);
    assert.ok(builders[key].positions.every(Number.isFinite), `non-finite geometry: ${key}`);
  }
  assert.equal(lanternAnchors.length, 2);
  assert.equal(result.brazierSpots.length, 2);
  assert.equal(result.lightDefs.length, 4);
  assert.ok(result.lightDefs.some((light) => light.r > light.b && light.base >= 6));
  assert.ok(colliders.some((c) => c.tag === 'necro-central-tomb'));
  assert.ok(colliders.some((c) => c.tag === 'necro-brazier'));
  assert.ok(colliders.some((c) => c.tag === 'necro-broken-cross'));
  assert.equal(colliders.filter((c) => c.tag === 'necro-stair-newel').length, 2);
  assert.equal(colliders.filter((c) => c.tag === 'necro-stair-buttress').length, 10);

  const brokenCross = colliders.find((c) => c.tag === 'necro-broken-cross');
  for (const box of colliders.filter((c) => c.type === 'box')) {
    const outside = brokenCross.x < box.minX || brokenCross.x > box.maxX
      || brokenCross.z < box.minZ || brokenCross.z > box.maxZ;
    assert.ok(outside, 'broken cross must not be buried in a grave collider');
  }
});

test('Lower Necropolis route remains walkable with the real player radius and obstacles', () => {
  const { colliders } = makeFixture();
  const controller = makeController(colliders);
  assert.ok(isValidStandingPoint(controller, 22.35, -11.80, 22.35, -12.15), 'invalid previous-position origin');
  for (const [x, z] of [
    [22.35, -12.15], [22.35, -14.20], [22.35, -19.435],
    [22.35, -25.90], [22.35, -30.50], [28.65, -35.50],
  ]) {
    assert.ok(isValidStandingPoint(controller, x, z), `blocked standing point ${x},${z}`);
  }

  const step = 0.15;
  const minX = 16.5, maxX = 32.3, minZ = -37.5, maxZ = -11.5;
  const nx = Math.floor((maxX - minX) / step) + 1;
  const nz = Math.floor((maxZ - minZ) / step) + 1;
  const index = (ix, iz) => iz * nx + ix;
  const xy = (ix, iz) => [minX + ix * step, minZ + iz * step];
  const start = [39, Math.round((-12.15 - minZ) / step)];
  const target = [39, Math.round((-36.0 - minZ) / step)];
  assert.ok(isValidStandingPoint(controller, ...xy(...start)));
  assert.ok(isValidStandingPoint(controller, ...xy(...target)));

  const queue = [start];
  const seen = new Set([index(...start)]);
  let found = false;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current[0] === target[0] && current[1] === target[1]) {
      found = true;
      break;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = [current[0] + dx, current[1] + dz];
      if (next[0] < 0 || next[1] < 0 || next[0] >= nx || next[1] >= nz) continue;
      const id = index(...next);
      if (seen.has(id)) continue;
      if (!isValidStandingPoint(controller, ...xy(...next), ...xy(...current))) continue;
      seen.add(id);
      queue.push(next);
    }
  }
  assert.equal(found, true, 'Viaduct entry must reach the lower court through the stair');
});

test('Lower Necropolis connection preserves the real player-radius clearance', () => {
  const { colliders } = makeFixture();
  const controller = makeController(colliders);
  const r = ARCH.PLAYER_R;
  assert.equal(r, 0.42, 'the navigation fixture must use the production player radius');
  const landingZ = (NECROPOLIS.STAIR_LANDING_Z0 + NECROPOLIS.STAIR_LANDING_Z1) * 0.5;

  for (const z of [-13.80, -14.00, -14.20, -15.00, landingZ, -25.90]) {
    assert.ok(isValidStandingPoint(controller, 22.40, z), `center route blocked at ${z}`);
  }
  for (const z of [-14.00, -15.00, landingZ, -25.90]) {
    const leftClear = NECROPOLIS.STAIR_X0 + r + 0.01;
    const rightClear = NECROPOLIS.STAIR_X1 - r - 0.01;
    assert.ok(isValidStandingPoint(controller, leftClear, z), `left radius clearance blocked at ${z}`);
    assert.ok(isValidStandingPoint(controller, rightClear, z), `right radius clearance blocked at ${z}`);
    assert.ok(!isValidStandingPoint(controller, NECROPOLIS.STAIR_X0 + r - 0.01, z), `left wall penetrated at ${z}`);
    assert.ok(!isValidStandingPoint(controller, NECROPOLIS.STAIR_X1 - r + 0.01, z), `right wall penetrated at ${z}`);
  }
  // These deck points are inside the old perimeter but overlap the newel caps.
  // They must be rejected by the new real colliders, not merely hidden by BFS.
  assert.ok(!isValidStandingPoint(controller, 21.35, -13.53), 'left newel must block the deck capsule');
  assert.ok(!isValidStandingPoint(controller, 23.45, -13.53), 'right newel must block the deck capsule');
  assert.ok(isValidStandingPoint(controller, 22.35, -13.53), 'center deck route must remain clear');
});

test('Lower Necropolis movement controller descends the real stepped route', () => {
  const { colliders } = makeFixture();
  const controller = makeController(colliders);
  Object.assign(controller, {
    camera: { position: { set() {} }, rotation: { set() {} } },
    enabled: true,
    attractMode: false,
    posX: 22.35,
    posZ: -12.15,
    floorY: 0,
    yaw: Math.PI,
    pitch: 0,
    velX: 0,
    velZ: 0,
    keys: new Set(['KeyW']),
    touchMove: 0,
    bobPhase: 0,
    lastStepHalf: 0,
    ladderClimb: null,
    onStep: () => {},
  });

  let steps = 0;
  for (; steps < 600 && controller.posZ >= -30.45; steps++) {
    controller.update(steps / 60, 1 / 60);
    assert.ok(Number.isFinite(controller.posX + controller.posZ + controller.floorY));
    assert.ok(isPointInPolygon(controller.posX, controller.posZ, controller.poly));
  }
  assert.ok(controller.posZ < -30.45, 'the controller must reach the lower court');
  assert.ok(Math.abs(controller.floorY - NECROPOLIS.COURT_FLOOR_Y) < 0.02);
});

test('Necropolis lore anchors are usable from standing positions', () => {
  const interactables = LORE_ENTRIES.map((entry) => ({ ...entry, ...LORE_ANCHORS[entry.id] }));
  const cases = [
    ['necro_landing', 22.35, -19.435, NECROPOLIS.STAIR_LANDING_Y],
    ['necro_tomb', 22.35, -30.50, NECROPOLIS.COURT_FLOOR_Y],
    ['necro_cross', 28.65, -35.50, NECROPOLIS.COURT_FLOOR_Y],
  ];
  for (const [id, x, z, floor] of cases) {
    const target = LORE_ANCHORS[id];
    const y = floor + 1.65;
    const forward = { x: target.x - x, y: target.y - y, z: target.z - z };
    const nearest = findNearestTarget({ interactables, x, y, z, forward });
    assert.equal(nearest?.item.id, id, `lore target ${id} is not aimable`);
  }
});

test('Necropolis audio crossfades independently and warms near braziers', () => {
  const audio = new DungeonSynthAudio();
  audio.setEnvironment(22.4, -32.0);
  assert.ok(audio.necroMix > 0.99);
  assert.equal(audio.viaMix, 0);

  audio.setEnvironment(22.4, -12.2);
  assert.equal(audio.necroMix, 0);
  assert.ok(audio.viaMix > 0.99);

  audio.setEnvironment(22.4, -19.435);
  assert.ok(audio.necroMix > 0.99, 'the stair must use the Necropolis ambience');
  assert.equal(audio.viaMix, 0);

  audio.setEnvironment(19.65, -29.75);
  assert.ok(audio.necroMix > 0.99);
  assert.ok(audio.necroFireProx > 0.99);
  assert.ok(audio.hearthProx > 0.99);
});

test('Necropolis crypt footsteps retain procedural synthesis without recordings', () => {
  const audio = new DungeonSynthAudio();
  const oscillators = [];
  const gains = [];
  audio.enabled = true;
  audio.sfxVol = 0.9;
  audio.sfxRev = { name: 'sfx-reverb' };
  audio.sfxDry = { name: 'sfx-dry' };
  audio.samples.play = () => false;
  audio.ctx = {
    currentTime: 1,
    createOscillator() {
      const oscillator = {
        type: '',
        frequency: {
          values: [],
          setValueAtTime(value) { this.values.push(['set', value]); },
          exponentialRampToValueAtTime(value) { this.values.push(['ramp', value]); },
        },
        connect() {},
        start() { this.started = true; },
        stop() { this.stopped = true; },
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain() {
      const gain = {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
      gains.push(gain);
      return gain;
    },
  };

  audio.playFootstep(false, 'crypt');
  assert.equal(oscillators.length, 1);
  assert.equal(oscillators[0].started, true);
  assert.equal(oscillators[0].stopped, true);
  assert.deepEqual(oscillators[0].frequency.values.at(-1), ['ramp', 34]);
  assert.equal(gains.length, 1);
});
