import { bellPose, emitBellShell } from '../src/world/buildBell.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCH, LORE_ENTRIES } from '../src/config.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { WalkController } from '../src/gameplay/controller.js';
import { findNearestTarget } from '../src/gameplay/proximity.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { LORE_ANCHORS } from '../src/world/buildScene.js';
import { buildNecropolis } from '../src/world/buildNecropolis.js';
import { NECROPOLIS as n, NECROPOLIS_CRYPT_BAYS, NECROPOLIS_CRYPT_FACE_Z, NECROPOLIS_RECTS as r, NECROPOLIS_FIRES, getNecropolisFloorHeight } from '../src/world/necropolisState.js';

const builders = Object.fromEntries(['necroStone','necroSlate','necroCeramic','necroPortal', 'necroCopper','necroFrieze','necroRelief','necroVotive','necroRoots','necroWater','iron','wax','ember'].map(k => [k,new GeoBuilder(k)]));
const colliders = [], lanterns = [], candles=[];
const scene = buildNecropolis(builders, colliders, lanterns,candles);
const poly = getRoomPolygon();
function controllerAt(x,z) {
  return Object.assign(Object.create(WalkController.prototype), {
    camera: { position: { set() {} }, rotation: { set() {} } },
    enabled:true, attractMode:false,posX:x,posZ:z,floorY:getFloorHeight(x,z), yaw:0,pitch:0,
    velX:0,velZ:0,keys:new Set(['KeyW']),touchMove:0,bobPhase:0,lastStepHalf:0,ladderClimb:null,
    onStep:()=>{}, poly, colliders,
  });
}
const mid = (a,b) => (a+b)/2;
const upperX=mid(r.upper.x0,r.upper.x1), lowerX=mid(r.lower.x0,r.lower.x1), landingZ=mid(r.landing.z0,r.landing.z1);

test('Necropolis floor shares the visible treads and shifted landing', () => {
  assert.equal(n.STAIR_TOP_Z,-13.95);
  assert.ok((r.court.x1-r.court.x0)*(r.court.z1-r.court.z0)>800);
  for(const [bounds,y,count] of [[r.upper,0,n.STAIR_UPPER_STEPS],[r.lower,n.STAIR_LANDING_Y,n.STAIR_LOWER_STEPS]]) {
    for(let i=0;i<count;i++) {
      const x=mid(bounds.x0,bounds.x1), z=bounds.z1-(i+.5)*n.STAIR_RUN;
      const floor=y-(i+1)*n.STAIR_RISE;
      assert.ok(Math.abs(getFloorHeight(x,z)-floor)<1e-8);
      assert.ok(builders.necroSlate.positions.some((v,k,a)=>k%3===1 && Math.abs(v-floor)<1e-8 && Math.abs(a[k+1]-(z-n.STAIR_RUN/2))<1e-8));
    }
  }
  assert.equal(getFloorHeight(25,landingZ),n.STAIR_LANDING_Y);
  assert.equal(getNecropolisFloorHeight(25,-17),null);
  assert.equal(getNecropolisFloorHeight(22.4,-25),null);
});

test('Necropolis emits finite bespoke geometry with localized water and real lights', () => {
  for(const [k,b] of Object.entries(builders)) {
    assert.ok(b.indices.length>0,k);
    assert.ok(b.positions.every(Number.isFinite),k);
  }
  assert.equal(builders.necroWater.triangleCount,2);
  assert.equal(scene.brazierSpots.length,NECROPOLIS_FIRES.length);
  assert.equal(lanterns.length,2);
  assert.ok(lanterns.every(l=>l.group==='court-gate' && l.z<r.lower.z0 && l.glazed && l.lit));
  assert.ok(scene.lightDefs.every(l=>l.z<=r.lower.z0),'no orphaned descent light');
  assert.ok(scene.lightDefs.some(l=>l.b>l.r && l.z<n.CRYPT_FRONT));
  assert.ok(colliders.some(c=>c.tag==='necro-star-basin'));
  assert.ok(colliders.some(c=>c.tag==='necro-gallery-pier'));
});

function walk(c,x,z) {
  c.velX=c.velZ=0;
  const dist=Math.hypot(x-c.posX,z-c.posZ);
  c.yaw=Math.atan2(x-c.posX,z-c.posZ);
  for(let i=0;i<1300;i++) {
    if(Math.hypot(x-c.posX,z-c.posZ)<.09) return;
    c.update(i/60,1/60);
    assert.ok(isPointInPolygon(c.posX,c.posZ,c.poly));
  }
  assert.fail(`Could not walk ${dist.toFixed(1)} m to ${x},${z}: stopped at ${c.posX},${c.posZ}`);
}

test('The production capsule descends both offset flights, visits both galleries and the crypt, and returns', () => {
  assert.equal(ARCH.PLAYER_R,.42);
  const c=controllerAt(upperX,-12.2);
  const route=[[upperX,landingZ],[lowerX,landingZ],[lowerX,-31.1],[24,-34],[15.3,-36.92],
    [11.0,-36.92],[11.0,-41.2],[15.3,-41.2],[24,-44],[32.6,-40.48],[36.8,-40.48],
    [36.8,-43.3],[32.5,-43.3],[24,-43.3],[24,-45.6],[24,-50.0]];
  for(const [x,z] of route) walk(c,x,z);
  assert.ok(Math.abs(c.floorY-n.COURT_FLOOR_Y)<.02);
  for(const [x,z] of route.slice(0,-1).reverse()) walk(c,x,z);
  walk(c,upperX,-12.2);
  assert.ok(Math.abs(c.floorY)<.02);
});

test('Parapets and crypt piers constrain movement but not door clearance', () => {
  const c=controllerAt(upperX,-15.0);
  function clear(x,z) {
    const [px,pz]=c._resolveCollisions(x,z);
    return Math.hypot(px-x,pz-z)<1e-6;
  }
  assert.ok(clear(r.upper.x0+.43,-15));
  assert.ok(!clear(r.upper.x0+.41,-15));
  assert.ok(clear(24,-48));
  assert.ok(!clear(20.28,-48));
  assert.ok(!clear(24,-52.9));
});

test('All new lore anchors are readable from clear floor positions', () => {
  const interactables=LORE_ENTRIES.map(entry=>({...entry,...LORE_ANCHORS[entry.id]}));
  for (const [id,x,z] of [['necro_tomb',11.1,-40.2],['necro_basin',24,-49.65]]) {
    const target=LORE_ANCHORS[id], y=getFloorHeight(x,z)+1.65;
    const c=controllerAt(x,z);
    assert.deepEqual(c._resolveCollisions(x,z),[x,z]);
    const forward={x:target.x-x,y:target.y-y,z:target.z-z};
    assert.equal(findNearestTarget({interactables,x,y,z,forward})?.item.id,id);
  }
});

test('Necropolis audio covers offset stairs, crypt and the current fires', () => {
  const audio=new DungeonSynthAudio();
  for(const [x,z] of [[24,-53],[lowerX,-24],[25,landingZ],[upperX,-14.5]]) {
    audio.setEnvironment(x,z);
    assert.equal(audio.necroMix,1);
    assert.equal(audio.viaMix,0);
  }
  audio.setEnvironment(upperX,-13.74);
  assert.ok(audio.necroMix>0 && audio.necroMix<1);
  audio.setEnvironment(upperX,-12.2);
  assert.equal(audio.necroMix,0);
  assert.ok(audio.viaMix>.99);
  audio.setEnvironment(...NECROPOLIS_FIRES[0]);
  assert.ok(audio.necroFireProx>.99);
});
test('Necropolis crypt footsteps retain procedural synthesis without recordings', () => {
  const audio = new DungeonSynthAudio();
  const oscillators = [];
  const gains = [];
  audio.enabled = true;
  audio.sfxVol = 0.9;
  audio.sfxRev = { name: 'sfx-reverb' };
  audio.sfxDry = { name: 'sfx-dry' };
  audio.samples.play = () => false;
  audio.ctx = {
    currentTime: 1,
    createOscillator() {
      const oscillator = {
        type: '',
        frequency: {
          values: [],
          setValueAtTime(value) { this.values.push(['set', value]); },
          exponentialRampToValueAtTime(value) { this.values.push(['ramp', value]); },
        },
        connect() {},
        start() { this.started = true; },
        stop() { this.stopped = true; },
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain() {
      const gain = {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
      gains.push(gain);
      return gain;
    },
  };

  audio.playFootstep(false, 'crypt');
  assert.equal(oscillators.length, 1);
  assert.equal(oscillators[0].started, true);
  assert.equal(oscillators[0].stopped, true);
  assert.deepEqual(oscillators[0].frequency.values.at(-1), ['ramp', 34]);
  assert.equal(gains.length, 1);
});

test('Viaduct retains a solid south perimeter outside the new entrance', () => {
  const c=controllerAt(upperX,-12.3);
  for(const x of [r.upper.x0-.17,r.upper.x1+.17]) {
    const [px,pz]=c._resolveCollisions(x,n.DECK_SOUTH_Z+.20);
    assert.ok(Math.hypot(x-px,n.DECK_SOUTH_Z+.20-pz)>.1);
  }
  assert.deepEqual(c._resolveCollisions(upperX,n.DECK_SOUTH_Z-.1),[upperX,n.DECK_SOUTH_Z-.1]);
});

test('Crypt fires frame the central route and the bell has a solid footing', () => {
  const [[lx,lz],[rx,rz]]=NECROPOLIS_FIRES;
  assert.equal((lx+rx)/2,24);
  assert.equal(lz,rz);
  const c=controllerAt(24,-43);
  assert.deepEqual(c._resolveCollisions(24,lz),[24,lz]);
  assert.ok(colliders.some(o=>o.tag==='necro-funerary-bell'));
  assert.ok(colliders.some(o=>o.tag==='necro-reliquary-screen'));
});

test('Votive sprites preserve their square source aspect on either wall', () => {
  const p=builders.necroVotive.positions;
  for(let i=0;i<p.length;i+=12) {
    const width=Math.hypot(p[i+3]-p[i],p[i+5]-p[i+2]);
    assert.ok(Math.abs(width-Math.abs(p[i+7]-p[i+4]))<1e-6);
  }
});

// Count triangles strictly covering a sample on an axis-aligned joint. The
// samples avoid shared edges; two coverings here mean two competing surfaces.
function planeCoverage(axis, target) {
  let count=0;
  const [u,v]=[0,1,2].filter(i=>i!==axis);
  for(const b of [builders.necroStone,builders.necroSlate,builders.necroPortal]) {
    for(let i=0;i<b.indices.length;i+=3) {
      const [a,d,e]=b.indices.slice(i,i+3).map(index=>b.positions.slice(index*3,index*3+3));
      if(![a,d,e].every(p=>Math.abs(p[axis]-target[axis])<1e-6)) continue;
      const edges=[[a,d],[d,e],[e,a]].map(([s,t])=>(t[u]-s[u])*(target[v]-s[v])-(t[v]-s[v])*(target[u]-s[u]));
      if(edges.every(z=>z>1e-7)||edges.every(z=>z<-1e-7)) count++;
    }
  }
  return count;
}

test('Each stair cheek has exactly one visible surface at previously flickering joints', () => {
  for(const x of [r.lower.x0,r.lower.x1]) for(const y of [n.COURT_FLOOR_Y+.31,n.COURT_FLOOR_Y+1.77]) {
    assert.equal(planeCoverage(0,[x,y,r.lower.z0+.19]),1);
  }
  assert.equal(planeCoverage(0,[r.lower.x0,n.STAIR_LANDING_Y+.24,r.lower.z1-.21]),1);
  assert.equal(planeCoverage(0,[r.upper.x1,n.STAIR_LANDING_Y+.61,r.upper.z0+.19]),1);
});

test('Landing portal and wall-mounted tomb have closed exposed returns', () => {
  const z=r.upper.z0;
  assert.equal(planeCoverage(2,[r.upper.x0-.16,n.STAIR_LANDING_Y+1.67,z]),1);
  assert.equal(planeCoverage(2,[r.upper.x1+.16,n.STAIR_LANDING_Y+2.22,z]),1);
  for(const k of [-1,1]) assert.equal(planeCoverage(2,[8.23,n.COURT_FLOOR_Y+1.22,-40.2+k*1.55]),1);
});

test('The bell mesh has both radial orientations, a lip and a closed crown', () => {
  const g=new GeoBuilder('test-bell',null);emitBellShell(g);
  const {positions,normals}=g;
  let inner=0,outer=0,lip=0;
  for(let i=0;i<positions.length;i+=3) {
    const dx=positions[i],dz=positions[i+2];
    const r=Math.hypot(dx,dz),radial=dx*normals[i]+dz*normals[i+2];
    if(r>.25 && radial<-.08) inner++;
    if(r>.25 && radial>.08) outer++;
    if(r>.59 && normals[i+1]<-.9) lip++;
  }
  assert.ok(inner>48 && outer>48 && lip>48);
  assert.ok(positions.some((v,i)=>i%3===0 && Math.abs(v)<1e-6 && Math.abs(positions[i+1]+.06)<1e-6));
});


test('Clapper reaches each soundbow, rebounds and comes back to rest',()=>{
  const poses=Array.from({length:600},(_,i)=>bellPose(i/100));
  assert.ok(poses.some(p=>p.contact&&p.clapper>0));
  assert.ok(poses.some(p=>p.contact&&p.clapper<0));
  assert.ok(poses.slice(280).every(p=>!p.contact));
  assert.deepEqual(bellPose(6),{axle:0,clapper:0,contact:false});
});

test('Copper roof slopes cover both galleries and run the full depth of the crypt',()=>{
  const {positions:p,normals}=builders.necroCopper;
  const slopes=[];
  for(let i=0;i<p.length;i+=3) {
    if(Math.abs(normals[i])>.15 && normals[i+1]>.4) slopes.push(p.slice(i,i+3));
  }
  assert.ok(slopes.some(([x,y])=>x<14&&y>n.COURT_FLOOR_Y+6));
  assert.ok(slopes.some(([x,y])=>x>34&&y>n.COURT_FLOOR_Y+6));
  assert.ok(slopes.some(([x,y,z])=>x===24&&y>n.COURT_FLOOR_Y+8&&z===n.COURT_MIN_Z));
  assert.equal(builders.necroFrieze.triangleCount,8);
});


test('Court gateway preserves a clear opening and has single-surface bearings',()=>{
  const z=r.lower.z0, y=n.COURT_FLOOR_Y+2.85;
  for(const face of [z,z+.54]) {
    assert.equal(planeCoverage(2,[lowerX+.13,y+.23,face]),0);
    assert.equal(planeCoverage(2,[lowerX+.13,y+1.13,face]),1);
    assert.equal(planeCoverage(2,[r.lower.x0-.28,y+.31,face]),1);
  }
  assert.equal(planeCoverage(1,[r.lower.x0-.30,y,z+.19]),0);
  assert.equal(planeCoverage(1,[r.lower.x0-1.1,y,z+.19]),1);
});


test('Votives stay in the side galleries and leave the courtyard axis clear',()=>{
  const shelves=colliders.filter(c=>c.tag==='necro-votive-shelf');
  assert.equal(shelves.length,2);
  assert.equal(candles.length,7);
  for(const candle of candles) {
    assert.ok(candle.x<13 || candle.x>35);
    assert.ok(shelves.some(s=>candle.x>s.minX&&candle.x<s.maxX&&candle.z>s.minZ&&candle.z<s.maxZ));
  }
});


test('End vaults connect at the crypt face with no slit or doubled spandrel',()=>{
  const z=NECROPOLIS_CRYPT_FACE_Z, y=n.COURT_FLOOR_Y;
  for(const [idx,back,outer] of [[0,12.9,8],[4,35.1,40]]) {
    const [x,riseX,riseY]=NECROPOLIS_CRYPT_BAYS[idx];
    const hallRadius=Math.abs(back-outer)*.5, hallX=(back+outer)*.5;
    // Every sampled point of the crypt opening fits inside the gallery vault.
    for(let i=0;i<=24;i++) {
      const t=i*Math.PI/24, xx=x+riseX*Math.cos(t);
      assert.ok(Math.abs(xx-hallX)<hallRadius);
      const roof=y+3.83+.72*Math.sqrt(1-((xx-hallX)/hallRadius)**2);
      assert.ok(y+2.65+riseY*Math.sin(t)<roof);
    }
    assert.equal(planeCoverage(2,[x+.081,y+4.49,z]),1);
    assert.equal(planeCoverage(2,[x+.081,y+3.90,z]),0);
    assert.equal(planeCoverage(2,[x+riseX+.05,y+2.37,z]),1);
  }
});
