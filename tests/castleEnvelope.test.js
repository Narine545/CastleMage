import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { buildLoggia } from '../src/world/castle/loggia.js';
import { LOGGIA as L, LOGGIA_EDGE as edges, LOGGIA_ROOF } from '../src/world/castle/loggiaPlan.js';
import { buildBuriedShell } from '../src/world/castle/buriedShell.js';
import { SERVICE_ROOMS } from '../src/world/counterweightService.js';
import { verifyBuriedCover } from '../tools/scenery-clearance.mjs';
import { LOCATIONS } from '../src/world/locationRegistry.js';
import { CW } from '../src/world/counterweightState.js';
import { GROTTO as G, LANDING_Y, LAKE_FLOOR, upperEnvelopeHeight } from '../src/world/grottoState.js';
import { castleAirZone } from '../src/rendering/castleAir.js';
import { MOON_SKY_DIR } from '../src/config.js';
import { MOON_SHEET, bakeCastleMoon, moonTexel } from '../src/rendering/castleMoon.js';

const plus=(a,b,s=1)=>a.map((v,i)=>v+s*b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const normal=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);return [dz/d,0,-dx/d];};
function triangles(mesh){
  const vert=i=>mesh.positions.slice(3*i,3*i+3),tris=[];
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(vert),u=plus(b,a,-1),v=plus(c,a,-1);
    tris.push({a,u,v,n:cross(v,u)}); // Babylon's front face
  }
  return tris;
}
// Signed ray/triangle hit. Reject the back face: a lining seen in a wireframe
// or with culling disabled is not evidence of an intact external wall.
function hit(tris,eye,dir,max) {
  let nearest=Infinity;
  for(const {a,u,v,n} of tris){
    const det=dot(n,dir);if(det>=-1e-10)continue;
    const offset=plus(eye,a,-1),t=-dot(n,offset)/det;
    if(t<0||t>max||t>=nearest)continue;
    const p=plus(offset,dir,t),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),r=dot(p,u),s=dot(p,v),d=uu*vv-uv*uv;
    if(d<1e-15)continue;
    const f=(r*vv-s*uv)/d,g=(s*uu-r*uv)/d;
    if(f>=-1e-7 && g>=-1e-7 && f+g<1.0000001)nearest=t;
  }
  return nearest;
}
const b=new Proxy({},{get:(o,k)=>o[k]??=new GeoBuilder(k,null)});buildLoggia(b);
for(const upper of [false,true])test(`${upper?'Upper spandrels':'Pierced rail'}: both skins meet at every turn; intentional apertures remain open`,()=>{
  const ring=upper?edges.slice(2,-2):edges, n=ring.length, tris=triangles(upper?b.obsStone:b.watchPanel);
  const base=z=>L.rise*Math.min(L.count,Math.max(0,(z-L.join)/L.tread));
  for(let i=upper?0:1;i<(upper?n:n-1);i++){
    const A=ring[(i+n-1)%n],P=ring[i],B=ring[(i+1)%n],left=normal(A,P),right=normal(P,B);
    const bisector=plus(left,right).map(q=>q/(1+dot(left,right)));
    for(const side of [-1,1])for(const [away,out] of [[A,left],[B,right]]){
      const dx=away[0]-P[0],dz=away[1]-P[1],k=.012/Math.hypot(dx,dz);
      // Probe 12 mm along each adjoining skin from its physical miter.
      const q=plus([P[0]+dx*k,0,P[1]+dz*k],bisector,(upper?.115:.10)*side);
      const heights=upper?[3.68,LOGGIA_ROOF-.58*Math.abs(q[0]-L.cx)-.12]:[base(P[1]+dz*k)+.50];
      for(const y of heights){
        q[1]=y;const near=hit(tris,plus(q,out,.04*side),out.map(v=>-side*v),.05);
        assert.ok(Math.abs(near-.04)<1e-5,`joint ${i}, skin ${side}, y ${y}, hit ${near}`);
      }
    }
  }
  const mid=upper?[L.cx,5.63,-5.28]:[L.cx,base(-5.28)+.52,-5.28];
  assert.equal(hit(tris,plus(mid,[0,0,.25]),[0,0,-1],.50),Infinity,'blocked north quatrefoil');
});

const cover=new GeoBuilder('back',null);buildBuriedShell(cover);const skin=triangles(cover);
const topAt=(x,z)=>10-hit(skin,[x,10,z],[0,-1,0],50);
test('One rock shoulder covers all seven rooms AND the light well between them, not seven exposed lids',()=>{
  for(const [a,b,c,d] of [...SERVICE_ROOMS,[4,9,-55,-53]])for(const f of [.17,.51,.83]){
    const x=CW.X+a+f*(b-a),z=CW.Z_SHIFT+c+(1-f)*(d-c);
    assert.ok(topAt(x,z)>G.entryY+3.3,'weather face above the lining');
    assert.ok(hit(skin,[x,-40,z],[0,1,0],6)<6,'outward bottom');
  }
  assert.equal(hit(skin,[CW.X,G.entryY+1.5,CW.END+CW.Z_SHIFT],[0,0,-1],3),Infinity,'bulkhead across the service door');
  verifyBuriedCover(cover,LOCATIONS);
});

test('Cover clears all 19 treads, the lift crown and the open gate into the lake',()=>{
  for(let i=0;i<=G.stairCount;i++){
    const x=G.rampStart+(G.rampEnd-G.rampStart)*i/G.stairCount;
    assert.ok(topAt(G.originX+x,G.originZ)>G.entryY+upperEnvelopeHeight(x)+3.32);
  }
  assert.ok(topAt(G.originX+22,G.originZ)>LANDING_Y+4.5);
  assert.equal(hit(skin,[G.originX+25,LAKE_FLOOR+1.6,G.originZ],[-1,0,0],3),Infinity);
  assert.throws(()=>verifyBuriedCover(cover,[{id:'on-the-crown',floor:[-8,-8],top:-1,outline:[[[-42,-64],[-40,-64],[-40,-62],[-42,-62]]]}]),/on-the-crown/);
});

test('Moon depth records the frontmost masonry along the lunar ray and preserves real holes',()=>{
  const g=new GeoBuilder('wall',null);
  const strip=(x,u,z)=>g.addQuad([x,0,z],[u,0,z],[u,5,z],[x,5,z],[0,0,1]);
  strip(19,20.5,-5);strip(21.8,23,-5);strip(20,22,-12);
  const bytes=bakeCastleMoon([g]),{w,far,span}=MOON_SHEET;
  const sample=p=>{const [x,y]=moonTexel(...p).map(Math.floor),i=(x+y*w)*4;return far+(bytes[i]*256+bytes[i+1])*span/65535;};
  for(const [p,z] of [[[20.2,2,-5],-5],[[21.2,2,-5],-12],[[24,2,-5],far]]){
    assert.ok(Math.abs(sample(p)-z)<.002);
    assert.equal(sample(plus(p,MOON_SKY_DIR,-4)),sample(p),'shadow must not slide with the eye');
  }
});

test('Local scattering is eligible inside the nave and east wing, not over the abyss or in the machine room',()=>{
  for(const [x,y,z,expected] of [[0,1.63,-4.95,'nave'],[22.64,2.13,-8.66,'east'],[37.31,1.65,-15.52,'east'],
    [10.88,18.78,-44.73,null],[-8.73,15.07,-40.10,null],[-40.75,-9.42,-71.27,null],[-65.75,6.71,-76.20,null],[-260,1.6,-250,null]]) {
    assert.equal(castleAirZone({x,y,z}),expected);
  }
});
