import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { CLOISTER as C } from './cloisterState.js';

const AXLE=1.86, DRUM=.112, POST=C.WELL_R-.08, CRANK_Z=POST+.23;
const HIGH=1.085, LOW=.245, BAIL=.345;
export const WELL_DURATION=5.2;
export const WELL_SPLASH=1.42;
const ease=t=>{ const k=Math.max(0,Math.min(1,t)); return k*k*(3-2*k); };

export function wellPose(t) {
  const lower=ease(t/1.9), raise=ease((t-2.24)/(WELL_DURATION-2.24));
  const drop=(HIGH-LOW)*(lower-raise);
  return { bucketY:HIGH-drop, drumAngle:-drop/DRUM, splashAge:t-WELL_SPLASH };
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
    b.addLathe(0,0,0,[[.102,0],[.133,.245],[.116,.245],[.086,.031],[0,.031]],12,
      {smooth:false,capTop:false,uvScaleU:3,uvScaleV:.32});
  });
  make('well-bucket-iron',mats.cloisterIron,bucket,b=>{
    for(const [y,r] of [[.059,.114],[.194,.131]])
      b.addLathe(0,y,0,[[r,0],[r+.007,.007],[r+.007,.024],[r,.03]],12,{capTop:false,capBottom:false});
    b.addSweptTube(Array.from({length:17},(_,i)=>{
      const t=i*Math.PI/16;return [0,.206+.139*Math.sin(t),.137*Math.cos(t)];
    }),.011,{sides:7,smooth:true});
  });

  let now=0,start=null,audio=null,nextEvent=0;
  const beats=[[.03,'crank'],[.67,'crank'],[1.25,'crank'],[WELL_SPLASH,'splash'],[2.45,'crank'],[3.24,'crank'],[4.01,'crank'],[4.78,'crank']];
  const action={id:'cloister_well_crank', x:C.WELL_X+.25,y:1.67,z:C.WELL_Z+CRANK_Z+.10,radius:1.75,maxDy:.85,
    prompt:'ПОВЕРНУТЬ РУКОЯТЬ КОЛОДЦА',isEnabled:()=>start===null,
    activate({audio:sound}={}) { if(start===null) {start=now;audio=sound;nextEvent=0;} }};
  function update(time) {
    now=time;
    const t=start===null?0:time-start, p=wellPose(t);
    shaft.rotation.z=p.drumAngle;
    bucket.position.set(DRUM,p.bucketY,0);
    rope.scaling.y=AXLE-p.bucketY-BAIL;
    mats.cloisterWater?.setFloat('uWellRippleAge',start===null || t>=WELL_DURATION?99:p.splashAge);
    if(start===null) return;
    while(nextEvent<beats.length&&t>=beats[nextEvent][0]) {
      const [at,sound]=beats[nextEvent++];
      if(t-at<.24) audio?.playCloisterWell?.(sound);
    }
    if(t>=WELL_DURATION) {start=null;audio=null;}
  }
  update(0);
  return {action,update};
}
