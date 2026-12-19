export const CW = Object.freeze({
  X: -46.16, DOOR_Z: -21.2, THROAT_Z: -22.1, DOOR_HW: 1.65,
  HW: 6.9, INNER: 3.9, TOP: -26.6, LANDING: -40.6, END: -44,
  DROP: 4.2, STEPS: 24, LIFT_TRAVEL: 4.7, SECONDS: 7.4,
});

export function counterweightContour() {
  const { X, DOOR_HW: d, HW: w, DOOR_Z, THROAT_Z, END }=CW;
  return [[X-d,DOOR_Z],[X-d,THROAT_Z],[X-w,THROAT_Z],[X-w,END],
    [X+w,END],[X+w,THROAT_Z],[X+d,THROAT_Z],[X+d,DOOR_Z]];
}

export function counterweightFloor(x,z) {
  if(z>=CW.DOOR_Z || z<CW.END || Math.abs(x-CW.X)>CW.HW) return null;
  if(z>CW.THROAT_Z && Math.abs(x-CW.X)>CW.DOOR_HW) return null;
  const steps=Math.floor(Math.min(1,Math.max(0,(CW.TOP-z)/(CW.TOP-CW.LANDING)))*CW.STEPS+1e-8);
  return steps===0 ? 0 : -CW.DROP*steps/CW.STEPS;
}

export function counterweightPose(t) {
  const p=Math.min(1,Math.max(0,t/CW.SECONDS));
  const lift=CW.LIFT_TRAVEL*p*p*(3-2*p);
  return { bridgeY:-CW.DROP-CW.LIFT_TRAVEL+lift, weightY:4.5-lift, latched:p===1 };
}
