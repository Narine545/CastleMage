// Small receiver volumes for indoor fill and fire. A 16 m sphere centred on
// a hearth isn't a shadow test: it previously lit the OUTSIDE of its own
// chimney. Include the recessed, splayed firebacks and the open thresholds;
// no cut depends on the camera, material, mirror or direction of a normal.
// A cell is an intersection of half spaces (ax+by+cz <= d in world metres).
const box=(x,X,y,Y,z,Z)=>[[1,0,0,X],[-1,0,0,-x],[0,1,0,Y],[0,-1,0,-y],[0,0,1,Z],[0,0,-1,-z]];
const hallZ=-12.20, pitch=6.2/9;
const firebox=side=>{
  const wall=hallZ+side*9,back=wall+side*1.87, k=(1.92-1.38)/1.85;
  return [...box(-41.88,-37.96,.10,3.24,Math.min(wall,back)-.03,Math.max(wall,back)+.03),
    [1,0,k*side,-39.92+1.96+k*side*wall],[-1,0,k*side,39.92+1.96+k*side*wall]];
};
const rooms=[
  [box(-5.10,5.10,-.08,11.26,-8.16,11.82),box(-1.55,1.55,-.05,4.91,-10.24,-8.09)],
  [[...box(-55.59,-24.24,-.08,16.85,-21.23,-3.17),[0,1,pitch,16.85+pitch*hallZ],[0,1,-pitch,16.85-pitch*hallZ]],firebox(-1),firebox(1),box(-24.4,-23.35,2.08,8.05,-14.12,-10.28)],
  [box(-14.86,14.86,-.05,7.05,-14.22,-10.18),box(-1.56,1.56,-.05,4.96,-15.48,-8.04),
    ...[-4.3,4.3].map(x=>box(x-1.18,x+1.18,1.41,4.68,-15.46,-14.14))],
  [box(-7.43,7.43,-.05,9.12,-29.04,-15.39),box(-1.56,1.56,-.05,4.96,-15.48,-14.14)],
];
export function interiorLightRoom({x,y,z}) {
  return 1+rooms.findIndex(room=>room.some(cell=>cell.every(([a,b,c,d])=>a*x+b*y+c*z<=d)));
}
const f=n=>Number(n.toFixed(5)).toString().replace(/^(-?\d+)$/,'$1.');
function plane([a,b,c,d]) {
  const rhs=f(d);
  if(!a&&!b)return `${c<0?'-':''}p.z<=${rhs}`;
  if(!a&&!c)return `${b<0?'-':''}p.y<=${rhs}`;
  if(!b&&!c)return `${a<0?'-':''}p.x<=${rhs}`;
  return `dot(p,vec3(${[a,b,c].map(f).join(',')}))<=${rhs}`;
}
const tests=rooms.map(room=>room.map(cell=>'('+cell.map(plane).join(' && ')+')').join(' || '));
export const LIGHT_ROOMS_GLSL=`vec4 interiorReceivers(vec3 p){return vec4(${tests.map(q=>`float(${q})`).join(',')});}`;
