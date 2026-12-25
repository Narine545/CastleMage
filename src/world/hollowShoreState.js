// «Берег полых ликов». Survey in metres about the lagoon. Positive inset is
// dry shore; the same isobath shapes the visible salt fringe and stops a foot.
import { createRng } from '../utils/rng.js';
export const ORIGIN = Object.freeze({x:260,z:-260});
const {x:OX,z:OZ}=ORIGIN;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const SHORE_NAME='БЕРЕГ ПОЛЫХ ЛИКОВ';
// The returning light stands in the grove, the other openings are just scenery.
export const MOUTH=Object.freeze({x:-12,z:-53,y:18.7,yaw:.19});
export const SUN=Object.freeze({x:17,z:8,yaw:-.38});
export const EYE=Object.freeze({x:25,z:-29});
export const ROOT=Object.freeze({x:0,z:33});
export const SHORE_GRID=Object.freeze({x0:-54,z0:-82,nx:111,nz:138});
export const SHALLOWS=-1.05, PLAYER_R=.36;
const bank=[[-26,15,10],[-18,24,13],[0,29,10],[15,23,12],[22,9,12],[27,-9,10],[27,-27,10],[23,-42,8],[14,-52,9],[1,-57,7],[-14,-58,10],[-26,-45,8],[-28,-28,10],[-25,-14,9],[-30,1,12],[-26,15,10]];
const tongues=[[[10,25,7],[7,16,4],[8,12,2]], [[-25,-21,8],[-17,-28,5],[-12,-29,3]], [[25,-36,6],[18,-38,3]], [[-2,-56,6],[-4,-49,3]]];
const segments=(lines)=>lines.flatMap(line=>line.slice(1).map(([x,z,r],i)=>{const [a,b,s]=line[i],dx=x-a,dz=z-b;return {a,b,s,dx,dz,dr:r-s,inv:1/(dx*dx+dz*dz)};}));
const banks=segments([bank,...tongues]);
export function shoreInset(x,z){
  let best=-Infinity;
  for(const {a,b,s,dx,dz,dr,inv} of banks){const u=x-a,v=z-b,t=clamp((u*dx+v*dz)*inv,0,1);best=Math.max(best,s+t*dr-Math.sqrt((u-t*dx)**2+(v-t*dz)**2));}
  // A drowned creek reaches almost to the roots. The two banks go round
  // its head, and a walker sees the return light reflected from the lagoon.
  const h=clamp(z,15,29), creek=Math.hypot(x+3.6-1.15*Math.sin((h-16)*.31),z-h)-(2.65+.09*(29-h));
  best=Math.min(best,creek);
  return best+.80*Math.sin(.22*x+.13*z)+.56*Math.sin(.32*z-.14*x)+.24*Math.sin(.43*x-.47*z);
}
function surveyedHeight(x,z){
  const d=shoreInset(x,z);
  // Submerged sand shelves turn dark beyond wading depth. Reeds never grow
  // on the central water. Rolling banks stay broad enough to walk off trail.
  const swell=1.15+.72*Math.sin(.103*x+.055*z)+.53*Math.cos(.14*z-.096*x)+.20*Math.sin(.37*x-.25*z);
  return clamp(.30*d,-5,1.63)+smooth(.3,8,d)*swell+smooth(2,9,d)*2.4*Math.exp(-((x+22)**2+(z+32)**2)/115);
}
let bed;
export function shoreBed(){
  if(bed)return bed;
  const {x0,z0,nx,nz}=SHORE_GRID;bed=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)bed[i+j*nx]=surveyedHeight(x0+i,z0+j);
  return bed;
}
// The renderer uses the very same two triangles per survey square.
export function shoreHeight(x,z){
  const {x0,z0,nx,nz}=SHORE_GRID, u=x-x0,v=z-z0,i=Math.floor(u),j=Math.floor(v);
  if(i<0||j<0||i>=nx-1||j>=nz-1)return -5;
  const H=shoreBed(),k=i+nx*j,a=u-i,b=v-j;
  return a>b ? (1-a)*H[k]+(a-b)*H[k+1]+b*H[k+nx+1] : (1-b)*H[k]+(b-a)*H[k+nx]+a*H[k+nx+1];
}
export const HOLLOW=Object.freeze({
  SPAWN:{x:OX+3.8,z:OZ+26.1,yaw:Math.PI+.075},
  get RETURN_PORTAL(){return {x:OX+ROOT.x,z:OZ+ROOT.z,y:shoreHeight(ROOT.x,ROOT.z)};},
  NECRO_RETURN:{x:24,z:-49.85,yaw:0},
});
// Seeded copses, never a wall of billboards across the viewing lane. These
// same trunk radii are obstacles. Leave the centre of the root door walkable.
export const TREES=Object.freeze((()=>{
  const rng=createRng(7813),trees=[];
  function put(x,z,h){if(shoreInset(x,z)<1.6||Math.hypot(x-ROOT.x,z-ROOT.z)<4.4||Math.hypot(x-SUN.x,z-SUN.z)<6||Math.hypot(x-EYE.x,z-EYE.z)<7||trees.some(t=>Math.hypot(t.x-x,t.z-z)<3.2))return;
    trees.push({x,z,h,r:.043*h,seed:rng.int(1,1e6)});}
  for(const p of [[-6,31,9],[7,33,11.8],[-10,24,7.5],[12,28,7],[-32,-26,11.4],[-21,-39,7.8],[33,-33,10]])put(...p);
  for(const [cx,cz,rx,rz,n] of [[0,34,22,8,29],[-29,-12,9,24,34],[31,-34,8,17,15],[-12,-62,14,5,8],[24,12,5,10,8]])
    for(let i=0;i<n;i++)put(cx+rng.range(-rx,rx),cz+rng.range(-rz,rz),rng.range(4.4,10.6));
  return trees;
})());
// Ground contact ellipses. Both the giant overhead head and the middle of
// the tidal eye are passable. The sun is half buried on its side.
export const CONTACTS=Object.freeze([
  ...TREES.map(t=>[t.x,t.z,t.r,t.r,0]),[SUN.x,SUN.z,3.05,1.44,SUN.yaw],
  ...[-1,1].flatMap(k=>[[EYE.x+k*4.28,EYE.z,1.42,1.70,0],[ROOT.x+k*2.24,ROOT.z,1.08,1.13,0]]),
]);
function clearance(x,z){
  let d=shoreInset(x,z)-SHALLOWS-PLAYER_R;
  for(const [a,b,rx,rz,turn] of CONTACTS){const dx=x-a,dz=z-b;if(Math.abs(dx)>rx+rz+1||Math.abs(dz)>rx+rz+1)continue;
    const c=Math.cos(turn),s=Math.sin(turn),u=c*dx-s*dz,v=s*dx+c*dz;
    d=Math.min(d,(Math.hypot(u/(rx+PLAYER_R),v/(rz+PLAYER_R))-1)*(Math.min(rx,rz)+PLAYER_R));}
  return d;
}
export function resolveShoreLocal(x,z,px,pz){
  if(!Number.isFinite(px)||!Number.isFinite(pz)||clearance(px,pz)<-.015){px=HOLLOW.SPAWN.x-OX;pz=HOLLOW.SPAWN.z-OZ;}
  if(!Number.isFinite(x)||!Number.isFinite(z))return [px,pz];
  const dx=x-px,dz=z-pz,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.30));
  if(steps>256)return [px,pz]; // a displacement is not permission to cross a lagoon
  for(let i=0;i<steps;i++){
    let a=px+dx/steps,b=pz+dz/steps;
    for(let j=0;j<4;j++){const d=clearance(a,b);if(d>=0)break;
      const gx=clearance(a+.016,b)-clearance(a-.016,b),gz=clearance(a,b+.016)-clearance(a,b-.016),l=Math.hypot(gx,gz);
      if(l<1e-6)break;
      const push=(.002-d)*.032/(l*l);a+=gx*push;b+=gz*push;}
    if(clearance(a,b)>=-.0001){px=a;pz=b;}
  }return [px,pz];
}
export const isPointInHollowShore=(x,z)=>Math.abs(x-OX)<90 && z>OZ-104 && z<OZ+75;
export const getShoreZoneName=(x,z)=>{const u=x-OX,v=z-OZ;
  const near=(p,r)=>Math.hypot(u-p.x,v-p.z)<r;
  return `${SHORE_NAME} · ${near(SUN,14)?'УПАВШЕЕ СОЛНЦЕ':near(EYE,15)?'ЛИЛОВОЕ УШКО':near(MOUTH,19)?'ПОД КАМЕННЫМ ЛИКОМ':near(ROOT,18)?'СВЕТ В КОРНЯХ':u< -12?'САД ЧЁРНЫХ ВЕНЧИКОВ':'СОЛЯНАЯ КОСА'}`;};
export const shoreMovementLayer=Object.freeze({riding:false,
  move:(x,z,prev)=>{const [a,b]=resolveShoreLocal(x-OX,z-OZ,(prev?.posX??x)-OX,(prev?.posZ??z)-OZ);return [a+OX,b+OZ];},
  floor:(x,z)=>shoreHeight(x-OX,z-OZ),zone:getShoreZoneName,
});
export const getShoreSurface=(x,z)=>shoreHeight(x-OX,z-OZ)<.85?'damp':'litter';
