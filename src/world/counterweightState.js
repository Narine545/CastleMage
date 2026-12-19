export const CW = Object.freeze({
  X: -46.16, DOOR_Z: -21.2, THROAT_Z: -22.1, DOOR_HW: 1.65,
  HW: 6.9, INNER: 3.9, TOP: -26.6, LANDING: -40.6, END: -44,
  DROP: 4.2, STEPS: 24, LIFT_TRAVEL: 4.7, SECONDS: 7.4,
  Z_SHIFT: -12.2, Y_SHIFT: -2.16, TUNNEL_TOP: -24, TUNNEL_BOTTOM: -33.25,
  TUNNEL_STEPS: 12,
});

export function counterweightContour() {
  const {X, DOOR_HW:d, HW:w, DOOR_Z}=CW;
  const front=CW.THROAT_Z+CW.Z_SHIFT, back=CW.END+CW.Z_SHIFT;
  return [[X-d,DOOR_Z],[X-d,front],[X-w,front],[X-w,back],
    [X+w,back],[X+w,front],[X+d,front],[X+d,DOOR_Z]];
}

function stairIndex(z,top,bottom,count) {
  return Math.floor(Math.min(1,Math.max(0,(top-z)/(top-bottom)))*count+1e-8);
}

export function counterweightFloor(x,z) {
  if(z>=CW.DOOR_Z || z<CW.END+CW.Z_SHIFT || Math.abs(x-CW.X)>CW.HW) return null;
  const localZ=z-CW.Z_SHIFT;
  if(localZ>CW.THROAT_Z+1e-8) {
    if(Math.abs(x-CW.X)>CW.DOOR_HW) return null;
    const step=stairIndex(z,CW.TUNNEL_TOP,CW.TUNNEL_BOTTOM,CW.TUNNEL_STEPS);
    return step===0?0:CW.Y_SHIFT*step/CW.TUNNEL_STEPS;
  }
  return CW.Y_SHIFT-CW.DROP*stairIndex(localZ,CW.TOP,CW.LANDING,CW.STEPS)/CW.STEPS;
}

export function counterweightPose(t) {
  const p=Math.min(1,Math.max(0,t/CW.SECONDS));
  const lift=CW.LIFT_TRAVEL*p*p*(3-2*p);
  return { bridgeY:-CW.DROP-CW.LIFT_TRAVEL+lift, weightY:4.5-lift, latched:p===1 };
}
