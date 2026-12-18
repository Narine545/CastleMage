import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { ARCH } from '../src/config.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { createRng } from '../src/utils/rng.js';
import { buildGothicBookcase } from '../src/world/buildFurniture.js';
import { buildScriptorium } from '../src/world/buildScriptorium.js';
import {
  SCRIPTORIUM,
  getDoorColliders,
  getDoorPoint,
  getLadderZ,
  smooth01,
} from '../src/world/scriptoriumState.js';

function makeScriptorium() {
  const scene = new Scene(new NullEngine());
  const builders = new Proxy({}, {
    get: (target, key) => target[key] ??= new GeoBuilder(String(key), null),
  });
  // Geometry and TransformNodes are real; materials are irrelevant to this test.
  const mats = new Proxy({}, { get: () => null });
  const colliders = [];
  const result = buildScriptorium(scene, builders, mats, colliders, [], createRng(0x5c821));
  return { scene, colliders, result, builders };
}

const advanceRenderer = (result, seconds) => {
  const events = [];
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += 0.1) {
    events.push(...result.update(0.1));
  }
  return events;
};

test('renderer synchronises moving door and ladder colliders with their TransformNodes', () => {
  const { colliders, result } = makeScriptorium();
  const doorColliders = colliders.filter((c) => c.tag === 'scriptorium-door');
  const ladderCollider = colliders.find((c) => c.tag === 'scriptorium-ladder');
  const ladderAction = result.actions.find((a) => a.id === 'scriptorium-ladder');
  assert.equal(doorColliders.length, 6);
  assert.ok(ladderCollider);
  assert.equal(ladderAction.getZ(), SCRIPTORIUM.ladder.northZ);

  result.state.toggleDoor(null);
  advanceRenderer(result, 2.2);
  assert.ok(Math.abs(result.doorPivot.rotation.y - SCRIPTORIUM.door.openAngle) < 1e-8);
  const expectedDoor = getDoorColliders(1);
  for (let i = 0; i < doorColliders.length; i++) {
    assert.ok(Math.abs(doorColliders[i].x - expectedDoor[i].x) < 1e-8);
    assert.ok(Math.abs(doorColliders[i].z - expectedDoor[i].z) < 1e-8);
  }
  // Compare against Babylon's actual world matrix as well as the helper math.
  result.doorPivot.computeWorldMatrix(true);
  for (const along of [0, SCRIPTORIUM.door.width * 0.5, SCRIPTORIUM.door.width]) {
    const [expectedX, expectedZ] = getDoorPoint(1, along);
    const localX = SCRIPTORIUM.door.centerX - SCRIPTORIUM.door.hingeX;
    const actual = Vector3.TransformCoordinates(new Vector3(localX, 1, -along), result.doorPivot.getWorldMatrix());
    assert.ok(Math.hypot(actual.x - expectedX, actual.z - expectedZ) < 1e-5);
  }

  result.state.toggleLadder(null);
  advanceRenderer(result, 2.2);
  assert.equal(result.ladderNode.position.z, SCRIPTORIUM.ladder.southZ);
  assert.equal(ladderCollider.z, result.ladderNode.position.z);
  assert.equal(ladderAction.getZ(), getLadderZ(1));
});

test('Gothic bookcases have a solid oak core and a rear book backdrop', () => {
  const emitted = [];
  const builders = new Proxy({}, {
    get: (target, key) => {
      if (target[key]) return target[key];
      const builder = new GeoBuilder(String(key), null);
      const addQuad = builder.addQuad;
      builder.addQuad = function (p0, p1, p2, p3, facing, uvs, colMul) {
        emitted.push({ material: String(key), points: [p0, p1, p2, p3], facing });
        return addQuad.call(this, p0, p1, p2, p3, facing, uvs, colMul);
      };
      target[key] = builder;
      return builder;
    },
  });
  const cx = -4.66;
  buildGothicBookcase(builders, cx, 5.35, 1.80, 3.88, 0.60, Math.PI / 2, 0, createRng(19));

  const bookPanels = emitted.filter((quad) => quad.material === 'bookshelf');
  assert.equal(bookPanels.length, 2, 'front and rear book panels are both required');
  assert.equal(bookPanels[0].facing[0], 1);
  assert.equal(bookPanels[1].facing[0], -1);
  assert.ok(Math.abs(bookPanels[0].points[0][0] - bookPanels[1].points[0][0]) > 0.30);

  const coreFaces = emitted.filter((quad) => {
    if (quad.material !== 'wood' || Math.abs(quad.facing?.[0]) !== 1 || Math.abs(quad.facing?.[1]) > 0.01) return false;
    const xs = quad.points.map((point) => point[0]);
    const ys = quad.points.map((point) => point[1]);
    return xs.every((x) => Math.abs(Math.abs(x - cx) - 0.025) < 1e-5)
      && Math.max(...ys) - Math.min(...ys) > 2.8;
  });
  assert.ok(coreFaces.some((quad) => quad.facing[0] === 1), 'missing front face of the solid core');
  assert.ok(coreFaces.some((quad) => quad.facing[0] === -1), 'missing rear face of the solid core');
});

test('the secret bookcase has no emissive marker or extra hinge prop', () => {
  const { scene } = makeScriptorium();
  assert.equal(scene.getMeshByName('scriptoriumDoorMarkerGlow'), null);
  assert.equal(scene.meshes.some((mesh) => mesh.name.includes('scriptoriumDoorMarker')), false);
});

test('the press screw, thread, and lever stay completely below the top beam', () => {
  const { result, scene, builders } = makeScriptorium();
  const press = SCRIPTORIUM.press;
  const { topBeamBottom, screwTop } = press;
  assert.ok(screwTop + 0.012 < topBeamBottom, 'screw or thread enters the timber beam');

  // Audit emitted static vertices independently of the configured screwTop.
  let screwVertices = 0;
  for (const key of ['iron', 'brass']) {
    const builder = builders[key];
    for (let i = 0; i < builder.vertexCount; i++) {
      const x = builder.positions[i * 3], y = builder.positions[i * 3 + 1], z = builder.positions[i * 3 + 2];
      if (y <= 1.40 || Math.hypot(x - press.x, z - press.z) > 0.09) continue;
      screwVertices++;
      assert.ok(y < topBeamBottom, `${key} screw/thread vertex ${i} enters the top beam at y=${y}`);
    }
  }
  assert.ok(screwVertices > 0, 'no emitted screw/thread vertices were audited');

  scene.updateTransformMatrix();
  const leverMeshes = scene.meshes.filter((mesh) => mesh.name.startsWith('scriptoriumLever_'));
  assert.ok(leverMeshes.length > 0, 'no emitted lever meshes were audited');
  let leverVertices = 0;
  for (const mesh of leverMeshes) {
    const positions = mesh.getVerticesData('position');
    for (let i = 0; i < positions.length; i += 3) {
      const world = Vector3.TransformCoordinates(new Vector3(positions[i], positions[i + 1], positions[i + 2]), mesh.getWorldMatrix());
      leverVertices++;
      assert.ok(world.y < topBeamBottom, `${mesh.name} vertex enters the top beam at y=${world.y}`);
    }
  }
  assert.ok(leverVertices > 0);
  assert.equal(result.leverNode.position.x, press.x);
  assert.equal(result.leverNode.position.z, press.z);
  result.state.hasMatrix = true;
  result.state.operatePress();
  advanceRenderer(result, 0.2);
  assert.ok(Math.abs(result.leverNode.rotation.y) > 0);
  assert.equal(result.leverNode.rotation.z, 0);
});

test('the press/archive gap is walkable and no case blocks the inside portal', () => {
  const { colliders } = makeScriptorium();
  assert.equal(colliders.some((c) => c.tag === 'scriptorium-library-case'), false);
  const press = colliders.find((c) => c.tag === 'scriptorium-press');
  const archiveSide = colliders.filter((c) => c.tag === 'scriptorium-archive-side')
    .sort((a, b) => a.minX - b.minX)[0];
  assert.ok(press && archiveSide);
  assert.ok(archiveSide.minX - press.maxX > ARCH.PLAYER_R * 2, 'press and archive leave no player-width gap');
});

test('paper scraps never spawn inside furniture, piers, or another sheet', () => {
  const { colliders, result } = makeScriptorium();
  assert.equal(result.scrapSpots.length, 18);
  const clearance = (spot, c) => {
    if (c.enabled === false) return Infinity;
    if (c.type === 'circle') return Math.hypot(spot.x - c.x, spot.z - c.z) - c.r;
    const cx = Math.max(c.minX, Math.min(c.maxX, spot.x));
    const cz = Math.max(c.minZ, Math.min(c.maxZ, spot.z));
    return Math.hypot(spot.x - cx, spot.z - cz);
  };
  for (let i = 0; i < result.scrapSpots.length; i++) {
    const spot = result.scrapSpots[i];
    for (const c of colliders) assert.ok(clearance(spot, c) >= spot.radius, `sheet ${i} intersects ${c.tag || c.type}`);
    for (let j = i + 1; j < result.scrapSpots.length; j++) {
      const other = result.scrapSpots[j];
      assert.ok(Math.hypot(spot.x - other.x, spot.z - other.z) >= spot.radius + other.radius, `sheets ${i} and ${j} overlap`);
    }
  }
});

test('press events open the archive mesh, lore anchor, and disable its gate collider', () => {
  const { colliders, result } = makeScriptorium();
  const gate = colliders.find((c) => c.tag === 'scriptorium-archive-gate');
  const lore = [{ id: 'sealed_archive', hidden: false }];
  result.bindLore(lore);
  assert.equal(gate.enabled, true);
  assert.equal(lore[0].hidden, true);

  result.state.hasMatrix = true;
  assert.equal(result.state.operatePress().ok, true);
  const events = advanceRenderer(result, 4.0);
  assert.ok(events.includes('press-print'));
  assert.ok(events.includes('archive-open'));
  assert.equal(result.state.archiveUnlocked, true);
  assert.ok(result.archiveNode.position.y > 2.5);
  assert.equal(gate.enabled, false);
  assert.equal(lore[0].hidden, false);
});

function leafIntersectsBox(progress, box) {
  const d = SCRIPTORIUM.door;
  const angle = d.openAngle * smooth01(progress);
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const center = getDoorPoint(progress, d.width * 0.5, 0);
  const boxCenter = [(box.minX + box.maxX) * 0.5, (box.minZ + box.maxZ) * 0.5];
  const axes = [[1, 0], [0, 1], [cs, -sn], [sn, cs]];
  for (const [ax, az] of axes) {
    const distance = Math.abs((center[0] - boxCenter[0]) * ax + (center[1] - boxCenter[1]) * az);
    const boxRadius = Math.abs(ax) * (box.maxX - box.minX) * 0.5
      + Math.abs(az) * (box.maxZ - box.minZ) * 0.5;
    const leafRadius = Math.abs(cs * ax - sn * az) * d.depth * 0.5
      + Math.abs(sn * ax + cs * az) * d.width * 0.5;
    if (distance >= boxRadius + leafRadius - 1e-7) return false;
  }
  return true;
}

test('the door leaf clears fixed cases, its pocket, and the portal throughout the sweep', () => {
  const { colliders } = makeScriptorium();
  const d = SCRIPTORIUM.door;
  assert.ok(d.openAngle > -Math.PI / 2, 'the leaf must not roll back into the northern case');
  const obstacles = colliders.filter((c) => c.tag === 'scriptorium-fixed-bookcase');
  obstacles.push({ minX: -5.10, maxX: -4.965, minZ: 4.30, maxZ: 4.45, tag: 'south-clearance-pocket' });
  assert.equal(obstacles.length, 3);
  for (let i = 0; i <= 200; i++) {
    const progress = i / 200;
    for (const box of obstacles) {
      assert.equal(leafIntersectsBox(progress, box), false,
        `leaf intersects ${box.tag} at progress ${progress.toFixed(3)}`);
    }
    for (const along of [0, d.width]) {
      for (const depth of [-d.depth * 0.5, d.depth * 0.5]) {
        const [x] = getDoorPoint(progress, along, depth);
        assert.ok(x >= SCRIPTORIUM.portal.innerX,
          `leaf enters the throat at progress ${progress.toFixed(3)}`);
      }
    }
  }
});

test('all mechanism actions expose a prompt and an activation callback', () => {
  const { result } = makeScriptorium();
  assert.equal(result.actions.length, 6);
  for (const action of result.actions) {
    assert.equal(typeof action.prompt, 'function', action.id);
    assert.equal(typeof action.activate, 'function', action.id);
    assert.ok(action.radius > 0, action.id);
  }
});
