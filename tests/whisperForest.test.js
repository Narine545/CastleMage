import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPEL, CHAPEL_FRAME, ELDER, FALLEN_LOGS, FOREST, FOREST_GRID, FOREST_LANTERNS, FOREST_MOON, FOREST_PLAYER_R, FOREST_TRAILS, MENHIRS,
  chapelToWorld, forestPoolDistance, forestRimDistance, forestTreeHeight, forestTrailInfo, getForestFloorHeight, getForestPlan,
  getForestSurface, getForestZoneName, isPointInForest, resolveForestMove, shadesMoonLane,
} from '../src/world/forestState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { LORE_ENTRIES } from '../src/config.js';

const [OX, OZ] = [-260, -260];
const freeSpot = (x, z) => { const [rx, rz] = resolveForestMove(x, z); return Math.hypot(rx - x, rz - z) < 1e-6; };

test('forest plan is deterministic, dense and stays inside the rendered terrain grid', () => {
  const plan = getForestPlan();
  assert.equal(plan, getForestPlan());
  assert.ok(plan.trees.length > 500, `only ${plan.trees.length} trees`);
  const span = (FOREST_GRID.N - 1) * FOREST_GRID.STEP;
  for (const t of plan.trees) {
    assert.ok(isPointInForest(t.x, t.z));
    const lx = t.x - OX, lz = t.z - OZ;
    assert.ok(lx > FOREST_GRID.X0 && lx < FOREST_GRID.X0 + span && lz > FOREST_GRID.Z0 && lz < FOREST_GRID.Z0 + span);
  }
});

test('every authored trail can be walked from end to end by the real movement layer', () => {
  for (const { name, line } of FOREST_TRAILS) {
    let [x, z] = resolveForestMove(line[0][0], line[0][1]), y = getForestFloorHeight(x, z), stuck = 0;
    for (let i = 1; i < line.length; i++) {
      for (let guard = 0; guard < 400; guard++) {
        const dx = line[i][0] - x, dz = line[i][1] - z, d = Math.hypot(dx, dz);
        if (d < 0.6) break;
        const step = Math.min(0.12, d), [nx, nz] = resolveForestMove(x + dx / d * step, z + dz / d * step, { posX: x, posZ: z });
        const ny = getForestFloorHeight(nx, nz);
        assert.ok(Math.abs(ny - y) < 0.2, `${name}: ${Math.abs(ny - y).toFixed(2)} m step at ${nx.toFixed(1)}, ${nz.toFixed(1)}`);
        if (Math.hypot(nx - x, nz - z) < 0.01) stuck++;
        x = nx; z = nz; y = ny;
      }
      assert.ok(Math.hypot(line[i][0] - x, line[i][1] - z) < 1.4, `${name}: blocked at ${line[i].map((v) => v.toFixed(1))}, stood at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    assert.ok(stuck < 40, `${name}: stuck for ${stuck} steps`);
  }
});

test('spawn, return portal and all five clearings are open ground', () => {
  assert.ok(freeSpot(FOREST.SPAWN.x, FOREST.SPAWN.z));
  assert.ok(freeSpot(FOREST.RETURN_PORTAL.x, FOREST.RETURN_PORTAL.z - 0.5));
  for (const c of Object.values(FOREST.CLEARINGS)) {
    const near = Array.from({ length: 16 }, (_, i) => [c.x + Math.cos(i * 0.3927) * c.r * 0.55, c.z + Math.sin(i * 0.3927) * c.r * 0.55]);
    assert.ok(near.filter(([x, z]) => freeSpot(x, z)).length >= 7, `${c.name} is crowded`);
  }
});

test('solids stop the player and nobody leaves the basin or walks on the spring', () => {
  for (const t of getForestPlan().trees.filter((q) => q.r > 0.4 && forestRimDistance(q.x, q.z) < -3).slice(0, 60)) {
    const [x, z] = resolveForestMove(t.x + 0.05, t.z);
    assert.ok(Math.hypot(x - t.x, z - t.z) >= t.r + FOREST_PLAYER_R - 0.05);
  }
  for (const m of MENHIRS) assert.ok(!freeSpot(m.x, m.z));
  assert.ok(!freeSpot(ELDER.x, ELDER.z));
  const { x, z } = FOREST.SPRING_POOL;
  assert.ok(forestPoolDistance(...resolveForestMove(x, z)) > 0.85);
  for (let a = 0; a < 6.28; a += 0.2) assert.ok(forestRimDistance(...resolveForestMove(FOREST.BASIN.x + Math.cos(a) * 90, FOREST.BASIN.z + Math.sin(a) * 90)) < 0);
  for (const bad of [[NaN, 0], [0, Infinity]]) assert.ok(resolveForestMove(...bad).every(Number.isFinite));
});

test('trails, clearings and light lanes stay clear of trunks and lanterns stand beside the path', () => {
  for (const t of getForestPlan().trees) {
    if (t.r > 0.1) assert.ok(forestTrailInfo(t.x, t.z) > t.r - 0.05, `${t.kind} on the trail at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
    // Upright titans are hand-placed framing trees; everything scattered must respect the light lanes.
    if (t.kind === 'titan' && t.leanX !== 0) assert.ok(!shadesMoonLane(t.x - OX, t.z - OZ, t.y, forestTreeHeight(t), 2.6), `titan shuts a moon lane at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
  }
  for (const l of FOREST_LANTERNS) { const d = forestTrailInfo(l.x, l.z); assert.ok(d > -0.6 && d < 4.5, `lantern ${d.toFixed(2)} m from the trail`); }
  assert.equal(FALLEN_LOGS.filter((l) => l.lift).length, 1);
});

test('the chapel looks straight at the moon', () => {
  const az = Math.hypot(FOREST_MOON[0], FOREST_MOON[2]);
  assert.ok((FOREST_MOON[0] * CHAPEL_FRAME.fx + FOREST_MOON[2] * CHAPEL_FRAME.fz) / az > 0.9999);
  const [x, z] = chapelToWorld(0, 0);
  assert.equal(getForestSurface(x, z), 'flagstone');
  assert.equal(getForestSurface(-268, -262), 'litter');
  assert.ok(freeSpot(...chapelToWorld(0, CHAPEL.v0)), 'the doorway is walled up');
  assert.ok(!freeSpot(...chapelToWorld(CHAPEL.halfW * 0.7, CHAPEL.v0)), 'the west front is not solid');
  assert.match(getForestZoneName(x, z), /ЧАСОВНЯ/);
});

test('the forest has its own soundscape without castle rooms bleeding in', () => {
  const audio = new DungeonSynthAudio();
  audio.setEnvironment(-260, -262);
  assert.equal(audio.forestMix, 1);
  for (const k of ['greatMix', 'consMix', 'viaMix', 'obsMix', 'necroMix', 'cryptMix', 'cloisterMix', 'scriptoriumMix']) assert.equal(audio[k], 0, k);
  audio.setEnvironment(FOREST.SPRING_POOL.x, FOREST.SPRING_POOL.z + 5);
  assert.ok(audio.forestWater > 0.3);
  audio.setForestHush(7); assert.equal(audio.forestHush, 1);
  audio.setEnvironment(-40, -12);
  assert.equal(audio.forestMix, 0); assert.ok(audio.greatMix > 0.9); assert.equal(audio.forestWater, 0);
});

test('forest lore covers four distinct places', () => {
  assert.deepEqual(LORE_ENTRIES.filter((e) => e.id.startsWith('forest_')).map((e) => e.id).sort(), ['forest_chapel', 'forest_menhirs', 'forest_shrine', 'forest_tree']);
});
