import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { GROTTO as G, LANDING_Y, LAKE_FLOOR, STAIR_RUN, STAIR_RISE, upperHeight, upperEnvelopeHeight, smooth, shoreWalkable, shoreRings, shoreSegments, portalIndex, shoreHeight, moveWithRadius } from './grottoState.js';

export function buildCrystalGrotto(scene,mats,addLight,getServiceLayer) {
  const P=(x,y,z)=>[G.originX+x,y,G.originZ+z];
  const local=(x,z)=>[x-G.originX,z-G.originZ];
  const builders=new Map();
  const batch=(key)=>{if(!builders.has(key)) builders.set(key,new GeoBuilder(key,null));return builders.get(key);};
  const rock=batch('grottoSchist'), stone=batch('grottoRuin'), shore=batch('grottoShore');
  const iron=batch('cwPipeIron'), brass=batch('cwPipeBronze'), entry=batch('cwServiceMasonry');
  const box=(g,x,y,z,w,h,d,uv=1.6,bev=.02)=>g.addBox(...P(x,y,z),w,h,d,0,uv,bev);
  const Q=(g,a,b,c,d,n)=>g.addQuad(P(...a),P(...b),P(...c),P(...d),n);
  const tube=(g,ps,r,sides=8)=>g.addSweptTube(ps.map(p=>P(...p)),r,{sides,smooth:true});
  const light=(x,y,z,r,col,power,fl=.015)=>addLight(G.originX+x,y,G.originZ+z,r,...col,power,fl);
  const ledge=(g,a,b,z0,z1,y)=>Q(g,[a,y,z0],[b,y,z0],[b,y,z1],[a,y,z1],[0,1,0]);
  const width=G.half;
  // Level approach, 19 true stone treads, then a level hoist berth. The
  // sloped shell follows the headroom envelope, not the walking surface.
  const treads=batch('grottoStair');
  const shellBreaks=[0,2.6,5.4,G.rampStart,10.4,12.8,G.rampEnd,17.6,G.landing];
  for(let j=0;j<shellBreaks.length-1;j++) {
    const a=shellBreaks[j],b=shellBreaks[j+1];
    const ya=G.entryY+upperEnvelopeHeight(a),yb=G.entryY+upperEnvelopeHeight(b);
    const w=j<6?width:G.landingHalf, h=j<6?3.12:4.30;
    if(j<3||j>=6) ledge(stone,a,b,-w,w,ya);
    Q(j<3?entry:rock,[a,ya+h,-w],[b,yb+h,-w],[b,yb+h,w],[a,ya+h,w],[0,-1,0]);
    const wallSkirt=j>=3&&j<6?STAIR_RISE+.025:0;
    for(const s of [-1,1]) Q(j<3?entry:rock,[a,ya-wallSkirt,s*w],[b,yb-wallSkirt,s*w],[b,yb+h,s*w],[a,ya+h,s*w],[0,0,-s]);
  }
  for(let i=0;i<G.stairCount;i++) {
    const a=G.rampStart+STAIR_RUN*i,b=G.rampStart+STAIR_RUN*(i+1);
    const y=G.entryY-STAIR_RISE*(i+1),prev=y+STAIR_RISE;
    treads.addQuad(P(a,y,-width),P(b,y,-width),P(b,y,width),P(a,y,width),[0,1,0],
      [[0,a/1.16],[0,b/1.16],[2,b/1.16],[2,a/1.16]]);
    treads.addQuad(P(a,y,-width),P(a,y,width),P(a,prev,width),P(a,prev,-width),[1,0,0],
      [[0,i*.16],[2,i*.16],[2,i*.16+.12],[0,i*.16+.12]]);
  }
  for(const s of [-1,1]) {
    const z=s*(width-.29), first=7.65,last=15.43;
    const handY=x=>G.entryY+upperEnvelopeHeight(x)+1;
    const points=[[first,handY(first),s*(width+.005)],
      ...[first,G.rampStart,G.rampEnd,last].map(x=>[x,handY(x),z]),
      [last,LANDING_Y+.035,z]];
    const rounded=[points[0]];
    for(let i=1;i<points.length-1;i++) {
      const v=points[i],near=p=>{
        const d=Math.hypot(...p.map((x,k)=>x-v[k]));
        return v.map((x,k)=>x+(p[k]-x)*Math.min(.105,d*.4)/d);
      };
      const a=near(points[i-1]),b=near(points[i+1]);
      for(let j=0;j<=8;j++) {
        const t=j/8,u=1-t;
        rounded.push(v.map((x,k)=>u*u*a[k]+2*u*t*x+t*t*b[k]));
      }
    }
    rounded.push(points.at(-1));
    tube(iron,rounded,.029,12);
    box(brass,first,handY(first),s*(width+.002),.10,.12,.025,.7,.006);
    for(const x of [8.1,11.4,14.6]) {
      const y=handY(x),wall=width-.16;
      box(brass,x,y-.09,s*(wall+.002),.10,.16,.025,.7,.006);
      iron.addStrut(P(x,y-.09,s*wall),P(x,y,z),.022,.022,8);
    }
    box(brass,last,LANDING_Y+.025,z,.16,.05,.16,.7,.009);
  }
  for(const s of [-1,1]) {
    Q(stone,[15,LANDING_Y,s*width],[15,LANDING_Y,s*G.landingHalf],[15,LANDING_Y+4.3,s*G.landingHalf],[15,LANDING_Y+4.3,s*width],[1,0,0]);
  }
  Q(rock,[15,LANDING_Y+3.12,-width],[15,LANDING_Y+3.12,width],[15,LANDING_Y+4.3,width],[15,LANDING_Y+4.3,-width],[1,0,0]);
  for(const x of [2.4,5.4,8.1,11.4,14.6]) {
    const y=G.entryY+upperEnvelopeHeight(x);
    for(const s of [-1,1]) box(stone,x,y+1.25,s*(width-.04),.29,2.50,.24);
    const points=Array.from({length:13},(_,i)=>[x,y+2.48+.48*Math.sin(i*Math.PI/12),width*Math.cos(i*Math.PI/12)]);
    tube(stone,points,.13,7);
    light(x,y+2.24,-.88,5.4,[.52,.72,1],2.2);
    box(iron,x,y+2.25,-1.06,.24,.24,.17);
    box(batch('grottoOpal'),x,y+2.25,-.955,.12,.135,.08,.45,.011);
  }
  // One exposed barn-style iron runner on the gallery face. The entire
  // leaf is parked south of the jamb, in front of masonry, never inside it.
  const doorNode=new TransformNode('grotto-sliding-door',scene);
  const panel=new GeoBuilder('grotto-door-panel',null),decal=new GeoBuilder('grotto-door-inlay',null);
  const metal=new GeoBuilder('grotto-door-hardware',null);
  panel.addBox(0,1.36,0,.18,2.66,2*width+.065,0,1.10,.025);
  for(const f of [-1,1]) {
    const x=f*.093;
    decal.addQuad([x,.42,-.50],[x,.42,.50],[x,2.43,.50],[x,2.43,-.50],[f,0,0],[[0,0],[1,0],[1,1],[0,1]]);
    for(const y of [.22,2.48]) {
      metal.addBox(f*.096,y,0,.024,.073,2.18,0,.78,.004);
      for(const z of [-.91,-.53,.53,.91]) metal.addStrut([f*.10,y,z],[f*.131,y,z],.024,.022,7);
    }
    metal.addStrut([f*.14,1.11,.84],[f*.14,1.53,.84],.026,.026,8);
    for(const y of [1.11,1.53]) metal.addStrut([f*.086,y,.84],[f*.14,y,.84],.031,.027,8);
  }
  const rollers=[];
  for(const z of [-.82,.82]) {
    metal.addBox(-.079,2.74,z,.08,.32,.14,0,.68,.006);
    const roller=new TransformNode('grotto-slider-roller',scene);
    roller.parent=doorNode;
    roller.position.set(-.079,2.892,z);
    const wheel=new GeoBuilder('grotto-slider-wheel',null);
    wheel.addStrut([-.071,0,0],[.194,0,0],.112,.112,14);
    for(const a of [0,Math.PI*2/3,Math.PI*4/3]) {
      const y=.071*Math.cos(a),z=.071*Math.sin(a);
      wheel.addStrut([-.073,y,z],[-.097,y,z],.017,.017,6);
    }
    wheel.toMesh(scene,mats.cwPipeIron).parent=roller;
    rollers.push(roller);
  }
  panel.toMesh(scene,mats.grottoDoor).parent=doorNode;
  metal.toMesh(scene,mats.cwPipeIron).parent=doorNode;
  decal.toMesh(scene,mats.grottoInlay).parent=doorNode;
  box(entry,-.09,G.entryY+2.91,0,.23,.23,2*width+.43);
  for(const z of [-width-.095,width+.095]) box(entry,-.07,G.entryY+1.36,z,.17,2.72,.21);
  box(iron,-.255,G.entryY+2.73,-1.16,.116,.093,4.95,.85,.006);
  for(const z of [-3.51,-2.85,-2.05,-1.25,1.25]) {
    box(iron,-.10,G.entryY+2.73,z,.24,.16,.134,.68,.006);
    iron.addStrut(P(-.226,G.entryY+2.73,z),P(-.255,G.entryY+2.73,z),.034,.034,7);
  }
  for(const z of [-3.55,1.29]) box(iron,-.294,G.entryY+2.77,z,.18,.17,.095,.71,.007);

  // Enclosed hoist shaft. Its only portals are the top west landing and the
  // bottom east landing, each with its own mechanically interlocked gate.
  const top=LANDING_Y,low=LAKE_FLOOR,ceiling=top+4.3;
  for(const s of [-1,1]) {
    Q(rock,[20,low-.43,s*1.55],[24,low-.43,s*1.55],[24,ceiling,s*1.55],[20,ceiling,s*1.55],[0,0,-s]);
    Q(rock,[20,top,s*1.55],[20,top,s*G.landingHalf],[20,ceiling,s*G.landingHalf],[20,ceiling,s*1.55],[-1,0,0]);
    box(iron,21.96,(low-.23+ceiling)/2,s*1.522,.12,ceiling-low+.23,.078,1.15,.01);
    for(let k=0;k<7;k++) box(brass,21.96,low+1.1+k*2,s*1.551,.27,.096,.07,.52,.01);
  }
  Q(rock,[20,low-.43,-1.55],[20,low-.43,1.55],[20,top,1.55],[20,top,-1.55],[1,0,0]);
  // One chamfered pier per side. The rock shell meets its buried rear,
  // instead of crossing a stack of near-coplanar veneers at the reveal.
  const portalStone=batch('grottoLimestone');
  for(const s of [-1,1]) box(portalStone,24.18,low+1.53,s*2.04,.82,3.06,1.01,1.48,.054);
  box(portalStone,24.18,low+3.28,0,.82,.44,5.09,1.48,.054);
  Q(rock,[24,low+3.30,-1.55],[24,low+3.30,1.55],[24,ceiling,1.55],[24,ceiling,-1.55],[-1,0,0]);
  Q(rock,[20,ceiling,-1.55],[24,ceiling,-1.55],[24,ceiling,1.55],[20,ceiling,1.55],[0,-1,0]);
  // A solid pit under the deck, tied into the wall skirts and lake sill.
  // Deck underside is low-.24; keep clearance for docking and guide rollers.
  box(rock,22.02,low-.42,0,4.16,.28,3.21,.9,0);
  box(stone,24.055,low-.226,0,.15,.40,3.12,.82,0);
  // Two bearing cheeks support a transverse shaft under (not through) the
  // ceiling. Twin drums wind onto lift lines falling from the same tangent.
  const drumX=21.98,drumY=ceiling-.72,drumR=.265,ropeX=drumX+drumR,ropeSeat=2.87;
  for(const s of [-1,1]) {
    box(stone,drumX,ceiling-.16,s*1.21,.76,.32,.59,.74,.036);
    box(iron,drumX,ceiling-.36,s*1.10,.61,.14,.29,.7,.014);
    for(const x of [drumX-.24,drumX+.24]) tube(iron,[[x,ceiling-.33,s*1.1],[x,drumY,s*1.1]],.044,8);
    box(iron,drumX,drumY-.09,s*1.1,.58,.24,.23,.72,.025);
    iron.addStrut(P(drumX,drumY,s*.95),P(drumX,drumY,s*1.25),.135,.135,14);
    brass.addStrut(P(drumX,drumY,s*1.24),P(drumX,drumY,s*1.30),.078,.078,12);
  }
  const winch=new TransformNode('grotto-winch-drum',scene);
  winch.position.set(...P(drumX,drumY,0));
  const drums=new GeoBuilder('grotto-winch-metal',null),winding=new GeoBuilder('grotto-winch-winding',null);
  drums.addStrut([0,0,-1.16],[0,0,1.16],.064,.064,14);
  for(const z of [-.53,.53]) {
    drums.addStrut([0,0,z-.29],[0,0,z+.29],.23,.23,20);
    for(const f of [-1,1]) {
      const face=z+f*.29;
      drums.addStrut([0,0,face-.033],[0,0,face+.033],.317,.317,20);
      for(let j=0;j<6;j++) {
        const t=j*Math.PI/3;
        drums.addStrut([Math.cos(t)*.241,Math.sin(t)*.241,face],
          [Math.cos(t)*.241,Math.sin(t)*.241,face+f*.052],.029,.025,8);
      }
    }
    const windingPath=Array.from({length:97},(_,j)=>{
      const a=j/96*Math.PI*2*6;
      return [Math.cos(a)*.254,Math.sin(a)*.254,z-.24+.48*j/96];
    });
    winding.addSweptTube(windingPath,.017,{sides:6,smooth:true});
  }
  drums.toMesh(scene,mats.cwPipeBronze).parent=winch;
  winding.toMesh(scene,mats.cwPipeIron).parent=winch;

  const guideRollers=[];
  const cage=new TransformNode('grotto-lift-cage',scene);
  const deck=new GeoBuilder('grotto-lift-deck',null),frame=new GeoBuilder('grotto-lift-frame',null);
  deck.addBox(0,-.12,0,3.96,.24,2.87,0,.94,.005);
  for(const s of [-1,1]) {
    frame.addBox(0,.99,s*1.39,3.91,.095,.09,0,.8,.008);
    for(const x of [-1.75,0,1.75]) frame.addBox(x,.53,s*1.39,.09,1.05,.09,0,.65,.008);
    // Uprights carry the overhead crosshead; nothing cuts diagonally through the cab.
    frame.addBox(ropeX-22,1.27,s*1.36,.14,2.58,.13,0,.8,.012);
    frame.addBox(-.04,-.14,s*1.36,.26,.14,.13,0,.8,.008);
    const wheel=new TransformNode('grotto-guide-roller',scene);
    wheel.parent=cage;wheel.position.set(-.04,-.14,s*1.425);
    const rim=new GeoBuilder('grotto-guide-wheel',null);
    rim.addStrut([-.047,0,0],[.047,0,0],.057,.057,14);
    rim.addStrut([-.054,0,0],[.054,0,0],.022,.022,8);
    rim.toMesh(scene,mats.cwPipeIron).parent=wheel;
    guideRollers.push({wheel,s});
    const x=ropeX-22,z=s*.53;
    frame.addBox(x,2.60,z,.20,.20,.23,0,.75,.014);
    for(const f of [-1,1]) frame.addBox(x,2.73,z+f*.052,.092,.19,.038,0,.7,.009);
    frame.addStrut([x,2.755,z-.084],[x,2.755,z+.084],.032,.032,12);
    frame.addStrut([x,2.785,z],[x,2.90,z],.045,.033,12);
  }
  frame.addBox(ropeX-22,2.58,0,.22,.17,2.87,0,.75,.019);
  frame.addBox(1.10,.57,-1.30,.29,1.14,.24,0,.75,.02);
  deck.toMesh(scene,mats.cwOak).parent=cage;frame.toMesh(scene,mats.cwPipeBronze).parent=cage;
  const cableBuilder=new GeoBuilder('grotto-hoist-lines',null);
  for(const s of [-1,1]) cableBuilder.addStrut([0,0,s*.53],[0,-1,s*.53],.024,.024,8,.26);
  const cable=cableBuilder.toMesh(scene,mats.cwPipeIron);
  cable.position.set(...P(ropeX,drumY,0));

  // The doors swing about visible fixed pintles toward their own landings.
  // Their solid grille segments are used by the same radius check as masonry.
  const gateSpan=1.46,hingeZ=1.49,gateAngle=Math.PI*.48;
  const gates=[top,low].map((y,i)=>[-1,1].map(s=>{
    const x=i?24.045:19.955, z=s*hingeZ;
    const pivot=new TransformNode(`grotto-gate-${i}-${s}`,scene);
    pivot.position.set(...P(x,y,z));
    const gate=new GeoBuilder('grotto-hinged-grille',null);
    for(const dy of [.16,1.30]) gate.addBox(0,dy,-s*gateSpan*.5,.105,.102,gateSpan,0,.63,.014);
    for(let j=0;j<6;j++) gate.addBox(0,.73,-s*(.05+j*(gateSpan-.10)/5),.083,1.19,.066,0,.65,.007);
    gate.addStrut([.055,.19,0],[.055,1.25,-s*gateSpan],.032,.032,7);
    for(const h of [.26,1.18]) {
      box(iron,x+(i?-.075:.075),y+h,z+s*.092,.24,.16,.21,.61,.014);
      iron.addStrut(P(x,y+h-.10,z),P(x,y+h+.10,z),.103,.103,10,.48);
      gate.addStrut([0,h-.055,0],[0,h+.055,0],.089,.089,10,.48);
    }
    gate.toMesh(scene,mats.cwPipeIron).parent=pivot;
    return {pivot,x,z,s,facing:i?1:-1};
  }));

  function makeButton(name,position,yaw,parent=null) {
    const mount=new TransformNode(`${name}-mount`,scene);
    mount.parent=parent;mount.position.set(...position);mount.rotation.y=yaw;
    const socket=new GeoBuilder(`${name}-socket`,null);
    const panel=new GeoBuilder(`${name}-backplate`,null);
    panel.addBox(.023,0,0,.07,.36,.29,0,.65,.014);
    for(const y of [-.13,.13]) for(const z of [-.10,.10])
      panel.addStrut([.05,y,z],[.068,y,z],.014,.014,8);
    // Open annular collar with an inner bore, lip and recessed back plate.
    const ring=(x,r,j)=>[x,r*Math.cos(j*Math.PI/10),r*Math.sin(j*Math.PI/10)];
    for(let j=0;j<20;j++) {
      const k=j+1,t=(j+.5)*Math.PI/10,c=Math.cos(t),s=Math.sin(t);
      socket.addQuad(ring(.048,.108,j),ring(.134,.108,j),ring(.134,.108,k),ring(.048,.108,k),[0,c,s]);
      socket.addQuad(ring(.134,.085,j),ring(.057,.085,j),ring(.057,.085,k),ring(.134,.085,k),[0,-c,-s]);
      socket.addQuad(ring(.134,.108,j),ring(.134,.085,j),ring(.134,.085,k),ring(.134,.108,k),[1,0,0]);
    }
    panel.toMesh(scene,mats.cwPipeIron).parent=mount;
    socket.toMesh(scene,mats.cwPipeBronze).parent=mount;
    const cap=new TransformNode(name,scene);cap.parent=mount;
    const lens=new GeoBuilder('grotto-call-lens',null);
    lens.addStrut([-.041,0,0],[.009,0,0],.078,.073,20,.26);
    const idle=lens.toMesh(scene,mats.grottoSignalIdle??mats.grottoOpal);
    const active=lens.toMesh(scene,mats.grottoSignalActive??mats.grottoCalcite);
    idle.name='grotto-call-lens-blue';active.name='grotto-call-lens-amber';
    idle.parent=active.parent=cap;
    return {cap,idle,active,pressedAt:-10};
  }
  const stations=[[20.004,top+1.23,1.89,-1],[24.578,low+1.23,-1.90,1]].map(([x,y,z,f],i)=>({
    ...makeButton(`grotto-call-button-${i}`,P(x,y,z),f<0?Math.PI:0),x,y,z,f,
  }));
  const carButton=makeButton('grotto-car-button',[1.10,.94,-1.184],-Math.PI/2,cage);
  for(const [x,y,z,col] of [[18.8,top+2.7,-1.6,[.55,.72,1]],[22,top-5,0,[.44,.33,1]],[24.7,low+2.6,-.9,[.45,.67,1]]])
    light(x,y,z,7,col,3.8);
  // Shore, bathymetry and roof all share an uneven surveyed contour. The
  // upper shell shifts sideways by strata rather than radiating to one apex.
  const N=shoreSegments, anchors=shoreRings.at(-1), inner=shoreRings[0];
  const limestone=batch('grottoLimestone'),gravel=batch('grottoGravel'),lake=batch('grottoLake');
  const terrain=(g,a,b,c,n)=>g.addTri(P(...a),P(...b),P(...c),n);
  const rough=(i,k)=>Math.sin(i*1.96+k*.8)*.53+Math.sin(i*.41+k*.53)*.47;
  const stratum=(i,k)=>Math.sin(i*.39+k*.74)*.47+Math.sin(i*.185-k*.95)*.53;
  const wallRings=[[0,1,0,0,0],[3.4,1,.43,-.32,.24],[6.6,.95,.80,.60,-.44],
    [9.8,.81,1.10,1.10,-.93],[11.6,.62,1.0,1.95,-.77],[12.3,.42,.72,2.44,.31],
    [12.55,.22,.46,3.15,.64],[12.47,.075,.21,3.69,.82]].map(([y,scale,noise,dx,dz],k)=>anchors.map(([x,h,z],i)=>{
      if(k<2&&Math.abs(i-(portalIndex+.5))<4) {
        const edge=i===portalIndex||i===portalIndex+1;
        // Identical profile at the two heights: no twisted sliver beside
        // the straight vertical shaft opening. The pier covers the return.
        return [edge?24:x,low+(k?3.30:h),z];
      }
      if(k===0)return [x,low+h,z];
      const profile=k>2?stratum:rough;
      return [44+(x-44)*scale+dx+noise*profile(i,k),low+y+noise*profile(i+8,k+1),z*scale+dz+noise*profile(i+19,k)];
    }));
  const ceilingPatches=[],vaultFaces=[];
  const wallTri=(a,b,c,k,i)=>{
    const normal=[44-(a[0]+b[0]+c[0])/3,low+4.8-(a[1]+b[1]+c[1])/3,-(a[2]+b[2]+c[2])/3];
    terrain((Math.floor(i/9)+k)%5<2?limestone:rock,a,b,c,normal);
    if(k>=2)vaultFaces.push([a,b,c]);
    if(k>=3&&k<7&&(a[1]+b[1]+c[1])/3>low+8.6)ceilingPatches.push([a,b,c]);
  };
  const F=(p,y=0)=>[p[0],low+p[1]+y,p[2]];
  for(let i=0;i<N;i++) {
    const j=(i+1)%N;
    for(let k=0;k<wallRings.length-1;k++) {
      if(i===portalIndex&&k===0)continue;
      const a=wallRings[k][i],b=wallRings[k][j],c=wallRings[k+1][j],d=wallRings[k+1][i];
      if((i+k)%2){wallTri(a,b,d,k,i);wallTri(b,c,d,k,i);}
      else {wallTri(a,b,c,k,i);wallTri(a,c,d,k,i);}
    }

    for(let k=0;k<7;k++) {
      const a=F(shoreRings[k][i]),b=F(shoreRings[k][j]),c=F(shoreRings[k+1][j]),d=F(shoreRings[k+1][i]);
      const g=k<2||rough(i,k)>.35?gravel:shore;
      terrain(g,a,b,c,[0,1,0]);terrain(g,a,c,d,[0,1,0]);
    }
    const a=F(inner[i]),b=F(inner[j]);
    const waterEdge=p=>[44+(p[0]-44)*.976,low-.67,p[2]*.976];
    const c=waterEdge(inner[j]),d=waterEdge(inner[i]);
    // Eroded shelf with jagged ledges above and below the visible waterline.
    const deeper=p=>[44+(p[0]-44)*.95,low-1.43,p[2]*.95];
    const inward=[44-a[0],.35,-a[2]];
    terrain(limestone,a,b,c,inward);terrain(limestone,a,c,d,inward);
    terrain(rock,d,c,deeper(inner[j]),inward);terrain(rock,d,deeper(inner[j]),deeper(inner[i]),inward);
    terrain(lake,[44,low-.67,0],c,d,[0,1,0]);
  }
  // Close the vault along a sinuous seam, not a visible pinwheel of triangles.
  const cap=wallRings.at(-1);
  for(let i=0;i<N/2-1;i++) {
    const a=cap[i],b=cap[i+1],c=cap[N-2-i],d=cap[N-1-i];
    const mid=(p,q,k)=>k===0||k===N/2-1?p.map((v,j)=>(v+q[j])*.5):[(p[0]+q[0])*.5,(p[1]+q[1])*.5+.13*Math.sin(k*.29),(p[2]+q[2])*.5+.09*Math.sin(k*.39)];
    const m=mid(a,d,i),n=mid(b,c,i+1);
    wallTri(a,b,m,7,i);wallTri(b,n,m,7,i);
    wallTri(m,n,d,7,i);wallTri(n,c,d,7,i);
  }
  let seed=80481;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const obstacles=[];
  const poly=(g,x,y,z,r,h,dx,dz,twist=0,n=6,form=0)=>{
    const bands=form===2?[[0,.78],[.21,1],[.70,.86],[1,.58]]:form===1?
      [[0,.76],[.13,1],[.84,.87],[1,.38]]:[[0,.67],[.16,1],[.76,.88],[1,.025]];
    const rings=bands.map(([v,s],k)=>Array.from({length:n},(_,i)=>{
      const t=i*2*Math.PI/n+twist;
      const u=r*s*Math.cos(i*2*Math.PI/n),w=r*s*Math.sin(i*2*Math.PI/n)*(form===1?.38:1);
      return form?[x+dx*v+u*Math.cos(twist)-w*Math.sin(twist),
        y+h*v+(k===2?.06*h*Math.sin(i*2.4+twist):0),z+dz*v+u*Math.sin(twist)+w*Math.cos(twist)]:
        [x+dx*v+r*s*Math.cos(t),y+h*v+(k===2?.12*h*Math.sin(i*2.4+twist):0),z+dz*v+r*s*Math.sin(t)];
    }));
    // A low cross section, not the upper tip or an arbitrary cluster radius.
    // Submerged bases and high ceiling deposits cannot obstruct the player.
    if(h>.15&&y+h>low+shoreHeight(x,z)+.13&&y<low+1.75) {
      for(const t of [.16,.47,.70]) {
        const at=y+h*t;
        if(at>=low-.57&&at<=low+1.70)obstacles.push([x+dx*t,z+dz*t,r*(t===.16?.91:.83)]);
      }
    }
    for(let k=0;k<3;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];
      const t=(i+.5)*2*Math.PI/n+twist;
      // Tilted non-planar quads are split explicitly, with matching UVs.
      const nrm=[Math.cos(t),k===2?1:.1,Math.sin(t)], f=.68+.32*Math.sin(i*2.72+twist+k*.8)**2;
      const ca=[f,f,f], u=i*.43,v=k*.75;
      g.addTri(P(...a),P(...b),P(...c),nrm,[[u,v],[u+.43,v],[u+.43,v+.75]],ca);
      g.addTri(P(...a),P(...c),P(...d),nrm,[[u,v],[u+.43,v+.75],[u,v+.75]],ca);
    }
    for(let i=1;i<n-1;i++) g.addTri(P(...rings[3][0]),P(...rings[3][i]),P(...rings[3][i+1]),[0,Math.sign(h),0]);
  };
  const crystalPositions=[[33,-8.3,3.3,0],[39,7.35,4.8,1],[46,-7.55,5.7,0],[54,5.7,6.4,1],
    [56,-4.4,5.3,0],[58.3,.15,7.3,1],[48,10.6,3.0,0],[32,7.7,2.5,1],[27.4,-3.7,2.1,0]];
  for(const [x,z,h,type] of crystalPositions) {
    const gems=batch(type?'grottoOpal':'grottoCrystal');
    poly(rock,x,low-.91,z,h*.43,h*.26,.15,-.33,rnd()*5,7);
    for(let k=0;k<5;k++) {
      const a=k*1.25;
      poly(rock,x+Math.cos(a)*h*.24,low-.78,z+Math.sin(a)*h*.26,h*(.10+rnd()*.07),h*(.15+rnd()*.12),.18*Math.cos(a),.17*Math.sin(a),a,5);
    }
    for(let j=0;j<12;j++) {
      const t=rnd()*Math.PI*2,d=j?(.15+rnd()*.95)*h*.30:0,height=j?h*(.20+rnd()*.55):h;
      const xj=x+d*Math.cos(t),zj=z+d*Math.sin(t);
      const form=j%5===2?1:j%5===3?2:0;
      const material=form?batch(form===1?'grottoSelenite':'grottoCalcite'):j%4===1?batch('grottoQuartz'):gems;
      poly(material,xj,low-.42,zj,height*(.12+.045*rnd()),height,
        Math.cos(t)*height*.26,Math.sin(t)*height*.26,rnd()*Math.PI,form?4:6,form);
    }
    light(x,low+h*.51,z,10+h*.50,type?[.31,.79,1]:[.66,.37,1],4.5+h*.64,.006);
  }
  // Fractured buttresses, hanging teeth, and hundreds of smaller deposits
  // give the cavern depth without blocking the path around the water.
  for(let i=0;i<42;i++) {
    const t=rnd()*Math.PI*2;
    const q=anchors[Math.floor(t/(Math.PI*2)*N)];
    const x=44+(q[0]-44)*.975,z=q[2]*.967;
    if(x<26&&Math.abs(z)<3) continue;
    const h=2+rnd()*6.5;
    poly(i%3?limestone:rock,x,low+shoreHeight(x,z)-.25,z,.39+rnd()*1.05,h,(44-x)*.085,-z*.085,rnd()*6.28,5);
    if(i%4===0) poly(batch(i%8?'grottoOpal':'grottoCrystal'),x,low+.25,z,.21,.52+rnd()*1.05,0,-z*.05,rnd()*6);
  }
  // Uneven flowstone curtains hang from the surveyed ceiling vertices.
  // Only deposits rooted into the vault get mineral faces.
  for(let i=0;i<48;i++) {
    const j=Math.floor(rnd()*N),k=3+Math.floor(rnd()*4);
    const [x,y,z]=wallRings[k][j], h=.78+rnd()*3.2;
    const tilt=(rnd()-.5)*h*.31;
    poly(i%3?limestone:rock,x,y+.22,z,.36+rnd()*1.04,-h,tilt,(rnd()-.5)*h*.24,rnd()*6,7);
  }
  // Anchor entire crystal pockets to the surveyed faces, including the
  // near vault, rather than burying lone points inside rock stalactites.
  // Project every off-axis crystal back onto the actual vault, not onto
  // the height of its neighbour. This keeps each base buried in stone.
  function vaultHeight(x,z,fallback) {
    let y=Infinity;
    for(const [a,b,c] of vaultFaces) {
      if(x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0])||z<Math.min(a[2],b[2],c[2])||z>Math.max(a[2],b[2],c[2])) continue;
      const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-7)continue;
      const u=((x-a[0])*vz-(z-a[2])*vx)/det,v=(ux*(z-a[2])-uz*(x-a[0]))/det;
      if(u>=0&&v>=0&&u+v<=1)y=Math.min(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
    }
    return Number.isFinite(y)?y:fallback;
  }
  const pockets=[];
  const minerals=['grottoQuartz','grottoSelenite','grottoCalcite','grottoOpal','grottoCrystal'];
  for(let tries=0;tries<560&&pockets.length<52;tries++) {
    const face=ceilingPatches[Math.floor(rnd()*ceilingPatches.length)];
    const [x,y,z]=face[0].map((v,i)=>.26*v+.33*face[1][i]+.41*face[2][i]);
    if(x<28||pockets.some(p=>(x-p[0])**2+(z-p[2])**2<3.05))continue;
    const kind=pockets.length%5; pockets.push([x,y,z]);
    const spread=.58+rnd()*.54, h=.88+rnd()*2.36;
    // Long transparent prismatic silhouettes alternate with fans and stubby rhombs.
    for(let j=0;j<9;j++) {
      const t=rnd()*Math.PI*2, dist=j?spread*(.17+.72*rnd()):0;
      const len=j?h*(.24+.58*rnd()):h;
      const mineral=(kind+(j%4===2?1:0))%5, form=mineral===1?1:mineral===2?2:0;
      const px=x+dist*Math.cos(t),pz=z+dist*Math.sin(t),py=vaultHeight(px,pz,y);
      poly(batch(minerals[mineral]),px,py+.22,pz,
        len*(.115+.072*rnd()),-len-.18,.15*len*Math.cos(t),.21*len*Math.sin(t),t,form?4:6,form);
    }
    if(pockets.length%4===2) {
      const tint=kind===1||kind===3?[.38,.72,1]:kind===2?[.93,.39,.69]:[.62,.44,.98];
      light(x,y-h*.65,z,5.8+h*.64,tint,2.35+h*.38,.007);
    }
  }
  for(let i=0;i<55;i++) {
    const j=Math.floor(rnd()*N),k=1+Math.floor(rnd()*6),[x,y,z]=shoreRings[k][j];
    if(x<33&&Math.abs(z)<2.1)continue;
    const r=.11+rnd()**1.8*.80;
    poly(i%4?limestone:rock,x,low+y-.07,z,r,.13+r*.70,.12,.08,rnd()*6,5+Math.floor(rnd()*3));
  }
  // A silver-stone causeway reaches a crescent observatory on the lake.
  // Its arches open towards the largest crystal group instead of a solid wall.
  for(let j=0;j<12;j++) {
    const x=30.13+j*.96;
    box(stone,x,low-.143,0,.959,.376,2.20,.9,.009);
    for(const s of [-1,1]) {
      box(stone,x,low+.096,s*1.09,.94,.10,.12,.76,.004);
      if(j%3===0) {
        box(stone,x,low+.32,s*1.05,.20,.64,.20,.8);
        box(brass,x,low+.658,s*1.05,.17,.045,.17,.46,.008);
      }
    }
  }
  // Load-bearing abutment sunk into the bank, with a dressed tread and
  // coursed side faces. No separate wafer poking out of the gravel.
  const bankStart=28.50, joint=29.6505, half=1.10;
  Q(stone,[bankStart,low-.02,-half],[joint,low+.045,-half],[joint,low+.045,half],[bankStart,low-.02,half],[0,1,0]);
  Q(limestone,[bankStart,low-.55,-half],[bankStart,low-.55,half],[bankStart,low-.02,half],[bankStart,low-.02,-half],[-1,0,0]);
  for(const s of [-1,1]) {
    Q(limestone,[bankStart,low-.55,s*half],[joint,low-.55,s*half],[joint,low+.045,s*half],[bankStart,low-.02,s*half],[0,0,s]);
    for(const x of [28.72,29.24]) box(stone,x,low-.32,s*(half+.047),.47,.44,.094,1.0,.012);
  }
  stone.addLathe(...P(44,low,0),[[3.58,-1.08],[3.58,-.22],[3.51,-.15],[3.63,-.10],[3.63,.028]],48,{capTop:true});
  for(const z of [-2.42,2.42]) {
    for(const x of [43.1,45.65]) {
      stone.addLathe(...P(x,low,z),[[.40,0],[.40,.18],[.27,.26],[.18,2.83],[.28,3.12]],10);
      box(brass,x,low+2.83,z,.42,.13,.42,.55,.01);
    }
    const sign=Math.sign(z);
    const pts=Array.from({length:21},(_,i)=>{
      const t=i*Math.PI/20;return [44.375-1.275*Math.cos(t),low+3.02+2.28*Math.sin(t)**.79,z-sign*.30*Math.sin(t)];
    });
    tube(stone,pts,.19,7);
    tube(brass,pts.map(([x,y,z])=>[x,y-.15,z-sign*.11]),.032,6);
  }
  // A pair of chipped stone fins frames the view without repeating the
  // blocky masonry of the castle above. Inlaid opal follows the curved edges.
  for(const s of [-1,1]) {
    const levels=Array.from({length:18},(_,i)=>{
      const t=i/17;
      return {x:45.96+1.0*Math.sin(t*Math.PI*.84),z:s*(2.42-.64*t*t),
        y:low+6.9*t,w:.015+.57*(1-t)**.68,d:.014+.30*(1-t)**.63};
    });
    const corners=({x,y,z,w,d})=>[[x-d,y,z],[x,y,z+s*w],[x+d,y,z],[x,y,z-s*w]];
    for(let i=1;i<levels.length;i++) {
      const a=corners(levels[i-1]),b=corners(levels[i]);
      const normals=[[-1,0,s],[1,0,s],[1,0,-s],[-1,0,-s]];
      for(let j=0;j<4;j++) Q(stone,a[j],a[(j+1)%4],b[(j+1)%4],b[j],normals[j]);
    }
    tube(brass,levels.slice(2,-2).map(({x,y,z,d})=>[x-d-.02,y,z]),.018,6);
  }
  for(let k=0;k<3;k++) {
    const rr=1.19+k*.29,cx=44.6+k*.13;
    tube(k===1?iron:brass,Array.from({length:41},(_,i)=>{
      const t=(i/40)*Math.PI*1.71-.82*Math.PI;
      return [cx+.38*Math.sin(t)*Math.sin(k*.6),low+3.12+rr*Math.sin(t),rr*Math.cos(t)];
    }),k===1?.035:.045,7);
  }
  // A small bounce on the vault above the two large mineral banks.
  light(34,low+8.9,-7.5,7.4,[.44,.64,.91],1.72,.004);
  light(53,low+9.1,4.2,7.8,[.62,.49,.85],1.81,.004);
  light(44.5,low+4.45,.1,12,[.76,.71,1],8.8);
  light(28.8,low+2.2,0,9,[.38,.59,1],3.3);
  const dust=new GeoBuilder('grotto-drifting-motes',null);
  for(let i=0;i<120;i++) {
    const x=28+rnd()*33,z=(rnd()-.5)*22,y=low+.65+rnd()**2*7;
    if(((x-44)/18.5)**2+(z/12)**2>1)continue;
    const base=dust.vertexCount,size=.008+rnd()*.021,speed=.19+rnd()*.31,phase=rnd();
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      dust.positions.push(...P(x,y,z));dust.normals.push(size,speed,0);
      dust.uvs.push(u,v);dust.colors.push(.40,.56,.84,phase);
    }
    dust.indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  const dustMesh=dust.toMesh(scene,mats.dust);
  if(dustMesh)dustMesh.alphaIndex=8;
  const staticMeshes=[...builders].map(([key,b])=>b.toMesh(scene,mats[key])).filter(Boolean);
  const moving=[...cage.getChildMeshes(),...doorNode.getChildMeshes(),...winch.getChildMeshes(),cable,
    ...gates.flatMap(pair=>pair.flatMap(({pivot})=>pivot.getChildMeshes())),...stations.flatMap(({cap})=>cap.parent.getChildMeshes()),
    ...(dustMesh?[dustMesh]:[])];
  const stats={drawCalls:staticMeshes.length,triangles:[...builders.values()].reduce((n,b)=>n+b.triangleCount,0),
    vertices:[...builders.values()].reduce((n,b)=>n+b.vertexCount,0),
    dynamicDrawCalls:moving.length-3,dynamicTriangles:moving.reduce((n,m)=>n+m.getTotalIndices()/3,0)};

  let now=0,door={open:false,start:-1},dockedLow=false,ride=null,rider=null;
  let carY=top;
  const opening=()=>door.open?smooth((now-door.start)/.66):1-smooth((now-door.start)/.66);
  const doorClear=()=>door.open&&now-door.start>=.66;
  const landingOpen=side=>!ride&&dockedLow===side;
  const upperInside=(x,z)=>{
    if(x<0) return doorClear()&&Math.abs(z)<width;
    if(x<15) return Math.abs(z)<width;
    if(x<G.landing) return Math.abs(z)<G.landingHalf;
    return landingOpen(false)&&x<23.87&&Math.abs(z)<1.43;
  };
  for(const x of [43.1,45.65]) for(const z of [-2.42,2.42]) obstacles.push([x,z,.39]);
  const bottomInside=(x,z)=>x<24?landingOpen(true)&&x>20.13&&Math.abs(z)<1.43:
    shoreWalkable(x,z)&&!obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r);
  function clearGrille(x,z,index) {
    return gates[index].every(({pivot,x:a,z:b,s})=>{
      const dx=-s*gateSpan*Math.sin(pivot.rotation.y),dz=-s*gateSpan*Math.cos(pivot.rotation.y);
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(gateSpan*gateSpan)));
      return Math.hypot(x-a-dx*t,z-b-dz*t)>.071;
    });
  }
  const resolve=(x,z,c,domain)=>{
    const [a,b]=local(x,z),[ox,oz]=local(c.posX,c.posZ);
    const [u,v]=moveWithRadius(a,b,ox,oz,domain);
    return [G.originX+u,G.originZ+v];
  };
  const lower={zone:()=> 'ГРОТ ПРЕЛОМЛЕНИЙ · СЕРЕБРЯНОЕ ОЗЕРО',floor:(x,z)=>Number.isFinite(z)?low+shoreHeight(...local(x,z)):low,
    move:(x,z,c)=>resolve(x,z,c,(a,b)=>bottomInside(a,b)&&clearGrille(a,b,1))};
  const riding={riding:true,zone:()=> 'ГРОТ ПРЕЛОМЛЕНИЙ · ШАХТА',floor:()=>carY,
    move:(_x,_z,c)=>[c.posX,c.posZ]};
  const doorLeafClearLocal=(x,z)=>Math.abs(x+.339)>=.092 || Math.abs(z+opening()*2.435)>=width+.035;
  function upperMove(x,z,c) {
    return resolve(x,z,c,(a,b)=>upperInside(a,b)&&doorLeafClearLocal(a,b)&&clearGrille(a,b,0));
  }
  function doorLeafClear(x,z,r=.28) {
    const [a,b]=local(x,z);
    return Math.abs(a+.339)>=.092+r || Math.abs(b+opening()*2.435)>=width+.035+r;
  }
  function isUpperPosition(x,z) {
    const [a,b]=local(x,z);return a>=0&&a<24&&Math.abs(b)<2.46;
  }
  function enters(x,z) {
    const [a,b]=local(x,z);return doorClear()&&a>=-.29&&a<2&&Math.abs(b)<=width-.28;
  }
  function start(lowDestination,ctx,onboard,callIndex=null) {
    if(ride||dockedLow===lowDestination) return;
    if(onboard) {
      if(!ctx?.controller) return;
      rider=ctx.controller;
      rider.velX=rider.velZ=0;
      rider.movementLayer=riding;
    }
    ride={start:now,toLow:lowDestination,onboard,callIndex,audio:ctx?.audio,last:-1};
  }
  const actions=[{
    id:'grotto-service-door',x:G.originX-.14,y:G.entryY+1.42,z:G.originZ,radius:1.98,maxDy:1.03,minDot:.60,
    prompt:()=>door.open?'ЗАКРЫТЬ ДВЕРЬ В ГРОТ':'ОТКРЫТЬ ДВЕРЬ В ГРОТ',
    isEnabled:()=>now-door.start>=.66,
    activate(ctx){
      if(now-door.start<.66) return;
      const p=ctx?.player;
      if(p&&Math.abs(p.x-(G.originX-.339))<.355&&p.z>G.originZ-3.91&&p.z<G.originZ+1.49) {
        ctx?.toast?.('ОСВОБОДИТЕ ПРОХОД');return;
      }
      door={open:!door.open,start:now};ctx?.audio?.playCounterweight?.('release');
    },
  },{
    id:'grotto-lift-travel',x:G.originX+23.10,z:G.originZ-1.04,getY:()=>carY+.94,radius:3.1,maxDy:.95,minDot:.59,
    prompt:()=>dockedLow?'ПОДНЯТЬСЯ К ТУННЕЛЮ':'СПУСТИТЬСЯ К ОЗЕРУ',
    isEnabled:p=>!ride&&p&&p.x>G.originX+20.32&&p.x<G.originX+23.67&&Math.abs(p.z-G.originZ)<1.17,
    activate(ctx){if(this.isEnabled(ctx?.player)) { carButton.pressedAt=now;ctx?.audio?.playCounterweight?.('button');start(!dockedLow,ctx,true); }},
  }];
  stations.forEach((button,i)=>{
    const side=i===1;
    actions.push({
      id:`grotto-lift-call-${side?'lake':'tunnel'}`,x:G.originX+button.x+button.f*.145,z:G.originZ+button.z,
      y:button.y,radius:1.90,maxDy:1.0,minDot:.61,
      prompt:()=>dockedLow===side?'ПРОВЕРИТЬ ВЫЗОВ · КАБИНА ЗДЕСЬ':'ВЫЗВАТЬ ПОДЪЁМНИК',
      isEnabled:()=>!ride,
      activate(ctx){
        if(ride) return;
        button.pressedAt=now;
        ctx?.audio?.playCounterweight?.('button');
        if(dockedLow===side) ctx?.audio?.playCounterweight?.('seat');
        else start(side,ctx,false,i);
      },
    });
  });
  function update(time) {
    now=time;
    const slide=opening()*2.435;
    doorNode.position.set(...P(-.339,G.entryY,-slide));
    for(const roller of rollers) roller.rotation.x=slide/.112;
    let shutters=[dockedLow?0:1,dockedLow?1:0];
    if(ride) {
      const age=time-ride.start, travel=G.rideTime;
      const lift=smooth((age-.58)/travel);
      carY=ride.toLow?top+(low-top)*lift:low+(top-low)*lift;
      shutters=[0,0];
      shutters[ride.toLow?0:1]=1-smooth(age/.54);
      shutters[ride.toLow?1:0]=smooth((age-.58-travel)/.61);
      const beat=age<.58?0:age<travel+.58?1+Math.floor((age-.58)/.99):99;
      if(beat!==ride.last) {ride.last=beat;ride.audio?.playCounterweight?.(beat===0?'release':beat===99?'seat':'chain');}
      if(age>=travel+1.24) {
        dockedLow=ride.toLow;ride=null;
        if(rider) {rider.floorY=carY;rider.movementLayer=dockedLow?lower:getServiceLayer();rider=null;}
      }
    }
    for(let i=0;i<gates.length;i++) for(const {pivot,s,facing} of gates[i]) {
      pivot.rotation.y=-s*facing*gateAngle*shutters[i];
    }
    for(const [i,button] of [...stations,carButton].entries()) {
      const since=time-button.pressedAt;
      const pressed=smooth(since/.09)*(1-smooth((since-.25)/.20));
      const active=since<.52||(i===2?!!ride?.onboard:ride?.callIndex===i);
      button.cap.position.x=.149-.046*pressed;
      button.idle.setEnabled(!active);
      button.active.setEnabled(active);
    }
    cage.position.set(...P(22,carY,0));
    cable.scaling.y=drumY-carY-ropeSeat;
    winch.rotation.z=(carY-top)/drumR;
    for(const {wheel,s} of guideRollers) wheel.rotation.x=s*(carY-top)/.057;

  }
  update(0);
  return {stats,actions,update,doorLeafClear,upperMove,isUpperPosition,enters,
    upperFloor:x=>G.entryY+upperHeight(x-G.originX),lower};
}
