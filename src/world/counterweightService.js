import { roundedPipePath } from './utilityPipeGeometry.js';
import { UTILITY, RETURN_PIPE, inRect, buildUtilityGallery, buildServiceShell, buildServiceSconce, COLLECTOR_TEE } from './counterweightUtilityGallery.js';
import { CW } from './counterweightState.js';

// Local chamber coordinates. A right-angle return keeps the service area
// distinct from the long stair tunnel, and prevents a view into the void.
export const SERVICE = Object.freeze({
  throat: .93, half: 1.46, south: -50.40, turn: -47.46, east: 5.78,
  hatch: [2.74,4.10,-49.67,-48.46],
});

const LOWER_FEED=[[-.97,1.72,-44.96],[-.97,1.72,-48.42],[-.64,1.72,-48.82],
  [-.64,2.52,-49.25],[-.64,2.64,-49.52],[-.63,2.64,-49.65],[1.72,2.64,-49.65],
  [2.13,2.52,-49.72],[2.54,1.85,-49.84],[2.83,1.72,-49.89],[5.53,1.72,-49.89]];
const LOW_WALL_MAIN=[...LOWER_FEED,[16.61,1.72,-49.89],[16.89,1.63,-50.12],
  [16.89,1.27,-52.59],[16.89,1.05,-52.85]];
const tee=COLLECTOR_TEE;
export const DROP_PIPE=[[4.50,1.72,-49.89],[4.50,.65,-49.89],[4.44,.46,-49.81],
  [4.24,.29,-49.56],[tee.x,.32,tee.z],[tee.x,-.20,tee.z],[tee.x,tee.y+.025,tee.z]];

export const SERVICE_ROOMS=[[-SERVICE.half,SERVICE.half,SERVICE.south,CW.END-.96],
  [SERVICE.half,SERVICE.east,SERVICE.south,SERVICE.turn],...UTILITY.rooms];

const PIPE_COLLIDERS=[[RETURN_PIPE,.116],[DROP_PIPE,.071],[LOW_WALL_MAIN,.10]]
  .map(([p,r])=>[roundedPipePath(p),r]);
export function servicePipeClear(x,z,r=.28,height=1.80) {
  for(const [path,pipeRadius] of PIPE_COLLIDERS) for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],dy=b[1]-a[1],lim=height+pipeRadius;
    if(Math.min(a[1],b[1])>lim || Math.max(a[1],b[1])+pipeRadius<0) continue;
    const left=a[1]>lim?(lim-a[1])/dy:0,right=b[1]>lim?(lim-a[1])/dy:1;
    const dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz;
    const t=den>1e-8?Math.max(left,Math.min(right,((x-a[0])*dx+(z-a[2])*dz)/den)):left;
    if((x-a[0]-dx*t)**2+(z-a[2]-dz*t)**2<(r+pipeRadius)**2) return false;
  }
  return true;
}
export function serviceWalkable(x,z,r=.28,height=1.80) {
  const S=SERVICE;
  const accessible=(px,pz)=> inRect(px,pz,[-S.throat,S.throat,CW.END-.96,CW.END+.65]) ||
    SERVICE_ROOMS.some(q=>inRect(px,pz,q));
  if(!accessible(x,z)) return false;
  if(!servicePipeClear(x,z,r,height)) return false;
  for(const [a,b,c,d] of [UTILITY.basin,UTILITY.pump]) {
    const dx=Math.max(a-x,0,x-b),dz=Math.max(c-z,0,z-d);
    if(dx*dx+dz*dz<(r+.10)**2) return false;
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    if(!accessible(x+r*Math.cos(a),z+r*Math.sin(a))) return false;
  }
  return true;
}

export function buildCounterweightService(b,box,floor,addLight,lanterns) {
  const S=SERVICE, X=CW.X, roof=floor+3.12;
  const {cwServiceMasonry:wall,cwIron:iron,cwPipeBronze:bronze,cwPipeIron:fasteners,cwGrate:grate}=b;
  const slab=(mat,x0,x1,z0,z1,top,depth,uv=1.5)=>
    mat.addBox(X+(x0+x1)/2,top-depth/2,(z0+z1)/2,x1-x0,depth,z1-z0,0,uv,0);
  const [gx0,gx1,gz0,gz1]=S.hatch;
  buildServiceShell(b,X,floor,SERVICE_ROOMS,S.hatch,CW.END-.96);
  // 1.2 m deep inspection pit. Alpha-cut bars reveal the lined shaft below;
  // a fitted iron rim is real geometry, while the hatch stays walkable.
  slab(wall,gx0,gx1,gz0,gz1,floor-1.20,.25);
  for(const x of [gx0-.105,gx1+.105]) box(wall,x,floor-.63,(gz0+gz1)/2,.21,1.20,gz1-gz0,1.15);
  for(const z of [gz0-.105,gz1+.105]) box(wall,(gx0+gx1)/2,floor-.63,z,gx1-gx0,1.20,.21,1.15);
  for(const x of [gx0,gx1]) box(iron,x,floor+.025,(gz0+gz1)/2,.105,.07,gz1-gz0+.105,.72);
  for(const z of [gz0,gz1]) box(iron,(gx0+gx1)/2,floor+.025,z,gx1-gx0-.105,.07,.105,.72);
  const cut=.078;
  const x0=tee.x-cut,x1=tee.x+cut,z0=tee.z-cut,z1=tee.z+cut;
  const uv=(x,z)=>[(x-gx0)/(gx1-gx0),(z-gz0)/(gz1-gz0)];
  const deck=(x,z)=>[X+x,floor+.017,z];
  for(const [a,b,c,d] of [[gx0,x0,gz0,gz1],[x1,gx1,gz0,gz1],[x0,x1,gz0,z0],[x0,x1,z1,gz1]])
    grate.addQuad(deck(a,c),deck(b,c),deck(b,d),deck(a,d),[0,1,0],[uv(a,c),uv(b,c),uv(b,d),uv(a,d)]);
  // Short steel saddle transfers the collar load to the hatch frame.
  box(fasteners,(tee.x+gx1+.03)/2,floor+.013,tee.z,gx1-tee.x-.08,.064,.142,.62);
  const P=(x,y,z)=>[X+x,floor+y,z];
  // Twin bronze mains on the west wall, turning along the rear wall.
  for(const [py,r,shift] of [[2.27,.148,0],[1.72,.099,.15]]) {
    const x=-1.12+shift,z=-50.04+shift;
    const route=shift ? LOWER_FEED.map(p=>P(...p)) : [P(x,py,-44.96),P(x,py,z+.27),P(x+.045,py,z+.116),
      P(x+.132,py,z+.034),P(x+.27,py,z),P(5.53,py,z)];
    bronze.addSweptTube(roundedPipePath(route),r,{sides:12,smooth:true});
    for(const zz of (shift?[-45.24,-46.56,-48.06]:[-45.24,-46.56,-48.30])) {
      bronze.addStrut(P(x,py,zz-.047),P(x,py,zz+.047),r+.045,r+.045,12,.66);
      fasteners.addStrut(P(x,py,zz),P(-1.455,py,zz),.030,.030,6,.5);
      box(fasteners,-1.44,floor+py,zz,.059,.17,.17,.62,.008);
    }
    for(const xx of (shift?[3.24,4.64]:[.20,2.12,4.64])) bronze.addStrut(P(xx-.048,py,z),P(xx+.048,py,z),r+.046,r+.046,12,.67);
  }
  for(const x of [-.35,1.55]) {
    const z=-49.65;
    bronze.addStrut(P(x-.044,2.64,z),P(x+.044,2.64,z),.142,.142,12,.55);
    fasteners.addStrut(P(x,2.75,z),P(x,3.112,z),.025,.025,8);
    box(fasteners,x,floor+3.09,z,.22,.067,.17,.64,.008);
  }
  function valve(x,z,y,interactive=false) {
    const front=z+.25;
    bronze.addStrut(P(x,y,z),P(x,y,front),.142,.072,12,.70);
    fasteners.addStrut(P(x,y,front),P(x,y,front+.083),.041,.041,10,.43);
    const emit=g=>{
      const wheel=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r,0];
      g.addSweptTube(Array.from({length:25},(_,i)=>wheel(i*Math.PI/12,.224)),.026,{sides:8,smooth:true});
      for(let i=0;i<4;i++) g.addStrut(wheel(i*Math.PI/2+.45,.033),wheel(i*Math.PI/2+.45,.221),.018,.022,7,.56);
    };
    if(interactive) return {x,y,z:front+.09,emit};
    // Static wheel shares the exact profile, in the chamber batch.
    const transform=p=>P(x+p[0],y+p[1],front+.09+p[2]);
    emit({addSweptTube:(ps,...args)=>bronze.addSweptTube(ps.map(transform),...args),
      addStrut:(a,b,...args)=>bronze.addStrut(transform(a),transform(b),...args)});
  }
  valve(1.31,-50.04,2.27);
  const master=valve(4.50,-49.89,1.72,true);
  bronze.addSweptTube(roundedPipePath(DROP_PIPE).map(p=>P(...p)),.071,{sides:10,smooth:true});
  // The pipe enters through the grille's own reinforced bar panel. The
  // final straight run stays coaxial with the tee socket below it.
  fasteners.addLathe(X+tee.x,floor+.018,tee.z,[[.122,0],[.122,.027],[.084,.059]],12,{capTop:false});
  buildServiceSconce(b,X,floor,S.half,-46.41,-1,0,addLight,lanterns);
  buildServiceSconce(b,X,floor,3.61,S.turn,0,-1,addLight,lanterns);
  buildUtilityGallery(b,X,floor,addLight,lanterns);
  addLight(3.42,floor-.50,-49.07,.95,.66,.63,.50,.40,.008);
  return master;
}
