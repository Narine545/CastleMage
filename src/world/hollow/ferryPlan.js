// Local XZ metres. Shared by the cable, mooring posts, capstans and feet.
export const LANDINGS=[
  {bank:[-61.8,-34.1],berth:[-62.8,-40.75],name:'СТАРАЯ ПЕРЕПРАВА'},
  {bank:[-90.1,-102.7],berth:[-87.7,-98.9],name:'ПОДЪЁМ ЗВОНАРЯ'},
];
const [A,B]=LANDINGS.map(d=>d.berth);
export const KEEL_YAW=Math.atan2(A[1]-B[1],B[0]-A[0]);
export function inFairway(x,z,pad){const dx=B[0]-A[0],dz=B[1]-A[1];
  const t=Math.max(0,Math.min(1,((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-A[0]-t*dx,z-A[1]-t*dz)<pad;}
const c=Math.cos(KEEL_YAW),s=-Math.sin(KEEL_YAW);
export const QUAYS=LANDINGS.map(({bank:[bx,bz],berth:[kx,kz]},i)=>{
  const end=i?1:-1,stop=[kx+end*4.89*c,kz+end*4.89*s];
  return {stop,posts:[-1.5,1.5].map(k=>[stop[0]+k*1.56*s,stop[1]-k*1.56*c]),drum:[bx+.98*s,bz-.98*c]};
});
