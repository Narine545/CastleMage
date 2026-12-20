import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { CLOISTER as C } from './cloisterState.js';

const AXLE=1.86, DRUM=.112, POST=C.WELL_R-.08, CRANK_Z=POST+.23;
const HIGH=1.085, LOW=-4.04, BAIL=.372;
const REST_X=.73, REST_Y=.955, REST_Z=.10, TRANSFER=.55;
export const WELL_BOTTOM_Y=-4.78;
export const WELL_WATER_Y=-3.53;
export const WELL_BUCKET_RIM=.245;
const FILL_Y=.215;
const BAIL_CROWN=.345, BAIL_RADIUS=.011, HOOK_RADIUS=.008;
// The bail runs along Z at its crown; the hook must cradle it in the XY plane.
const seat=BAIL_CROWN-BAIL-BAIL_RADIUS-HOOK_RADIUS;
const WELL_HOOK_PATH=[[0,.071,0],[-.019,.035,0],[-.029,seat+.018,0],
  [-.022,seat+.007,0],[-.011,seat+.002,0],[0,seat,0],[.014,seat+.004,0],
  [.025,seat+.014,0],[.029,seat+.030,0],[.026,seat+.046,0]];
export const WELL_LOWER_TIME=8.4, WELL_RAISE_TIME=10.2;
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
  const hook=new TransformNode('well-rope-hook',scene);
  hook.parent=origin;
  make('well-hook-and-eye',mats.cloisterIron,hook,b=>{
    b.addSweptTube(WELL_HOOK_PATH,HOOK_RADIUS,{sides:9,smooth:true});
  });
  make('well-hemp-seizing',mats.cloisterRope,hook,b=>{
    b.addSweptTube([[0,.091,0],[0,.058,0],[.013,.049,0],[.018,.060,0],[.007,.077,0]],.011,{sides:8,smooth:true});
  });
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
      const t=i*Math.PI/16;return [0,.206+(BAIL_CROWN-.206)*Math.sin(t),.137*Math.cos(t)];
    }),BAIL_RADIUS,{sides:7,smooth:true});
  });

  let now=0,start=0,phase='resting',audio=null,nextEvent=0,hasWater=false,splashAt=-Infinity;
  const crankBeats=(time)=>Array.from({length:Math.floor(time/.78)},(_,i)=>[.20+i*.78,'crank']);
  const beats={lowering:[...crankBeats(WELL_LOWER_TIME),[WELL_SPLASH,'splash']].sort((a,b)=>a[0]-b[0]),
    raising:crankBeats(WELL_RAISE_TIME)};
  const idle=()=>['resting','ready','lowered','retrieved'].includes(phase);
  const prompts={resting:'ПОДВЕСИТЬ ВЕДРО',ready:'ОПУСТИТЬ ВЕДРО',lowered:'ПОДНЯТЬ ВЕДРО',retrieved:'СНЯТЬ ВЕДРО'};
  const action={id:'cloister_well_crank', x:C.WELL_X+.25,y:1.67,z:C.WELL_Z+CRANK_Z+.10,radius:1.85,maxDy:1.02,
    getAim:()=>phase==='resting'?{x:C.WELL_X+REST_X,y:REST_Y+.20,z:C.WELL_Z+REST_Z}
      :phase==='retrieved'?{x:C.WELL_X+DRUM,y:HIGH+.2,z:C.WELL_Z}:null,
    minDot:.66,prompt:()=>prompts[phase],isEnabled:idle,
    activate({audio:sound}={}) {
      if(!idle()) return;
      phase={resting:'attaching',ready:'lowering',lowered:'raising',retrieved:'removing'}[phase];
      if(phase==='lowering') hasWater=false;
      start=now;audio=sound;nextEvent=0;
    }};
  function update(time,supplied=true) {
    now=time;
    const t=time-start;
    if(!idle()) {
      const events=beats[phase]??[];
      while(nextEvent<events.length&&t>=events[nextEvent][0]) {
        const [at,sound]=events[nextEvent++];
        if(sound==='splash') {
          if(!supplied) continue;
          splashAt=start+at;
        }
        if(t-at<.28) audio?.playCloisterWell?.(sound);
      }
      if(phase==='lowering'&&t>=WELL_LOWER_TIME) { phase='lowered';hasWater=supplied;audio=null; }
      else if(phase==='raising'&&t>=WELL_RAISE_TIME) { phase='retrieved';audio=null; }
      else if(phase==='attaching'&&t>=TRANSFER) {phase='ready';audio=null;}
      else if(phase==='removing'&&t>=TRANSFER) {phase='resting';audio=null;}
    }
    if(phase==='lowered') hasWater=supplied;
    const p=wellPose(phase,t);
    shaft.rotation.z=p.drumAngle;
    const rest=phase==='resting'?1:phase==='attaching'?1-ease(t/TRANSFER):phase==='removing'?ease(t/TRANSFER):0;
    bucket.position.set(DRUM+(REST_X-DRUM)*rest,p.bucketY+(REST_Y-HIGH)*rest,REST_Z*rest);
    hook.position.set(DRUM,p.bucketY+BAIL,0);
    rope.scaling.y=AXLE-hook.position.y-.06;
    contents.setEnabled(hasWater&&bucket.position.y+FILL_Y>WELL_WATER_Y);
    const rippleAge=time-splashAt;
    mats.cloisterWater?.setFloat('uWellRippleAge',rippleAge<1.2?rippleAge:99);
  }
  update(0);
  return {action,update};
}
