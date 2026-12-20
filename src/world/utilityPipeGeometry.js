// Round changes of direction, and keep the rings immediately next to a
// long straight run aligned with that run (not with a distant corner).
export function roundedPipePath(path,trim=.30) {
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const len=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const out=[path[0]];
  const push=p=>{if(len(out.at(-1),p)>1e-6) out.push(p);};
  const straight=p=>{
    const start=out.at(-1),d=len(start,p);
    if(d>.34) {push(lerp(start,p,.10/d));push(lerp(start,p,1-.10/d));}
    push(p);
  };
  for(let i=1;i<path.length-1;i++) {
    const [a,b,c]=path.slice(i-1,i+2),l=len(a,b),r=len(b,c);
    if(l<1e-6||r<1e-6) continue;
    const d=Math.min(trim,l*.48,r*.48);
    const p=lerp(b,a,d/l), q=lerp(b,c,d/r);
    straight(p);
    for(let j=1;j<=7;j++) {
      const t=j/7;
      push(lerp(lerp(p,b,t),lerp(b,q,t),t));
    }
  }
  straight(path.at(-1));
  return out;
}

export function pipeSeatAtX(path,x,width) {
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],dx=b[0]-a[0];
    if(Math.abs(dx)<1e-6) continue;
    const t=(x-a[0])/dx;
    if(t<0||t>1) continue;
    const v=b.map((n,j)=>n-a[j]),l=Math.hypot(...v);
    const center=a.map((n,j)=>n+t*v[j]);
    return [-1,1].map(s=>center.map((n,j)=>n+s*width*.5*v[j]/l));
  }
}
