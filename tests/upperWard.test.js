import test from 'node:test';
import assert from 'node:assert/strict';
import { WalkController } from '../src/gameplay/controller.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';
import { cutCastleTiles, grainNoise } from '../src/rendering/castleTiles.js';
import { buildLoggia } from '../src/world/castle/loggia.js';
import { LOGGIA, LOGGIA_VIEW, loggiaFloor } from '../src/world/castle/loggiaPlan.js';
import { buildWard } from '../src/world/castle/upperWard.js';
import { buildMountains } from '../src/world/castle/mountains.js';
import { OBS } from '../src/world/buildObservatory.js';
import { WARDS } from '../src/world/exteriorState.js';
import { getZoneName } from '../src/world/buildScene.js';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { fetchFigure } from '../src/world/dusk/duskPeople.js';

test('Walk off the viaduct onto each real tread, stop at the parapet, and return',()=>{
  const L=LOGGIA, floor=new GeoBuilder('dressed',null),makers=new Proxy({dressed:floor},{get:(o,k)=>o[k]??=new GeoBuilder(k,null)});
  const colliders=[];buildLoggia(makers,colliders);
  assert.equal(colliders.length,6);
  const c=Object.assign(Object.create(WalkController.prototype),{poly:getRoomPolygon(),colliders,posX:L.cx,posZ:-12.2});
  for(let i=0;i<L.count;i++){
    const z=L.join+(i+.5)*L.tread,y=loggiaFloor(L.cx,z);
    assert.equal(y,(i+1)*L.rise);
    assert.ok(floor.positions.some((v,k,a)=>k%3===1&&Math.abs(v-y)<1e-6&&Math.abs(Math.abs(a[k+1]-z)-L.tread*.5)<1e-6),'visible step at the capsule elevation');
  }
  const move=dir=>{[c.posX,c.posZ]=c._resolveCollisions(c.posX,c.posZ+dir*.042);assert.ok(isPointInPolygon(c.posX,c.posZ,c.poly));};
  for(let i=0;i<210;i++)move(1);
  assert.ok(c.posZ> -5.76&&c.posZ< -5.68);
  assert.equal(getFloorHeight(...LOGGIA_VIEW.slice(0,2)),.48);
  assert.equal(getZoneName(...LOGGIA_VIEW.slice(0,2)),'СЕВЕРНАЯ СМОТРОВАЯ ЛОДЖИЯ');
  assert.equal(loggiaFloor(25.0,-5.32),null);
  for(let i=0;i<155;i++)move(-1);
  assert.ok(c.posZ< -12&&c.posZ> -12.4);assert.equal(getFloorHeight(c.posX,c.posZ),0);
});

test('the oriel is carried by both bridge piers, not a pendant ending mid-span',()=>{
  const shell=new GeoBuilder('obsStone',null), makers=new Proxy({obsStone:shell},{get:(o,k)=>o[k]??=new GeoBuilder(k,null)});
  buildLoggia(makers,[]);
  const base=new Set(), pierXs=OBS.VIA_BAYS.slice(1,3);
  for(let i=0;i<shell.positions.length;i+=3){
    const [x,y,z]=shell.positions.slice(i,i+3);
    if(y>=-7.1)continue;
    // Lower piers in buildObservatory: 1.56 m wide with a .62 m apron on each side.
    const pier=pierXs.find(bx=>Math.abs(x-bx)<1.56/2);
    assert.notEqual(pier,undefined,'outside the bearing at the foot');
    assert.ok(Math.abs(z-OBS.Z_MID)<OBS.VIA_HW+.62);
    base.add(pier);
  }
  assert.equal(base.size,2);
});

test('Technical masonry, roof slate and fractured rock stay periodic and deterministic',()=>{
  const a=cutCastleTiles(64),b=cutCastleTiles(64),noise=grainNoise(67,16);
  for(const name of ['damp','slate','crag']){
    const bytes=a[name];assert.equal(bytes.length,64*64*4);assert.deepEqual(bytes,b[name]);
    assert.ok(bytes.every((v,i)=>i%4!==3||v===255));
  }
  assert.equal(noise(-.25,33.5),noise(15.75,17.5));
  assert.deepEqual(Object.keys(a).sort(),['crag','damp','slate']);
});

test('Each ward is one indexable batch; finite terrain, sampled cast shadows and the surveyed scenery bounds',()=>{
  for(const w of WARDS){const b=buildWard(w);assert.ok(b.n<65536 && b.m>3000,w.id);
    assert.ok(b.pos.subarray(0,b.n*3).every(Number.isFinite));assert.ok(b.idx.subarray(0,b.m).every(i=>i<b.n));
    const lit=new Set(),types=new Set();for(let i=0;i<b.n;i++){
      const a=i*4;types.add(Math.round(b.aux[a+2]*7/255));lit.add(Math.round(b.aux[a+1]/51));
      assert.ok(Math.hypot(b.pos[i*3]-w.x,b.pos[i*3+2]-w.z)<=w.radius*w.scale);
      assert.ok(b.pos[i*3+1]<=w.y+w.top*w.scale&&b.pos[i*3+1]>=w.y+w.bottom*w.scale);
    }
    assert.ok(types.has(0)&&types.has(2)&&types.has(3),'masonry, rock and cloth');assert.equal(lit.size,6);
  }
  const m=buildMountains();assert.ok(m.m/3<30000);assert.ok(m.pos.subarray(0,m.n*3).every(Number.isFinite));
});

test('Both static-host behaviours decode the same shipped, animated knight',async t=>{
  const file=await readFile(new URL('../public/models/knight.glb.gz',import.meta.url));
  let body=file;
  t.mock.method(globalThis,'fetch',async url=>{assert.equal(url,'./models/knight.glb.gz');return new Response(body);});
  const packed=await fetchFigure('knight');body=gunzipSync(file);const decoded=await fetchFigure('knight');
  assert.deepEqual(packed.meshes.get('gear').indices,decoded.meshes.get('gear').indices);
  assert.deepEqual([...packed.clips.keys()],[...decoded.clips.keys()]);assert.ok(packed.meshes.get('head').morphs.length>=3);
});
