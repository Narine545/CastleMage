import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { arcadeBay, masonryBays } from '../src/world/castle/loggiaMasonry.js';
import { LOGGIA_EDGE } from '../src/world/castle/loggiaPlan.js';
import { buildCiborium } from '../src/world/castle/chancel.js';

const buffers=()=>new Proxy({},{get:(o,k)=>o[k]??=new GeoBuilder(k,null)});
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function facets(...builders){return builders.flatMap(g=>{
  const p=i=>g.positions.slice(i*3,i*3+3),fs=[];
  for(let i=0;i<g.indices.length;i+=3){const [a,b,c]=g.indices.slice(i,i+3).map(p),u=sub(b,a),v=sub(c,a);
    fs.push({a,u,v,n:cross(v,u),mid:a.map((x,j)=>(x+b[j]+c[j])/3)});}
  return fs;
});}
// A ray starting in air must FIRST enter stone on a front face. Looking
// only for any later front face incorrectly certifies a hollow moulding.
function first(faces,eye,at){const ray=sub(at,eye);let front=Infinity,back=Infinity;
  for(const {a,u,v,n} of faces){const det=dot(n,ray);if(Math.abs(det)<1e-12)continue;
    const w=sub(eye,a),t=-dot(w,n)/det;if(t<0 || t>Math.min(front,back)+1e-7)continue;
    const p=w.map((x,j)=>x+t*ray[j]);
    const f=dot(n,cross(v,p)),g=dot(n,cross(p,u)),area=dot(n,n);
    if(f< -1e-9 || g< -1e-9 || f+g>area+1e-9)continue;
    if(det<0)front=t;else back=t;
  }return {front,back};}
function closedFrom(faces,eye){
  for(let i=0;i<faces.length;i+=5){const {front,back}=first(faces,eye,faces[i].mid);
    assert.ok(front<=1.000001 && front<=back+1e-6,`exposed reverse at ${faces[i].mid} from ${eye}: ${front} / ${back}`);}
}
test('Arcade profiles: both moulded faces and their bottom beds enter solid stone, including at the two reported springers',()=>{
  const frames=masonryBays(LOGGIA_EDGE.slice(2,-2),true);
  for(const [i,frame] of frames.entries()){
    const b=buffers(),{out,p}=frame;
    arcadeBay(b,frame,{spring:2.87,front:i===2,rear:i===5,roofAt:x=>6.13-.58*Math.abs(x-22.4),boss:[22.4,5.70,-6.9]});
    const skin=facets(b.chapelLime);
    for(const eye of [[21.04,2.98,-6.55],p(.37,3.03,2),p(-.42,3.21,-2),p(0,1.73)])closedFrom(skin,eye);
    const opening=p(0,2.97,0);assert.equal(first(skin,opening,opening.map((v,j)=>v+out[j])).front,Infinity);
  }
});
test('Ciborium: folded tester, gable backs, springer returns and undersides close without filling the open tympana',()=>{
  const b=buffers();b.dressed.addLathe=()=>{}; // just the gables, not the separate pier stones
  buildCiborium(b,[]);const shell=facets(b.vault,b.dressed);
  for(const eye of [[-3.71,5.85,8.22],[0,4.75,9.1],[2.9,6.4,11.6],[0,8.52,9.65],[0,4,7.2]])closedFrom(shell,eye);
  assert.equal(first(shell,[0,4.9,8.1],[0,4.9,8.8]).front,Infinity,'open below the gable');
});
