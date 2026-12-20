import { CW } from './counterweightState.js';

export const GROTTO=Object.freeze({wall:23.20,z:-47.72,half:1.16,
  originX:CW.X+23.2,originZ:CW.Z_SHIFT-47.72,
  entryY:CW.Y_SHIFT-CW.DROP-CW.LIFT_TRAVEL,
  rampStart:8,rampEnd:15,landing:20,shaftEnd:24,drop:12,rideTime:8.5,
  center:44,outerX:20,outerZ:14,waterX:13,waterZ:8.4});
export const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const upperHeight=x=>-3.25*Math.max(0,Math.min(1,(x-GROTTO.rampStart)/(GROTTO.rampEnd-GROTTO.rampStart)));
export const LANDING_Y=GROTTO.entryY+upperHeight(GROTTO.landing);
export const LAKE_FLOOR=LANDING_Y-GROTTO.drop;
const oval=(x,z,a,b)=>((x-GROTTO.center)/a)**2+(z/b)**2;
export const grottoWater=(x,z)=>oval(x,z,GROTTO.waterX,GROTTO.waterZ)<1;
export function shoreWalkable(x,z) {
  if(x<25.6 && x>=24 && Math.abs(z)<1.32) return true;
  if(oval(x,z,GROTTO.outerX-.48,GROTTO.outerZ-.62)>1) return false;
  return !grottoWater(x,z) || (x<=44&&x>=30&&Math.abs(z)<1.07) || Math.hypot(x-44,z)<3.38;
}
export function moveWithRadius(x,z,oldX,oldZ,inside,r=.28) {
  const allowed=(a,b)=>inside(a,b)&&Array.from({length:12},(_,i)=>i*Math.PI/6)
    .every(t=>inside(a+r*Math.cos(t),b+r*Math.sin(t)));
  if(allowed(x,z)) return [x,z];
  if(allowed(oldX,z)) return [oldX,z];
  if(allowed(x,oldZ)) return [x,oldZ];
  return [oldX,oldZ];
}
