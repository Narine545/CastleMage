import { buildBuriedShell } from './castle/buriedShell.js';
import { GROTTO } from './grottoState.js';
import { buildCrystalGrotto } from './buildCrystalGrotto.js';
import { buildCounterweightService, serviceWalkable, servicePipeClear, SERVICE } from './counterweightService.js';
import { addCounterweightDecals } from './counterweightDecals.js';
import { buildCounterweightProps } from './counterweightProps.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { buildCounterweightTunnel } from './buildCounterweightTunnel.js';
import { CW as C, counterweightPose } from './counterweightState.js';

export function buildCounterweight(scene,b,mats,colliders,lanterns,waterSupply={enabled:true}) {
  const { X, HW, INNER, TOP, LANDING, END, THROAT_Z }=C;
  const guide=b.cwGuide,service=b.cwService;
  const {cwWall:wall,cwTreads:stone,cwOak:oak,cwIron:iron,cwBronze:bronze}=b;
  const startCollider=colliders.length, startLamp=lanterns.length;
  const buckets=['cwSumpJet','cwPipeBronze','cwPipeIron','cwCisternStone','cwSumpWater','cwGrate','cwServiceMasonry','cwWorkTraces','cwGuide','cwService','cwWall','cwTreads','cwOak','cwIron','cwBronze','cwBallast','cwRibs'];
  const starts=buckets.map(k=>b[k]?.positions.length??0);
  const movingRoom=new TransformNode('cw-chamber-origin',scene);
  movingRoom.position.set(0,C.Y_SHIFT,C.Z_SHIFT);
  const box=(mat,x,y,z,w,h,d,uv=1.65)=>mat.addBox(X+x,y,z,w,h,d,0,uv,.015);
  const hit=(a,d,z0,z1)=>({type:'box',minX:X+a,maxX:X+d,minZ:z0,maxZ:z1});
  const ledge=(mat,a,d,z0,z1,y,depth=.35)=>box(mat,(a+d)/2,y-depth/2,(z0+z1)/2,d-a,depth,z1-z0);
  const lightDefs=[];
  const addLight=(x,y,z,range,r,g,b,base,fl=.035)=>
    lightDefs.push({x,y,z,range,r,g,b,base,fl,sp:2.4,phase:lightDefs.length*1.7,intensity:base});
  const mid=(THROAT_Z+END)/2, depth=THROAT_Z-END, roof=9.2, base=-13.5;
  const wellDeck=-C.DROP-C.LIFT_TRAVEL, rear=END+1.48, front=LANDING;
  const zBridge=(rear+front)/2, halfDeck=(front-rear)/2, zWeight=-33.2;
  for (const s of [-1,1]) box(wall,s*(HW+.48),(roof+base)/2,mid,.96,roof-base,depth,2.2);
  const doorH=2.42, doorwayTop=wellDeck+doorH, doorwayW=SERVICE.throat;
  const backWidth=HW+.96-doorwayW;
  for(const s of [-1,1]) box(wall,s*(doorwayW+backWidth*.5),(roof+base)*.5,END-.48,backWidth,roof-base,.96,2.2);
  box(wall,0,(roof+doorwayTop)*.5,END-.48,doorwayW*2,roof-doorwayTop,.96,2.2);
  // Threshold pavers own this top face; leaving both faces causes z-fighting.
  wall.addBox(X,(base+wellDeck)*.5,END-.48,doorwayW*2,wellDeck-base,.96,0,2.2,.015,47);
  ledge(wall,-HW-.96,HW+.96,END-.96,THROAT_Z,base,1.1);
  // Two separately seated roof slabs leave an actual sky slit above the works.
  for(const [a,d] of [[-HW-.96,-.34],[.34,HW+.96]]) ledge(wall,a,d,END-.96,THROAT_Z,roof+.65,.65);
  for(const s of [-1,1]) {
    box(iron,s*.36,roof+.77,mid,.17,.25,depth,1.5);
    // Buttress faces express each structural bay rather than repeating a
    // flat texture on a 23-metre slab. The feet stay behind the walking line.
    for(const z of [-24.8,-30.7,-36.6,-42.5]) {
      box(b.cwRibs,s*(HW-.14),(roof+base)/2,z,.28,roof-base,.78,2.4);
      box(b.cwRibs,s*(HW-.24),7.36,z,.48,.49,1.0,1.65);
      box(oak,s*(HW/2+.24),8.88,z,HW-.48,.56,.42,2.5);
    }
  }
  // The blind end is braced across the bridge guides and finished with
  // courses of dressed blocks at the beam seats.
  for(const x of [-4.1,4.1]) box(b.cwRibs,x,(roof+base)/2,END+.17,.86,roof-base,.34,2.3);
  const cap=doorwayTop+.33;
  box(b.cwRibs,0,(roof+cap)*.5,END+.17,.86,roof-cap,.34,2.3);
  for(const y of [-1.7,5.5]) box(b.cwRibs,0,y,END+.07,2*HW,.32,.14,2.1);
  for(const s of [-1,1]) box(b.cwRibs,s*(HW+1.17)*.5,wellDeck,END+.07,HW-1.17,.28,.14,2.1);

  ledge(stone,-HW,HW,TOP,THROAT_Z,0,.65);
  function lamp(s,wallX,y,z) {
    const x=s*(wallX-.36), cx=X+x;
    box(iron,s*(wallX-.055),y+.03,z,.11,.64,.26,.8);
    iron.addStrut([X+s*(wallX-.07),y-.28,z],[cx,y-.20,z],.033,.033,8,.64);
    iron.addStrut([X+s*(wallX-.07),y+.33,z],[cx,y+.38,z],.024,.024,8,.64);
    iron.addLathe(cx,y-.236,z,[[.075,0],[.16,.065],[.153,.094],[.113,.108]],8,{uvScaleV:.45});
    bronze.addLathe(cx,y-.143,z,[[.147,0],[.148,.038]],8,{uvScaleV:.36});
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      iron.addStrut([cx+.137*Math.cos(a),y-.11,z+.137*Math.sin(a)],
        [cx+.105*Math.cos(a),y+.212,z+.105*Math.sin(a)],.013,.013,6,.55);
    }
    iron.addLathe(cx,y+.195,z,[[.175,0],[.18,.045],[.092,.14],[.043,.171]],8,{uvScaleV:.42});
    bronze.addLathe(cx,y+.36,z,[[.043,0],[.032,.056],[.016,.072]],8);
    lanterns.push([cx,y-.105,z,.15]);
    addLight(cx-s*.18,y+.05,z,7.9,1,.70,.43,1.52);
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
      lamp(s,HW,y+2.24,z);
    }
  }
  // Cool wash from the open slit, grounded directly under the roof opening.
  addLight(X,8.65,-36.6,17,.56,.68,.93,2.1,.013);
  addLight(X,8.65,-27.6,14,.54,.68,.99,1.45,.011);
  // A maintenance lamp gives the wall-foot and sump just enough definition.
  lamp(1,HW,base+1.91,-34.75);
  for(const x of [-.43,.43]) box(b.cwRibs,x,base+.12,-33.2,.20,.24,7.2,1.04);
  for(let i=0;i<18;i++) box(iron,0,base+.065,-36.58+i*.40,.71,.09,.045,.8);
  // The lower posts bear on masonry shoes seated on the visible shaft bed.
  for(const [x,z] of [[-1.98,-33.2],[1.98,-33.2],[-4.1,END+.35],[4.1,END+.35]]) {
    const back=z<-40;
    box(b.cwRibs,x,base+.35,z+(back ? .27 : 0),1.08,.70,back?1.08:1.43,1.35);
    box(iron,x,base+.745,z,.63,.15,.67,.78);
    box(oak,x,base+1.48,z,.32,1.36,.42,1.5);
    if(back) {
      box(oak,x,7.48,z-.22,.48,.25,.79,1.0);
      box(iron,x,7.23,z-.22,.40,.16,.70,.78);
    }
  }
  // Service log fixed to a chest-high tilted reading stand.
  box(oak,-4.8,.48,-25.23,.16,.96,.19,1.2);
  box(b.cwRibs,-4.8,.10,-25.23,.37,.20,.34,.85);
  box(iron,-4.8,1.02,-25.23,.73,.48,.108,.9);
  box(bronze,-4.8,1.02,-25.167,.64,.394,.026,.79);
  for(const dx of [-.275,.275]) for(const dy of [-.15,.15])
    bronze.addStrut([X-4.8+dx,1.02+dy,-25.155],[X-4.8+dx,1.02+dy,-25.133],.022,.016,8,.6);
  // Etched Roman tally cuts, not bulky raised strokes.
  for(let i=0;i<4;i++) for(let j=0;j<=i;j++) box(iron,-5.01+i*.127+j*.017,1.055,-25.151,.007,.11,.003,.4);
  colliders.push(hit(-5.1,-4.5,-25.35,-25.05));
  for(let i=0;i<=8;i++) box(iron,-INNER+i*INNER/4,.52,TOP,.09,1.14,.09);
  for(const y of [.48,1.05]) box(iron,0,y,TOP,INNER*2,.075,.078);
  colliders.push(hit(-INNER,INNER,LANDING,TOP),hit(-INNER,INNER,END,rear));
  const gap={...hit(-INNER,INNER,rear,LANDING),tag:'counterweight-undocked'};
  colliders.push(gap);

  for(let i=0;i<=8;i++) box(iron,-INNER+i*INNER/4,-C.DROP+.52,rear-.025,.09,1.07,.09);
  for(const y of [.48,1.01]) box(iron,0,-C.DROP+y,rear-.025,2*INNER,.075,.078);

  const node=name=>{const n=new TransformNode(name,scene); n.parent=movingRoom; return n;};
  const bridge=node('cw-lift-deck'), weight=node('cw-ballast-carriage');
  bridge.position.set(X,0,zBridge); weight.position.set(X,0,zWeight);
  const stats={dynamicTriangles:0,dynamicDrawCalls:0};
  function moving(parent,name,mat,emit) {
    const g=new GeoBuilder(name,null); emit(g); g.toMesh(scene,mat).parent=parent;
    stats.dynamicTriangles+=g.triangleCount; stats.dynamicDrawCalls++;
  }
  moving(bridge,'cw-planked-drawbridge',mats.cwOak,g=>{
    for(let i=0;i<13;i++) g.addBox(-3.6+i*.60,-.108,0,.592,.216,halfDeck*2,0,1.18,.02);
    for(const z of [-halfDeck+.23,halfDeck-.23]) g.addBox(0,-.31,z,7.8,.31,.28,0,1.5,.02);
  });
  moving(bridge,'cw-platform-ironwork',mats.cwIron,g=>{
    const rail=(a,b,z)=>{
      g.addBox((a+b)*.5,.92,z,b-a,.095,.075,0,1.65);
      for(const x of [a,(a+b)*.5,b]) g.addBox(x,.46,z,.08,.92,.08);
    };
    rail(-3.85,3.85,halfDeck-.045);
    rail(-3.85,-1.21,-halfDeck+.045); rail(1.21,3.85,-halfDeck+.045);
  });
  const controlX=2.30, controlZ=halfDeck-.23, hoistEyeY=.26;
  moving(bridge,'cw-cable-deck-anchors',mats.cwGuide,g=>{
    for(const x of [-3.12,3.12]) {
      // The U-shaped eye is riveted into a saddle which spans two cross
      // beams, not simply modelled as a wire stopping above the planks.
      g.addBox(x,.028,0,.34,.056,.66,0,.61,.017);
      g.addBox(x,-.224,0,.26,.138,1.4,0,.67,.017);
      g.addSweptTube(Array.from({length:17},(_,i)=>{
        const a=i*Math.PI/16;return [x+.105*Math.cos(a),.069+.151*Math.sin(a),0];
      }),.027,{sides:9,smooth:true});
      g.addStrut([x,.186,0],[x,hoistEyeY+.056,0],.048,.035,10,.52);
      for(const dx of [-.116,.116]) for(const z of [-.239,.239])
        g.addLathe(x+dx,.054,z,[[.029,0],[.026,.023]],6);
    }
  });
  moving(bridge,'cw-onboard-control-saddle',mats.cwGuide,g=>{
    g.addBox(controlX,.035,controlZ,.31,.070,.35,0,.64,.02);
    g.addBox(controlX,.46,controlZ,.14,.83,.14,0,.69,.024);
    g.addStrut([controlX,.32,controlZ],[controlX+.10,.66,halfDeck-.049],.035,.037,8,.56);
    g.addStrut([controlX,.64,controlZ],[controlX,.64,halfDeck-.052],.043,.043,8,.50);
    g.addBox(controlX,.905,controlZ,.31,.17,.24,0,.53,.025);
    for(const s of [-1,1]) {
      g.addBox(controlX+s*.084,1.022,controlZ,.034,.13,.20,0,.48,.012);
      for(const z of [-.105,.105]) g.addLathe(controlX+s*.106,.068,controlZ+z,[[.027,0],[.021,.019]],6);
    }
  });
  const onboardLever=new TransformNode('cw-onboard-lever-pivot',scene);
  onboardLever.parent=bridge;onboardLever.position.set(controlX,1.025,controlZ);
  moving(onboardLever,'cw-onboard-cranked-lever',mats.cwGuide,g=>{
    g.addStrut([-.106,0,0],[.106,0,0],.041,.041,10,.57);
    g.addSweptTube([[0,0,0],[0,.092,0],[0,.207,-.064],[0,.252,-.064]],.024,{sides:10,smooth:true});
  });
  moving(onboardLever,'cw-onboard-turned-grip',mats.cwOak,g=>{
    g.addStrut([-.086,.25,-.064],[.086,.25,-.064],.041,.041,12,.44);
    for(const x of [-.090,.078]) g.addStrut([x,.25,-.064],[x+.012,.25,-.064],.046,.046,10,.42);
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
    const x=s*(z===zWeight?1.98:4.1);
    const postZ=z===zWeight ? z : END+.35;
    box(oak,x,-1.95,postZ,.32,18.7,.42,2.6);
    for(const y of [-7,-2,3,6.75]) box(iron,x,y,postZ,.35,.18,.45);
    if(z===zWeight) box(guide,x,7.456,postZ,.49,.145,.55,.78);
  }
  const axisY=6.88, drumsZ=(zWeight+zBridge)/2;
  // Separate running lines: rollers at the ends turn each rope vertically;
  // the ballast lines stay INSIDE the two timber uprights.
  const runs=[{z:zWeight,xs:[-1.08,1.08],ballast:true},{z:zBridge,xs:[-3.12,3.12],ballast:false}];
  const cables=[];
  const axle=node('cw-sheaves'); axle.position.set(X,axisY,drumsZ);
  moving(axle,'cw-driving-axle',mats.cwOak,g=>g.addStrut([-3.69,0,0],[3.69,0,0],.20,.20,16,1.7));
  for(const s of [-1,1]) {
    box(oak,s*3.58,7.24,drumsZ,.41,.44,zWeight-zBridge+1.4);
    box(bronze,s*3.52,axisY,drumsZ,.30,.54,.57);
  }
  function wheel(g,x,radius) {
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/12,d=(i+1)*Math.PI/12;
      for(const dx of [-.047,.047]) g.addStrut([x+dx,radius*Math.cos(a),radius*Math.sin(a)],[x+dx,radius*Math.cos(d),radius*Math.sin(d)],.026,.026,6,.52);
      if(i%4===0) g.addStrut([x,0,0],[x,radius*Math.cos(a),radius*Math.sin(a)],.041,.041,7,.57);
    }
    g.addStrut([x-.11,0,0],[x+.11,0,0],radius*.29,radius*.29,12,.66);
  }
  moving(axle,'cw-spoked-wheels',mats.cwGuide,g=>{
    for(const {xs} of runs) for(const x of xs) wheel(g,x,.61);
  });
  for(const {z,xs,ballast} of runs) {
    box(oak,0,7.78,z,2*HW,.57,.63,2.9);
    const sign=Math.sign(z-drumsZ), pulleyZ=z-sign*.31;
    for(const x of xs) {
      box(bronze,x,7.43,pulleyZ,.35,.39,.39,.65);
      const pulley=node('cw-idler');pulley.position.set(X+x,axisY+.30,pulleyZ);
      moving(pulley,'cw-idler-wheel',mats.cwGuide,g=>wheel(g,0,.31));
      iron.addStrut([X+x,axisY+.61,drumsZ],[X+x,axisY+.61,pulleyZ],.028,.028,8,1.12);
      const line=node('cw-running-line'); line.position.set(X+x,axisY+.30,z);
      moving(line,'cw-vertical-rope',mats.cwIron,g=>g.addStrut([0,0,0],[0,-1,0],.028,.028,8,.7));
      cables.push({line,pulley,ballast});
    }
  }
  // The carriage shoes straddle a bolted steel runner screwed onto each
  // upright. The shoe's outer limit is x=1.81; oak starts at x=1.82.
  const rollers=[];
  for(const s of [-1,1]) {
    box(guide,s*1.775,-1.8,zWeight,.09,14.8,.22,.89);
    for(let y=-8.4;y<=5.7;y+=1.07) for(const dz of [-.074,.074])
      bronze.addStrut([X+s*1.73,y,zWeight+dz],[X+s*1.702,y,zWeight+dz],.022,.017,8,.48);
    moving(weight,'cw-carriage-clevis',mats.cwGuide,g=>{
      g.addStrut([s*1.08,1.19,0],[s*1.08,1.48,0],.068,.052,9,.57);
      for(const y of [-.86,.86]) for(const z of [-.15,.15])
        g.addBox(s*1.573,y,z,.294,.13,.108,0,.53,.012);
    });
    for(const y of [-.86,.86]) for(const z of [-.15,.15]) {
      const roller=new TransformNode('cw-guide-roller',scene); roller.parent=weight;
      roller.position.set(s*1.762,y,z);
      moving(roller,'cw-captive-roller',mats.cwGuide,g=>g.addStrut([-.046,0,0],[.046,0,0],.063,.063,14,.57));
      rollers.push(roller);
    }
  }

  // Grilles retract between continuous guide channels and remain seated in
  // them both down and up. The crosshead is above the walking envelope.
  const stops=[];
  for(const s of [-1,1]) {
    const x=s*INNER, deck=-C.DROP;
    for(const dz of [-halfDeck-.006,halfDeck+.006]) {
      const z=zBridge+dz;
      box(iron,x,deck+1.94,z,.14,3.88,.13,.83);
      colliders.push(hit(x-.07,x+.07,z-.065,z+.065));
      for(const y of [.18,1.93,3.65]) box(bronze,x,deck+y,z,.17,.11,.16,.62);
    }
    box(oak,x,deck+3.92,zBridge,.23,.23,2*halfDeck+.14,1.25);
    const stop=node('cw-safety-stop'); stop.position.set(X+x,deck,zBridge);
    moving(stop,'cw-stop-grille',mats.cwIron,g=>{
      for(const z of [-.91,-.46,0,.46,.91].map(p=>p*halfDeck)) g.addBox(0,.60,z,.045,1.16,.053);
      for(const y of [.06,1.18]) g.addBox(0,y,0,.075,.071,halfDeck*1.94);
    }); stops.push(stop);
  }
  const lx=-6.2,lz=-42.25,y0=-C.DROP;
  box(b.cwRibs,lx,y0+.13,lz,.65,.26,.69,1.17);
  box(b.cwRibs,lx,y0+.41,lz,.51,.34,.54,1.17);
  box(iron,lx,y0+.615,lz,.59,.105,.62,.78);
  for(const dx of [-.225,.225]) for(const dz of [-.24,.24])
    bronze.addLathe(X+lx+dx,y0+.66,lz+dz,[[.037,0],[.029,.026]],6);
  addCounterweightDecals(b.cwWorkTraces,X,HW,lx,y0,lz);
  // Ratchet quadrants and saddle of the pivot; centered lever swings clear
  // between the two cheeks instead of disappearing through a solid plate.
  const pivot=y0+.83;
  for(const s of [-1,1]) {
    const z=lz+s*.112;
    box(iron,lx,y0+.741,z,.37,.20,.064,.77);
    const tooth=i=>{const a=-1+i*.18;return [X+lx+.257*Math.sin(a),pivot+.257*Math.cos(a),z];};
    for(let i=0;i<11;i++) {
      iron.addStrut(tooth(i),tooth(i+1),.035,.035,7,.7);
      const t=tooth(i);
      box(bronze,t[0]-X,t[1]+.037,z,.018,.028,.065,.6);
    }
    bronze.addStrut([X+lx,pivot,z-.053],[X+lx,pivot,z+.053],.066,.066,10,.64);
  }
  colliders.push(hit(lx-.325,lx+.325,lz-.345,lz+.345));
  const lever=node('cw-brake'); lever.position.set(X+lx,pivot,lz);
  moving(lever,'cw-brake-lever',mats.cwIron,g=>{
    g.addStrut([0,0,-.135],[0,0,.135],.045,.045,10,.65);
    g.addStrut([0,0,0],[0,.53,0],.045,.026,10,.73);
  });
  moving(lever,'cw-oak-brake-grip',mats.cwOak,g=>{
    g.addStrut([0,.54,-.117],[0,.54,.117],.049,.049,12,.42);
    g.addStrut([0,.54,-.13],[0,.54,-.11],.054,.054,10,.36);
    g.addStrut([0,.54,.11],[0,.54,.13],.054,.054,10,.36);
  });

  // The cage's lower berth is level with this service landing. An old
  // inspection door marks the route out of the bastion without opening a void.
  ledge(stone,-INNER,INNER,END,rear,wellDeck,.49);
  stone.addBox(X,wellDeck-.16,END-.48,doorwayW*2,.32,.96,0,1.45,0);
  ledge(b.cwRibs,-INNER,INNER,END+.22,END+.45,wellDeck-.49,.22);
  for(const s of [-1,1]) {
    const x=s*(INNER+.078);
    for(const z of [END+.30,rear,front-.06]) {
      box(guide,x,wellDeck+.48,z,.085,1.02,.085,.69);
      box(b.cwRibs,x,wellDeck-.29,z,.23,.61,.26,1.0);
    }
    for (const y of [.44,.96]) box(guide,x,wellDeck+y,(END+.30+front)/2,.081,.084,front-END-.30,.84);
    // Spare ballast blocks and braked guide shoes left on floor skids.
    for(const dz of [-.55,.15,.87]) {
      box(b.cwBallast,s*3.06,base+.32,-34.7+dz,.75,.49,.64,.73);
      box(oak,s*3.06,base+.045,-34.7+dz,.90,.09,.67,.75);
    }
  }
  box(b.cwRibs,0,doorwayTop+.165,END+.114,2.29,.33,.22,1.08);
  for(const s of [-1,1]) box(b.cwRibs,s*1.04,wellDeck+doorH*.5,END+.107,.23,doorH,.215,1.07);
  const doorFace=END-.47;
  const serviceDoor=node('cw-service-door-hinge');
  serviceDoor.position.set(X-.915,wellDeck,doorFace);
  moving(serviceDoor,'cw-service-door-timber',mats.cwService,g=>
    g.addBox(.915,doorH*.5,0,1.83,doorH-.013,.083,0,1.2,.006));
  moving(serviceDoor,'cw-service-door-ironwork',mats.cwGuide,g=>{
    for (const s of [-1,1]) {
      for(const y of [.31,1.90]) g.addBox(.915,y,s*.047,1.79,.105,.029,0,.67,.005);
      g.addBox(1.555,1.01,s*.054,.19,.27,.039,0,.64,.008);
      g.addStrut([1.52,1.025,s*.077],[1.60,1.025,s*.13],.024,.024,9,.46);
    }
  });
  const master=buildCounterweightService(b,box,wellDeck,addLight,lanterns);
  const waterWheel=node('cw-water-main-wheel');
  waterWheel.position.set(X+master.x,wellDeck+master.y,master.z);
  moving(waterWheel,'cw-water-main-handwheel',mats.cwPipeBronze,master.emit);
  let wheelAngle=0;
  for(const x of [-2.25,2.25]) {
    const z=END+.14,y=wellDeck+1.68;
    // Two rigid signal lamps bolted to the return wall of the well.
    box(iron,x,y+.05,END+.018,.17,.42,.066,.68);
    iron.addStrut([X+x,y-.12,END+.018],[X+x,y-.12,z],.030,.024,6);
    iron.addLathe(X+x,y-.18,z,[[.06,0],[.137,.09],[.122,.12]],8);
    iron.addLathe(X+x,y+.19,z,[[.14,0],[.13,.06],[.05,.15]],8);
    for(const dx of [-.095,.095]) box(guide,x+dx,y+.066,z,.029,.255,.039,.55);
    lanterns.push([X+x,y-.06,z,.14]);
    addLight(X+x,y+.08,z+.37,5.8,1,.72,.46,1.46);
  }
  box(guide,-2.72,wellDeck+.48,END+.27,.23,.96,.22,.81);
  box(bronze,-2.72,wellDeck+1,END+.285,.30,.20,.26,.67);
  box(iron,-2.72,wellDeck+1.035,END+.431,.105,.083,.036,.44);
  buildCounterweightProps({b,box,hit,colliders,X,HW,drop:C.DROP});

  // Chamber plans are kept in their own datum; the tunnel stays in world
  // coordinates so the old Hall portal is unmodified.
  for(let j=0;j<buckets.length;j++) {
    const positions=b[buckets[j]]?.positions;
    if(!positions) continue;
    for(let i=starts[j];i<positions.length;i+=3) { positions[i+1]+=C.Y_SHIFT; positions[i+2]+=C.Z_SHIFT; }
  }
  for(let i=startCollider;i<colliders.length;i++) { colliders[i].minZ+=C.Z_SHIFT;colliders[i].maxZ+=C.Z_SHIFT; }
  for(let i=startLamp;i<lanterns.length;i++) { lanterns[i][1]+=C.Y_SHIFT;lanterns[i][2]+=C.Z_SHIFT; }
  for(const l of lightDefs) { l.y+=C.Y_SHIFT;l.z+=C.Z_SHIFT; }
  buildCounterweightTunnel(b,colliders,lamp);
  buildBuriedShell(b.castleFooting);
  let now=0, atTop=false, trip=null, rider=null, sound=null, beat=0, doorStart=null, doorOpen=false, wasOpened=false;
  let bridgeY=wellDeck, gate=0;
  const closeTime=.64, openTime=.55;
  const zWorld=zBridge+C.Z_SHIFT, rearWorld=rear+C.Z_SHIFT;
  const beats=[.04,.85,1.95,3.12,4.26,5.36,6.45,C.SECONDS];
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const grotto=mats.grottoSchist?buildCrystalGrotto(scene,mats,addLight,()=>lowerLayer):null;
  const lowerLayer={
    floor:(x)=>grotto&&Number.isFinite(x)?grotto.upperFloor(x):wellDeck+C.Y_SHIFT,
    softenSteps:(x,z)=>grotto?.isUpperPosition(x,z)&&x>=GROTTO.originX+GROTTO.rampStart-.33&&x<=GROTTO.originX+GROTTO.rampEnd+.42,
    zone:(x,z)=>grotto?.isUpperPosition(x,z)?'ГРОТ ПРЕЛОМЛЕНИЙ · ВЕРХНИЙ ПОДХОД':z<END+C.Z_SHIFT-.96 ? 'ТЕХНИЧЕСКИЕ ТОННЕЛИ' : 'ПАЛАТА ПРОТИВОВЕСОВ · СЛУЖЕБНЫЙ ЯРУС',
    crouchLimit(x,z) {
      if(z>=END+C.Z_SHIFT+.28 || grotto?.isUpperPosition(x,z)) return 0;
      return servicePipeClear(x-X,z-C.Z_SHIFT,.28,1.80) ? 0 : .82;
    },
    move(x,z,c) {
      const r=.28, down=!atTop&&!trip;
      // At the lower level 2D upper-stair colliders are on a different floor.
      // The berth itself stays accessible even when the platform is away.
      const threshold=END+C.Z_SHIFT+r;
      if(grotto&&(grotto.isUpperPosition(c.posX,c.posZ)||grotto.enters(x,z))) return grotto.upperMove(x,z,c);
      // A closed door separates the two sides, but does not freeze the player
      // who closed it from inside the service loop.
      const onServiceSide=c.posZ<END+C.Z_SHIFT-.47;
      if((onServiceSide||doorOpen&&now-doorStart>=.78) && (z<threshold || c.posZ<threshold)) {
        const allowed=(px,pz)=>{
          if(grotto&&!grotto.doorLeafClear(px,pz,r)) return false;
          if(onServiceSide&&(!doorOpen||now-doorStart<.78)&&pz>END+C.Z_SHIFT-.47-r) return false;
          return pz>=threshold
          ? Math.abs(px-X)<INNER-r
          : serviceWalkable(px-X,pz-C.Z_SHIFT,r,1.80-(c.crouchDrop??0));
        };
        if(allowed(x,z)) return [x,z];
        if(allowed(c.posX,z)) return [c.posX,z];
        if(allowed(x,c.posZ)) return [x,c.posZ];
        return [c.posX,c.posZ];
      }
      x=clamp(x,X-INNER+r,X+INNER-r);
      z=clamp(z,END+C.Z_SHIFT+r,down?front+C.Z_SHIFT-r:rearWorld-r);
      if (down && z>rearWorld-r && Math.abs(x-X)>1.21-r && z<rearWorld+r) z=rearWorld+(c.posZ>rearWorld?r:-r);
      if(Math.abs(x-(X-2.72))<r+.15 && z<END+C.Z_SHIFT+.43+r) return [c.posX,c.posZ];
      return [x,z];
    },
  };
  const rideLayer={
    riding:true, floor:()=>bridgeY+C.Y_SHIFT,
    zone:()=> 'ПАЛАТА ПРОТИВОВЕСОВ · ПОДЪЁМНИК',
    move(_x,_z,c) {return [c.posX,c.posZ];},
  };
  function begin({audio,controller}={},onboard=false) {
    if(trip) return;
    if(onboard) {
      if(!controller) return;
      rider=controller;
      rider.velX=rider.velZ=0;
      rider.movementLayer=rideLayer;
    }
    trip={start:now,up:!atTop}; sound=audio;beat=0;
  }
  const action={id:'counterweight_brake',x:X+lx+.12,y:C.Y_SHIFT-C.DROP+1.18,z:lz+C.Z_SHIFT,radius:1.75,maxDy:.83,
    prompt:()=>atTop?'ОПУСТИТЬ МОСТ':'ПОДНЯТЬ МОСТ',isEnabled:()=>!trip,activate:ctx=>begin(ctx)};
  const board={id:'counterweight_ride',x:X+2.30,z:zWorld+halfDeck-.23,
    getY:()=>bridgeY+C.Y_SHIFT+1.26,radius:1.95,maxDy:.92,
    prompt:()=>atTop?'СПУСТИТЬСЯ НА ПОДЪЁМНИКЕ':'ПОДНЯТЬСЯ НА ПОДЪЁМНИКЕ',
    isEnabled:p=>!trip && !!p && Math.abs(p.x-X)<INNER-.27 && p.z>rearWorld+.04 && p.z<front+C.Z_SHIFT-.08,
    activate:ctx=>{if(board.isEnabled(ctx?.player))begin(ctx,true);}};
  const call={id:'counterweight_lower_call',x:X-2.72,y:wellDeck+C.Y_SHIFT+1.035,z:END+C.Z_SHIFT+.43,
    radius:1.65,maxDy:.83,prompt:'ВЫЗВАТЬ ПОДЪЁМНИК ВНИЗ',isEnabled:()=>atTop&&!trip,activate:ctx=>{if(atTop)begin(ctx);}};
  const serviceEntry={id:'counterweight_service_entry',x:X,z:END+C.Z_SHIFT-.17,
    y:wellDeck+C.Y_SHIFT+1.18,radius:2.50,maxDy:1.05,minDot:.64,
    prompt:()=>doorOpen?'ЗАКРЫТЬ СЛУЖЕБНЫЙ ВХОД':'ОТКРЫТЬ СЛУЖЕБНЫЙ ВХОД',
    isEnabled:()=>doorStart===null||now-doorStart>=.78,
    activate(ctx){
      if(!this.isEnabled()) return;
      const p=ctx?.player;
      if(p&&doorOpen&&p.z<doorFace+C.Z_SHIFT+.32&&Math.hypot(p.x-(X-.915),p.z-(doorFace+C.Z_SHIFT))<2.13) {
        ctx?.toast?.('ОТОЙДИТЕ ОТ СТВОРКИ');return;
      }
      doorOpen=!doorOpen;wasOpened=true;doorStart=now;
      ctx?.audio?.playCounterweight?.('release');
    }};
  const waterValve={id:'counterweight_water_main',x:X+master.x,z:master.z+C.Z_SHIFT,
    y:wellDeck+C.Y_SHIFT+master.y,radius:1.60,maxDy:1.26,minDot3D:.66,
    prompt:()=>waterSupply.enabled?'ПЕРЕКРЫТЬ ВОДУ':'ОТКРЫТЬ ПОДАЧУ ВОДЫ',
    isEnabled:()=>wasOpened,activate:()=>{if(wasOpened) waterSupply.enabled=!waterSupply.enabled;}};
  function update(time) {
    const dt=Math.max(0,Math.min(time-now,.1));
    wheelAngle+=((waterSupply.enabled?0:Math.PI*1.5)-wheelAngle)*(1-Math.exp(-5*dt));
    waterWheel.rotation.z=wheelAngle;
    now=time;
    if(doorStart!==null) {
      const t=clamp((now-doorStart)/.78,0,1);
      serviceDoor.rotation.y=1.49*(doorOpen?t*t*(3-2*t):1-t*t*(3-2*t));
    }
    grotto?.update(time);
    let pose=counterweightPose(atTop?C.SECONDS:0);
    gate=atTop?1:0;
    if(trip) {
      const elapsed=time-trip.start;
      const motion=trip.up?elapsed:Math.max(0,elapsed-closeTime);
      pose=counterweightPose(trip.up?motion:C.SECONDS-motion);
      gate=trip.up?clamp((elapsed-C.SECONDS)/openTime,0,1):1-clamp(elapsed/closeTime,0,1);
      while(beat<beats.length && motion>=beats[beat]) {
        if(motion-beats[beat]<.30) sound?.playCounterweight?.(beat===0?'release':beat===beats.length-1?'seat':'chain');
        beat++;
      }
      if(elapsed>=C.SECONDS+(trip.up?openTime:closeTime)) {
        atTop=trip.up;trip=null;sound=null;
        if(rider) {
          rider.floorY=pose.bridgeY+C.Y_SHIFT;
          rider.movementLayer=atTop?null:lowerLayer;
          rider=null;
        }
      }
    }
    bridgeY=pose.bridgeY;
    bridge.position.y=bridgeY;weight.position.y=pose.weightY;
    axle.rotation.x=(bridgeY-wellDeck)/.61;
    onboardLever.rotation.x=(bridgeY-wellDeck)/C.LIFT_TRAVEL*.87-.46;
    lever.rotation.z=pose.bridgeY>wellDeck+.02?.50:-.48;
    for(const {line,pulley,ballast} of cables) {
      line.scaling.y=axisY+.30-(ballast?pose.weightY+1.48:bridgeY+hoistEyeY);
      pulley.rotation.x=(ballast?1:-1)*(bridgeY-wellDeck)/.31;
    }
    for(const roller of rollers) roller.rotation.x=(roller.position.z<0?1:-1)*(4.5-pose.weightY)/.063;
    for(const stop of stops) stop.position.y=-C.DROP+gate*2.38;
    gap.enabled=!atTop||!!trip;
  }
  update(0);
  return {mapLayers:{service:lowerLayer,grotto:grotto?.lower},action,actions:[action,board,call,serviceEntry,waterValve,...(grotto?.actions??[])],update,lightDefs,stats,grottoStats:grotto?.stats};
}
