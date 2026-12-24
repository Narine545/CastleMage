// Survey of the exterior only. These masses are on the other side of the chasm,
// not walkable rooms. x, y, z in the coordinate system of the playable castle.
export const WARDS = [
  { id:'high-ward', name:'Верхний замок', x:5, y:3.6, z:72, yaw:.35, scale:1, radius:44, bottom:-33, top:44 },
  { id:'bell-ward', name:'Западная звонница', x:-61, y:1, z:-109, yaw:2.66, scale:.9, radius:33, bottom:-32, top:29 },
  { id:'east-watch', name:'Восточная застава', x:81, y:-2, z:8, yaw:1.13, scale:.74, radius:26, bottom:-32, top:28 },
];
export const MOUNTAINS = [
  {r:177, width:46, base:9, crown:52, seed:91},
  {r:129, width:33, base:1, crown:23, seed:741},
];

// Each ward sits on its own island. Both escarpments sweep BEHIND its
// entire foundation, not through the rear wall of the hall. Leave the
// skyline unchanged in bearings that don't see an island. Angles from +Z.
const toes = Math.min(...MOUNTAINS.map(m=>m.r-m.width));
const coves = WARDS.map(w=>{
  const distance=Math.hypot(w.x,w.z), rock=w.scale*w.radius+4;
  return {az:Math.atan2(w.x,w.z), half:Math.asin(rock/distance)+.04,
    reach:Math.max(0,distance+rock-toes)};
});
export const MAX_RIDGE_OFFSET=Math.max(...coves.map(c=>c.reach));
export function ridgeOffset(az) {
  let push=0;
  for(const c of coves){
    const angle=Math.abs(Math.atan2(Math.sin(az-c.az),Math.cos(az-c.az)));
    const t=Math.min(1,Math.max(0,(angle-c.half)/.40));
    push=Math.max(push,c.reach*(1-t*t*(3-2*t)));
  }
  return push;
}
