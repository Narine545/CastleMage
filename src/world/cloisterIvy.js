import { CLOISTER as C } from './cloisterState.js';

/** Project a subdivided ivy cutout onto the actual nearest facing stone.
 * UVs remain tied to the projector footprint; deep holes are discarded
 * instead of stretching one triangle into empty space across an arch. */
export function projectIvy(out, sources, { x,z,top,w,h,n,flip=false,gap=.014 }) {
  const tx=n[2], tz=-n[0], bottom=top-h, faces=[];
  for(const {positions,indices} of sources) {
    for(let i=0;i<indices.length;i+=3) {
      const p=[0,1,2].map(k=>{
        const j=indices[i+k]*3, a=positions[j]-x, b=positions[j+2]-z;
        return [a*tx+b*tz,positions[j+1],a*n[0]+b*n[2]];
      });
      const [a,b,c]=p;
      const minX=Math.min(a[0],b[0],c[0]), maxX=Math.max(a[0],b[0],c[0]);
      const minY=Math.min(a[1],b[1],c[1]), maxY=Math.max(a[1],b[1],c[1]);
      if(maxX< -w/2||minX>w/2||maxY<bottom||minY>top) continue;
      if(p.every(v=>v[2]<-.32)||p.every(v=>v[2]>.18)) continue;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(Math.abs(area)<1e-7) continue;
      faces.push({a,b,c,area,minX,maxX,minY,maxY});
    }
  }
  const cache=new Map();
  function point(u,v) {
    const key=u.toFixed(6)+':'+v.toFixed(6);
    if(cache.has(key))return cache.get(key);
    const s=(u-.5)*w,y=bottom+v*h;
    let depth=-Infinity;
    for(const {a,b,c,area,minX,maxX,minY,maxY} of faces) {
      if(s<minX-1e-7||s>maxX+1e-7||y<minY-1e-7||y>maxY+1e-7)continue;
      const d=((s-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/area;
      const e=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(s-a[0]))/area;
      if(d< -1e-6||e< -1e-6||d+e>1+1e-6)continue;
      const q=a[2]+d*(b[2]-a[2])+e*(c[2]-a[2]);
      if(q>=-.32&&q<=.18)depth=Math.max(depth,q);
    }
    const sample=Number.isFinite(depth)?{depth,p:[x+s*tx+n[0]*(depth+gap),y,z+s*tz+n[2]*(depth+gap)],uv:[flip?1-u:u,v]}:null;
    cache.set(key,sample);return sample;
  }
  function cell(u,v,d,e,refine) {
    const a=point(u,v), b=point(d,v), c=point(d,e), g=point(u,e), mid=point((u+d)/2,(v+e)/2);
    const ps=[a,b,c,g];
    if(!mid&&!ps.some(Boolean))return;
    const depths=ps.filter(Boolean).map(p=>p.depth);
    const usable=mid&&depths.length===4
      &&Math.max(...depths)-Math.min(...depths)<.065
      &&Math.abs(mid.depth-(a.depth+c.depth)*.5)<.018;
    if(usable) {
      out.addTri(a.p,b.p,c.p,n,[a.uv,b.uv,c.uv]);
      out.addTri(a.p,c.p,g.p,n,[a.uv,c.uv,g.uv]);
    } else if(refine) {
      const m=(u+d)/2,l=(v+e)/2;
      cell(u,v,m,l,false);cell(m,v,d,l,false);cell(u,l,m,e,false);cell(m,l,d,e,false);
    }
  }
  const cols=Math.ceil(w/.052),rows=Math.ceil(h/.084);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)cell(i/cols,j/rows,(i+1)/cols,(j+1)/rows,true);
}

export function addCloisterIvy(b) {
  const sources=[b.cloisterStone,b.cloisterCarved];
  const patch=(out,x,z,top,w,h,n,flip,gap)=>projectIvy(out,sources,{x,z,top,w,h,n,flip,gap});
  const ivy=b.cloisterIvy, runner=b.cloisterIvyRunner;
  patch(ivy,C.GX_E-.25,C.GZ_S+.04,2.93,.84,2.39,[-1,0,0]);
  patch(runner,C.GX_E-.25,C.GZ_S+.11,2.4,.56,1.59,[-1,0,0],true,.032);
  // A second facing projector continues the growth around the stone corner.
  patch(runner,C.GX_E-.16,C.GZ_S+.25,2.72,.54,1.92,[0,0,1],true,.019);
  patch(ivy,C.GX_W+.25,C.GZ_N-.04,2.69,.80,2.17,[1,0,0],true);
  patch(runner,C.GX_W+.16,C.GZ_N-.25,2.34,.54,1.72,[0,0,-1],false,.021);
  patch(ivy,C.CX+2.15,C.Z_S+.15,3.34,.86,2.43,[0,0,1],true);
  patch(runner,C.CX+2.26,C.Z_S+.15,2.88,.67,1.68,[0,0,1],false,.034);
  patch(ivy,C.CX-2.15,C.Z_N-.15,3.10,.70,2.01,[0,0,-1]);
  patch(runner,C.CX-2.24,C.Z_N-.15,2.82,.51,1.60,[0,0,-1],true,.033);
  patch(ivy,C.X_W+.15,C.CZ-1.82,3.12,.62,2.02,[1,0,0],true);
}
