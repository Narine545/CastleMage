import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANTER_BEDS, planterTrim } from '../src/world/conservatoryPlanters.js';

test('Planter coping, bands and quoins meet without overlapping stone faces', () => {
  const { w,d,plinthOverhang }=PLANTER_BEDS;
  const trim=planterTrim(w,d,.60);
  assert.equal(trim.length,14);
  assert.equal(trim[4][3],w+2*plinthOverhang);
  assert.equal(trim[4][5],d+2*plinthOverhang);
  for (const [i,a] of trim.entries()) for (const b of trim.slice(i+1)) {
    const overlap=[0,1,2].map(axis=>Math.min(a[axis]+a[axis+3]/2,b[axis]+b[axis+3]/2)-
      Math.max(a[axis]-a[axis+3]/2,b[axis]-b[axis+3]/2));
    assert.ok(overlap.some(depth=>depth<=1e-9),`overlapping trim pieces: ${a} and ${b}`);
  }
});
