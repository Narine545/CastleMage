import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { CORR,corrVaultY } from '../src/world/buildCorridor.js';
import { CONS,consRoofY } from '../src/world/buildConservatory.js';
import { GREAT } from '../src/world/buildGreatHall.js';
import { porchApron,roseGable,chimneyShoulder,hallEaves,galleryCover,naveFlue } from '../src/world/castle/weatherwork.js';
import { outsideCurb } from '../src/world/castle/glazing.js';
import { bridgeFire,candelabrum } from '../src/world/castle/fireFurniture.js';
import { hangLamp } from '../src/world/castle/suspension.js';
import { swingLamp } from '../src/world/castle/lampMotion.js';
import { interiorLightRoom } from '../src/rendering/lightRooms.js';
import { buildLightGrid } from '../src/rendering/lightGrid.js';
import { triangles,hit,plus } from './helpers/frontRays.js';
const buckets=()=>new Proxy({},{get:(o,k)=>o[k]??=new GeoBuilder(k,null)});
const down=[0,-1,0],up=[0,1,0],U=(x,y,z)=>({x,y,z});

test('36: exact eye/aim lands on the abutment roof; the entire return and all transverse ribs have cover',()=>{
  const b=buckets(),C=CORR,y=C.SPRING_Y+.04;
  porchApron(b,6.50,-8.84,C.Z_N+.60,y);galleryCover(b,C,corrVaultY);
  const slate=triangles(b.chancelSlate),copper=triangles(b.obsCopper);
  const eye=[-1.96,10.09,-10.45],aim=[1.01,.89,-7.89],dir=plus(aim,eye,-1),t=hit(slate,eye,dir,1);
  assert.ok(t<1&&plus(eye,dir,t)[1]>5.09);assert.equal(hit(slate,[0,1.65,-9.08],up,2.4),Infinity);
  for(const x of [-6.496,-3,0,2,6.496])for(let z=C.Z_N+.601;z< -8.84;z+=.071)assert.ok(hit(slate,[x,9,z],down,4)<4);
  for(const x of C.BAYS)for(let z=C.Z_S;z<=C.Z_N;z+=.033){
    const y=10-hit(copper,[x,10,z],down,7);assert.ok(y>corrVaultY(z)+.13,`exposed rib at ${x},${z}`);
  }
});

test('37: sill, spandrels and rose bed are faced on both sides; the glass, not a plug, closes the light',()=>{
  const b=buckets(),z=CONS.NORTH_Z;roseGable(b,CONS,consRoofY,CORR.SPRING_Y+.04,20);
  for(const [wall,ds] of [[b.consStone,-1],[b.corrStone,1]]){
    const tris=triangles(wall),dir=[0,0,-ds];
    for(let x=-7.37;x<=7.39;x+=.153)for(let y=5.099;y<consRoofY(x)-.14;y+=.067){
      const r=Math.hypot(x,y-6.72);if(Math.abs(r-1.18)<.03)continue;
      const t=hit(tris,[x,y,z+ds*.6],dir,.69);assert.equal(Number.isFinite(t),r>1.18,`skin ${ds} at ${x},${y}`);
    }
    assert.equal(hit(tris,[0,1.65,z+ds*.5],dir,1),Infinity,'ordinary doorway');
  }
  assert.ok(hit(triangles(b.glassRose),[0,6.72,z-.50],[0,0,1],.7)<.7);
  const size=p=>Math.abs(p.reduce((a,[x,z],i)=>a+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0))*.5;
  const curb=Array.from({length:8},(_,i)=>[Math.cos((i+.5)*Math.PI/4)*CONS.CUPOLA_R,Math.sin((i+.5)*Math.PI/4)*CONS.CUPOLA_R]);let area=0;
  for(let i=0;i<20;i++)for(let j=0;j<12;j++){
    const x= -.5+i/20,z= -.5+j/12,u=x+1/20,v=z+1/12;
    area+=outsideCurb([[x,z],[u,z],[u,v],[x,v]].map(([X,Z])=>[X*14.8,Z*13.6]),curb).reduce((s,q)=>s+size(q),0);
  }
  assert.ok(Math.abs(area+size(curb)-14.8*13.6)<1e-7,'missing or double glazing');
});

test('Each fireback has both cheeks to the stack, a roof saddle, and a light volume on the room side only',()=>{
  const G=GREAT,xc=-39.92,b=buckets();
  for(const side of [-1,1]){
    const wall=G.Z_MID+side*G.HW;chimneyShoulder(b,xc,wall,side,G);hallEaves(b,G,side);
    const skin=triangles(b.ghStone),roof=triangles(b.ghRoofSlate);
    for(const dx of [-2.59,-1.83,0,1.83,2.59])for(let d=.88;d<1.956;d+=.071)assert.ok(hit(roof,[xc+dx,14,wall+d*side],down,4)<4);
    for(const sign of [-1,1])for(const y of [-14.1,.42,2.78,4.56,10.74]){
      assert.ok(hit(skin,[xc+2.88*sign,y,wall+side*1.52],[-sign,0,0],.32)<.32);
    }
    assert.equal(interiorLightRoom(U(xc,1.86,wall+1.83*side)),2,'recessed soot is indoors');
    assert.notEqual(interiorLightRoom(U(xc,3.38,wall+1.83*side)),2,'inside the stack is not a receiver');
    assert.notEqual(interiorLightRoom(U(xc+2.60,1.86,wall+1.6*side)),2,'no fire on outer cheeks');
    assert.notEqual(interiorLightRoom(U(xc,G.APEX_Y+.58,G.Z_MID)),2,'slate outside');
  }
  naveFlue(b,6.5,9.40,15.20);assert.ok(hit(triangles(b.soot),[-4.68,16,.42],down,2.6)<2.6);
  assert.equal(interiorLightRoom(U(-4.90,.91,0)),1);assert.equal(interiorLightRoom(U(-6.50,.91,0)),0);
});

test('Bridge consoles are handed, bonded into the piers and leave equal rim clearance and both side doors free',()=>{
  const c=[],fires=[],hw=1.75,zc=-12.2;
  for(const x of [20.4,24.4,28.4])for(const side of [-1,1]){
    const b=buckets();bridgeFire(b,fires,c,x,zc,side,hw);
    const iron=b.fireIron,stone=b.watchPanel;
    const is=[];for(let i=2;i<iron.positions.length;i+=3)is.push(side*(iron.positions[i]-zc));
    assert.ok(Math.max(...is)<hw+.16-.13,'bowl clears inner pier face by at least 13 cm');
    assert.ok(Math.min(...is)>1.09,'a metre either side of the viaduct centre');
    const fire=fires.at(-1),dz=(fire.z-zc)*side;assert.ok(Math.abs(dz-1.43)<1e-8);
    const ts=triangles(stone);assert.ok(hit(ts,[x,2,fire.z],down,.60)<.60,'socket stands on cap');
    assert.ok(stone.positions.some((v,i)=>i%3===2&&(v-zc)*side>hw+.19),'corbel bonded into the pier');
  }
  assert.equal(c.filter(v=>v.tag==='viaduct-brazier').length,6);assert.equal(fires.length,6);
  assert.ok(c.every(v=>v.type==='circle'?Math.abs(22.4-v.x)>v.r+.42:22.4>v.maxX+.42||22.4<v.minX-.42));
});

test('Wick and light describe a rigid arc about the pin, and the spatial atlas covers its excursion',()=>{
  const lamps=[],b=buckets();hangLamp(b.iron,lamps,28.4,7.29,-12.2,1.43,{scale:1.23,draft:.114});
  const l=lamps[0],d=l.jointY-l.y-.056*l.scale,x=[];
  for(let t=0;t<9;t+=.068){const p=swingLamp(l,t);x.push(p[2]);assert.ok(Math.abs(Math.hypot(p[0]-l.x,p[1]-l.jointY,p[2]-l.z)-d)<1e-8);}
  assert.ok(Math.max(...x)-Math.min(...x)>.33);
  const grid=buildLightGrid([{x:4.79,y:1,z:1,range:.1,gridPad:.23}]);assert.ok(grid.dims[0]>=2&&grid.data[4]===1,'next cell must see the swinging source');
  const c=[],candles=candelabrum(b.necroWroughtIron,2,0,3,1.85,1,c);assert.equal(candles.length,5);assert.equal(c.length,1);
  assert.ok(candles.every(q=>Math.hypot(q.x-2,q.z-3)+q.r<=c[0].r));
});

test('Actual rotunda decks, gatehouse vaults, crown ring and all three flying ribs bear their lamp shoes',async()=>{
  const { Scene }=await import('@babylonjs/core/scene.js'),{NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');
  const {buildObservatory}=await import('../src/world/buildObservatory.js');
  const e=new NullEngine(),s=new Scene(e),b=buckets(),c=[],lamps=[];
  try{
    const vars=buildObservatory(s,b,{},c,[],lamps),store=new Map();
    assert.equal(vars.brazierSpots.length,10);assert.equal(lamps.length,17);
    for(const l of lamps){
      const material=l.group==='viaduct'?'dressed':l.x<17?'dressed':l.x<33?'obsStone':l.jointY>9?'brass':'obsDarkWood';
      if(!store.has(material))store.set(material,triangles(b[material]));
      const seat=l.jointY+.117*l.scale;
      const gap=hit(store.get(material),[l.x,seat-.35,l.z],up,.50)-.35;
      assert.ok(gap>=-.083 && gap<=.021*l.scale,`shoe at ${l.x},${seat},${l.z} standoff ${gap} from ${material}`);
    }
    for(const f of vars.brazierSpots)assert.ok(c.some(q=>q.type==='circle'&&q.x===f.x&&q.z===f.z),'dish without physics');
  }finally{s.dispose();e.dispose();}
});

test('Both altar tombs, both gallery benches, their urns and free floor lights have production collision footprints',async()=>{
  const {Scene}=await import('@babylonjs/core/scene.js'),{NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');
  const {buildNecropolisDetails}=await import('../src/world/buildNecropolisDetails.js');const e=new NullEngine(),s=new Scene(e),c=[],l=[];
  try{
    buildNecropolisDetails(s,{},c,l);
    for(const [tag,count] of [['necro-altar-tomb',2],['necro-stone-bench',2],['necro-urn',4],['necro-urn-pedestal',2],['iron-candelabrum',7],['necro-urn-shelves',1],['necro-urn-plinth',1]])assert.equal(c.filter(q=>q.tag===tag).length,count,tag);
    assert.ok(l.every(q=>q.z< -30),'no second generator may put a fixture back on the descent');
    assert.equal(l.filter(q=>q.group==='necro-arcade').length,10);
  }finally{s.dispose();e.dispose();}
});
