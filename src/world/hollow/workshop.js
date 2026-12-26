import { GeoBuilder } from '../../utils/geoBuilder.js';
import { Batch } from '../forest/forestBatch.js';
export const geom=()=>new GeoBuilder('crossing',null);
export const box=(b,x,y,z,w,h,d,bev=.025,rot=0)=>b.addBox(x,y,z,w,h,d,rot,1.4,bev);
export const member=(b,a,c,r,s=r,n=10)=>b.addStrut(a,c,r,s,n,1.4);
export const batch=g=>{const b=new Batch();b.absorb(g); // preserve stone-by-stone tints from the builder
  for(let i=0;i<b.n;i++)for(let j=0;j<3;j++)b.col[4*i+j]=Math.min(255,Math.round(127.5*g.colors[4*i+j]));return b;};
// A tapered hexahedron. Its four lower/upper corners need not be level;
// normals of sides point away from the centre, also for an arch intrados.
export function hewn(g,lo,hi){const mid=[0,1,2].map(i=>[...lo,...hi].reduce((s,p)=>s+p[i]/8,0));
  function quad(a,b,c,d){g.addQuad(a,b,c,d,mid.map((v,i)=>(a[i]+b[i]+c[i]+d[i])*.25-v));}
  quad(...lo);quad(...hi);for(let i=0;i<4;i++){const j=(i+1)%4;quad(lo[i],lo[j],hi[j],hi[i]);}}
// A weathered flag or coping stone, a narrow dressed arris separating the
// worn upper face from the rough side. Four XZ corners in perimeter order.
export function flag(g,q,y,depth,lip=.025){const c=[q.reduce((v,p)=>v+p[0],0)/4,q.reduce((v,p)=>v+p[1],0)/4];
  const ring=(h,e)=>q.map(([x,z])=>{const k=e/Math.max(.12,Math.hypot(x-c[0],z-c[1]));return [x+(c[0]-x)*k,h,z+(c[1]-z)*k];}),bot=ring(y-depth,0),shoulder=ring(y-Math.min(lip,depth*.25),0),top=ring(y,lip*1.22);
  g.addQuad(...bot,[0,-1,0]);g.addQuad(...top,[0,1,0]);for(let i=0;i<4;i++){const j=(i+1)%4,f=[(q[i][0]+q[j][0])*.5-c[0],0,(q[i][1]+q[j][1])*.5-c[1]];g.addQuad(bot[i],bot[j],shoulder[j],shoulder[i],f);g.addQuad(shoulder[i],shoulder[j],top[j],top[i],[f[0],.25,f[2]]);}}
