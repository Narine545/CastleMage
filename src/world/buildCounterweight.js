import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { CW as C, counterweightPose } from './counterweightState.js';

export function buildCounterweight(scene,b,mats,colliders,lanterns) {
  const { X, HW, INNER, TOP, LANDING, END, THROAT_Z }=C;
  const {cwWall:wall,cwTreads:stone,cwOak:oak,cwIron:iron,cwBronze:bronze}=b;
  const box=(mat,x,y,z,w,h,d,uv=1.65)=>mat.addBox(X+x,y,z,w,h,d,0,uv,.015);
  const hit=(a,d,z0,z1)=>({type:'box',minX:X+a,maxX:X+d,minZ:z0,maxZ:z1});
  const ledge=(mat,a,d,z0,z1,y,depth=.35)=>box(mat,(a+d)/2,y-depth/2,(z0+z1)/2,d-a,depth,z1-z0);
  const lightDefs=[];
  const addLight=(x,y,z,range,r,g,b,base,fl=.035)=>
    lightDefs.push({x,y,z,range,r,g,b,base,fl,sp:2.4,phase:lightDefs.length*1.7,intensity:base});
  const mid=(THROAT_Z+END)/2, depth=THROAT_Z-END, roof=9.2, base=-13.5;
  for (const s of [-1,1]) box(wall,s*(HW+.48),(roof+base)/2,mid,.96,roof-base,depth,2.2);
  box(wall,0,(roof+base)/2,END-.48,2*HW+1.92,roof-base,.96,2.2);
  ledge(wall,-HW-.96,HW+.96,END-.96,THROAT_Z,base,1.1);
  // Two separately seated roof slabs leave an actual sky slit above the works.
  for(const [a,d] of [[-HW-.96,-.34],[.34,HW+.96]]) ledge(wall,a,d,END-.96,THROAT_Z,roof+.65,.65);
  for(const s of [-1,1]) {
    box(iron,s*.36,roof+.77,mid,.17,.25,depth,1.5);
    // Buttress faces express each structural bay rather than repeating a
    // flat texture on a 23-metre slab. The feet stay behind the walking line.
    for(const z of [-24.8,-30.7,-36.6,-42.5]) {
      box(stone,s*(HW-.14),(roof+base)/2,z,.28,roof-base,.78,2.4);
      box(stone,s*(HW-.24),7.36,z,.48,.49,1.0,1.65);
      box(oak,s*(HW/2+.24),8.88,z,HW-.48,.56,.42,2.5);
    }
  }
  // The blind end is braced across the bridge guides and finished with
  // courses of dressed blocks at the beam seats.
  for(const x of [-4.1,0,4.1]) box(stone,x,(roof+base)/2,END+.17,.86,roof-base,.34,2.3);
  for(const y of [-8.9,-1.7,5.5]) box(stone,0,y,END+.07,2*HW,.32,.14,2.1);

  ledge(stone,-C.DOOR_HW,C.DOOR_HW,THROAT_Z,C.DOOR_Z,0);
  ledge(stone,-HW,HW,TOP,THROAT_Z,0,.65);
  // Park the two original leaves open; hinges sit on the exterior jambs.
  for(const s of [-1,1]) {
    const x=s*(C.DOOR_HW-.08), z=THROAT_Z-.80;
    box(oak,x,1.78,z,.17,3.55,1.55,1.3);
    for(const y of [.52,1.78,2.99]) {
      box(iron,x-s*.09,y,z,.055,.12,1.49);
      box(bronze,x,y,THROAT_Z-.055,.25,.19,.22);
    }
    colliders.push(hit(x-.09,x+.09,THROAT_Z-1.59,THROAT_Z-.03));
  }
  const stairRun=(TOP-LANDING)/C.STEPS, riser=C.DROP/C.STEPS;
  for(const s of [-1,1]) {
    const a=s<0?-HW:INNER, d=s<0?-INNER:HW;
    for(let i=0;i<C.STEPS;i++) {
      const z=TOP-i*stairRun;
      ledge(stone,a,d,z-stairRun,z,-i*riser,.35);
    }
    ledge(stone,a,d,END,LANDING,-C.DROP,.64);
    for(let i=0;i<=12;i++) {
      const z=TOP-i*2*stairRun, y=-i*2*riser;
      box(iron,s*INNER,y+.50,z,.085,1.10,.085);
      box(bronze,s*INNER,y+1.055,z,.112,.095,.112);
    }
    const rail=(z,y)=>[X+s*INNER,y,z];
    for(const dy of [.5,1.01]) iron.addStrut(rail(TOP,dy),rail(LANDING,-C.DROP+dy),.037,.037,8,1.6);
    for(const z of [-29.2,-35,-40.9]) {
      const y=-Math.min(4.2,(TOP-z)*.30);
      const x=X+s*(HW-.32);
      box(iron,s*(HW-.17),y+1.9,z,.33,.58,.33);
      box(bronze,s*(HW-.17),y+2.22,z,.39,.09,.39);
      for(const dz of [-.17,.17]) box(iron,s*(HW-.33),y+2.43,z+dz,.042,.29,.042);
      box(iron,s*(HW-.30),y+2.56,z,.35,.075,.36);
      lanterns.push([x,y+2.35,z]);
      addLight(x-s*.23,y+2.35,z,8.6,1,.72,.43,1.8);
    }
  }
  // Cool wash from the open slit, grounded directly under the roof opening.
  addLight(X,8.65,-36.6,17,.56,.68,.93,2.1,.013);
  addLight(X,8.65,-27.6,14,.54,.68,.99,1.45,.011);
  // Service log fixed to a chest-high tilted reading stand.
  box(oak,-4.8,.47,-25.2,.14,.94,.16);
  box(bronze,-4.8,1,-25.2,.67,.42,.085);
  for (const dy of [-.12,-.04,.04,.12]) box(iron,-4.8+dy*.33,1+dy,-25.152,.43,.018,.014);
  colliders.push(hit(-5.1,-4.5,-25.35,-25.05));
  for(let i=0;i<=8;i++) box(iron,-INNER+i*INNER/4,.52,TOP,.09,1.14,.09);
  for(const y of [.48,1.05]) box(iron,0,y,TOP,INNER*2,.075,.078);
  colliders.push(hit(-INNER,INNER,LANDING,TOP),hit(-INNER,INNER,END,END+.6));
  const gap={...hit(-INNER,INNER,END+.6,LANDING),tag:'counterweight-undocked'};
  colliders.push(gap);

  for(let i=0;i<=8;i++) box(iron,-INNER+i*INNER/4,-C.DROP+.52,END+.57,.09,1.07,.09);
  for(const y of [.48,1.01]) box(iron,0,-C.DROP+y,END+.57,2*INNER,.075,.078);
  const zBridge=(END+.6+LANDING)/2, zWeight=-33.2;
  const bridge=new TransformNode('cw-lift-deck',scene), weight=new TransformNode('cw-ballast-carriage',scene);
  bridge.position.set(X,0,zBridge); weight.position.set(X,0,zWeight);
  const stats={dynamicTriangles:0,dynamicDrawCalls:0};
  function moving(parent,name,mat,emit) {
    const g=new GeoBuilder(name,null); emit(g); g.toMesh(scene,mat).parent=parent;
    stats.dynamicTriangles+=g.triangleCount; stats.dynamicDrawCalls++;
  }
  moving(bridge,'cw-planked-drawbridge',mats.cwOak,g=>{
    for(let i=0;i<13;i++) g.addBox(-3.6+i*.60,-.108,0,.592,.216,2.8,0,1.18,.02);
    for(const z of [-1.14,1.14]) g.addBox(0,-.31,z,7.8,.31,.28,0,1.5,.02);
  });
  moving(bridge,'cw-platform-ironwork',mats.cwIron,g=>{
    for(const z of [-1.35,1.35]) {
      g.addBox(0,.92,z,7.8,.095,.075,0,1.65);
      for(const x of [-3.72,-1.86,0,1.86,3.72]) g.addBox(x,.46,z,.08,.92,.08);
    }
  });
  moving(weight,'cw-granite-ballast',mats.cwBallast,g=>{
    for(let i=0;i<4;i++) g.addBox(0,-.89+i*.60,0,3.0,.584,2.05,0,1.48,.04);
  });
  moving(weight,'cw-cage-straps',mats.cwIron,g=>{
    for(const x of [-1.44,1.44]) for(const z of [-1.0,1.0]) g.addBox(x,0,z,.16,2.64,.16);
    for(const y of [-1.2,1.2]) {
      for(const z of [-1.06,1.06]) g.addBox(0,y,z,3.12,.19,.10);
      for(const x of [-1.55,1.55]) g.addBox(x,y,0,.1,.19,2.12);
    }
  });
  // Four timber guide posts support a shaft and two bronze sheaves.
  for(const z of [zWeight,zBridge]) for(const s of [-1,1]) {
    const x=s*(z===zWeight?1.78:4.1);
    const postZ=z===zWeight ? z : END+.35;
    box(oak,x,-1.95,postZ,.32,18.7,.42,2.6);
    for(const y of [-7,-2,3,6.75]) box(iron,x,y,postZ,.35,.18,.45);
  }
  for(const z of [zWeight,zBridge]) {
    box(oak,0,7.65,z,2*HW,.56,.62,2.9);
    for(const x of [-2.9,2.9]) box(bronze,x,7.24,z,.36,.36,.44);
  }
  const axisY=6.92, drumsZ=(zWeight+zBridge)/2;
  oak.addStrut([X-3.4,axisY,drumsZ],[X+3.4,axisY,drumsZ],.22,.22,14,1.9);
  for(const s of [-1,1]) {
    box(oak,s*3.52,7.24,drumsZ,.38,.49,zWeight-zBridge+1.2);
    box(bronze,s*3.37,axisY,drumsZ,.22,.53,.53);
  }
  const axle=new TransformNode('cw-sheaves',scene); axle.position.set(X,axisY,drumsZ);
  moving(axle,'cw-spoked-wheels',mats.cwBronze,g=>{
    for(const x of [-2.9,2.9]) {
      for(let i=0;i<32;i++) {
        const a=i*Math.PI/16, d=(i+1)*Math.PI/16;
        g.addStrut([x,.74*Math.cos(a),.74*Math.sin(a)],[x,.74*Math.cos(d),.74*Math.sin(d)],.077,.077,6);
        if(i%4===0) g.addStrut([x,0,0],[x,.73*Math.cos(a),.73*Math.sin(a)],.054,.054,7);
      }
    }
  });
  for(const x of [-2.9,2.9]) for(const z of [zWeight,zBridge]) {
    iron.addStrut([X+x,axisY+.74,drumsZ],[X+x,axisY+.74,z],.031,.031,8,1.2);
    iron.addStrut([X+x,axisY+.74,z],[X+x,axisY,z],.031,.031,8);
  }
  const cables=[];
  for(const z of [zWeight,zBridge]) for (const x of [-2.9,2.9]) {
    const node=new TransformNode('cw-running-line',scene); node.position.set(X+x,axisY,z);
    moving(node,'cw-vertical-chain',mats.cwIron,g=>g.addStrut([0,0,0],[0,-1,0],.034,.034,8,.7));
    cables.push([node,z===zWeight]);
  }
  for(const s of [-1,1]) moving(weight,'cw-ballast-spreader',mats.cwIron,g=>
    g.addStrut([s*1.25,1.23,0],[s*2.9,1.48,0],.075,.075,8));

  // Matching physical safety stops remain down until the bridge is seated.
  const stops=[];
  for(const s of [-1,1]) {
    const stop=new TransformNode('cw-safety-stop',scene); stop.position.set(X+s*INNER,-C.DROP,zBridge);
    moving(stop,'cw-stop-grille',mats.cwIron,g=>{
      for(const z of [-1.26,-.63,0,.63,1.26]) g.addBox(0,.60,z,.062,1.22,.062);
      g.addBox(0,1.24,0,.08,.08,2.65);g.addBox(0,.12,0,.075,.075,2.65);
    }); stops.push(stop);
  }
  const lx=-6.2,lz=-42.25;
  box(stone,lx,-C.DROP+.32,lz,.64,.64,.67);
  box(bronze,lx,-C.DROP+.68,lz,.55,.12,.52);
  colliders.push(hit(lx-.32,lx+.32,lz-.34,lz+.34));
  const lever=new TransformNode('cw-brake',scene); lever.position.set(X+lx,-C.DROP+.75,lz);
  moving(lever,'cw-brake-lever',mats.cwBronze,g=>{
    g.addStrut([0,0,0],[0,.57,0],.039,.039,10);
    g.addStrut([0,.57,-.115],[0,.57,.115],.064,.064,12);
  });
  let now=0,start=null,sound,beat=0;
  const beats=[.04,.85,1.95,3.12,4.26,5.36,6.45,C.SECONDS];
  const action={id:'counterweight_brake',x:X+lx+.12,y:-C.DROP+1.18,z:lz,radius:1.75,maxDy:.83,
    prompt:'ОТПУСТИТЬ ТОРМОЗ ПРОТИВОВЕСА',isEnabled:()=>start===null,
    activate({audio}={}) {if(start===null){start=now;sound=audio;}}};
  function update(time) {
    now=time;
    const elapsed=start===null?0:time-start, pose=counterweightPose(elapsed);
    bridge.position.y=pose.bridgeY; weight.position.y=pose.weightY;
    axle.rotation.x=(pose.bridgeY+C.DROP+C.LIFT_TRAVEL)/.74;
    lever.rotation.z=start===null?-.48:Math.min(1,elapsed*2)*.98-.48;
    for(const [node,isWeight] of cables) node.scaling.y=axisY-(isWeight?pose.weightY+1.48:pose.bridgeY+.24);
    for(const stop of stops) stop.position.y=-C.DROP+(pose.latched?Math.min(1,(elapsed-C.SECONDS)/.55)*2:0);
    gap.enabled=elapsed<C.SECONDS+.55;
    while(beat<beats.length && elapsed>=beats[beat]) {
      if(elapsed-beats[beat]<.30) sound?.playCounterweight?.(beat===0?'release':beat===beats.length-1?'seat':'chain');
      beat++;
    }
  }
  update(0);
  return {action,update,lightDefs,stats};
}
