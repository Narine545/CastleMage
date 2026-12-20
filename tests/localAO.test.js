import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLocalContactAO } from '../src/rendering/localAO.js';

test('local AO does not project upper-floor contact below the floor', () => {
  const upper = makeLocalContactAO(() => 0);
  assert.deepEqual(upper(0, -7.2, 0, 1, 0), [1,1,1]);
  assert.deepEqual(upper(0, 0, 0, 0, 1), [1,1,1]);
  assert.ok(upper(0, 0, 0, 1, 0)[0] < upper(0, .4, 0, 1, 0)[0]);
  assert.deepEqual(upper(0, 1, 0, 1, 0), [1,1,1]);
  const lower = makeLocalContactAO((x) => x < 1 ? -7.2 : null);
  assert.equal(lower(0, -7.2, 0, 1, 0)[0], upper(0, 0, 0, 1, 0)[0]);
  assert.deepEqual(lower(3, -7.2, 0, 1, 0), [1,1,1]);
});
