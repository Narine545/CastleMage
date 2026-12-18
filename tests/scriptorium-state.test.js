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
import { getFloorHeight } from '../src/utils/archMath.js';

const advance = (state, seconds, dt = 0.1) => {
  const events = [];
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += dt) {
    events.push(...state.update(dt));
  }
  return events;
};

const outside = { x: -2.15, z: 4.50, radius: 0.42 };
const inside = { x: -7.45, z: 5.35, radius: 0.42 };

function clearLadder(state) {
  assert.equal(state.toggleLadder({ x: -2.5, z: SCRIPTORIUM.ladder.northZ, radius: 0.42 }).ok, true);
  advance(state, 2);
  assert.equal(state.ladder, 1);
}

test('scriptorium progression requires moving ladder, climbing for matrix, and operating press', () => {
  const state = new ScriptoriumState();
  assert.equal(state.door, 0);
  assert.equal(state.archiveUnlocked, false);
  // Ladder starts right in front of the secret bookcase and blocks it.
  assert.deepEqual(state.toggleDoor(outside), { ok: false, reason: 'ladder-in-way' });
  assert.deepEqual(state.collectMatrix(), { ok: false, reason: 'ladder-required' });
  assert.deepEqual(state.operatePress(), { ok: false, reason: 'matrix-required' });

  clearLadder(state);
  // Moving the ladder alone is not enough — the visitor must climb up to reach the matrix.
  assert.deepEqual(state.collectMatrix(), { ok: false, reason: 'climb-required' });
  state.setClimbState(true, 1.0);
  assert.deepEqual(state.toggleLadder(outside), { ok: false, reason: 'on-ladder' });
  assert.deepEqual(state.toggleDoor(outside), { ok: false, reason: 'on-ladder' });
  assert.deepEqual(state.collectMatrix(), { ok: true });
  assert.deepEqual(state.collectMatrix(), { ok: false, reason: 'already-collected' });
  state.setClimbState(false, 0);

  assert.deepEqual(state.operatePress(), { ok: true });
  assert.deepEqual(state.operatePress(), { ok: false, reason: 'press-busy' });

  const events = advance(state, 2.2);
  assert.ok(events.includes('press-print'));
  assert.ok(events.includes('archive-open'));
  assert.equal(state.archiveUnlocked, true);
  assert.equal(state.archiveTarget, 1);
  assert.equal(state.pressBusy, false);
  assert.ok(state.archive > 0.4);
  advance(state, 2.4);
  assert.ok(state.archive > 0.99);
});

test('ladder stays on flat floor (clear of dais steps) and never rolls through an open door', () => {
  const l = SCRIPTORIUM.ladder;
  for (let i = 0; i <= 40; i++) {
    const z = l.southZ - l.railHalfWidth + (i / 40) * (l.northZ - l.southZ + l.railHalfWidth * 2);
    assert.equal(getFloorHeight(l.bottomX, z), 0, `ladder foot enters dais step at z=${z}`);
  }
  const state = new ScriptoriumState();
  clearLadder(state);
  assert.equal(state.toggleDoor(outside).ok, true);
  advance(state, 2);
  assert.equal(state.door, 1);
  // Trying to roll the ladder back across the open bookcase leaf is rejected.
  assert.deepEqual(state.toggleLadder(outside), { ok: false, reason: 'door-open' });
  // Closing the door restores ladder return.
  assert.equal(state.toggleDoor(outside).ok, true);
  advance(state, 2);
  assert.equal(state.door, 0);
  assert.equal(state.toggleLadder({ x: -2.5, z: l.southZ, radius: 0.42 }).ok, true);
});

test('door sweep protects the visitor but remains usable from both sides once ladder is cleared', () => {
  const state = new ScriptoriumState();
  clearLadder(state);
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
  clearLadder(blocked);
  assert.deepEqual(
    blocked.toggleDoor({ x: -3.72, z: 5.35, radius: 0.42 }),
    { ok: false, reason: 'door-blocked' },
  );
  assert.equal(blocked.doorTarget, 0);

  const nearMiss = new ScriptoriumState();
  clearLadder(nearMiss);
  assert.deepEqual(
    nearMiss.toggleDoor({ x: -2.30, z: 4.61, radius: 0.42 }),
    { ok: false, reason: 'door-blocked' },
  );
});

test('door collider samples follow the same hinge transform as the renderer', () => {
  const state = new ScriptoriumState();
  clearLadder(state);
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
  assert.ok(colliders.at(-1).x > SCRIPTORIUM.door.hingeX);
  assert.ok(colliders.every((c) => c.x > SCRIPTORIUM.portal.innerX));
});

test('ladder sweep protects its whole leaning segment and exposes its current Z', () => {
  const state = new ScriptoriumState();
  assert.equal(getLadderZ(0), SCRIPTORIUM.ladder.northZ);
  assert.equal(getLadderZ(1), SCRIPTORIUM.ladder.southZ);
  assert.deepEqual(
    state.toggleLadder({ x: -3.45, z: 4.60, radius: 0.42 }),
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
