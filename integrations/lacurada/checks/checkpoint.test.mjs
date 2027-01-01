import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { inHouse, spawn, support } from '../linden-house/plan.ts';
// The product uses Vite's extensionless TS import. Resolve just that module
// for Node's native TS runner (no second copy/transpilation of the survey).
registerHooks({
  resolve(id, ctx, next) {
    if (id === './plan' && ctx.parentURL?.includes('/linden-house/checkpoint.ts'))
      return next('./plan.ts', ctx);
    return next(id, ctx);
  },
});
async function store(t, change) {
  const values = new Map([['lacurada.aunt-visit.v1', 'unchanged-card-RNG']]);
  const stub = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: stub });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const api = await import('../linden-house/checkpoint.ts?' + change);
  return { ...api, values, stub };
}
test('completed v1 does not replay the walk or consume a pending table seed on read', async (t) => {
  const a = await store(t, 'old');
  a.values.set(a.APPROACH_KEY, JSON.stringify({ version: 1, complete: true, pendingSeed: 0xfffffffa }));
  assert.ok(a.hasWalkSave());
  assert.equal(a.readWalk().pendingSeed, 0xfffffffa);
  assert.equal(a.readWalk().complete, true);
  a.consumeWalkSeed();
  assert.equal(a.readWalk().pendingSeed, undefined);
  assert.equal(a.readWalk().complete, true);
  assert.equal(a.values.get('lacurada.aunt-visit.v1'), 'unchanged-card-RNG');
});
test('migrate an old opened door onto supported floor; old closed route and unsupported new positions are safe', async (t) => {
  const a = await store(t, 'migration'),
    put = (v) => a.values.set(a.APPROACH_KEY, JSON.stringify(v));
  put({ version: 1, x: 7, z: -25, door: true, pendingSeed: 8232 });
  const q = a.readWalk();
  assert.ok(inHouse(q.x, q.z).z > 2);
  assert.notEqual(support(q.x, q.z, q.angle), null);
  assert.equal(q.pendingSeed, 8232);
  put({ version: 1, door: false, x: 0, z: 14 });
  assert.equal(a.readWalk().z, spawn.z);
  put({ ...a.freshWalk(84), x: 34, z: 1000 });
  assert.equal(a.readWalk().z, spawn.z);
  assert.equal(a.readWalk().pendingSeed, 84);
});
test('recover exact pose even if writes fail but reads still succeed (quota); never touch visit data', async (t) => {
  const a = await store(t, 'quota');
  const original = a.stub.setItem;
  a.saveWalk(a.freshWalk(831));
  a.stub.setItem = () => {
    throw Error('QuotaExceededError');
  };
  const s = { ...a.readWalk(), z: -28, yaw: -0.73, pitch: 0.31 };
  a.saveWalk(s);
  assert.deepEqual(a.readWalk(), s);
  a.stub.getItem = () => {
    throw Error('Storage disabled');
  };
  assert.deepEqual(a.readWalk(), s);
  a.stub.setItem = original;
  a.saveWalk({ ...s, complete: true });
  assert.equal(a.readWalk().complete, true);
  assert.equal(a.values.get('lacurada.aunt-visit.v1'), 'unchanged-card-RNG');
});
