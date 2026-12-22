import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { GetForwardRay, PickWithRay } from '@babylonjs/core/Culling/ray.core.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { NECROPOLIS, isPointInNecropolisCourt } from './necropolisState.js';
import { beginCast, createKeeperFight, hitKeeper, startKeeperFight, stepKeeper } from '../gameplay/keeperEncounter.js';

const FLOOR=NECROPOLIS.COURT_FLOOR_Y;
const TAU=2*Math.PI;
const circle=(r,fn,n=48)=>Array.from({length:n},(_,i)=>fn(Math.cos(TAU*i/n)*r, Math.sin(TAU*i/n)*r,i));
const active=s=>['prowl','warning','exposed'].includes(s.phase);

export function buildKeeperEncounter(scene,camera,world,hud) {
  const s=createKeeperFight();
  const material=(name,color)=>{
    const m=new ShaderMaterial(name,scene,{
      vertexSource:`precision highp float; attribute vec3 position; attribute vec3 normal;
        uniform mat4 worldViewProjection; varying float vShade;
        void main(){ vShade=.58+.42*abs(dot(normalize(normal),normalize(vec3(.32,.89,.38))));
          gl_Position=worldViewProjection*vec4(position,1.); }`,
      fragmentSource:`precision highp float; uniform vec3 uTint; varying float vShade;
        void main(){ gl_FragColor=vec4(uTint*vShade,1.); }`,
    },{attributes:['position','normal'],uniforms:['worldViewProjection','uTint']});
    m.setColor3('uTint',Color3.FromHexString(color));return m;
  };
  const silver=material('armillary-silver','#bdae8d');
  const cold=material('keeper-cold','#6ba3c1');
  const gold=material('armillary-star','#ffbf69');
  const glyph=material('keeper-mark','#ff713a');
  const shadow=material('keeper-veil','#14121d');
  const mesh=(name,mat,fn,parent)=>{
    const g=new GeoBuilder(name,null); fn(g);
    const m=g.toMesh(scene,mat); if(parent) m.parent=parent;return m;
  };
  const loop=(g,p,width)=>g.addSweptTube(p,width,{sides:6,closed:true,smooth:true});
  const rings=(parent,scale)=>{
    const root=new TransformNode('palm-armillary',scene);root.parent=parent;
    root.scaling.setAll(scale);
    // An open armillary cage held on a crescent yoke, with graduated rings.
    const yoke=mesh('armillary-yoke',world.matLib.mats.necroBell,g=>{
      g.addSweptTube(Array.from({length:29},(_,i)=>{
        const a=Math.PI*1.19+i*Math.PI*1.62/28;return [.26*Math.cos(a),.26*Math.sin(a),0];
      }),.028,{sides:8,smooth:true});
      g.addLathe(0,-.36,0,[[.045,0],[.065,.038],[.058,.085],[.081,.111]],10,{scaleZ:.69});
    },root);
    yoke.rotation.z=-.12;
    const a=mesh('armillary-equator',silver,g=>{
      loop(g,circle(.208,(x,y)=>[x,y,0]),.013);
      for(const [x,y,i] of circle(.208,(x,y,i)=>[x,y,i],24)) {
        const k=i%3===0?1.19:1.1;
        g.addStrut([x,y,0],[x*k,y*k,0],.006,.004,5);
      }
    },root);
    const b=mesh('armillary-meridian',world.matLib.mats.necroBell,g=>loop(g,circle(.167,(x,y)=>[x,y,0]),.014),root);
    const core=mesh('armillary-lodestar',gold,g=>{
      for(const [x,y] of circle(.115,(x,y)=>[x,y],8)) g.addStrut([0,0,0],[x,y,0],.020,.002,5);
      g.addLathe(0,-.057,0,[[.002,0],[.053,.055],[.002,.114]],8);
    },root);
    return {root,a,b,core};
  };
  const pedestal=rings(null,.84);pedestal.root.position.set(25.8,FLOOR+.94,-50.67);
  // Freestanding fluted stone lectern column anchoring the armillary solidly to the crypt floor
  mesh('armillary-pedestal-base',world.matLib.mats.necroSlate,g=>{
    g.addLathe(0,-1.13,0,[[.24,0],[.22,.10],[.15,.18],[.13,.60],[.19,.66],[.20,.71]],8,{capBottom:false});
  },pedestal.root);
  mesh('armillary-pedestal-socket',world.matLib.mats.necroBell,g=>{
    g.addLathe(0,-.43,0,[[.15,0],[.12,.045],[.075,.08],[.095,.105],[.07,.12]],10);
  },pedestal.root);
  const hand=rings(camera,.56);hand.root.position.set(.31,-.235,.62);hand.root.setEnabled(false);
  const enemy=new TransformNode('keeper-spirit',scene); enemy.setEnabled(false);
  mesh('keeper-mantle',world.matLib.mats.necroBell,g=>{
    g.addLathe(0,0,0,[[.51,.22],[.47,.34],[.40,.53],[.35,1.28],[.46,1.52],[.24,1.71]],12,{smooth:false,scaleZ:.63});
    g.addLathe(0,0,.015,[[.16,1.55],[.25,1.72],[.22,1.96],[.118,2.08],[.03,2.14]],12,{scaleZ:.86});
  },enemy);
  mesh('keeper-mask',shadow,g=>{
    g.addQuad([-.12,1.67,.182],[.12,1.67,.182],[.139,1.91,.163],[-.139,1.91,.163],[0,0,1]);
  },enemy);
  mesh('keeper-eyes',cold,g=>{
    for(const x of [-.061,.061]) g.addStrut([x-.023,1.833,.183],[x+.023,1.842,.183],.009,.006,5);
  },enemy);
  const halo=mesh('keeper-ward',cold,g=>{
    loop(g,circle(.59,(x,y)=>[x,y+1.23,.22]),.013);
    loop(g,circle(.26,(x,y)=>[x,y+1.23,.23]),.014);
  },enemy);
  const heart=mesh('keeper-heart',cold,g=>g.addLathe(0,1.10,.29,[[.002,0],[.12,.155],[.002,.31]],8),enemy);
  const mark=mesh('keeper-floor-seal',glyph,g=>{
    loop(g,circle(1.26,(x,z)=>[x,0,z]),.021);
    loop(g,circle(.96,(x,z)=>[x,0,z]),.012);
    const p=circle(.86,(x,z)=>[x,0,z],6);
    for(const i of [0,1]) loop(g,[p[i],p[i+2],p[i+4]],.012);
  });mark.setEnabled(false);
  const trace=mesh('armillary-trace',cold,g=>g.addStrut([0,0,0],[0,0,1],.018,.003,8));trace.setEnabled(false);
  const blockers=new Set([world.meshes.necroStone,world.meshes.necroSlate,world.meshes.necroRelief]);
  let flash=0,flashTime=0,notice='',audio=null,sky=1;
  const setNotice=(text)=>{notice=text;flashTime=1.8;};
  const point=new Vector3();
  function shoot(spell) {
    if(!active(s)) return;
    const aim=GetForwardRay(camera,24);
    const hit=PickWithRay(scene,aim,m=>blockers.has(m));
    const len=hit?.hit ? hit.distance : 24;
    let distance=len;
    // Aim from the crosshair; the hand model never sets the hit direction.
    const center=enemy.position.add(new Vector3(0,1.15,0));
    const delta=center.subtract(aim.origin);
    const along=Vector3.Dot(delta,aim.direction);
    const lateral=delta.subtract(aim.direction.scale(along));
    const q=(lateral.x*lateral.x+lateral.z*lateral.z)/(.53*.53)+lateral.y*lateral.y/(.94*.94);
    if(along>0&&along<len&&q<=1) {
      distance=along;
      const result=hitKeeper(s,spell);
      if(result==='interrupt') setNotice('ЩИТ РАЗОМКНУТ · ПРИМЕНИ ПЕЧАТЬ');
      if(result==='blocked') setNotice(s.phase==='exposed'?'НУЖНА ПЕЧАТЬ':'ДОЖДИСЬ КРАСНОГО КРУГА И ПРЕРВИ ИСКРОЙ');
      if(result==='seal') setNotice('ПЕЧАТЬ УДЕРЖАЛА ТЕНЬ');
      if(result==='won') setNotice('ХРАНИТЕЛЬ УСНУЛ · НЕКРОПОЛЬ СНОВА ТИХ');
    }
    point.copyFrom(aim.origin).addInPlace(aim.direction.scale(distance));
    const muzzle=Vector3.TransformCoordinates(hand.root.position,camera.getWorldMatrix());
    trace.position.copyFrom(muzzle);trace.lookAt(point);
    trace.scaling.set(spell==='seal'?2.8:1,spell==='seal'?2.8:1,Vector3.Distance(muzzle,point));
    trace.material=spell==='seal'?gold:cold;flash=.12;
    audio?.playChime();
  }
  const action={id:'keeper_armillary', x:25.8,y:FLOOR+.94,z:-50.67,radius:2.9,maxDy:1.5,
    prompt:()=>s.phase==='idle'?'ВЗЯТЬ РУЧНУЮ АРМИЛЛУ И ПРОБУДИТЬ ХРАНИТЕЛЯ':'ВНОВЬ ПРОБУДИТЬ ХРАНИТЕЛЯ',
    isEnabled:()=>!active(s)&&s.phase!=='won',
    activate:({audio: sound})=>{
      audio=sound;startKeeperFight(s);setNotice('ХРАНИТЕЛЬ ЖДЁТ ВО ДВОРЕ · ВЫЙДИ ИЗ КРИПТЫ');
      audio?.playChime();
    }};
  return {
    action, state:s,
    cast:()=>beginCast(s),
    select:(spell)=>{if(active(s))s.spell=spell;},
    update(time,dt,player,playing) {
      const engaged=active(s);
      pedestal.root.setEnabled(!engaged&&s.phase!=='won');
      hand.root.setEnabled(engaged&&playing);
      for(const rig of [hand,pedestal]) {
        rig.a.rotation.y=time*1.1;rig.b.rotation.x=time*(s.cast?7:-.75)+.74;
        rig.core.rotation.z=time*.64;rig.core.scaling.setAll(s.cast?1.25:1);
      }
      if(engaged&&playing) {
        const events=stepKeeper(s,dt,{...player, inside:isPointInNecropolisCourt(player.x,player.z)});
        enemy.position.set(s.enemy[0],FLOOR+.04+Math.sin(time*2.2)*.085,s.enemy[1]);
        enemy.rotation.y=Math.atan2(player.x-s.enemy[0],player.z-s.enemy[1]);
        for(const e of events) {
          if(e==='spark'||e==='seal') shoot(e);
          if(e==='warning') {setNotice('КРУГ СМЫКАЕТСЯ · УЙДИ ИЛИ ПРЕРВИ ИСКРОЙ');audio?.playChime();}
          if(e==='ward') setNotice('ОДНА ПЕЧАТЬ ЗАЩИТЫ ПОГАСЛА');
          if(e==='lost'||e==='retreated') setNotice('АРМИЛЛА ВЕРНУЛАСЬ К ВРАТАМ · МОЖНО ПОВТОРИТЬ');
        }
      }
      enemy.setEnabled(active(s));halo.setEnabled(s.phase!=='exposed');
      halo.material=s.phase==='warning'?glyph:cold;
      const nextSky=active(s)?0:1;
      sky+=(nextSky-sky)*Math.min(1,dt*4);
      world.matLib.mats.necroWater.setFloat('uStarVisibility',sky);
      heart.material=s.phase==='exposed'?gold:s.phase==='warning'?glyph:cold;
      if(s.mark) mark.position.set(s.mark[0],FLOOR+.055,s.mark[1]);
      mark.setEnabled(Boolean(s.mark));
      flash=Math.max(0,flash-dt);trace.setEnabled(flash>0);
      flashTime=Math.max(0,flashTime-dt);
      hud.hidden=!playing||(!active(s)&&flashTime<=0);
      if(!hud.hidden) {
        const text=active(s)?`ЗАЩИТА ${s.wards} / 3 · ПЕЧАТИ ${3-s.shade} / 3 · ${s.spell==='spark'?'ИСКРА':'ПЕЧАТЬ'}${s.cast?' · НАБОР СИЛЫ':''}`:'';
        const output=hud.querySelector('output');
        const line=[text,flashTime>0?notice:''].filter(Boolean).join('\n');
        if(output.textContent!==line)output.textContent=line;
        hud.querySelector('.spell-controls').hidden=!active(s);
      }
    }
  };
}
