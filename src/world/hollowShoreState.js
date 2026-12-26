// «Берег полых ликов». Survey in metres about the lagoon. Positive inset is
// dry shore; the same isobath shapes the visible salt fringe and stops a foot.
import { QUAYS,LANDINGS,FAIRWAY,quaySpace,DECK,bridgeCoords,bridgeSpace,bridgeLevel } from './hollow/ferryPlan.js';
import { ASCENT,courseAt,TOWER,STAIR_W,ARCH_STATIONS,stairAt,towerAt,wallHeight } from './hollow/pilgrimPlan.js';
import {offset} from './hollow/survey.js';
import { createRng } from '../utils/rng.js';
export const ORIGIN = Object.freeze({x:260,z:-260});
const {x:OX,z:OZ}=ORIGIN;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const SHORE_NAME='БЕРЕГ ПОЛЫХ ЛИКОВ';
// Inner lagoon, old ferry crossing and the outer pilgrimage road (all in metres).
export const MOUTH=Object.freeze({x:-12,z:-53,y:18.7,yaw:.19});
export const SUN=Object.freeze({x:17,z:8,yaw:-.38});
export const EYE=Object.freeze({x:25,z:-29});
export const GATE=Object.freeze({x:0,z:33});
export const FERRY=Object.freeze({x:LANDINGS[0].bank[0],z:LANDINGS[0].bank[1]});
export const BELL=Object.freeze({x:TOWER.x,z:TOWER.z});
export const TIDE_STONES=[[-18,26,1.65],[-38,-17,2.55],[-58,-23,2.82],[-83,-39,2.23],[-119,-49,2.9],[-117,-95,2.15],[-84,-132,1.74],[53,-81,1.93]];
export const LAMPS=[QUAYS[0].lamp,QUAYS[1].lamp,[TOWER.x-1.94,TOWER.z-1.26]];
export const lampFoot=i=>i===2?TOWER.deck:i===1?DECK:shoreHeight(...LAMPS[i]);
export const SHORE_GRID=Object.freeze({x0:-174,z0:-158,nx:276,nz:231});
export const SHALLOWS=-1.05, PLAYER_R=.36;
const bank=[[-26,15,10],[-18,24,13],[0,29,10],[15,23,12],[22,9,12],[27,-9,10],[27,-27,10],[23,-42,8],[14,-52,9],[1,-57,7],[-14,-58,10],[-26,-45,8],[-28,-28,10],[-25,-14,9],[-30,1,12],[-26,15,10]];
const tongues=[[[10,25,7],[7,16,4],[8,12,2]], [[-25,-21,8],[-17,-28,5],[-12,-29,3]], [[25,-36,6],[18,-38,3]], [[-2,-56,6],[-4,-49,3]]];
const segments=(lines)=>lines.flatMap(line=>line.slice(1).map(([x,z,r],i)=>{const [a,b,s]=line[i],dx=x-a,dz=z-b;return {a,b,s,dx,dz,dr:r-s,inv:1/(dx*dx+dz*dz)};}));
// A second tidal basin opens west of the masks. The old ferry bank, a low
// causeway and the long ridge are all playable; no painted extension of land.
const pilgrimage=[[-22,20,10],[-42,34,15],[-63,31,18],[-81,17,15],[-95,-1,18],[-113,-23,20],[-134,-47,15],[-137,-69,18],[-125,-88,20],[-111,-104,17],[-101,-117,20],[-80,-126,13],[-61,-111,17],[-49,-89,15],[-36,-70,14],[-17,-58,11]];
const ferryRoad=[[-27,-18,8],[-39,-21,6],[-53,-25,4.4],[-64,-29,6],[-81,-34,6.2],[-97,-36,12],[-114,-27,15]];
const fen=[[24,-34,9],[43,-41,14],[62,-43,17],[73,-60,11],[61,-77,16],[40,-80,15],[24,-65,12],[9,-56,9]];
// The older high road still approaches the crest from the east. The cut
// and the distinct stepped pilgrim route are graded separately below.
const ramps=segments([[[-76,-125,13.6],[-80,-125,16.1],[-87,-124,21.3],[-92,-122,24.3],[-100,-118,27.2]]]);
const banks=segments([bank,...tongues,pilgrimage,ferryRoad,fen]);
const trackLines=segments([bank,pilgrimage,ferryRoad,fen,[[0,33,1],[3.8,26.1,1],[...LANDINGS[0].bank,1]],[[3.8,26.1,1],[11,23,1]]]);
export function roadDistance(x,z){let d=1e5;for(const {a,b,dx,dz,inv} of trackLines){const t=clamp(((x-a)*dx+(z-b)*dz)*inv,0,1);d=Math.min(d,(x-a-t*dx)**2+(z-b-t*dz)**2);}const br=bridgeCoords(x,z);return Math.min(Math.sqrt(d),ASCENT.nearest(x,z).dist,Math.hypot(br.w,Math.max(0,Math.abs(br.s)-17)));}
export function headland(x,z){return 22*Math.exp(-(((x+104)/37)**2+((z+117)/34)**2))+8*Math.exp(-(((x+135)/27)**2+((z+60)/35)**2));}

export function shoreInset(x,z){
  let best=-Infinity;
  for(const {a,b,s,dx,dz,dr,inv} of banks){const u=x-a,v=z-b,t=clamp((u*dx+v*dz)*inv,0,1);best=Math.max(best,s+t*dr-Math.sqrt((u-t*dx)**2+(v-t*dz)**2));}
  // A drowned creek reaches almost to the gate. The two banks go round
  // its head, and a walker sees the return light reflected from the lagoon.
  const h=clamp(z,15,29), creek=Math.hypot(x+3.6-1.15*Math.sin((h-16)*.31),z-h)-(2.65+.09*(29-h));
  best=Math.min(best,creek);
  best=best+.80*Math.sin(.22*x+.13*z)+.56*Math.sin(.32*z-.14*x)+.24*Math.sin(.43*x-.47*z);
  const q=FAIRWAY.nearest(x,z),radius=4.75+.68*Math.sin(q.s*.093);
  // Round dredged ends cradle both stems. Only the middle throat needs a
  // cut; elsewhere this takes the minimum with the existing tidal bed.
  return best+Math.min(0,q.dist-radius-best)*(1-smooth(7.5,10,q.dist));

}
const benchMarks=Array.from({length:1+Math.ceil(ASCENT.length/.85)},(_,i)=>{const p=ASCENT.at(i*.85);return {...p,y:courseAt(p.s).y};});
function surveyedHeight(x,z){
  const d=shoreInset(x,z);
  // Submerged sand shelves turn dark beyond wading depth. Reeds never grow
  // on the central water. Rolling banks stay broad enough to walk off trail.
  const swell=1.15+.72*Math.sin(.103*x+.055*z)+.53*Math.cos(.14*z-.096*x)+.20*Math.sin(.37*x-.25*z);
  const relief=headland(x,z),western=smooth(32,59,-x),rise=smooth(-.45,17,d);
  const flats=smooth(37,55,x)*(1-.56*Math.cos(z*.12+x*.09));
  let terrain=clamp(.30*d,-5,1.63)+smooth(.3,8,d)*(swell-.88*flats)+smooth(2,9,d)*2.4*Math.exp(-((x+22)**2+(z+32)**2)/115)
    +rise*(relief+western*(2.1+1.3*Math.sin(.08*z-.061*x)));
  if(x< -68 && x> -117 && z< -84 && z> -134){let best=Infinity,sum=0,weight=0;
    for(const {a,b,s,dx,dz,dr,inv} of ramps){const t=clamp(((x-a)*dx+(z-b)*dz)*inv,0,1),dd=(x-a-t*dx)**2+(z-b-t*dz)**2;
      best=Math.min(dd,best);if(dd>32)continue;const w=1/((.19+dd)*(.19+dd));weight+=w;sum+=w*(s+t*dr);}
    // At a hairpin the two cuts can be close in plan but several metres
    // apart in height. A nearest-segment switch leaves a vertical zipper.
    if(weight>0)terrain+=(sum/weight-terrain)*(1-smooth(.92,5.45,Math.sqrt(best)))*smooth(-.7,.48,d);
  }
  const r=Math.hypot(x-TOWER.x,z-TOWER.z);
  if(r<9.6)terrain+=(TOWER.base-.48-terrain)*(1-smooth(5.95,9.6,r));
  // Blend all nearby bench elevations before cutting the hillside. Picking
  // the nearest flight makes a saw-tooth cliff along the Voronoi boundary.
  // The cut envelope is shared across flights and leaves room for footings.
  if(x>-125&&x<-73&&z>-140&&z<-72){let sum=0,mass=0,ceiling=Infinity;
    for(const mark of benchMarks){const dx=x-mark.x,dz=z-mark.z,d=Math.hypot(dx,dz);if(d>16)continue;
      const k=(1-smooth(4,16,d))/(3.4+d*d);sum+=mark.y*k;mass+=k;
      ceiling=Math.min(ceiling,mark.y-.68+1.24*Math.max(0,d-1.72));}
    if(mass>0){terrain=(terrain*.22+sum)/(.22+mass);terrain=Math.min(terrain,ceiling);}}
  // A founded watchtower rises out of a shoulder of rock, not a bare
  // vertical tube ending two storeys below the winders. Keep the cut benches
  // clear all the way to their outer arris, including between survey vertices.
  if(r<14){const a=Math.atan2(z-TOWER.z,x-TOWER.x),irregular=.74*Math.cos(3*a+.4)+.42*Math.sin(6*a-.8),
    ledge=TOWER.base-1.51+.48*Math.cos(a*2-.8)+.27*Math.sin(x*.44+z*.28),foot=ASCENT.nearest(x,z).dist;
    terrain+=Math.max(0,ledge-terrain)*(1-smooth(5.8,13.1,r+irregular))*smooth(2.84,5.65,foot);}
  const br=bridgeCoords(x,z),end=Math.abs(br.s);
  if(end>7.1&&end<22.5&&Math.abs(br.w)<6.8){const gain=smooth(7.1,13.3,end)*(1-smooth(15.,22.5,end))*(1-smooth(2.1,6.8,Math.abs(br.w)));
    terrain+=(bridgeLevel(Math.min(end,14.2))-.03-terrain)*gain;}
  for(const {f} of QUAYS){const u=x-f.x,v=z-f.z,a=u*f.dx+v*f.dz,b=v*f.dx-u*f.dz;
    if(a<.9&&a> -5.3&&Math.abs(b)<4.7){const mix=smooth(-5.3,-2.2,a)*(1-smooth(-1.8,.9,a))*(1-smooth(1.6,4.7,Math.abs(b)));terrain+=(DECK-.035-terrain)*mix;}}
  const deck=quaySpace(x,z);if(deck> -4.9){const limit=DECK-.16+.53*Math.max(0,-deck-1.1);terrain=Math.min(terrain,limit);}
  const cut=FAIRWAY.nearest(x,z);if(cut.dist<12.){const bed=-2.15-.64*Math.sin(Math.PI*cut.s/FAIRWAY.length);
    const dig=Math.min(0,bed+Math.max(0,cut.dist-2.35)*.76-terrain);terrain+=dig*(1-smooth(5.6,11.9,cut.dist));}
  const threshold=smooth(.0,1.65,Math.max(Math.abs(x-GATE.x)-2.15,Math.abs(z-GATE.z)-1.05));
  return .85+(terrain-.85)*threshold;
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
  get RETURN_PORTAL(){return {x:OX+GATE.x,z:OZ+GATE.z,y:shoreHeight(GATE.x,GATE.z)};},
  NECRO_RETURN:{x:24,z:-49.85,yaw:0},
});
// Seeded copses, never a wall of billboards across the viewing lane. These
// same trunk radii are obstacles. Leave the centre of the stone doorway walkable.
export const TREES=Object.freeze((()=>{
  const rng=createRng(7813),trees=[];
  function put(x,z,h,kind,force=false){if(shoreInset(x,z)<1.25||Math.hypot(x-GATE.x,z-GATE.z)<4.8||Math.hypot(x-SUN.x,z-SUN.z)<6||Math.hypot(x-EYE.x,z-EYE.z)<6.8||Math.hypot(x-BELL.x,z-BELL.z)<8.2||quaySpace(x,z)>-2.6||ASCENT.nearest(x,z).dist<3.6||Math.hypot(x-FERRY.x,z-FERRY.z)<5||(!force&&roadDistance(x,z)<2.7)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<4))return;
    // Keep the view toward the crescent through the fossil opening.
    if(z<EYE.z&&z>EYE.z-26&&Math.abs(x-(EYE.x+(EYE.z-z)*.245))<4.4)return;
    trees.push({x,z,h,kind,r:h*(kind==='pine'?.031:.052),seed:rng.int(1,1e6)});}
  for(const [x,z,h,k] of [[-6.4,32,12,'alder'],[7.5,34,14,'alder'],[-11,24,8,'alder'],[-34,-26,16,'pine'],[-19,-39,9,'alder'],[35,-33,14,'pine']])put(x,z,h,k,true);
  for(const [cx,cz,rx,rz,n,pine] of [[0,36,22,10,30,.13],[-29,-12,10,27,39,.25],[38,-33,12,19,25,.35],[-14,-66,18,7,13,.52],
    [-62,33,32,12,51,.52],[-107,-19,32,29,66,.45],[-129,-66,18,36,73,.8],[-71,-109,25,22,54,.82],[-47,-75,15,18,27,.64],[55,-58,24,20,46,.11]])
    for(let i=0;i<n;i++){const x=cx+rng.range(-rx,rx),z=cz+rng.range(-rz,rz),k=rng()<pine?'pine':'alder';put(x,z,rng.range(k==='pine'?10:6.2,k==='pine'?20:12.4),k);}
  return trees;
})());
// Ground contact ellipses. Both the giant overhead head and the middle of
// the tidal eye are passable. The sun is half buried on its side.
export const CONTACTS=Object.freeze([
  ...QUAYS.flatMap(({posts})=>posts.map(([x,z])=>[x,z,.16,.16,0])),
  ...ARCH_STATIONS.flatMap(s=>[-1,1].map(k=>[...offset(ASCENT.at(s),k*1.57),.31,.41,0])),
  ...TIDE_STONES.map(([x,z])=>[x,z,.56,.56,0]),...LAMPS.map(([x,z])=>[x,z,.16,.16,0]),
  ...TREES.map(t=>[t.x,t.z,t.r,t.r,0]),[SUN.x,SUN.z,3.05,1.44,SUN.yaw],
  ...[-1,1].flatMap(k=>[[EYE.x+k*4.28,EYE.z,1.42,1.70,0],[GATE.x+k*1.94,GATE.z,.69,.81,0],[BELL.x+k*1.56,BELL.z,.21,.37,0]]),
]);
export function shoreFloor(x,z){const tw=towerAt(x,z);if(tw.floor!==null)return tw.floor;
  const st=stairAt(x,z);if(st&&st.dist<=STAIR_W+.26)return st.y;
  const {s,w}=bridgeCoords(x,z);if(bridgeSpace(s,w)>=-.012)return bridgeLevel(s);
  if(quaySpace(x,z)>=-.015)return DECK;
  return shoreHeight(x,z);}
function clearance(x,z){
  const br=bridgeCoords(x,z),st=stairAt(x,z),tw=towerAt(x,z);
  // The dredged fairway can be deeper than an unmodified bank at the
  // same inset. Limit wading by the rendered bed too; a deck overrides both.
  const dry=Math.min(shoreInset(x,z)-SHALLOWS,(shoreHeight(x,z)+.37)*2.8+PLAYER_R);
  let d=Math.max(dry,quaySpace(x,z),bridgeSpace(br.s,br.w))-PLAYER_R;
  if(Math.abs(br.s)<14.3)d=Math.min(d,Math.abs(Math.abs(br.w)-2.24)-.215-PLAYER_R);
  if(st&&wallHeight(st.s,Math.sign(st.v))>.28)d=Math.min(d,Math.abs(Math.abs(st.v)-1.58)-.19-PLAYER_R);
  d=Math.min(d,tw.wall-PLAYER_R);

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
    // Don't step up through a winder from below, onto the bridge through
    // its side, or off the ringing platform. Ordinary open slopes still walk.
    if(clearance(a,b)>=-.0001&&Math.abs(shoreFloor(a,b)-shoreFloor(px,pz))<.34+1.9*Math.hypot(a-px,b-pz)){px=a;pz=b;}
  }return [px,pz];
}
export const isPointInHollowShore=(x,z)=>x>OX-181 && x<OX+105 && z>OZ-168 && z<OZ+79;
export const getShoreZoneName=(x,z)=>{const u=x-OX,v=z-OZ;
  const near=(p,r)=>Math.hypot(u-p.x,v-p.z)<r;
  return `${SHORE_NAME} · ${near(BELL,25)?'ВЫСОТА ЗВОНАРЯ':near(FERRY,7)?'ПРИСТАНЬ У ПОРОГА':u<-80?'ЧЁРНАЯ ГРЯДА':u>40?'КАМЫШОВЫЕ ПЛЁСЫ':near(SUN,14)?'УПАВШЕЕ СОЛНЦЕ':near(EYE,15)?'ЛИЛОВОЕ УШКО':near(MOUTH,19)?'ПОД КАМЕННЫМ ЛИКОМ':near(GATE,18)?'ПОРОГ ПЕРЕПРАВЫ':u< -12?'САД ЧЁРНЫХ ВЕНЧИКОВ':'СОЛЯНАЯ КОСА'}`;};
export const shoreMovementLayer=Object.freeze({riding:false,
  move:(x,z,prev)=>{const [a,b]=resolveShoreLocal(x-OX,z-OZ,(prev?.posX??x)-OX,(prev?.posZ??z)-OZ);return [a+OX,b+OZ];},
  softenSteps:(x,z)=>{x-=OX;z-=OZ;return (stairAt(x,z)?.dist??Infinity)<1.52||towerAt(x,z).floor!==null;},
  floor:(x,z)=>shoreFloor(x-OX,z-OZ),zone:getShoreZoneName,
});
export function getShoreSurface(x,z){x-=OX;z-=OZ;const st=stairAt(x,z);if(quaySpace(x,z)>=0)return 'bridge';const br=bridgeCoords(x,z);if(st&&st.dist<1.5||towerAt(x,z).floor!==null||bridgeSpace(br.s,br.w)>=0)return 'flagstone';return shoreHeight(x,z)<.85?'damp':'litter';}
