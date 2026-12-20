import test from 'node:test';
import assert from 'node:assert/strict';
import { pipeSeatAtX, roundedPipePath } from '../src/world/utilityPipeGeometry.js';
import { servicePipeClear } from '../src/world/counterweightService.js';
import { RETURN_PIPE } from '../src/world/counterweightUtilityGallery.js';

test('Elbow preserves its ends and flange lies on the sloping return axis',()=>{
  const path=[[0,0,0],[8,0,0],[8,0,4]],curve=roundedPipePath(path);
  assert.deepEqual(curve[0],path[0]);
  assert.deepEqual(curve.at(-1),path.at(-1));
  assert.ok(!curve.some(p=>p.every((v,i)=>v===path[1][i])));
  const [a,b]=pipeSeatAtX(RETURN_PIPE.slice(12,14),8.6,.085);
  assert.equal(a[2],-60.70);
  assert.equal(b[2],-60.70);
  assert.ok(Math.abs((a[0]+b[0])/2-8.6)<1e-9);
});

test('The lower main clears a crouched player but not a standing player',()=>{
  assert.equal(servicePipeClear(14,-49.89,.28,1.80),false);
  assert.equal(servicePipeClear(14,-49.89,.28,.98),true);
  assert.equal(servicePipeClear(4.10,-49.43,.28,.98),false);
});
