import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import {bellPose,emitBellShell} from '../buildBell.js';
import {geom,box,batch,member} from './workshop.js';
import {TOWER} from './pilgrimPlan.js';
import {ORIGIN} from '../hollowShoreState.js';
import {TAU} from './survey.js';
const SCALE=1.52,AXLE=TOWER.deck+3.72,arm=[.80,-.04,.74];
export const pullPoint=[TOWER.x+arm[0]*SCALE,TOWER.deck+1.45,TOWER.z+arm[2]*SCALE];
// Animate three real local frames. A bell and clapper sharing one angle can
// never meet; a rope bolted to the axle cannot hang under gravity.
export function ringingGear(scene,emit,mat){const wood=geom(),metal=geom(),casting=geom(),yoke=geom(),shaft=geom(),hemp=geom();emitBellShell(casting);
  for(const sign of [-1,1]){const x=sign*1.046,y=-3.72/SCALE;
    wood.setTint(.97,.83,.69);for(const z of [-.28,.28])member(wood,[x,y+.09,z],[x,.09,z*.22],.123,.10,8);
    box(wood,x,y+.068,0,.41,.16,.94,.026);box(wood,x,-.154,0,.34,.25,.36,.026);
    metal.setTint(.59,.53,.42);box(metal,x,-.033,0,.25,.12,.272,.013);member(metal,[sign*.86,0,0],[sign*1.19,0,0],.071,.071);metal.addSweptTube(Array.from({length:24},(_,i)=>[sign*.97,.102*Math.sin(TAU*i/24),.102*Math.cos(TAU*i/24)]),.027,{sides:8,closed:true});
    for(const z of [-.11,.11])metal.addLathe(x,-.021,z,[[.024,0],[.025,.038]],6);}
  yoke.setTint(1.14,.95,.73);box(yoke,0,.015,0,1.76,.245,.31,.026);yoke.addSweptTube([[arm[0],.015,0],[arm[0],.073,.21],[arm[0],.059,.51],arm],.047,{sides:8});
  for(const x of [-.13,.13]){casting.addSweptTube([[x,.145,-.103],[x,-.12,-.16],[x,-.195,0],[x,-.12,.16],[x,.145,.103]],.026,{sides:9});}
  shaft.setTint(.80,.72,.53);member(shaft,[0,0,0],[0,-1.16,0],.023,.03);shaft.addLathe(0,-1.16,0,[[.019,-.115],[.048,-.076],[.087,-.031],[.09,.014],[.064,.066],[.026,.094]],20);
  hemp.setTint(1.31,1.13,.86);hemp.addSweptTube([[0,0,0],[.014,-.42,.014],[-.019,-.93,.02],[0,-1.34,.01]],.021,{sides:9});
  hemp.addSweptTube(Array.from({length:26},(_,i)=>[.066*Math.sin(TAU*i/26),-1.45+.121*Math.cos(TAU*i/26),.011]),.018,{sides:9,closed:true});
  const mount=new TransformNode('shore_bellBearings',scene);mount.position.set(ORIGIN.x+TOWER.x,AXLE,ORIGIN.z+TOWER.z);mount.scaling.setAll(SCALE);
  const node=(n,parent)=>{const t=new TransformNode(n,scene);t.parent=parent;return t;},axle=node('shore_bellAxle',mount),clapper=node('shore_clapperPin',axle),rope=node('shore_ropeEnd',mount);clapper.position.y=-.24;
  for(const [n,b,m,parent]of [['trestles',wood,mat.wood,mount],['journals',metal,mat.metal,mount],['yoke',yoke,mat.wood,axle],['bell',casting,mat.metal,axle],['clapper',shaft,mat.metal,clapper],['rope',hemp,mat.wood,rope]]){const mesh=emit(n,batch(b),m);mesh.unfreezeWorldMatrix();mesh.doNotSyncBoundingInfo=false;mesh.position.setAll(0);mesh.parent=parent;}
  return {axle,clapper,pose(t){const p=bellPose(t);axle.rotation.x=p.axle;clapper.rotation.x=p.clapper;
    const c=Math.cos(p.axle),s=Math.sin(p.axle);rope.position.set(arm[0],arm[1]*c-arm[2]*s,arm[2]*c+arm[1]*s);rope.rotation.z=p.axle*.07;}};}
export function bellClock(){let sound=null,age=Infinity,touch=false;return {get age(){return age;},get idle(){return age>=6;},reset(){age=Infinity;sound=null;touch=false;},pull(audio){if(age<6)return false;age=0;sound=audio;touch=false;return true;},update(dt){if(age>=6)return;const end=Math.min(6,age+dt);for(let t=Math.max(age,end-.22);t<end;){t=Math.min(end,t+.01);const hit=bellPose(t).contact;if(hit&&!touch)sound?.playFerrySignal?.(Math.max(.32,1-t*.20));touch=hit;}age=end;if(age>=6)sound=null;}};}
