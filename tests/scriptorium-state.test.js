import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRIPTORIUM,
  ScriptoriumState,
  getDoorColliders,
  getDoorPoint,
  getLadderZ,
  isPointInScriptorium,
} from '../src/world/scriptoriumState.js';

const advance = (state, seconds, dt = 0.1) => {
  const events = [];
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += dt) {
    events.push(...state.update(dt));
  }
  return events;
};

const outside = { x: -2.15, z: 4.50, radius: 0.42 };
const inside = { x: -7.45, z: 5.35, radius: 0.42 };

test('scriptorium progression requires the ladder, matrix, and press in order', () => {
  const state = new ScriptoriumState();
  assert.equal(state.door, 0);
  assert.equal(state.archiveUnlocked, false);
  assert.deepEqual(state.collectMatrix(), { ok: false, reason: 'ladder-required' });
  assert.deepEqual(state.operatePress(), { ok: false, reason: 'matrix-required' });

  assert.equal(state.toggleLadder({ x: -2.5, z: SCRIPTORIUM.ladder.northZ }).ok, true);
  advance(state, 2);
  assert.equal(state.ladder, 1);
  assert.deepEqual(state.collectMatrix(), { ok: true });
  assert.deepEqual(state.collectMatrix(), { ok: false, reason: 'already-collected' });
  assert.deepEqual(state.operatePress(), { ok: true });
  assert.deepEqual(state.operatePress(), { ok: false, reason: 'press-busy' });

  const events = advance(state, 2.2);
  assert.ok(events.includes('press-print'));
  assert.ok(events.includes('archive-open'));
  assert.equal(state.archiveUnlocked, true);
  assert.equal(state.archiveTarget, 1);
  assert.equal(state.pressBusy, false);
  assert.ok(state.archive > 0.5);
  advance(state, 2.2);
  assert.ok(state.archive > 0.99);
});

test('door sweep protects the visitor but remains usable from both sides', () => {
  const state = new ScriptoriumState();
  assert.equal(state.toggleDoor(outside).ok, true);
  advance(state, 2);
  assert.equal(state.door, 1);
  assert.equal(state.toggleDoor(outside).opening, false);
  advance(state, 2);
  assert.equal(state.door, 0);

  assert.equal(state.toggleDoor(inside).ok, true);
  advance(state, 2);
  assert.equal(state.toggleDoor(inside).ok, true);

  const blocked = new ScriptoriumState();
  assert.deepEqual(
    blocked.toggleDoor({ x: -3.72, z: 5.35, radius: 0.42 }),
    { ok: false, reason: 'door-blocked' },
  );
  assert.equal(blocked.doorTarget, 0);

  // This near miss lies between the old 16-sample positions. The exact arc
  // test must reject it rather than allowing the leaf to pass through a player.
  assert.deepEqual(
    new ScriptoriumState().toggleDoor({ x: -2.30, z: 4.61, radius: 0.42 }),
    { ok: false, reason: 'door-blocked' },
  );
});

test('door collider samples follow the same hinge transform as the renderer', () => {
  const state = new ScriptoriumState();
  state.toggleDoor(null);
  advance(state, 2);
  const colliders = getDoorColliders(state.door);
  assert.equal(colliders.length, 6);
  for (let i = 0; i < colliders.length; i++) {
    const along = (i / (colliders.length - 1)) * SCRIPTORIUM.door.width;
    const [x, z] = getDoorPoint(state.door, along);
    assert.ok(Math.abs(colliders[i].x - x) < 1e-9);
    assert.ok(Math.abs(colliders[i].z - z) < 1e-9);
  }
  // The complete leaf swings out into Hall 1; no collider enters the throat.
  assert.ok(colliders.at(-1).x > SCRIPTORIUM.door.hingeX);
  assert.ok(colliders.every((c) => c.x > SCRIPTORIUM.portal.innerX));
});

test('ladder sweep protects its whole leaning segment and exposes its current Z', () => {
  const state = new ScriptoriumState();
  assert.equal(getLadderZ(0), SCRIPTORIUM.ladder.northZ);
  assert.equal(getLadderZ(1), SCRIPTORIUM.ladder.southZ);
  assert.deepEqual(
    state.toggleLadder({ x: -3.72, z: 3.86, radius: 0.42 }),
    { ok: false, reason: 'ladder-blocked' },
  );
  assert.equal(state.toggleLadder({ x: -2.5, z: SCRIPTORIUM.ladder.northZ, radius: 0.42 }).ok, true);
  advance(state, 2);
  assert.equal(state.ladder, 1);
  assert.equal(getLadderZ(state.ladder), SCRIPTORIUM.ladder.southZ);
});

test('scriptorium floor membership includes only the room and its real throat', () => {
  assert.equal(isPointInScriptorium(-10, 5.35), true);
  assert.equal(isPointInScriptorium(-5.75, 5.35), true);
  assert.equal(isPointInScriptorium(-5.75, 7.0), false);
  assert.equal(isPointInScriptorium(-6.0, 4.0), false);
  assert.equal(isPointInScriptorium(-13.5, 5.35), false);
});
