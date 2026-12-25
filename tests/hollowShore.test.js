import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT } from '../tools/fixtures/shore-circuit.mjs';
import { HOLLOW,ORIGIN as O,SHORE_GRID,SHALLOWS,PLAYER_R,ROOT,EYE,MOUTH,SUN,TREES,shoreBed,shoreHeight,shoreInset,resolveShoreLocal as move,shoreMovementLayer as layer,isPointInHollowShore,getShoreZoneName } from '../src/world/hollowShoreState.js';
import { createPortalRouter } from '../src/world/portalWindow.js';
import { LORE_ENTRIES } from '../src/config.js';
import { FOREST,isPointInForest } from '../src/world/forestState.js';
import { DUSK,isPointInDusk } from '../src/world/duskState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { strand,shoalWater } from '../src/world/hollow/landscape.js';
import { Batch } from '../src/world/forest/forestBatch.js';
import { effigies,rootFrame } from '../src/world/hollow/effigies.js';

const world=([x,z])=>[x+O.x,z+O.z];
test('Three dial detents. The first is the shore, reached with no lore objective',()=>{
  const dial=createPortalRouter({});assert.deepEqual(dial.list.map(d=>d.id),['hollow_shore','whisper_forest','crimson_verge']);
  assert.deepEqual(dial.list.map(d=>d.spawn),[HOLLOW.SPAWN,FOREST.SPAWN,DUSK.SPAWN]);
  for(let i=0;i<3;i++)assert.equal(dial.cycleDestination(),dial.list[(i+1)%3]);
  for(const [i,d] of dial.list.entries()){assert.equal(isPointInHollowShore(d.spawn.x,d.spawn.z),!i);assert.equal(isPointInForest(d.spawn.x,d.spawn.z),i===1);assert.equal(isPointInDusk(d.spawn.x,d.spawn.z),i===2);}
  assert.equal(isPointInHollowShore(HOLLOW.NECRO_RETURN.x,HOLLOW.NECRO_RETURN.z),false);
  assert.ok(!LORE_ENTRIES.some(e=>/^(shore_|astral_)/.test(e.id)));
});
test('A free walk around both banks, through the fossil, under the suspended face and back to the light',()=>{
  let x=HOLLOW.SPAWN.x,z=HOLLOW.SPAWN.z,y=layer.floor(x,z),metres=0;const zones=new Set();
  for(const stop of CIRCUIT){
    const [tx,tz]=world(stop);for(let i=0;i<260;i++){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz);if(d<.25)break;
      const [a,b]=layer.move(x+.12*dx/d,z+.12*dz/d,{posX:x,posZ:z}),next=layer.floor(a,b);
      assert.ok(Math.abs(next-y)<.105);assert.ok(shoreInset(a-O.x,b-O.z)>=SHALLOWS+PLAYER_R-.001);
      metres+=Math.hypot(a-x,b-z);x=a;z=b;y=next;}
    assert.ok(Math.hypot(tx-x,tz-z)<.26,`blocked on the way to ${stop}`);zones.add(getShoreZoneName(x,z));}
  assert.ok(metres>220&&zones.size>=5);assert.ok(Math.abs(y-HOLLOW.RETURN_PORTAL.y)<.2);
});
test('Continuous capsule stops at the outer sea, lagoon, tree, buried sun and both lip stones. The throat stays open',()=>{
  for(const [x,z,dx,dz] of [[-32,12,-1,0],[28,-8,-1,0],[-27,-35,1,0],[12,-53,0,-1]]){
    let p=[x,z];for(let i=0;i<580;i++)p=move(p[0]+dx*.13,p[1]+dz*.13,...p);
    assert.ok(shoreInset(...p)>=SHALLOWS+PLAYER_R-.001);assert.ok(shoreHeight(...p)>-.39);assert.ok(Math.hypot(p[0]-x,p[1]-z)<34);}
  // The long move must not tunnel through the middle and land on the other bank.
  assert.ok(move(-26,-18,26,-18)[0]>0);
  for(const ob of [TREES[0],SUN,{x:EYE.x+4.28,z:EYE.z},{x:ROOT.x-2.24,z:ROOT.z}]){
    let p=[ob.x,ob.z+4];for(let i=0;i<120;i++)p=move(p[0],p[1]-.07,...p);
    assert.ok(p[1]>ob.z+.5,`through footprint ${ob.x},${ob.z}`);}
  for(const p of [EYE,ROOT]){const [x,z]=move(p.x,p.z-2,p.x,p.z+2);assert.ok(Math.hypot(x-p.x,z-(p.z-2))<.01);}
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
test('Return roots bed in the slope on both sides of the creek, without closing the walking opening',()=>{
  const roots=new Batch();rootFrame(roots);
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const x=ROOT.x+side*(2.45+.29*j),z=ROOT.z+(j-1.5)*.32+.43,y=shoreHeight(x,z);
    let min=Infinity;for(let i=0;i<roots.n;i++){if(Math.hypot(roots.pos[i*3]-x,roots.pos[i*3+2]-z)<.32)min=Math.min(min,roots.pos[i*3+1]);}
    assert.ok(min<y-.17,`unbedded return root ${side},${j}`);}
});
test('Shore has surf and wind, not clockwork, castle bells or the other realms’ mix',()=>{
  const a=new DungeonSynthAudio();a.setEnvironment(HOLLOW.SPAWN.x,HOLLOW.SPAWN.z);assert.equal(a.shoreMix,1);
  for(const k of ['viaMix','obsMix','greatMix','cryptMix','necroMix','forestMix','duskMix','consMix','cloisterMix','scriptoriumMix'])assert.equal(a[k],0,k);
  a.setEnvironment(39,-12);assert.equal(a.shoreMix,0);assert.equal(a.obsMix,1);
});
