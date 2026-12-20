import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { CLOISTER as C } from './cloisterState.js';

const AXLE=1.86, DRUM=.112, POST=C.WELL_R-.08, CRANK_Z=POST+.23;
const HIGH=1.085, LOW=.065, BAIL=.345;
export const WELL_WATER_Y=.38;
export const WELL_BUCKET_RIM=.245;
const FILL_Y=.215;
export const WELL_LOWER_TIME=2.1, WELL_RAISE_TIME=2.95;
const contact=(HIGH-WELL_WATER_Y)/(HIGH-LOW);
// Inverse of the smoothstep used for lowering: splash on first contact.
export const WELL_SPLASH=WELL_LOWER_TIME*(.5-Math.sin(Math.asin(1-2*contact)/3));
const ease=t=>{ const k=Math.max(0,Math.min(1,t)); return k*k*(3-2*k); };

export function wellPose(phase,elapsed=0) {
  const paid=phase==='lowering'?ease(elapsed/WELL_LOWER_TIME):phase==='lowered'?1:
    phase==='raising'?1-ease(elapsed/WELL_RAISE_TIME):0;
  const drop=(HIGH-LOW)*paid;
  return { bucketY:HIGH-drop, drumAngle:-drop/DRUM };
}

export function addWellWaterSurface(builder,x,y,z,radius,sides,rotation=0) {
  const point=i=>{
    const angle=rotation+i*2*Math.PI/sides;
    const u=Math.cos(angle), v=Math.sin(angle);
    return [[x+u*radius,y,z+v*radius],[.5+.5*u,.5+.5*v]];
  };
  for(let i=0;i<sides;i++) {
    const [a,uvA]=point(i), [b,uvB]=point(i+1);
    builder.addTri([x,y,z],b,a,[0,1,0],[[.5,.5],uvB,uvA]);
  }
}

export function buildCloisterWell(scene,mats) {
  const origin=new TransformNode('cloister-well',scene);
  origin.position.set(C.WELL_X,0,C.WELL_Z);
  const shaft=new TransformNode('well-crank-and-drum',scene), bucket=new TransformNode('well-bucket',scene);
  const rope=new TransformNode('well-payout',scene);
  for(const node of [shaft,bucket,rope]) node.parent=origin;
  shaft.position.y=AXLE;
  rope.position.set(DRUM,AXLE,0);
  function make(name,material,parent,emit) {
    const b=new GeoBuilder(name,null);emit(b);
    const mesh=b.toMesh(scene,material);mesh.parent=parent;return mesh;
  }
  const along=(b,z0,z1,r,segments=16)=>b.addStrut([0,0,z0],[0,0,z1],r,r,segments);
  make('well-oak-drum',mats.cloisterTimber,shaft,b=>along(b,-.38,.38,.098));
  make('well-forged-drive',mats.cloisterIron,shaft,b=>{
    along(b,-POST-.055,CRANK_Z,.024,10);
    for(const z of [-.385,.385]) along(b,z-.027,z+.027,.116);
    b.addSweptTube([[0,0,CRANK_Z],[.057,-.041,CRANK_Z],[.21,-.195,CRANK_Z],[.27,-.212,CRANK_Z]],.021,{sides:8,smooth:true});
    b.addStrut([.27,-.212,CRANK_Z],[.27,-.212,CRANK_Z+.175],.028,.028,10);
  });
  make('well-wound-hemp',mats.cloisterRope,shaft,b=>{
    const turns=7;
    b.addSweptTube(Array.from({length:turns*12+1},(_,i)=>{
      const a=i*2*Math.PI/12;return [DRUM*Math.cos(a),DRUM*Math.sin(a),-.185+.185*i/(turns*12)];
    }),.012,{sides:6,smooth:true,uvScaleV:.25});
  });
  make('well-hanging-hemp',mats.cloisterRope,rope,b=>b.addStrut([0,0,0],[0,-1,0],.014,.014,8,.29));
  make('well-staved-bucket',mats.cloisterTimber,bucket,b=>{
    b.addLathe(0,0,0,[[.102,0],[.133,WELL_BUCKET_RIM],[.116,WELL_BUCKET_RIM],[.086,.031],[0,.031]],12,
      {smooth:false,capTop:false,uvScaleU:3,uvScaleV:.32});
  });
  const contents=make('well-bucket-water',mats.wellBucketWater,bucket,
    b=>addWellWaterSurface(b,0,FILL_Y,0,.112,12));
  make('well-bucket-iron',mats.cloisterIron,bucket,b=>{
    for(const [y,r] of [[.059,.114],[.194,.131]])
      b.addLathe(0,y,0,[[r,0],[r+.007,.007],[r+.007,.024],[r,.03]],12,{capTop:false,capBottom:false});
    b.addSweptTube(Array.from({length:17},(_,i)=>{
      const t=i*Math.PI/16;return [0,.206+.139*Math.sin(t),.137*Math.cos(t)];
    }),.011,{sides:7,smooth:true});
  });

  let now=0,start=0,phase='raised',audio=null,nextEvent=0,hasWater=false,splashAt=-Infinity;
  const beats={lowering:[[.03,'crank'],[.67,'crank'],[1.25,'crank'],[WELL_SPLASH,'splash']],
    raising:[[.03,'crank'],[.59,'crank'],[1.36,'crank'],[2.13,'crank']]};
  const idle=()=>phase==='raised'||phase==='lowered';
  const action={id:'cloister_well_crank', x:C.WELL_X+.25,y:1.67,z:C.WELL_Z+CRANK_Z+.10,radius:1.75,maxDy:.85,
    prompt:()=>phase==='lowered'?'ПОДНЯТЬ ВЕДРО':'ОПУСТИТЬ ВЕДРО',isEnabled:idle,
    activate({audio:sound}={}) {
      if(!idle()) return;
      phase=phase==='raised'?'lowering':'raising';
      if(phase==='lowering') hasWater=false;
      start=now;audio=sound;nextEvent=0;
    }};
  function update(time,supplied=true) {
    now=time;
    const t=time-start;
    if(!idle()) {
      const events=beats[phase];
      while(nextEvent<events.length&&t>=events[nextEvent][0]) {
        const [at,sound]=events[nextEvent++];
        if(sound==='splash') {
          if(!supplied) continue;
          splashAt=start+at;
        }
        if(t-at<.28) audio?.playCloisterWell?.(sound);
      }
      if(phase==='lowering'&&t>=WELL_LOWER_TIME) { phase='lowered';hasWater=supplied;audio=null; }
      else if(phase==='raising'&&t>=WELL_RAISE_TIME) { phase='raised';audio=null; }
    }
    if(phase==='lowered') hasWater=supplied;
    const p=wellPose(phase,t);
    shaft.rotation.z=p.drumAngle;
    bucket.position.set(DRUM,p.bucketY,0);
    rope.scaling.y=AXLE-p.bucketY-BAIL;
    contents.setEnabled(hasWater&&p.bucketY+FILL_Y>WELL_WATER_Y);
    const rippleAge=time-splashAt;
    mats.cloisterWater?.setFloat('uWellRippleAge',rippleAge<1.2?rippleAge:99);
  }
  update(0);
  return {action,update};
}
