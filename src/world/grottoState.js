import { CW } from './counterweightState.js';

export const GROTTO=Object.freeze({wall:23.20,z:-47.72,half:1.16,
  originX:CW.X+23.2,originZ:CW.Z_SHIFT-47.72,
  entryY:CW.Y_SHIFT-CW.DROP-CW.LIFT_TRAVEL,
  rampStart:8,rampEnd:15,rampDrop:3.25,stairCount:19,landingHalf:2.45,landing:20,shaftEnd:24,drop:12,rideTime:8.5,
  center:44,outerX:20,outerZ:14,waterX:13,waterZ:8.4});
export const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const {rampStart,rampEnd,rampDrop,stairCount}=GROTTO;
export const STAIR_RUN=(rampEnd-rampStart)/stairCount;
export const STAIR_RISE=rampDrop/stairCount;
export const upperEnvelopeHeight=x=>-rampDrop*Math.max(0,Math.min(1,(x-rampStart)/(rampEnd-rampStart)));
export const upperHeight=x=>x<rampStart?0:x>=rampEnd?-rampDrop:-STAIR_RISE*Math.min(stairCount,1+Math.floor((x-rampStart)/STAIR_RUN+1e-9));
export const LANDING_Y=GROTTO.entryY+upperHeight(GROTTO.landing);
export const LAKE_FLOOR=LANDING_Y-GROTTO.drop;
export const grottoWater=(x,z)=>contains(shoreRings[0],x,z);
export function shoreWalkable(x,z) {
  if(x<25.6 && x>=24 && Math.abs(z)<1.32) return true;
  if(!contains(shoreRings.at(-1),x,z)) return false;
  return !grottoWater(x,z) || (x<=44&&x>=29.58&&Math.abs(z)<1.07) || Math.hypot(x-44,z)<3.38;
}
export function moveWithRadius(x,z,oldX,oldZ,inside,r=.28) {
  const allowed=(a,b)=>inside(a,b)&&Array.from({length:12},(_,i)=>i*Math.PI/6)
    .every(t=>inside(a+r*Math.cos(t),b+r*Math.sin(t)));
  if(allowed(x,z)) return [x,z];
  if(allowed(oldX,z)) return [oldX,z];
  if(allowed(x,oldZ)) return [x,oldZ];
  return [oldX,oldZ];
}

export const shoreSegments=132;
export const portalIndex=65;
// Both the rendered banks and the walkable boundary use these shore profiles.
export const shoreRings=Array.from({length:8},(_,k)=>Array.from({length:shoreSegments},(_,i)=>{
  const t=(i+.5)*Math.PI*2/shoreSegments;
  const wave=.080*Math.cos(3*t+.33)+.057*Math.sin(5*t-.55)+.038*Math.cos(9*t+.8)+.033*Math.sin(17*t);
  const bay=Math.sin(t)**2*(.11*Math.sin(4*t+.8)+.039*Math.cos(27*t));
  const u=k/7;
  const r=(1-u)*(1+wave)+u*(1+wave*.57+bay);
  let x=44+(13+7*u)*r*Math.cos(t),z=(8.4+5.6*u)*r*Math.sin(t);
  if(k===7&&(i===portalIndex||i===portalIndex+1)) return [24,0,i===portalIndex?1.55:-1.55];
  // Fan out immediately beyond the flat lift threshold; preserve the 3.1 m mouth.
  if(k===7&&Math.abs(i-65.5)<9) {
    x=Math.max(x,24+.037*(Math.abs(i-65.5)-.5)**2);
    if(Math.abs(z)<1.60)z=i<=65?1.60:-1.60;
  }
  const relief=(.19*Math.sin(x*1.12+z*.9)+.13*Math.cos(z*1.67-x*.55)+.14*Math.sin(i*2.31+k*1.77));
  const flatEntry=smooth((x-25.2)/2.1);
  let y=(k===0?-.21:relief)*flatEntry;
  if(x>27.35&&x<34.8&&Math.abs(z)<2.6) y=Math.min(y,-.15*smooth((x-27.35)/1.36));
  return [x,y,z];
}));
function contains(ring,x,z) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,,b]=ring[i],[c,,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
export function shoreHeight(x,z) {
  if(x<24) return 0;
  if(Math.hypot(x-44,z)<=3.63) return .028;
  if(x>=28.50&&x<=41.17&&Math.abs(z)<=1.10) {
    return -.02+.065*Math.min(1,(x-28.50)/1.1505);
  }
  const height=(a,b,c)=>{
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
    const det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-8)return;
    const s=((x-a[0])*vz-(z-a[2])*vx)/det,t=(ux*(z-a[2])-uz*(x-a[0]))/det;
    if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001) return a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]);
  };
  for(let k=0;k<7;k++) for(let i=0;i<shoreSegments;i++) {
    const j=(i+1)%shoreSegments,a=shoreRings[k][i],b=shoreRings[k][j],c=shoreRings[k+1][j],d=shoreRings[k+1][i];
    const y=height(a,b,c)??height(a,c,d);
    if(y!==undefined)return y;
  }
  return 0;
}
