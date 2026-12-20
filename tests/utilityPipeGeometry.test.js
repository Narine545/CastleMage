import test from 'node:test';
import assert from 'node:assert/strict';
import { pipeSeatAtX, roundedPipePath } from '../src/world/utilityPipeGeometry.js';
import { DROP_PIPE, SERVICE, SERVICE_ROOMS, servicePipeClear } from '../src/world/counterweightService.js';
import { buildServiceShell, COLLECTOR_TEE, RETURN_PIPE } from '../src/world/counterweightUtilityGallery.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { CW } from '../src/world/counterweightState.js';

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


test('Service shell has no coplanar overlapping wall polygons',()=>{
  const b=Object.fromEntries(['cwServiceMasonry','cwCisternStone','cwTreads'].map(k=>[k,new GeoBuilder(k,null)]));
  buildServiceShell(b,0,0,SERVICE_ROOMS,SERVICE.hatch,CW.END-.96);
  const p=b.cwServiceMasonry.positions, planes=new Map();
  for(let i=0;i<p.length;i+=12) {
    const spans=[0,1,2].map(k=>{
      const s=[p[i+k],p[i+k+3],p[i+k+6],p[i+k+9]];
      return [Math.min(...s),Math.max(...s)];
    });
    const axis=spans.findIndex(([a,b])=>a===b);
    const key=`${axis}:${spans[axis][0]}`, rect=spans.filter((_,j)=>j!==axis);
    for(const other of planes.get(key)??[]) {
      assert.ok(!rect.every(([a,b],j)=>Math.min(b,other[j][1])-Math.max(a,other[j][0])>1e-6),key);
    }
    if(!planes.has(key)) planes.set(key,[]);
    planes.get(key).push(rect);
  }
});

test('Drop runs vertically through the grille and into the collector socket',()=>{
  const {x,y,z,socketTop}=COLLECTOR_TEE;
  const run=roundedPipePath(DROP_PIPE).filter(p=>p[1]<=.06);
  assert.ok(run.length>=2);
  assert.ok(run.every(p=>p[0]===x&&p[2]===z));
  assert.ok(run[0][1]>socketTop && run.at(-1)[1]<y+.04);
});
