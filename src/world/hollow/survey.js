// The renders, soundings, hull heading and walking surfaces use the same XZ
// station lines. Distances along a bend are metres, not spline parameters.
export const PI=Math.PI,TAU=2*PI,clamp01=t=>Math.max(0,Math.min(1,t));
export function survey(points,soft=.39){
  const nodes=[],stops=[0];let length=0;
  function put(x,z){const p=nodes.at(-1);if(p)length+=Math.hypot(x-p.x,z-p.z);nodes.push({x,z,s:length});}
  put(...points[0]);
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],pre=points[Math.max(0,i-1)],post=points[Math.min(points.length-1,i+2)],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(6,Math.ceil(len/.68));
    const da=Math.min(len,Math.hypot(a[0]-pre[0],a[1]-pre[1])||len)*2*soft/(Math.hypot(b[0]-pre[0],b[1]-pre[1])||1);
    const db=Math.min(len,Math.hypot(b[0]-post[0],b[1]-post[1])||len)*2*soft/(Math.hypot(post[0]-a[0],post[1]-a[1])||1);
    for(let j=1;j<=n;j++){const t=j/n,h=t*t*(3-2*t),coord=k=>(1-h)*a[k]+h*b[k]+t*(1-t)*((1-t)*(b[k]-pre[k])*da-t*(post[k]-a[k])*db);put(coord(0),coord(1));}
    stops.push(length);
  }
  for(let i=0;i<nodes.length;i++){const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(i+1,nodes.length-1)],l=Math.hypot(b.x-a.x,b.z-a.z);Object.assign(nodes[i],{dx:(b.x-a.x)/l,dz:(b.z-a.z)/l});}
  function at(s){s=Math.max(0,Math.min(length,s));let a=0,b=nodes.length-1;while(b-a>1){const m=(a+b)>>1;if(nodes[m].s<s)a=m;else b=m;}
    const p=nodes[a],q=nodes[b],t=(s-p.s)/(q.s-p.s),dx=p.dx+t*(q.dx-p.dx),dz=p.dz+t*(q.dz-p.dz),l=Math.hypot(dx,dz);
    return {x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,dx:dx/l,dz:dz/l,s};}
  // Spatial buckets: the 1 m bathymetric survey doesn't scan hundreds of
  // samples per grid vertex. A distance larger than reach may be Infinity.
  const bins=new Map(),key=(x,z)=>4096*Math.floor(x/12)+Math.floor(z/12),reach=10;
  for(let i=1;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i],dx=b.x-a.x,dz=b.z-a.z,seg={a,dx,dz,inv:1/(dx*dx+dz*dz),len:b.s-a.s};
    for(let u=Math.floor((Math.min(a.x,b.x)-reach)/12);u<=Math.floor((Math.max(a.x,b.x)+reach)/12);u++)for(let v=Math.floor((Math.min(a.z,b.z)-reach)/12);v<=Math.floor((Math.max(a.z,b.z)+reach)/12);v++){const k=u*4096+v;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(seg);}}
  function nearest(x,z){let best=Infinity,s=0;const group=bins.get(key(x,z));if(group)for(const {a,dx,dz,inv,len} of group){const t=clamp01(((x-a.x)*dx+(z-a.z)*dz)*inv),d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;if(d<best){best=d;s=a.s+t*len;}}
    return {dist:Math.sqrt(best),s};}
  return {at,nearest,stops,length};
}
export const offset=(f,w,along=0)=>[f.x-f.dz*w+f.dx*along,f.z+f.dx*w+f.dz*along];
