import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene } from '@babylonjs/core';
import { ARCH, LORE_ENTRIES } from '../src/config.js';
import { WalkController } from '../src/gameplay/controller.js';
import { findNearestTarget } from '../src/gameplay/proximity.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';
import { createRng } from '../src/utils/rng.js';
import { buildFurniture } from '../src/world/buildFurniture.js';
import { buildHall } from '../src/world/buildHall.js';
import { buildScriptorium } from '../src/world/buildScriptorium.js';
import { LORE_ANCHORS } from '../src/world/buildScene.js';
import { SCRIPTORIUM } from '../src/world/scriptoriumState.js';

function makeWorld() {
  const scene = new Scene(new NullEngine());
  const builders = new Proxy({}, { get: (target, key) => target[key] ??= new GeoBuilder(String(key), null) });
  const mats = new Proxy({}, { get: () => null });
  const colliders = [];
  buildHall(builders, colliders);
  buildFurniture(scene, builders, mats, colliders, createRng(1489));
  const scriptorium = buildScriptorium(scene, builders, mats, colliders, [], createRng(0x5c821));
  const interactables = LORE_ENTRIES.map((entry) => ({
    ...entry,
    ...LORE_ANCHORS[entry.id],
    discovered: false,
    hidden: false,
  }));
  scriptorium.bindLore(interactables);
  const context = { poly: getRoomPolygon(), colliders, posX: -3.72, posZ: 5.35 };
  const resolve = (x, z, previous = [-3.72, 5.35]) => {
    // A validity query must not use the candidate itself as the fallback
    // position: that can hide a collision push in the production resolver.
    context.posX = previous[0];
    context.posZ = previous[1];
    return WalkController.prototype._resolveCollisions.call(context, x, z);
  };
  const walkable = (x, z) => {
    if (!isPointInPolygon(x, z, context.poly)) return false;
    const [rx, rz] = resolve(x, z);
    return Math.hypot(rx - x, rz - z) < 1e-5;
  };
  return { colliders, scriptorium, interactables, walkable, resolve };
}

// A small deterministic grid search uses the production collision method, not a
// separate approximation of the doorway or furniture shapes.
function findPath(walkable, start, target, step = 0.15, bounds = {}) {
  const { minX = -13.0, maxX = -2.5, minZ = 2.25, maxZ = 8.45 } = bounds;
  const nx = Math.round((maxX - minX) / step) + 1;
  const nz = Math.round((maxZ - minZ) / step) + 1;
  const key = (x, z) => `${x},${z}`;
  const world = (x, z) => [minX + x * step, minZ + z * step];
  const grid = (point) => [Math.round((point[0] - minX) / step), Math.round((point[1] - minZ) / step)];
  const nearestValid = (point) => {
    const [cx, cz] = grid(point);
    let best = null;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const x = cx + dx, z = cz + dz;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const [wx, wz] = world(x, z);
        if (!walkable(wx, wz)) continue;
        const distance = Math.hypot(wx - point[0], wz - point[1]);
        if (!best || distance < best.distance) best = { x, z, distance };
      }
    }
    return best;
  };
  const source = nearestValid(start);
  const destination = nearestValid(target);
  if (!source || !destination) return { found: false, reason: 'invalid endpoint' };
  const queue = [[source.x, source.z]];
  const cameFrom = new Map([[key(source.x, source.z), null]]);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let head = 0; head < queue.length; head++) {
    const [x, z] = queue[head];
    if (x === destination.x && z === destination.z) {
      const path = [];
      let current = key(x, z);
      while (current) {
        const [px, pz] = current.split(',').map(Number);
        path.push(world(px, pz));
        current = cameFrom.get(current);
      }
      return { found: true, path: path.reverse() };
    }
    for (const [dx, dz] of directions) {
      const nextX = x + dx, nextZ = z + dz;
      if (nextX < 0 || nextZ < 0 || nextX >= nx || nextZ >= nz) continue;
      const nextKey = key(nextX, nextZ);
      if (cameFrom.has(nextKey)) continue;
      const [wx, wz] = world(nextX, nextZ);
      if (!walkable(wx, wz)) continue;
      // Do not cut diagonally through a blocked corner.
      if (dx !== 0 && dz !== 0) {
        const [ax, az] = world(x + dx, z);
        const [bx, bz] = world(x, z + dz);
        if (!walkable(ax, az) || !walkable(bx, bz)) continue;
      }
      cameFrom.set(nextKey, key(x, z));
      queue.push([nextX, nextZ]);
    }
  }
  return { found: false, reason: 'no route', visited: queue.length };
}

function followPath(resolve, path) {
  let current = path[0];
  for (const target of path.slice(1)) {
    const start = current;
    const distance = Math.hypot(target[0] - start[0], target[1] - start[1]);
    const steps = Math.max(1, Math.ceil(distance / 0.05));
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const candidate = [start[0] + (target[0] - start[0]) * t, start[1] + (target[1] - start[1]) * t];
      // Recompute from the latest resolved position; this mirrors walking, not
      // an independent point validity query.
      const next = resolve(candidate[0], candidate[1], current);
      if (Math.hypot(next[0] - current[0], next[1] - current[1]) < 1e-7
        && Math.hypot(candidate[0] - current[0], candidate[1] - current[1]) > 1e-7) {
        return { ok: false, current, stuckAt: candidate };
      }
      current = next;
    }
  }
  return { ok: true, current };
}

test('closed bookcase blocks the route; open bookcase permits both directions', () => {
  const { scriptorium, colliders, walkable, resolve } = makeWorld();
  const hall = [-3.72, 5.35];
  const library = [-7.2, 5.35];
  assert.equal(walkable(...hall), true);
  assert.equal(walkable(...library), true);
  assert.equal(findPath(walkable, hall, library).found, false);

  assert.equal(scriptorium.state.toggleDoor(null).ok, true);
  for (let i = 0; i < 24; i++) scriptorium.update(0.1);
  const table = colliders.find((c) => c.tag === 'alchemy-table');
  assert.ok(table, 'alchemy table collider is missing');
  assert.ok(table.maxX < -1.22 || table.minX > 1.22, `alchemy table overlaps the central runner or meridian bars: [${table.minX}, ${table.maxX}]`);
  for (const door of colliders.filter((c) => c.tag === 'scriptorium-door')) {
    assert.ok(door.x > SCRIPTORIUM.portal.innerX, 'open leaf enters the portal throat');
    const cx = Math.max(table.minX, Math.min(table.maxX, door.x));
    const cz = Math.max(table.minZ, Math.min(table.maxZ, door.z));
    assert.ok(Math.hypot(door.x - cx, door.z - cz) > door.r, 'open leaf intersects the alchemy table');
  }
  const openHall = [-2.15, 4.50];
  assert.equal(walkable(...openHall), true, 'forced-open fixture starts inside the leaf');
  const inward = findPath(walkable, openHall, library);
  const outward = findPath(walkable, library, openHall);
  assert.equal(inward.found, true, JSON.stringify(inward));
  assert.equal(outward.found, true, JSON.stringify(outward));
  assert.ok(inward.path.length > 5);
  assert.ok(outward.path.length > 5);
  for (const path of [inward.path, outward.path]) {
    const followed = followPath(resolve, path);
    assert.equal(followed.ok, true, JSON.stringify(followed));
    assert.ok(Math.hypot(followed.current[0] - path.at(-1)[0], followed.current[1] - path.at(-1)[1]) < 0.20);
  }
});

test('disabled archive gate is ignored by the production collision resolver', () => {
  const { scriptorium, walkable } = makeWorld();
  const gatePoint = [-8.7, 3.95];
  assert.equal(walkable(...gatePoint), false);
  scriptorium.state.hasMatrix = true;
  scriptorium.state.operatePress();
  for (let i = 0; i < 40; i++) scriptorium.update(0.1);
  assert.equal(scriptorium.state.archiveUnlocked, true);
  assert.equal(walkable(...gatePoint), true);
});

function selectionAt(world, point, forward) {
  return findNearestTarget({
    interactables: world.interactables,
    actions: world.scriptorium.actions,
    x: point[0],
    z: point[1],
    forward,
  });
}

function selectionFacing(world, action, point) {
  const targetZ = action.getZ ? action.getZ() : action.z;
  const aim = action.getAim?.() ?? action;
  const aimX = action.aimX ?? aim.x ?? action.x;
  const aimZ = action.aimZ ?? aim.z ?? targetZ;
  const dx = aimX - point[0];
  const dz = aimZ - point[1];
  const length = Math.hypot(dx, dz);
  if (length < 1e-8) return null;
  return selectionAt(world, point, { x: dx / length, z: dz / length });
}

test('the reproduced southern approach keeps the door and matrix on their own crosshairs', () => {
  const world = makeWorld();
  const reproductions = [
    { point: [-2.1223399732623105, 4.466833755996054], yaw: 5.102440093037037 },
    { point: [-2.1323294713409617, 4.4743608670793265], yaw: 5.1039102441872375 },
  ];
  const door = world.scriptorium.actions.find((item) => item.id === 'scriptorium-door-outside');
  assert.equal(door.radius, 1.70);

  for (const { point, yaw } of reproductions) {
    assert.equal(world.walkable(...point), true);
    let selected = selectionAt(world, point, { x: Math.sin(yaw), z: Math.cos(yaw) });
    assert.equal(selected?.item, door, 'the matrix stole the reproduced door prompt');

    const dx = -4.10 - point[0], dz = 3.86 - point[1];
    const length = Math.hypot(dx, dz);
    selected = selectionAt(world, point, { x: dx / length, z: dz / length });
    assert.equal(selected?.item.id, 'scriptorium-matrix', 'the door stole the visible matrix prompt');
  }

  const point = reproductions.at(-1).point;
  const player = { x: point[0], z: point[1], radius: ARCH.PLAYER_R };
  assert.equal(door.activate({ player, toast: () => {} }).ok, true);
  assert.equal(world.scriptorium.state.doorTarget, 1);

  // The visible aim follows the open leaf, so the same approach can close it.
  world.scriptorium.state.door = 1;
  world.scriptorium.update(0);
  const selected = selectionFacing(world, door, point);
  assert.equal(selected?.item, door);
  assert.equal(door.activate({ player, toast: () => {} }).ok, true);
  assert.equal(world.scriptorium.state.doorTarget, 0);
});

/** Find a walkable route whose final HUD target can actually be activated. */
function findActivatableApproach(world, actionId) {
  const action = world.scriptorium.actions.find((item) => item.id === actionId);
  if (!action) return null;
  const targetZ = action.getZ ? action.getZ() : action.z;
  const candidates = [];
  for (let x = action.x - action.radius; x <= action.x + action.radius; x += 0.12) {
    for (let z = targetZ - action.radius; z <= targetZ + action.radius; z += 0.12) {
      const point = [x, z];
      const distance = Math.hypot(x - action.x, z - targetZ);
      if (distance < 0.05 || distance >= action.radius || !world.walkable(x, z)) continue;
      const selected = selectionFacing(world, action, point);
      if (selected?.kind === 'action' && selected.item === action) {
        candidates.push({ point, distance });
      }
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  for (const candidate of candidates) {
    // A forced-open fixture must not leave the route start inside the leaf:
    // production activation would reject that position before animating.
    const routeStart = world.scriptorium.state.door > 0.5 ? [-2.15, 4.50] : [-3.72, 5.35];
    const route = findPath(world.walkable, routeStart, candidate.point, 0.075, {
      // Include the eastward furniture detour; a west-only grid can falsely
      // report that the southern matrix and northern ladder are unreachable.
      minX: -13.0, maxX: 1.5, minZ: 1.5, maxZ: 9.0,
    });
    if (!route.found) continue;
    const followed = followPath(world.resolve, route.path);
    if (!followed.ok) continue;
    const selected = selectionFacing(world, action, followed.current);
    if (selected?.kind !== 'action' || selected.item !== action) continue;
    const result = action.activate({
      player: { x: followed.current[0], z: followed.current[1], radius: ARCH.PLAYER_R },
      toast: () => {},
    });
    if (result?.ok) return { action, point: followed.current, result, pathLength: route.path.length };
  }
  return null;
}

test('south ladder can be returned after the matrix is collected', () => {
  const world = makeWorld();
  world.scriptorium.state.ladder = 1;
  world.scriptorium.state.ladderTarget = 1;
  world.scriptorium.state.hasMatrix = true;
  world.scriptorium.update(0);
  const approach = findActivatableApproach(world, 'scriptorium-ladder');
  assert.ok(approach, 'south ladder has no safe, selectable return approach');
  assert.equal(approach.result.south, false);
});

test('all six mechanism actions have a reachable and selectable E approach', () => {
  const openDoor = (scriptorium) => {
    scriptorium.state.door = 1;
    scriptorium.state.doorTarget = 1;
    scriptorium.update(0);
  };
  const scenarios = [
    ['scriptorium-door-outside', () => {}],
    ['scriptorium-door-inside', openDoor],
    ['scriptorium-ladder', () => {}],
    ['scriptorium-matrix', (scriptorium) => {
      scriptorium.state.ladder = 1;
      scriptorium.state.ladderTarget = 1;
      scriptorium.update(0);
    }],
    ['scriptorium-press', (scriptorium) => {
      openDoor(scriptorium);
      scriptorium.state.hasMatrix = true;
    }],
    ['scriptorium-archive-lock', openDoor],
  ];
  for (const [actionId, setup] of scenarios) {
    const world = makeWorld();
    setup(world.scriptorium);
    const approach = findActivatableApproach(world, actionId);
    assert.ok(approach, `${actionId} has no walkable, selectable, safe activation point`);
    assert.ok(approach.pathLength >= 1, actionId);
    assert.equal(approach.result.ok, true, actionId);
  }
});
