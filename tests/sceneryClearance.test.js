import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS } from '../src/world/locationRegistry.js';
import { SETBACK, roomGaps, mountainGap, verifyShell } from '../tools/scenery-clearance.mjs';

const bell=LOCATIONS.find(r=>r.id==='bell-ward');
test('the misplaced bell crag is rejected in the service loop, not excused as scenery',()=>{
  const old={...bell,radial:{...bell.radial,x:-47,z:-85}};
  const bad=roomGaps(old,LOCATIONS).filter(r=>r.gap<SETBACK).map(r=>r.room);
  for(const id of ['service-4','service-6','service-7'])assert.ok(bad.includes(id),id);
  assert.ok(roomGaps(bell,LOCATIONS).every(g=>g.gap>=SETBACK));
});

test('open courts, isolated footprint components, elevated rooms and features keep their vertical meaning',()=>{
  const box=(x,z)=>[[x,z],[x+1,z],[x+1,z+1],[x,z+1]];
  const room={id:'court',floor:[0,0],top:null,kind:'space',outline:[box(-3,-3),box(3,3)]};
  const crag={floor:[8,8],top:10,radial:{x:3,z:3,inner:0,outer:.2}};
  assert.ok(roomGaps(crag,[room])[0].gap<0); // directly above the second open component
  assert.deepEqual(roomGaps(crag,[{...room,kind:'feature',top:4}]),[]); // clear in Y
  assert.ok(roomGaps({...crag,radial:{...crag.radial,x:0,z:0}},[room])[0].gap>SETBACK);
  assert.ok(roomGaps({...crag,radial:{x:0,z:0,inner:20,outer:40}},[room])[0].gap>10); // inside the empty ring
});

test('three ridge vertices outside the inner radius do not excuse a triangle spanning it',()=>{
  const mesh={n:3,m:3,pos:Float32Array.of(-8,0,0, 8,0,0, 8,1,2),idx:Uint32Array.of(0,1,2)};
  const site={id:'ring',floor:[-2,-2],top:3,radial:{x:0,z:0,inner:5,outer:12}};
  assert.throws(()=>verifyShell(site,mesh),/face enters/);
  assert.throws(()=>verifyShell({...site,top:.8},mesh),/vertex outside/);
});

test('a mountain face spanning the belfry fails even when all three vertices miss its cylinder',()=>{
  const mesh={m:3,pos:Float32Array.of(-70,4,-115, -51,6,-115, -61,-8,-99),idx:Uint32Array.of(0,1,2)};
  const keep={radial:{x:-61,z:-109,inner:0,outer:3}};
  assert.ok(mountainGap(keep,mesh)<0);
  for(let i=2;i<mesh.pos.length;i+=3)mesh.pos[i]-=22;
  assert.ok(mountainGap(keep,mesh)>=SETBACK);
});
