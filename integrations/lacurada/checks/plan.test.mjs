import test from 'node:test';
import assert from 'node:assert/strict';
import {
  YAW,
  spawn,
  floor,
  footZ,
  bottom,
  down,
  counter,
  service,
  plantingClear,
  stepCenter,
  steps,
  gateZ,
  homeToWorld,
  inHouse,
  support,
  walk,
  actionAt,
  swing,
  stairY,
  trailHalf,
  PRESETS,
} from '../linden-house/plan.ts';
const pos = (x, z, yaw = YAW) => ({ ...homeToWorld(x, z), yaw, pitch: 0 });
function moveTo(p, x, z, angle) {
  walk(p, x - p.x, z - p.z, angle);
  assert.ok(
    Math.hypot(p.x - x, p.z - z) < 0.04,
    `missed ${x.toFixed(2)},${z.toFixed(2)}; at ${p.x.toFixed(2)},${p.z.toFixed(2)}`,
  );
}
function local(p, x, z, a) {
  const q = homeToWorld(x, z);
  moveTo(p, q.x, q.z, a);
}
test('one continuous route: spawn, splayed steps, door leaf, shop, left end of counter, down 17 risers, table', () => {
  const p = { ...spawn },
    d = { open: false, angle: 0 };
  walk(p, 0, 42, 0);
  const q = inHouse(p.x, p.z);
  assert.ok(q.z < 0 && q.z > -0.55);
  assert.equal(actionAt(p, d), 'open');
  d.open = true;
  for (let i = 0; i < 18; i++) swing(p, d, 0.075);
  assert.ok(d.angle > 1.5);
  moveTo(p, 0, 0.62, d.angle);
  local(p, 0, 3, d.angle);
  local(p, -2.07, 4.25, d.angle);
  local(p, -2.07, 6.49, d.angle);
  local(p, -1.22, 6.54, d.angle);
  local(p, -1.22, 9.04, d.angle);
  local(p, 2.14, 9.04, d.angle);
  assert.equal(support(p.x, p.z, d.angle), floor);
  p.yaw = YAW;
  let h = floor;
  for (let i = 0; i < down.count; i++) {
    local(p, 2.14, down.start + (i + 0.5) * down.run, d.angle);
    const ny = support(p.x, p.z, d.angle);
    assert.ok(Math.abs(h - ny - down.rise) < 1e-6);
    h = ny;
  }
  local(p, 2.14, down.door - 0.38, d.angle);
  assert.equal(h, bottom);
  assert.equal(actionAt(p, d), 'cellar');
  local(p, 2.14, 9.04, d.angle);
  local(p, -1.22, 9.04, d.angle);
  local(p, -1.22, 6.59, d.angle);
  assert.equal(support(p.x, p.z, d.angle), floor);
});
test('decorative seal and continuous banks are solid and have no use targets; vegetation has an unplanted path core', () => {
  for (const direction of [-1, 1]) {
    const p = { ...spawn };
    walk(p, 0, -20, 0);
    assert.ok(p.z > gateZ + 0.5);
    p.yaw = Math.PI;
    assert.equal(actionAt(p, { open: false, angle: 0 }), null);
    for (const z of [-32, -25, -20, -14, -9]) {
      p.x = 0;
      p.z = z;
      walk(p, direction * 38, 0, 0);
      assert.ok(Math.abs(p.x) <= trailHalf(z) - 0.23);
      assert.ok(Math.abs(p.x) > 1.15);
    }
  }
});
test('closed shop and lower door cannot be used remotely; the moving slab will not shut on the walker', () => {
  const p = pos(0, 1),
    d = { open: false, angle: 1.58 };
  for (let i = 0; i < 48; i++) swing(p, d, 0.08);
  assert.ok(d.angle > 0.5);
  assert.notEqual(support(p.x, p.z, d.angle), null);
  for (const q of [pos(0.43, 11.21), pos(2.13, 9.84), pos(1.42, 6.78)])
    assert.notEqual(actionAt(q, d), 'cellar');
});
test('counter, lower gate to private rooms and stairwell cheeks block crossing from wrong side', () => {
  const a = 1.6;
  for (const [x, z] of [
    [0, counter.front + 0.21],
    [-3.39, 1.65],
    [1.02, 8.25],
    [-3.91, 11.4],
    [3.2, 3.2],
  ]) {
    const q = pos(x, z);
    assert.equal(support(q.x, q.z, a), null);
  }
  const p = pos(0.46, 11.29);
  const q = pos(2.2, 11.29);
  walk(p, q.x - p.x, q.z - p.z, a);
  assert.ok(inHouse(p.x, p.z).x < down.left);
  assert.equal(support(p.x, p.z, a), floor);
  assert.equal(stairY(footZ + 0.3), bottom);
});
test('all three prints are distinct; world and survey agree to submillimetre precision', () => {
  assert.deepEqual(
    PRESETS.map((g) => g.height),
    [0, 360, 256],
  );
  for (const [x, z] of [
    [3, -6],
    [-4.12, 10.53],
    [0, 0],
  ]) {
    const q = homeToWorld(x, z),
      r = inHouse(q.x, q.z);
    assert.ok(Math.hypot(r.x - x, r.z - z) < 0.0001);
  }
});

test('a backward step from a drawer cannot drop the walker into a stair; accessible side landing', () => {
  for (const x of [-0.22, 0.4, 1.2, 2.3, 2.88]) {
    const p = pos(x, counter.back + 0.35);
    const q = homeToWorld(x, down.start + 2);
    walk(p, q.x - p.x, q.z - p.z, 1.6);
    assert.equal(support(p.x, p.z, 1.6), floor);
    assert.ok(inHouse(p.x, p.z).z < service.wall);
  }
  assert.ok(down.start - service.wall > 2);
  assert.ok(service.endOpening - service.opening > 1.35);
  for (let i = 0; i < steps.count; i++) {
    const z = steps.front + (i + 0.5) * steps.run,
      w = homeToWorld(stepCenter(z), z);
    assert.equal(plantingClear(w.x, w.z, 0.25), false);
  }
});
test('locked private gate has its own close-range response, not a second destination', () => {
  const d = { open: true, angle: 1.6 };
  assert.equal(actionAt(pos(-3.36, 1.02), d), 'private');
  assert.notEqual(actionAt(pos(-1.86, 3.8), d), 'private');
});
