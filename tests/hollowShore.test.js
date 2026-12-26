import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT,TOWER_WALK,PIER } from '../tools/fixtures/shore-circuit.mjs';
import { HOLLOW,ORIGIN as O,SHORE_GRID,SHALLOWS,PLAYER_R,GATE,BELL,FERRY,EYE,MOUTH,SUN,TREES,shoreFloor,roadDistance,shoreBed,shoreHeight,shoreInset,resolveShoreLocal as move,shoreMovementLayer as layer,isPointInHollowShore,getShoreZoneName } from '../src/world/hollowShoreState.js';
import { createPortalRouter } from '../src/world/portalWindow.js';
import { LORE_ENTRIES } from '../src/config.js';
import { FOREST,isPointInForest } from '../src/world/forestState.js';
import { DUSK,isPointInDusk } from '../src/world/duskState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { strand,shoalWater,shingle } from '../src/world/hollow/landscape.js';
import { Batch } from '../src/world/forest/forestBatch.js';
import { effigies } from '../src/world/hollow/effigies.js';

import { threshold,GATE_R,GATE_SPRING } from '../src/world/hollow/crossing.js';
import { LANDINGS,FINGERS,FAIRWAY,quaySpace,BRIDGE,bridgeCoords,bridgeSpace } from '../src/world/hollow/ferryPlan.js';
import { ASCENT,TOWER,courses,polar,WINDERS,winderY } from '../src/world/hollow/pilgrimPlan.js';
import {offset} from '../src/world/hollow/survey.js';
import {HULL,hullPoint} from '../src/world/hollow/hullLines.js';
import {vessel,strokePose} from '../src/world/hollow/vessel.js';
import {bellClock} from '../src/world/hollow/belfry.js';
import {bellPose} from '../src/world/buildBell.js';
import {vegetation} from '../src/world/hollow/flora.js';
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
function walk(path,start,cap=.21){let [x,z]=start,y=shoreFloor(x,z),length=0,highest=y;const zones=new Set();
  for(const [tx,tz] of path){let d;for(let i=0;i<480&&(d=Math.hypot(tx-x,tz-z))>.14;i++){
    const [a,b]=move(x+.12*(tx-x)/d,z+.12*(tz-z)/d,x,z),next=shoreFloor(a,b);assert.ok(Math.abs(next-y)<=cap,`jump ${next-y} at ${x},${z}`);
    length+=Math.hypot(a-x,b-z);x=a;z=b;y=next;highest=Math.max(highest,y);}
    assert.ok(d<.18,`blocked at ${x},${z} to ${tx},${tz}`);zones.add(getShoreZoneName(...world([x,z])));}
  return {end:[x,z],length,highest,zones};}
test('Both basins remain explorable on foot: fen, rear of the headland, the footbridge over the new cut, return gate',()=>{
  const r=walk([...CIRCUIT,[0,33]],[3.8,26.1]);assert.ok(r.length>730&&r.zones.size>=7);assert.ok(Math.abs(shoreFloor(...r.end)-HOLLOW.RETURN_PORTAL.y)<.04);
  const mid=[BRIDGE.x,BRIDGE.z];assert.ok(shoreHeight(...mid)<-1.3&&shoreFloor(...mid)>6);
  assert.ok(shoreFloor(...offset(BRIDGE,0,13))>5.1);});
test('Continuous capsule stops at the outer sea, lagoon, tree, buried sun and both lip stones. The throat stays open',()=>{
  for(const [x,z,dx,dz] of [[-32,12,-1,0],[28,-8,-1,0],[-29,-4,1,0],[-145,-65,-1,0]]){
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
  let rear=0;for(let i=0;i<stone.n;i++){const [u,y,z]=verts[i];if(Math.abs(u)<4.9&&Math.abs(y)<7.8&&z< -3.3&&z> -10){assert.ok(stone.col[i*4]>92,'ink projected onto the occiput');rear++;}}assert.ok(rear>250);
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
test('The walk starts on the pier, gains the terraced hill by actual risers, winds outside the drum, enters the opening and returns',()=>{
  for(const [i,dir] of [[0,1],[1,-1]]){const q=PIER(i);const r=walk(dir>0?q:q.toReversed(),dir>0?[3.8,26.1]:FINGERS[1].board);assert.ok(r.length>10);}
  for(const path of [TOWER_WALK,TOWER_WALK.toReversed()]){const r=walk(path,path[0]);assert.ok(r.highest===TOWER.deck&&r.length>118);}
  for(const c of courses){for(const t of [.04,.49,.96])for(const w of [-1.36,-.8,0,.8,1.36]){
    const f=ASCENT.at(c.s+t*(c.end-c.s)),p=offset(f,w);assert.ok(shoreHeight(...p)<c.y-.02,'soil through the flags');
    if(w===0)assert.equal(shoreFloor(...p),c.y);} }
  for(let j=0;j<WINDERS;j++){const a=TOWER.start+(TOWER.end-TOWER.start)*(j+.5)/WINDERS;assert.equal(shoreFloor(...polar(a,4.7)),winderY(j+1));}
  // Trying to enter the ringing room mid-flight does not allow a 6m step up.
  const a=TOWER.start+2.2;let p=polar(a,4.7);for(let i=0;i<50;i++)p=move(p[0]-.12*Math.cos(a),p[1]-.12*Math.sin(a),...p);assert.ok(Math.hypot(p[0]-BELL.x,p[1]-BELL.z)>TOWER.inner+.46);
});
test('A continuous channel from the gate, clear under the bridge. The double-ender turns with the thalweg in both directions',()=>{
  assert.ok(Math.hypot(GATE.x-LANDINGS[0].bank[0],GATE.z-LANDINGS[0].bank[1])<12);assert.ok(FAIRWAY.length>144);
  const f=createFerry(()=>true),ctrl={movementLayer:layer,yaw:.1,pitch:-.2,teleport(x,z,yaw,l,pitch){assert.equal(l,layer);assert.deepEqual(l.move(x,z,{posX:x,posZ:z}),[x,z]);Object.assign(this,{posX:x,posZ:z,floorY:l.floor(x,z),yaw,pitch});}};
  ctrl.teleport(...world(FINGERS[0].board),0,layer,0);let headMin=10,under=false;
  for(const [i,j] of [[0,1],[1,0]]){f.actions[i].activate({controller:ctrl});assert.equal(ctrl.movementLayer,f.ride);assert.equal(f.summon(),false);
    let yawMin=10,yawMax=-10;for(let k=0;k<Math.ceil(60*(2*STEP_TIME+CROSS_TIME))+2;k++){
      f.update(1/60);const b=f.boat,q=FAIRWAY.at(b.s);assert.ok(Math.hypot(b.x-q.x,b.z-q.z)<.0001);yawMin=Math.min(yawMin,b.yaw);yawMax=Math.max(yawMax,b.yaw);
      const br=bridgeCoords(b.x,b.z);if(bridgeSpace(br.s,br.w)>0){under=true;headMin=Math.min(headMin,shoreFloor(b.x,b.z)-(2.46+b.y));}
      for(const t of [-1,-.8,-.3,0,.3,.8,1])for(const side of [-1,1]){const [x,y,z]=hullPoint(t,0,side);
        assert.ok(shoreHeight(...offset(q,z,x))<y-.14,'grounded stem');}if(ctrl.movementLayer.riding)assert.ok(ctrl.movementLayer.floor()>.17);}
    assert.ok(yawMax-yawMin>.8);assert.equal(f.side,j);assert.equal(f.busy,false);assert.equal(ctrl.movementLayer,layer);assert.deepEqual([ctrl.posX,ctrl.posZ],world(FINGERS[j].board));}
  assert.ok(under&&headMin>3.8);assert.ok(f.summon());f.update(CROSS_TIME+.02);assert.equal(f.side,1);f.actions[0].activate({controller:ctrl});f.update(CROSS_TIME+.01);assert.equal(f.side,0);assert.equal(ctrl.movementLayer,layer);f.reset();assert.ok(!f.busy);
});
test('The ashlar landing meets the end of the wharf without coplanar paving over its planks; sweeps are shipped alongside',()=>{
  for(const c of courses)for(const f of [c.foot,c.head])for(const w of [-1.43,0,1.43])assert.ok(quaySpace(...offset(f,w))<0);
  for(const i of [0,1]){const {f,end}=FINGERS[i];for(let a=-.82;a<=10;a+=.18)for(let w=-1.46;w<=2.96;w+=.15){const p=offset(f,w,a*end);if(quaySpace(...p)>.01)assert.ok(shoreHeight(...p)<.80);}}
  for(const sign of [-1,1]){assert.equal(Math.abs(strokePose(0,0,0,sign).yaw),0);assert.equal(Math.abs(strokePose(2,.33,7.5,sign).yaw),0);assert.ok(Math.abs(strokePose(0,1,20,sign).yaw)>1);}
});
test('Both the sole and the keel are continuous across station seams, from either side of the rocking hull',()=>{
  const {hull}=vessel(()=>{}),surfaces=[];
  // Project triangles onto the XZ plane once, then intersect from the cabin
  // and from underneath. The transom points also have a solid bottom.
  for(let i=0;i<hull.m;i+=3){const [a,b,c]=[0,1,2].map(j=>Array.from(hull.pos.subarray(hull.idx[i+j]*3,hull.idx[i+j]*3+3))),
    ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-vx*uz;if(Math.abs(det)<1e-10)continue;surfaces.push({a,b,c,ux,uz,vx,vz,det});}
  for(let j=0;j<=HULL.stations;j++)for(const delta of [-.002,.001,.024]){const t=Math.max(-.9998,Math.min(.9998,-1+2*j/HULL.stations+delta)),[x,base,w]=hullPoint(t,0,1);for(const v of [-.88,0,.88]){
    let lower=Infinity,upper=-Infinity;for(const {a,b,c,ux,uz,vx,vz,det}of surfaces){const dx=x-a[0],dz=v*w-a[2],f=(dx*vz-dz*vx)/det,g=(ux*dz-uz*dx)/det;
      if(f<-.00001||g<-.00001||f+g>1.00001)continue;const y=a[1]+f*(b[1]-a[1])+g*(c[1]-a[1]);if(det<0)lower=Math.min(lower,y);else upper=Math.max(upper,y);}
    assert.ok(lower<=base+.002,'open outer keel');assert.ok(upper>=base+.462,'open inner sole');}}
});
test('No sedge, wind-bent herb, flower or scrub vertices reach the central worn strip (not even at tile corners)',()=>{
  const v=vegetation();for(const set of [v.herbs,v.ribbons,v.scrub,{map:new Map([[0,v.flowers]])}])for(const b of set.map.values())for(let i=0;i<b.n;i++){
    const d=roadDistance(b.pos[i*3],b.pos[i*3+2]),sway=b.aux[i*4+1]/255*.19;assert.ok(d-sway>1.35,'plant on trail');}
});
test('The reef shells are closed outward manifolds, including report 29 and the submerged undersides',()=>{
  const b=shingle(),edges=new Map(),pts=Array.from({length:b.n},(_,j)=>Array.from(b.pos.subarray(3*j,3*j+3)).join('/'));let reef=false;
  for(let i=0;i<b.m;i+=3){const tri=[b.idx[i],b.idx[i+1],b.idx[i+2]];for(let j=0;j<3;j++){const a=pts[tri[j]],c=pts[tri[(j+1)%3]],edge=a<c?a+'|'+c:c+'|'+a;const v=edges.get(edge)??[0,0];v[0]++;v[1]+=a<c?1:-1;edges.set(edge,v);}
    const k=tri[0]*3;if(Math.hypot(b.pos[k]+92.964,b.pos[k+2]+86.76)<1.5&&b.pos[k+1]>.6)reef=true;}
  assert.ok(reef&&edges.size>2500);for(const [count,orientation]of edges.values()){assert.equal(count,2);assert.equal(orientation,0);}
});
test('A real relative bell contact drives the effect; no sound on E or duplicate peals while touching',()=>{
  const bell=bellClock(),hits=[],audio={playFerrySignal:v=>hits.push([bell.age,v])};assert.ok(bell.pull(audio));assert.equal(bell.pull(audio),false);bell.update(.04);assert.equal(hits.length,0);
  let rel=0;for(let i=0;i<170;i++){bell.update(.039);const q=bellPose(bell.age);rel=Math.max(rel,Math.abs(q.clapper));assert.ok(Math.abs(q.clapper)<=.424);}assert.equal(rel,.424);assert.ok(hits.length>=2&&hits.every((h,i)=>!i||h[0]-hits[i-1][0]>.72));assert.ok(bell.idle);bell.reset();assert.ok(bell.idle);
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
