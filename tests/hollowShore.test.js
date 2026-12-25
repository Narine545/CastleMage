import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT } from '../tools/fixtures/shore-circuit.mjs';
import { HOLLOW,ORIGIN as O,SHORE_GRID,SHALLOWS,PLAYER_R,GATE,BELL,FERRY,EYE,MOUTH,SUN,TREES,SWITCHBACK,shoreBed,shoreHeight,shoreInset,resolveShoreLocal as move,shoreMovementLayer as layer,isPointInHollowShore,getShoreZoneName } from '../src/world/hollowShoreState.js';
import { createPortalRouter } from '../src/world/portalWindow.js';
import { LORE_ENTRIES } from '../src/config.js';
import { FOREST,isPointInForest } from '../src/world/forestState.js';
import { DUSK,isPointInDusk } from '../src/world/duskState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { strand,shoalWater } from '../src/world/hollow/landscape.js';
import { Batch } from '../src/world/forest/forestBatch.js';
import { effigies } from '../src/world/hollow/effigies.js';

import { threshold,GATE_R,GATE_SPRING } from '../src/world/hollow/crossing.js';
import { LANDINGS,KEEL_YAW } from '../src/world/hollow/ferryPlan.js';
import { createFerry,CROSS_TIME,STEP_TIME } from '../src/world/hollow/ferry.js';
import { SCORE,PERIOD,UNIT,ShoreMusic } from '../src/audio/shoreScore.js';
const world=([x,z])=>[x+O.x,z+O.z];
test('Three dial detents. The first is the shore, reached with no lore objective',()=>{
  const dial=createPortalRouter({});assert.deepEqual(dial.list.map(d=>d.id),['hollow_shore','whisper_forest','crimson_verge']);
  assert.deepEqual(dial.list.map(d=>d.spawn),[HOLLOW.SPAWN,FOREST.SPAWN,DUSK.SPAWN]);
  for(let i=0;i<3;i++)assert.equal(dial.cycleDestination(),dial.list[(i+1)%3]);
  for(const [i,d] of dial.list.entries()){assert.equal(isPointInHollowShore(d.spawn.x,d.spawn.z),!i);assert.equal(isPointInForest(d.spawn.x,d.spawn.z),i===1);assert.equal(isPointInDusk(d.spawn.x,d.spawn.z),i===2);}
  assert.equal(isPointInHollowShore(HOLLOW.NECRO_RETURN.x,HOLLOW.NECRO_RETURN.z),false);
  assert.ok(!LORE_ENTRIES.some(e=>/^(shore_|astral_)/.test(e.id)));
});
test('A free walk around the fen, fossil, effigy, western ferry and belfry, without riding or ringing',()=>{
  let x=HOLLOW.SPAWN.x,z=HOLLOW.SPAWN.z,y=layer.floor(x,z),metres=0;const zones=new Set();
  for(const stop of CIRCUIT){
    const [tx,tz]=world(stop);for(let i=0;i<260;i++){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz);if(d<.25)break;
      const [a,b]=layer.move(x+.12*dx/d,z+.12*dz/d,{posX:x,posZ:z}),next=layer.floor(a,b);
      assert.ok(Math.abs(next-y)<.105);assert.ok(shoreInset(a-O.x,b-O.z)>=SHALLOWS+PLAYER_R-.001);
      metres+=Math.hypot(a-x,b-z);x=a;z=b;y=next;}
    assert.ok(Math.hypot(tx-x,tz-z)<.26,`blocked on the way to ${stop}`);zones.add(getShoreZoneName(x,z));}
  assert.ok(metres>610&&zones.size>=8);for(const p of [BELL,FERRY])assert.ok(zones.has(getShoreZoneName(...world([p.x,p.z]))));assert.ok(Math.abs(y-HOLLOW.RETURN_PORTAL.y)<.2);
});
test('Continuous capsule stops at the outer sea, lagoon, tree, buried sun and both lip stones. The throat stays open',()=>{
  for(const [x,z,dx,dz] of [[-32,12,-1,0],[28,-8,-1,0],[-27,-35,1,0],[-145,-65,-1,0]]){
    let p=[x,z];for(let i=0;i<580;i++)p=move(p[0]+dx*.13,p[1]+dz*.13,...p);
    assert.ok(shoreInset(...p)>=SHALLOWS+PLAYER_R-.001);assert.ok(shoreHeight(...p)>-.39);assert.ok(Math.hypot(p[0]-x,p[1]-z)<34);}
  // The long move must not tunnel through the middle and land on the other bank.
  assert.ok(move(-26,-18,26,-18)[0]>0);
  for(const ob of [TREES[0],SUN,{x:EYE.x+4.28,z:EYE.z},{x:GATE.x-1.94,z:GATE.z}]){
    let p=[ob.x,ob.z+(ob===TREES[0]?2:4)];for(let i=0;i<120;i++)p=move(p[0],p[1]-.07,...p);
    assert.ok(p[1]>ob.z+.5,`through footprint ${ob.x},${ob.z}`);}
  for(const p of [EYE,GATE]){const [x,z]=move(p.x,p.z-2,p.x,p.z+2);assert.ok(Math.hypot(x-p.x,z-(p.z-2))<.01);}
  assert.deepEqual(move(NaN,0,3,24),[3,24]);
});
test('The walking floor and water soundings match the emitted terrain triangles, not a smoothed approximation',()=>{
  const b=strand(),water=shoalWater(),H=shoreBed(),{nx,nz}=SHORE_GRID;
  for(let i=0;i<b.m;i+=201){const ids=b.idx.slice(i,i+3),q=[0,0,0];ids.forEach(k=>q.forEach((_,j)=>q[j]+=b.pos[k*3+j]/3));assert.ok(Math.abs(shoreHeight(q[0],q[2])-q[1])<.00001);}
  for(let j=0;j<nz;j+=3)for(let i=0;i<nx;i+=2){const k=(j+1)*(nx+2)+i+1;assert.equal(water.uv[k*2],-H[j*nx+i]);assert.equal(water.pos[k*3+1],0);}
});
test('Stone figures have depth: an underpass below the head, a cut mouth and a tipped two-sided mask',()=>{
  // The camera fits below the effigy, and its hollow really recedes behind
  // the lip. The gold mask has relief and a back, not an always-facing quad.
  const stone=new Batch();effigies(stone);const bounds=p=>{const a=[Infinity,Infinity,Infinity],c=[-Infinity,-Infinity,-Infinity];for(let i=0;i<stone.n;i++){
    const [x,y,z]=stone.pos.subarray(i*3,i*3+3);if(Math.hypot(x-p.x,z-p.z)>14)continue;
    [x,y,z].forEach((v,j)=>{a[j]=Math.min(a[j],v);c[j]=Math.max(c[j],v);});}return [a,c];};
  const [a,c]=bounds(MOUTH),[u,v]=bounds(SUN);assert.ok(c[1]-a[1]>22&&a[1]>shoreHeight(MOUTH.x,MOUTH.z)+1.75);assert.ok(v[2]-u[2]>2.7&&v[1]-u[1]>5);
  // Project front-facing triangles along the head's own gaze. A painted dark
  // ellipse on a solid ball would give a shallower lip than its 'mouth'.
  const co=Math.cos(MOUTH.yaw),si=Math.sin(MOUTH.yaw),verts=Array.from({length:stone.n},(_,i)=>{
    const x=stone.pos[i*3]-MOUTH.x,z=stone.pos[i*3+2]-MOUTH.z;return [co*x-si*z,stone.pos[i*3+1]-MOUTH.y,si*x+co*z];});
  const foremost=(u,h)=>{let near=-Infinity;for(let i=0;i<stone.m;i+=3){
    const [x,y,z]=verts[stone.idx[i]],[X,Y,Z]=verts[stone.idx[i+1]],[a,b,c]=verts[stone.idx[i+2]];
    const det=(X-x)*(b-y)-(a-x)*(Y-y);if(det>=-1e-8)continue;
    const f=((u-x)*(b-y)-(a-x)*(h-y))/det,g=((X-x)*(h-y)-(u-x)*(Y-y))/det;
    if(f>=0&&g>=0&&f+g<=1)near=Math.max(near,z+f*(Z-z)+g*(c-z));}return near;};
  const throat=foremost(0,-6);assert.ok(Number.isFinite(throat));assert.ok(foremost(3,-6)-throat>4);
});
test('The star mirror fits its jambs and rounded head on both sides, and rests on the actual sill',()=>{
  const {stone,veil}=threshold(),floor=layer.floor(...world([GATE.x,GATE.z]));
  for(let i=0;i<veil.n;i++){const [x,y,z]=veil.pos.subarray(3*i,3*i+3);assert.equal(z,GATE.z);
    assert.ok(Math.hypot(x-GATE.x,Math.max(0,y-floor-GATE_SPRING))<=GATE_R+.00001);}
  for(const sign of [-1,1]){const x=GATE.x+sign*1.96;let foot=1e3;
    for(let i=0;i<stone.n;i++)if(Math.abs(stone.pos[3*i]-x)<.67&&Math.abs(stone.pos[3*i+2]-GATE.z)<.90)foot=Math.min(foot,stone.pos[3*i+1]);
    assert.ok(foot<shoreHeight(x,GATE.z)-.15);}
  for(const p of [[0,32],[0,34],[-1.2,33],[1.2,33]])assert.ok(Math.abs(shoreHeight(...p)-floor)<.03);
});
test('Walkable switchbacks from the far landing; a single connected survey, no distant island reached by a warp',()=>{
  let [x,z]=LANDINGS[1].bank,y=shoreHeight(x,z),peak=y,length=0;
  for(const [X,Z] of SWITCHBACK){let d;for(let i=0;i<280&&(d=Math.hypot(X-x,Z-z))>.20;i++){
    const [a,b]=move(x+.12*(X-x)/d,z+.12*(Z-z)/d,x,z),h=shoreHeight(a,b);assert.ok(Math.abs(h-y)<.12);
    length+=Math.hypot(a-x,b-z);x=a;z=b;y=h;peak=Math.max(peak,h);}assert.ok(d<.21);}
  assert.ok(peak>27&&length>75);
  // Adjacent hairpins once shared the nearer elevation with no blend: a
  // single one-metre cell dropped eleven metres between the two paths.
  for(let x=-116;x<-79;x++)for(let z=-122;z<-89;z++){const y=shoreHeight(x,z);
    assert.ok(Math.max(Math.abs(shoreHeight(x+1,z)-y),Math.abs(shoreHeight(x,z+1)-y))<6.30);}
  assert.deepEqual(new Set(TREES.map(t=>t.kind)),new Set(['alder','pine']));
});
test('Chain ferry: both landings, independent call, stable seat over deep water and safe return to walking',()=>{
  const f=createFerry(()=>true),ctrl={movementLayer:layer,yaw:.1,pitch:-.2,teleport(x,z,yaw,l,pitch){
    assert.equal(l,layer);assert.deepEqual(l.move(x,z,{posX:x,posZ:z}),[x,z]);Object.assign(this,{posX:x,posZ:z,floorY:l.floor(x,z),yaw,pitch});}};
  ctrl.teleport(...world(LANDINGS[0].bank),0,layer,0);
  for(const [i,j] of [[0,1],[1,0]]){
    f.actions[i].activate({controller:ctrl});assert.equal(ctrl.movementLayer,f.ride);assert.equal(f.summon(),false);
    let sound=Infinity;for(let k=0;k<Math.ceil(60*(2*STEP_TIME+CROSS_TIME)) + 2;k++){
      f.update(1/60);const b=f.boat;sound=Math.min(sound,shoreHeight(b.x,b.z));
      // Both stems and the middle of the keel stay clear of the terrain.
      for(const t of [-.91,0,.91])assert.ok(shoreHeight(b.x+t*4.6*Math.cos(KEEL_YAW),b.z-t*4.6*Math.sin(KEEL_YAW))<.15);
      if(ctrl.movementLayer.riding)assert.ok(ctrl.movementLayer.floor() > .18);}
    assert.ok(sound<-4);assert.equal(f.side,j);assert.equal(f.busy,false);assert.equal(ctrl.movementLayer,layer);
    assert.deepEqual([ctrl.posX,ctrl.posZ],world(LANDINGS[j].bank));}
  assert.ok(f.summon());f.update(CROSS_TIME+.01);assert.equal(f.side,1);assert.equal(ctrl.movementLayer,layer);
  f.actions[0].activate({controller:ctrl});f.update(CROSS_TIME+.01);assert.equal(f.side,0);f.reset();assert.ok(!f.busy);
});
test('A composed phrase, countermelody, cadence and six timbres run on their own audio clock',()=>{
  assert.equal(PERIOD,UNIT*384);assert.equal(new Set(SCORE.map(n=>n.part)).size,6);const phrygian=new Set([4,5,7,9,11,0,2]);
  assert.ok(SCORE.every(n=>phrygian.has(n.midi%12)&&n.at>=0&&n.at+n.duration<=PERIOD));
  assert.deepEqual(SCORE.filter(n=>n.part==='reed').slice(0,4).map(n=>n.midi),[71,67,65,64]);
  const ctx={currentTime:0},clock=new ShoreMusic(ctx,null,null),played=[];clock.start=.045;clock.index=0;clock.voices={play:(e,t)=>played.push([e.part,t])};
  for(let t=0;t<PERIOD+2;t+=.14){ctx.currentTime=t;clock.pump();}assert.ok(played.length>SCORE.length);
  ctx.currentTime+=PERIOD*3+.9;const n=played.length;clock.pump();assert.ok(played.slice(n).every(([,t])=>t>=ctx.currentTime));
});
test('Shore has surf and wind, not clockwork, castle bells or the other realms’ mix',()=>{
  const a=new DungeonSynthAudio();a.setEnvironment(HOLLOW.SPAWN.x,HOLLOW.SPAWN.z);assert.equal(a.shoreMix,1);
  for(const k of ['viaMix','obsMix','greatMix','cryptMix','necroMix','forestMix','duskMix','consMix','cloisterMix','scriptoriumMix'])assert.equal(a[k],0,k);
  a.setEnvironment(39,-12);assert.equal(a.shoreMix,0);assert.equal(a.obsMix,1);
});
