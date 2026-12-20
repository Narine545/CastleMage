import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { GROTTO as G, LANDING_Y, LAKE_FLOOR, upperHeight, smooth, shoreWalkable, moveWithRadius } from './grottoState.js';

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
  // The first section stays level and straight; the rock-cut incline starts
  // beyond its last ashlar rib and levels off before the shaft landing.
  for(let j=0;j<8;j++) {
    const xs=[0,2.6,5.4,8,10.4,12.8,15,17.6,20];
    const a=xs[j],b=xs[j+1],ya=G.entryY+upperHeight(a),yb=G.entryY+upperHeight(b);
    const w=j<6?width:2.45, h=j<6?3.12:4.30;
    Q(stone,[a,ya,-w],[b,yb,-w],[b,yb,w],[a,ya,w],[0,1,0]);
    Q(j<3?entry:rock,[a,ya+h,-w],[b,yb+h,-w],[b,yb+h,w],[a,ya+h,w],[0,-1,0]);
    for(const s of [-1,1]) Q(j<3?entry:rock,[a,ya,s*w],[b,yb,s*w],[b,yb+h,s*w],[a,ya+h,s*w],[0,0,-s]);
  }
  for(const s of [-1,1]) {
    Q(stone,[15,LANDING_Y,s*width],[15,LANDING_Y,s*2.45],[15,LANDING_Y+4.3,s*2.45],[15,LANDING_Y+4.3,s*width],[1,0,0]);
  }
  Q(rock,[15,LANDING_Y+3.12,-width],[15,LANDING_Y+3.12,width],[15,LANDING_Y+4.3,width],[15,LANDING_Y+4.3,-width],[1,0,0]);
  for(const x of [2.4,5.4,8.1,11.4,14.6]) {
    const y=G.entryY+upperHeight(x);
    for(const s of [-1,1]) box(stone,x,y+1.25,s*(width-.04),.29,2.50,.24);
    const points=Array.from({length:13},(_,i)=>[x,y+2.48+.48*Math.sin(i*Math.PI/12),width*Math.cos(i*Math.PI/12)]);
    tube(stone,points,.13,7);
    light(x,y+2.24,-.88,5.4,[.52,.72,1],2.2);
    box(iron,x,y+2.25,-1.06,.24,.24,.17);
    box(batch('grottoOpal'),x,y+2.25,-.955,.12,.135,.08,.45,.011);
  }
  // Recessed split door runs in lintel guides; the open leaves are visibly
  // parked alongside the reveal rather than clipping into the tunnel.
  const doorNodes=[];
  for(const s of [-1,1]) {
    const n=new TransformNode(`grotto-door-${s}`,scene);doorNodes.push(n);
    const panel=new GeoBuilder('grotto-door-panel',null);
    panel.addBox(0,1.35,0,.18,2.67,width-.014,0,.82,.019);
    for(const yy of [.30,1.38,2.38]) panel.addBox(-.105,yy,0,.035,.079,width-.08,0,.56,.006);
    const metal=new GeoBuilder('grotto-door-inlay',null);
    for(const f of [-1,1]) {
      const diamond=Array.from({length:5},(_,i)=>[f*.108,1.51+.40*Math.cos(i*Math.PI/2),.25*Math.sin(i*Math.PI/2)]);
      metal.addSweptTube(diamond,.018,{sides:6,smooth:true});
      metal.addStrut([f*.13,1.20,-s*.35],[f*.13,1.54,-s*.35],.029,.029,8);
    }
    panel.toMesh(scene,mats.grottoRuin).parent=n;metal.toMesh(scene,mats.cwPipeBronze).parent=n;
  }
  box(stone,-.14,G.entryY+2.83,0,.42,.21,2*width+1.15);
  for(const s of [-1,1]) {
    box(stone,-.115,G.entryY+1.35,s*(width+.10),.25,2.7,.20);
    box(iron,-.25,G.entryY+2.71,s*(width+.52),.14,.094,1.05);
    box(batch('grottoOpal'),-.245,G.entryY+1.91,s*(width+.13),.08,.20,.06);
  }

  // Enclosed hoist shaft. Its only portals are the top west landing and the
  // bottom east landing, each with its own mechanically interlocked gate.
  const top=LANDING_Y,low=LAKE_FLOOR,ceiling=top+4.3;
  for(const s of [-1,1]) {
    Q(rock,[20,low,s*1.55],[24,low,s*1.55],[24,ceiling,s*1.55],[20,ceiling,s*1.55],[0,0,-s]);
    Q(rock,[20,top,s*1.55],[20,top,s*2.45],[20,ceiling,s*2.45],[20,ceiling,s*1.55],[-1,0,0]);
    box(iron,21.96,(low+ceiling)/2,s*1.43,.16,ceiling-low,.14,1.15,.01);
    for(let k=0;k<7;k++) box(brass,21.96,low+1.1+k*2,s*1.43,.27,.096,.24,.52,.01);
  }
  Q(rock,[20,low,-1.55],[20,low,1.55],[20,top,1.55],[20,top,-1.55],[1,0,0]);
  Q(rock,[24,low+3.30,-1.55],[24,low+3.30,1.55],[24,ceiling,1.55],[24,ceiling,-1.55],[-1,0,0]);
  Q(rock,[20,ceiling,-1.55],[24,ceiling,-1.55],[24,ceiling,1.55],[20,ceiling,1.55],[0,-1,0]);
  ledge(rock,20,24,-1.55,1.55,low-.22);
  box(stone,21.9,ceiling-.27,0,.45,.53,3.11);
  brass.addStrut(P(21.9,ceiling-.39,-.85),P(21.9,ceiling-.39,.85),.23,.23,14);
  const cage=new TransformNode('grotto-lift-cage',scene);
  const deck=new GeoBuilder('grotto-lift-deck',null),frame=new GeoBuilder('grotto-lift-frame',null);
  deck.addBox(0,-.12,0,3.96,.24,2.94,0,.94,.005);
  for(const s of [-1,1]) {
    frame.addBox(0,.99,s*1.43,3.91,.095,.09,0,.8,.008);
    for(const x of [-1.75,0,1.75]) frame.addBox(x,.53,s*1.43,.09,1.05,.09,0,.65,.008);
    frame.addStrut([0,.16,s*1.36],[0,2.61,s*.54],.027,.027,8);
  }
  frame.addBox(0,2.63,0,.23,.13,1.20,0,.75,.012);
  frame.addBox(1.1,.54,-1.25,.22,1.08,.22,0,.75,.018);
  frame.addStrut([1.1,1.05,-1.24],[.96,1.32,-1.10],.058,.041,8);
  deck.toMesh(scene,mats.cwOak).parent=cage;frame.toMesh(scene,mats.cwPipeBronze).parent=cage;
  const cableBuilder=new GeoBuilder('grotto-hoist-lines',null);
  for(const s of [-1,1]) cableBuilder.addStrut([0,0,s*.53],[0,-1,s*.53],.031,.031,8,.26);
  const cable=cableBuilder.toMesh(scene,mats.cwPipeIron);
  cable.position.set(...P(22,ceiling-.41,0));
  const gates=[top,low].map((y,i)=>{
    const gate=new GeoBuilder('grotto-landing-gate',null);
    for(const dy of [.20,1.12]) gate.addBox(0,dy,0,.10,.095,2.92,0,.67,.008);
    for(let j=-5;j<=5;j++) gate.addBox(0,.68,j*.254,.068,1.10,.068,0,.67,.005);
    const mesh=gate.toMesh(scene,mats.cwPipeIron);
    mesh.position.set(...P(i?24.03:19.97,y,0));return mesh;
  });
  for(const [x,y,z,col] of [[18.8,top+2.7,-1.6,[.55,.72,1]],[22,top-5,0,[.44,.33,1]],[24.7,low+2.6,-.9,[.45,.67,1]]])
    light(x,y,z,7,col,3.8);
  for(const [x,y,z] of [[19.3,top,1.39],[24.44,low,-1.26]]) {
    box(brass,x,y+.52,z,.22,1.04,.22);box(batch('grottoOpal'),x,y+1.09,z,.16,.135,.16);
  }
  // Sculpted cavern: one closed shell with an exact rectangular lift mouth.
  // The near plane is an irregular shoreline, the distant silhouette is a
  // second layer of ribs and collapsed rock above open water.
  const N=48, west=N/2;
  const anchors=Array.from({length:N},(_,i)=>{
    const t=(i+.5)*Math.PI*2/N;
    if(i===west-1||i===west) return [24,i<west?1.55:-1.55];
    return [G.center+G.outerX*Math.cos(t),G.outerZ*Math.sin(t)];
  });
  const inner=Array.from({length:N},(_,i)=>{
    const t=(i+.5)*Math.PI*2/N;
    return [G.center+G.waterX*Math.cos(t),G.waterZ*Math.sin(t)];
  });
  const wallRings=[[0,1,0],[3.3,1,0],[6.3,1.04,.75],[10.8,.91,1.10],[14.5,.59,1.5],[16.0,.23,.9]]
    .map(([y,scale,noise],k)=>anchors.map(([x,z],i)=>[
      G.center+(x-G.center)*scale+noise*Math.sin(i*3.35+k),low+y+noise*Math.sin(i*1.63+k),z*scale+noise*.77*Math.sin(i*4.24+k)]));
  const wallTri=(a,b,c)=>rock.addTri(P(...a),P(...b),P(...c),[G.center-(a[0]+b[0]+c[0])/3,low+6-(a[1]+b[1]+c[1])/3,-(a[2]+b[2]+c[2])/3]);
  const lake=batch('grottoLake');
  for(let i=0;i<N;i++) {
    const j=(i+1)%N;
    for(let k=0;k<wallRings.length-1;k++) {
      if(i===west-1&&k===0) continue;
      const a=wallRings[k][i],b=wallRings[k][j],c=wallRings[k+1][j],d=wallRings[k+1][i];
      wallTri(a,b,d);wallTri(b,c,d);
    }
    wallTri(wallRings.at(-1)[i],wallRings.at(-1)[j],[43,low+16.55,-.77]);
    const A=anchors[i],B=anchors[j],C=inner[j],D=inner[i];
    const F=(p,y)=>[p[0],y,p[1]];
    Q(shore,F(A,low),F(B,low),F(C,low),F(D,low),[0,1,0]);
    Q(rock,F(D,low),F(C,low),F(C,low-1.4),F(D,low-1.4),[G.center-D[0],0,-D[1]]);
    lake.addTri(P(G.center,low-.67,0),P(...F(C,low-.67)),P(...F(D,low-.67)),[0,1,0]);
  }
  let seed=80481;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const poly=(g,x,y,z,r,h,dx,dz,twist=0,n=6)=>{
    const bands=[[0,.67],[.16,1],[.76,.88],[1,.025]];
    const rings=bands.map(([v,s],k)=>Array.from({length:n},(_,i)=>{
      const t=i*2*Math.PI/n+twist;
      return [x+dx*v+r*s*Math.cos(t),y+h*v+(k===2?.12*h*Math.sin(i*2.4+twist):0),z+dz*v+r*s*Math.sin(t)];
    }));
    for(let k=0;k<3;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];
      const t=(i+.5)*2*Math.PI/n+twist;
      // Tilted non-planar quads are split explicitly, with matching UVs.
      const nrm=[Math.cos(t),k===2?1:.1,Math.sin(t)], f=.68+.32*Math.sin(i*2.72+twist+k*.8)**2;
      const ca=[f,f,f], u=i*.43,v=k*.75;
      g.addTri(P(...a),P(...b),P(...c),nrm,[[u,v],[u+.43,v],[u+.43,v+.75]],ca);
      g.addTri(P(...a),P(...c),P(...d),nrm,[[u,v],[u+.43,v+.75],[u,v+.75]],ca);
    }
    for(let i=1;i<n-1;i++) g.addTri(P(...rings[3][0]),P(...rings[3][i]),P(...rings[3][i+1]),[0,1,0]);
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
      poly(j%5===2?batch(type?'grottoCrystal':'grottoOpal'):gems,xj,low-.42,zj,height*(.12+.045*rnd()),height,
        Math.cos(t)*height*.26,Math.sin(t)*height*.26,rnd()*Math.PI);
    }
    light(x,low+h*.51,z,10+h*.50,type?[.31,.79,1]:[.66,.37,1],4.5+h*.64,.006);
  }
  // Fractured buttresses, hanging teeth, and hundreds of smaller deposits
  // give the cavern depth without blocking the path around the water.
  for(let i=0;i<42;i++) {
    const t=rnd()*Math.PI*2;
    const x=44+19.1*Math.cos(t),z=13.5*Math.sin(t);
    if(x<26&&Math.abs(z)<3) continue;
    const h=2+rnd()*6.5;
    poly(rock,x,low-.17,z,.5+rnd()*1.45,h,(44-x)*.085,-z*.085,rnd()*6.28,5);
    if(i%4===0) poly(batch(i%8?'grottoOpal':'grottoCrystal'),x,low+.25,z,.21,.52+rnd()*1.05,0,-z*.05,rnd()*6);
  }
  for(let i=0;i<83;i++) {
    const t=rnd()*Math.PI*2,d=.28+rnd()*.52,x=44+20*d*Math.cos(t),z=14*d*Math.sin(t);
    const y=low+17.4-4.3*d*d, h=1.8+rnd()*4.6;
    poly(i%7?rock:batch('grottoCrystal'),x,y,z,.26+rnd()*.95,-h,(rnd()-.5)*h*.40,(rnd()-.5)*h*.30,t,5);
  }
  // A silver-stone causeway reaches a crescent observatory on the lake.
  // Its arches open towards the largest crystal group instead of a solid wall.
  for(let j=0;j<12;j++) {
    const x=30.13+j*.96;
    box(stone,x,low-.18,0,.95,.36,2.20,.9,.012);
    for(const s of [-1,1]) {
      box(stone,x,low+.05,s*1.09,.94,.10,.12,.76,.004);
      if(j%3===0) {
        box(stone,x,low+.32,s*1.05,.20,.64,.20,.8);
        box(batch('grottoOpal'),x,low+.66,s*1.05,.11,.139,.11,.45);
      }
    }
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
    tube(batch('grottoOpal'),levels.slice(2,-2).map(({x,y,z,d})=>[x-d-.02,y,z]),.018,6);
  }
  for(let k=0;k<3;k++) {
    const rr=1.19+k*.29,cx=44.6+k*.13;
    tube(k===1?batch('grottoOpal'):brass,Array.from({length:41},(_,i)=>{
      const t=(i/40)*Math.PI*1.71-.82*Math.PI;
      return [cx+.38*Math.sin(t)*Math.sin(k*.6),low+3.12+rr*Math.sin(t),rr*Math.cos(t)];
    }),k===1?.035:.045,7);
  }
  light(44.5,low+4.45,.1,12,[.76,.71,1],8.8);
  light(28.8,low+2.2,0,9,[.38,.59,1],3.3);
  for(let i=0;i<130;i++) {
    const x=28+rnd()*33,z=(rnd()-.5)*23,y=low+.45+rnd()**2*9;
    if(((x-44)/19)**2+(z/13)**2>1) continue;
    const s=.012+rnd()*.033;
    poly(batch(i%3?'grottoOpal':'grottoCrystal'),x,y,z,s,s*2.5,0,0,rnd()*6,4);
  }
  const staticMeshes=[...builders].map(([key,b])=>b.toMesh(scene,mats[key])).filter(Boolean);
  const stats={drawCalls:staticMeshes.length,triangles:[...builders.values()].reduce((n,b)=>n+b.triangleCount,0),
    vertices:[...builders.values()].reduce((n,b)=>n+b.vertexCount,0),
    dynamicDrawCalls:9,dynamicTriangles:scene.meshes.filter(m=>m.parent===cage||doorNodes.includes(m.parent)||m===cable||gates.includes(m))
      .reduce((n,m)=>n+m.getTotalIndices()/3,0)};

  let now=0,door={open:false,start:-1},dockedLow=false,ride=null,rider=null;
  let carY=top;
  const opening=()=>door.open?smooth((now-door.start)/.66):1-smooth((now-door.start)/.66);
  const doorClear=()=>door.open&&now-door.start>=.66;
  const landingOpen=side=>!ride&&dockedLow===side;
  const upperInside=(x,z)=>{
    if(x<0) return doorClear()&&Math.abs(z)<width;
    if(x<15) return Math.abs(z)<width;
    if(x<20) return Math.abs(z)<2.45;
    return landingOpen(false)&&x<23.87&&Math.abs(z)<1.43;
  };
  const obstacles=crystalPositions.map(([x,z,h])=>[x,z,h*.28]);
  for(const x of [43.1,45.65]) for(const z of [-2.42,2.42]) obstacles.push([x,z,.39]);
  const bottomInside=(x,z)=>x<24?landingOpen(true)&&x>20.13&&Math.abs(z)<1.43:
    shoreWalkable(x,z)&&!obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r);
  const resolve=(x,z,c,domain)=>{
    const [a,b]=local(x,z),[ox,oz]=local(c.posX,c.posZ);
    const [u,v]=moveWithRadius(a,b,ox,oz,domain);
    return [G.originX+u,G.originZ+v];
  };
  const lower={zone:()=> 'ГРОТ ПРЕЛОМЛЕНИЙ · СЕРЕБРЯНОЕ ОЗЕРО',floor:()=>low,
    move:(x,z,c)=>resolve(x,z,c,bottomInside)};
  const riding={riding:true,zone:()=> 'ГРОТ ПРЕЛОМЛЕНИЙ · ШАХТА',floor:()=>carY,
    move:(_x,_z,c)=>[c.posX,c.posZ]};
  function upperMove(x,z,c) {
    return resolve(x,z,c,(a,b)=>a<0&&!doorClear()?a>.28:upperInside(a,b));
  }
  function isUpperPosition(x,z) {
    const [a,b]=local(x,z);return a>=0&&a<24&&Math.abs(b)<2.46;
  }
  function enters(x,z) {
    const [a,b]=local(x,z);return doorClear()&&a>=-.29&&a<2&&Math.abs(b)<=width-.28;
  }
  function start(lowDestination,ctx,onboard) {
    if(ride||dockedLow===lowDestination) return;
    if(onboard) {
      if(!ctx?.controller) return;
      rider=ctx.controller;
      rider.velX=rider.velZ=0;
      rider.movementLayer=riding;
    }
    ride={start:now,toLow:lowDestination,audio:ctx?.audio,last:-1};
  }
  const actions=[{
    id:'grotto-service-door',x:G.originX-.14,y:G.entryY+1.42,z:G.originZ,radius:1.98,maxDy:1.03,minDot:.60,
    prompt:()=>door.open?'ЗАКРЫТЬ ДВЕРЬ В ГРОТ':'ОТКРЫТЬ ДВЕРЬ В ГРОТ',
    isEnabled:()=>now-door.start>=.66,
    activate(ctx){
      if(now-door.start<.66) return;
      const p=ctx?.player;
      if(door.open&&p&&Math.abs(p.x-G.originX)<.48) {
        ctx?.toast?.('ОСВОБОДИТЕ ПРОХОД');return;
      }
      door={open:!door.open,start:now};ctx?.audio?.playCounterweight?.('release');
    },
  },{
    id:'grotto-lift-travel',x:G.originX+23.1,z:G.originZ-1.10,getY:()=>carY+1.25,radius:3.1,maxDy:.95,minDot:.59,
    prompt:()=>dockedLow?'ПОДНЯТЬСЯ К ТУННЕЛЮ':'СПУСТИТЬСЯ К ОЗЕРУ',
    isEnabled:p=>!ride&&p&&p.x>G.originX+20.32&&p.x<G.originX+23.67&&Math.abs(p.z-G.originZ)<1.17,
    activate(ctx){if(this.isEnabled(ctx?.player)) start(!dockedLow,ctx,true);},
  }];
  for(const side of [false,true]) actions.push({
    id:`grotto-lift-call-${side?'lake':'tunnel'}`,x:G.originX+(side?24.44:19.3),z:G.originZ+(side?-1.26:1.39),
    y:(side?low:top)+1.1,radius:1.65,maxDy:1.0,minDot:.64,prompt:'ВЫЗВАТЬ ПОДЪЁМНИК',
    isEnabled:()=>!ride&&dockedLow!==side,activate:ctx=>start(side,ctx,false),
  });
  function update(time) {
    now=time;
    for(let i=0;i<2;i++) {
      const s=i?1:-1;doorNodes[i].position.set(...P(-.19,G.entryY,s*(width*.5+opening()*width)));
    }
    let shutters=[dockedLow?0:1,dockedLow?1:0];
    if(ride) {
      const age=time-ride.start, travel=G.rideTime;
      const lift=smooth((age-.58)/travel);
      carY=ride.toLow?top+(low-top)*lift:low+(top-low)*lift;
      shutters=[0,0];
      shutters[ride.toLow?0:1]=1-smooth(age/.54);
      shutters[ride.toLow?1:0]=smooth((age-.58-travel)/.61);
      const beat=Math.floor(age/.99);
      if(beat!==ride.last) {ride.last=beat;ride.audio?.playCounterweight?.(!beat?'release':age>travel?'seat':'chain');}
      if(age>=travel+1.24) {
        dockedLow=ride.toLow;ride=null;
        if(rider) {rider.floorY=carY;rider.movementLayer=dockedLow?lower:getServiceLayer();rider=null;}
      }
    }
    for(let i=0;i<2;i++) gates[i].position.y=(i?low:top)+shutters[i]*2.87;
    cage.position.set(...P(22,carY,0));
    cable.scaling.y=ceiling-.41-carY-2.67;
  }
  update(0);
  return {stats,actions,update,upperMove,isUpperPosition,enters,
    upperFloor:x=>G.entryY+upperHeight(x-G.originX),lower};
}
