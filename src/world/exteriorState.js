// Survey of the exterior only. These masses are on the other side of the chasm,
// not walkable rooms. x, y, z in the coordinate system of the playable castle.
export const WARDS = [
  { id:'high-ward', name:'Верхний замок', x:5, y:3.6, z:57, yaw:.35, scale:1, radius:44, bottom:-33, top:44 },
  { id:'bell-ward', name:'Западная звонница', x:-47, y:1, z:-85, yaw:2.66, scale:.9, radius:33, bottom:-32, top:29 },
  { id:'east-watch', name:'Восточная застава', x:81, y:-2, z:8, yaw:1.13, scale:.74, radius:26, bottom:-32, top:28 },
];
export const MOUNTAINS = [
  {r:177, width:46, base:9, crown:52, seed:91},
  {r:129, width:33, base:1, crown:23, seed:741},
];

// Direction from the crag towards the last direct sunlight.
const key=[.90,.43,-.20];
export const LAST_LIGHT=key.map(x=>x/Math.hypot(...key));
