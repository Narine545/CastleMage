import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { NECROPOLIS } from './necropolisState.js';

const X=30.8, Z=-37.8, FLOOR=NECROPOLIS.COURT_FLOOR_Y;
const AXLE=FLOOR+3.14;
const BELL_MOUTH=-1.33;
const PENDULUM_PIVOT=BELL_MOUTH+1.09;
const BALL_DROP=1.16;
const STRIKE=.424;
const DURATION=6.0;
const PULL_COOLDOWN=.18;
export const BELL_PERIOD=1.92;
const OMEGA=2*Math.PI/BELL_PERIOD;

/** Return the hinge and relative clapper angles of the damped ringing cycle.
 * Contact is limited at the soundbow. Rebound is eased, not a pass-through. */
function swing(t) {
  if(t<=0||t>=DURATION) return { axle:0, force:0 };
  const ramp=Math.min(1,t/.34);
  const fade=1-Math.max(0,(t-5.1)/.9);
  const axle=Math.sin(OMEGA*t)*.41*ramp*Math.exp(-.40*t)*fade;
  const force=.66*Math.sin(OMEGA*t+.38)*Math.min(1,t/.14)*Math.exp(-.25*t)*fade;
  return {axle,force};
}

export function bellPose(t) {
  const {axle,force}=swing(t);
  return {axle,clapper:Math.max(-STRIKE,Math.min(STRIKE,force)),contact:Math.abs(force)>=STRIKE};
}

export function emitBellShell(builder) {
  builder.addLathe(0,BELL_MOUTH,0,[[.64,0],[.665,.047],[.657,.082],[.616,.109],
    [.522,.205],[.466,.37],[.420,.55],[.407,.567],[.405,.586],[.391,.61],
    [.344,.94],[.305,1.083],[.237,1.154],[.128,1.21],[.105,1.27],
    [0,1.27],[0,1.09],[.144,1.081],[.218,1.026],[.285,.904],[.335,.577],
    [.378,.345],[.44,.18],[.541,.064],[.578,.017],[.604,0],[.64,0]],48,
  {capBottom:false,capTop:false,uvScaleU:2,uvScaleV:1.85,smooth:true,creaseDeg:37});
}

export function buildBell(scene, mats) {
  let start=NaN, contact=false, now=0, sound=null, sampled=0;
  let carryAxle=0, carryClapper=0, direction=1;
  function pose(t) {
    const p=swing(t);
    const carry=t<DURATION?Math.exp(-t*11):0;
    const axle=Math.max(-.44,Math.min(.44,p.axle*direction+carryAxle*carry));
    const clapper=Math.max(-STRIKE,Math.min(STRIKE,p.force*direction+carryClapper*carry));
    return {axle,clapper,contact:Math.abs(clapper)>=STRIKE};
  }
  const nodes=[];
  const mount=new TransformNode('necropolis-bell-bearings',scene);mount.position.set(X,AXLE,Z);
  const axle=new TransformNode('necropolis-bell-axle',scene);axle.parent=mount;
  const clapper=new TransformNode('necropolis-bell-clapper',scene);clapper.parent=axle;clapper.position.y=PENDULUM_PIVOT;
  function build(name,mat,parent,emit) {
    const b=new GeoBuilder(name,null);emit(b);
    const m=b.toMesh(scene,mat);m.parent=parent;nodes.push(m);return m;
  }
  build('bell-headstock',mats.bellOak,axle,b=>{
    b.addBox(0,0,0,1.54,.30,.36,0,1.38,.034);
    // A visible lever fixed to the headstock takes the pull from the rope.
    b.addSweptTube([[.74,0,0],[.74,.055,.25],[.74,.035,.56],[.74,-.035,.68]],.054,{sides:8,smooth:true});
  });
  build('bell-ironwork',mats.iron,axle,b=>{
    for(const x of [-.106,.106]) {
      b.addSweptTube([[x,.158,-.128],[x,-.15,-.128],[x,-.208,0],[x,-.15,.128],[x,.158,.128]],.025,{sides:8,smooth:true});
      for(const z of [-.125,.125]) b.addLathe(x,.152,z,[[.043,0],[.038,.028],[.025,.041]],6);
    }
    for(const s of [-1,1]) b.addStrut([s*.70,0,0],[s*.966,0,0],.053,.053,12);
  });
  // Stationary wall plates and cantilevered bronze journals. Only the
  // narrow iron trunnions turn inside these; wood stops before the brackets.
  build('bell-bearing-wall-plates',mats.iron,mount,b=>{
    for(const s of [-1,1]) {
      b.addBox(s*.967,-.023,0,.065,.36,.29,0,1.2,.012);
      for(const y of [-.144,.101]) for(const z of [-.102,.102])
        b.addStrut([s*.913,y,z],[s*.943,y,z],.027,.027,6);
      for(const z of [-.074,.074])
        b.addStrut([s*.93,-.146,z],[s*.82,-.049,z],.026,.031,8);
    }
  });
  build('bell-bearing-caps',mats.necroBell,mount,b=>{
    for(const s of [-1,1])
      b.addSweptTube(Array.from({length:24},(_,i)=>{
        const t=i*2*Math.PI/24;return [s*.856,Math.sin(t)*.077,Math.cos(t)*.077];
      }),.024,{sides:8,closed:true,smooth:true});
  });
  build('bell-bronze-shell',mats.necroBell,axle,emitBellShell);
  build('bell-clapper-shaft',mats.iron,clapper,b=>b.addStrut([0,0,0],[0,-BALL_DROP,0],.023,.027,10));
  build('bell-clapper-ball',mats.necroBell,clapper,b=>b.addLathe(0,-BALL_DROP,0,[[.012,-.09],[.061,-.067],[.09,-.021],[.083,.039],[.044,.070],[.022,.081]],16));
  const rope=new TransformNode('bell-pull-rope',scene);rope.parent=mount;
  build('bell-hemp-rope',mats.bellOak,rope,b=>{
    const eye=Array.from({length:24},(_,i)=>{
      const t=i*2*Math.PI/24;
      return [.072*Math.sin(t),-1.82+.153*Math.cos(t),.13+.023*(1-Math.cos(t))];
    });
    b.addSweptTube([[0,0,0],[.04,-.32,.064],[-.05,-1.15,.08],[-.014,-1.60,.119],eye[0]],.021,{sides:10,smooth:true});
    b.addSweptTube(eye,.020,{sides:10,closed:true,smooth:true});
    // Whipping binds the spliced eye to the standing part, with no loose end.
    b.addSweptTube(Array.from({length:49},(_,i)=>{
      const a=i*Math.PI/4;return [-.008+.022*Math.cos(a),-1.602-i*.00142,.122+.022*Math.sin(a)];
    }),.006,{sides:6,smooth:true});
  });
  const action={ id:'necro_bell_pull', x:X+.74,y:AXLE-1.78,z:Z+.82,radius:2.5,maxDy:1.25,
    prompt:'ПОТЯНУТЬ ЗА ВЕРЁВКУ КОЛОКОЛА', isEnabled:()=>!Number.isFinite(start)|| now-start>=PULL_COOLDOWN,
    activate({audio,toast}={}) {
      if(!action.isEnabled()) return;
      const moving=Number.isFinite(start);
      carryAxle=axle.rotation.x;
      carryClapper=clapper.rotation.x;
      direction=carryClapper>.08?-1:1;
      start=now;sampled=0;sound=audio;
      if(!moving) toast?.('ПОГРЕБАЛЬНЫЙ КОЛОКОЛ');
    }};
  function update(time) {
    now=time;
    const t=Number.isFinite(start)?time-start:0;
    const p=pose(t);
    axle.rotation.x=p.axle;clapper.rotation.x=p.clapper;
    rope.position.set(.74,-.035*Math.cos(p.axle)-.68*Math.sin(p.axle),.68*Math.cos(p.axle)-.035*Math.sin(p.axle));
    rope.rotation.z=.16*p.axle;
    if(t>sampled && t<DURATION) {
      let hit=0;
      // Catch contact transitions between render frames. Do not replay an
      // entire peal when the tab returns after a long pause.
      const from=Math.max(sampled,t-.18);
      for(let at=from+.01;at<t+.01;at+=.01) {
        const touch=pose(Math.min(at,t)).contact;
        if(touch&&!contact) hit=Math.max(hit,1-at*.20);
        contact=touch;
      }
      if(hit>0) sound?.playNecropolisBell?.(Math.max(.30,hit));
      sampled=t;
    }
    if(t>=DURATION) {start=NaN;sound=null;contact=false;carryAxle=carryClapper=0;}
  }
  update(0);
  return {action,update,nodes,axle,clapper};
}
