import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { Matrix,Vector2,Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Batch } from './forest/forestBatch.js';
import { ORIGIN,GATE,shoreHeight } from './hollowShoreState.js';
import { strand,shoalWater,badlands,shingle } from './hollow/landscape.js';
import { vegetation } from './hollow/flora.js';
import { effigies,tideEye } from './hollow/effigies.js';
import { threshold } from './hollow/crossing.js';
import { FAIRWAY } from './hollow/ferryPlan.js';
import {portWorks,wickPoint} from './hollow/quays.js';
import {pilgrimage} from './hollow/pilgrimage.js';
import {ringingGear,bellClock,pullPoint} from './hollow/belfry.js';
import {sweepOar,strokePose,OAR_PIN} from './hollow/vessel.js';
import { createFerry } from './hollow/ferry.js';
import { makeTideLight } from './hollow/tidelight.js';
import { registerHollowShaders } from './hollow/shaders.js';

export function createHollowShore(scene,tex){
  const meshes=[],mats=[],understory=[],groves=[],eye=new Vector3(),virtualEye=new Vector3(),lamp=new Vector3();
  let mirror,water,sky,waterMesh,lightmap,gear,door,wick,visible=false;
  const clock=bellClock(),inverse=Matrix.Identity(),axis=new Vector2(),motion=new Vector2(),trail=new Float32Array(10),tip=new Vector3(-2.12,-.05,0),bladeTips=[new Vector3(),new Vector3()],oars=[],boatMeshes=[],skiff=createFerry(()=>visible),origin=new Vector3(ORIGIN.x,0,ORIGIN.z),vessel=new Vector3(),ridingLight=new Vector3(),mount=new Vector3(2.31,1.74,0);
  const action={id:'shore_ferry_bell',x:ORIGIN.x+pullPoint[0],z:ORIGIN.z+pullPoint[2],y:pullPoint[1],radius:2.55,maxDy:1.55,
    isEnabled:()=>visible&&clock.idle,prompt:'ПОТЯНУТЬ ЗА ВЕРЁВКУ КОЛОКОЛА',
    activate({audio,toast}={}){if(!action.isEnabled()||!clock.pull(audio))return;const called=skiff.summon();toast?.(called?'ЗВОНАРЬ · ЛОДКА ИДЁТ К ПОДНОЖИЮ':'ЗВОН УХОДИТ ЧЕРЕЗ ВОДУ');return {ok:true};}};
  function target(on){if(!mirror)return;const list=scene.customRenderTargets,i=list.indexOf(mirror);
    if(on&&i<0){mirror.resetRefreshCounter();list.push(mirror);}else if(!on&&i>=0)list.splice(i,1);
    water.setFloat('uLive',Number(on));}
  function prepare(){
    registerHollowShaders();lightmap=makeTideLight(scene);
    const gate=new Vector3(GATE.x,shoreHeight(GATE.x,GATE.z),GATE.z);
    const material=(name,key,attributes,uniforms,samplers=[],defines=[],blend=false)=>{
      const m=new ShaderMaterial(`shore_${name}`,scene,{vertex:key,fragment:key},{attributes,uniforms:['worldViewProjection',...uniforms],samplers,defines,needAlphaBlending:blend});
      if(blend)m.alphaMode=Constants.ALPHA_COMBINE;return m;};
    const shared=['uTime','uEye','uLamp','uGate','uReflection','uHaze','uFire','uBaked','uWick0','uWick1','uWick2'];
    const load=name=>{const t=new Texture(`./textures/shore_${name}`,scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);t.anisotropicFilteringLevel=4;return t;};
    const greywacke=load('greywacke.avif'),tufa=load('tufa.webp'),wood=load('alder.avif'),barkRelief=load('alder_relief.webp'),atlas=load('marsh_atlas.webp');atlas.hasAlpha=true;
    const surface=(name,tile,defs=[],extra={})=>{const m=material(name,'hsSolid',['position','normal','uv','color','aux'],[...shared,'world','uOrigin'],['uTile','uDepth',...Object.keys(extra)],defs.map(d=>`#define ${d}`));
      m.setTexture('uTile',tile);m.setTexture('uDepth',lightmap.sheet);m.setVector3('uGate',gate);for(const [k,t] of Object.entries(extra))m.setTexture(k,t);mats.push(m);return m;};
    const place=m=>{m.doNotSyncBoundingInfo=false;m.unfreezeWorldMatrix();m.position.set(ORIGIN.x,0,ORIGIN.z);m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;meshes.push(m);return m;};
    const emit=(name,b,mat)=>place(b.toMesh(`shore_${name}`,scene,mat));
    const cells=(name,set,mat)=>set.toMeshes(`shore_${name}`,scene,mat).map(place);
    sky=material('sky','hsSky',['position'],shared);sky.setVector3('uGate',gate);mats.push(sky);sky.backFaceCulling=false;sky.disableDepthWrite=true;
    const dome=new Batch();dome.skin(12,40,(i,j)=>{const t=i*Math.PI/12,a=j*Math.PI/20;return {p:[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)],uv:[0,0]};},p=>p.map(v=>-v));
    emit('sky',dome,sky).alwaysSelectAsActiveMesh=true;
    const ground=surface('salt',load('grit.avif'),['GROUND'],{uSoil:load('duff.avif'),uRelief:load('duff_relief.webp'),uCrag:tex.grottoLimestone,uStoneGrain:tufa});
    const chalk=surface('chalk',tex.grottoLimestone,['ROCK'],{uTufa:tufa}),relief=surface('effigy',tex.grottoLimestone,['ROCK','FIGURE'],{uTufa:tufa,uWeather:greywacke});
    const bark=surface('heartwood',wood,['BARK'],{uRelief:barkRelief}),bronze=surface('bronze',tex.necroBell??tex.grottoSchist,['METAL']);
    const solid=[emit('strand',strand(),ground),emit('shingle',shingle(),chalk)];const range=material('distance','hsRange',['position','normal','color'],shared);range.setVector3('uGate',gate);mats.push(range);emit('badlands',badlands(),range);
    const faces=new Batch();effigies(faces);solid.push(emit('faces',faces,relief));const shell=new Batch();tideEye(shell);solid.push(emit('tidalEye',shell,relief));
    const gatework=threshold(),ferry=portWorks(),built=pilgrimage(),oak=surface('oak',tex.bellOak,['OAK']),stone=surface('dressed',greywacke,['MASONRY']);
    solid.push(emit('gate',gatework.stone,chalk),emit('gateBands',gatework.bronze,bronze),emit('mileStones',ferry.stone,chalk),emit('piers',ferry.wood,oak),emit('ironwork',ferry.metal,bronze),emit('mooringLines',ferry.hemp,oak));
    const blockwork=surface('mosswork',tex.cloisterStone,['RUBBLE']),fernTile=load('ladyfern.webp');fernTile.hasAlpha=true;
    const climber=surface('climbingIvy',tex.necroDeadIvy,['LEAF','GARDEN']),ivyLeaves=surface('ivyLeaves',tufa,['BLADE']),fronds=surface('wallFerns',fernTile,['LEAF']);
    for(const m of [climber,ivyLeaves,fronds])m.backFaceCulling=false;
    const gardens=[],curtains=[];const small=mesh=>{const {minimum,maximum}=mesh.getBoundingInfo().boundingBox;understory.push({mesh,minimum,maximum});return mesh;};
    for(const site of built){solid.push(emit(site.site+'-flags',site.ashlar,stone),emit(site.site+'-walls',site.rubble,blockwork));curtains.push(emit(site.site+'-ivy',site.ivy,climber));
      if(site.vines)solid.push(small(emit(site.site+'-leaves',site.vines,ivyLeaves)));if(site.ferns)gardens.push(small(emit(site.site+'-garden',site.ferns,fronds)));}
    const mobile=(n,t,d)=>{const m=surface(n,t,[d,'MOBILE']);m.setVector3('uOrigin',origin);return m;};
    const mobileWood=mobile('beams',tex.bellOak,'OAK'),mobileMetal=mobile('castings',tex.necroBell,'METAL');gear=ringingGear(scene,emit,{wood:mobileWood,metal:mobileMetal});gear.pose(0);
    // Same three-depth star mirror as the crypt and the forest return.
    door=new ShaderMaterial('shore_passage',scene,'necroWater',{attributes:['position','uv'],uniforms:['world','viewProjection','uTime','uCameraPos','uStarVisibility','uPortalLive','uTintA','uTintB'],samplers:['uPortalTex']});
    door.setFloat('uStarVisibility',1);door.setFloat('uPortalLive',0);door.setColor3('uTintA',Color3.FromHexString('#324c71'));door.setColor3('uTintB',Color3.FromHexString('#8bbbc8'));door.setTexture('uPortalTex',tex.grottoGravel);door.backFaceCulling=false;emit('passage',gatework.veil,door);
    wick=material('lamplight','hsWick',['position','normal','uv'],['uTime']);emit('lamplight',ferry.glass,wick);
    mount.copyFromFloats(...ferry.boat.light);boatMeshes.push(emit('chainFerry',ferry.boat.hull,mobileWood),emit('gunwaleFittings',ferry.boat.iron,mobileMetal),emit('ridingLight',ferry.boat.cabin,wick));
    for(const m of boatMeshes){m.doNotSyncBoundingInfo=false;m.unfreezeWorldMatrix();}
    for(const side of [-1,1]){const m=emit('sweep'+(side<0?'Port':'Starboard'),sweepOar(),mobileWood);m.unfreezeWorldMatrix();m.doNotSyncBoundingInfo=false;m.parent=boatMeshes[0];m.position.set(OAR_PIN[0],OAR_PIN[1],side*OAR_PIN[2]);oars.push(m);}
    const leaf=surface('crown',atlas,['LEAF']),herb=surface('underleaf',atlas,['LEAF','HERB']),blade=surface('grass',tex.grottoGravel,['BLADE']);
    for(const m of [leaf,herb,blade])m.backFaceCulling=false;
    const v=vegetation(),hi=cells('trunks',v.wood,bark),lo=cells('farTrunks',v.far,bark);solid.push(...hi);
    for(let i=0;i<hi.length;i++){const {minimum,maximum}=hi[i].getBoundingInfo().boundingBox;groves.push({hi:hi[i],lo:lo[i],minimum,maximum});}
    const crowns=cells('bough',v.crowns,leaf);
    lightmap.cast(solid);lightmap.cast(crowns,atlas,true);lightmap.cast(gardens,fernTile,true);lightmap.cast(curtains,tex.necroDeadIvy,true);
    cells('scrub',v.scrub,leaf);emit('flowers',v.flowers,blade);
    for(const mesh of [...cells('sprays',v.herbs,herb),...cells('sedge',v.ribbons,blade)]){const {minimum,maximum}=mesh.getBoundingInfo().boundingBox;understory.push({mesh,minimum,maximum});}
    mirror=new MirrorTexture('shore_lagoonReflection',384,scene,false);mirror.mirrorPlane=new Plane(0,-1,0,0);mirror.renderList=[...meshes];
    water=material('carmine','hsWater',['position','uv'],[...shared,'uLive','uVessel','uBoatLamp','uBlade0','uBlade1','uRoute','uMotion','uTail','uInvBoat','uOrigin'],['uMirror','uDepth'],[],true);
    water.setVector3('uOrigin',origin);water.setTexture('uMirror',mirror);water.setTexture('uDepth',lightmap.sheet);water.setVector3('uGate',gate);waterMesh=emit('lagoon',shoalWater(),water);waterMesh.alphaIndex=1;
    // A MirrorTexture with a fixed renderList submits even the bank behind
    // the reflected eye. Cull against the *reflected* frustum, not the real one.
    const planes=Frustum.GetPlanes(scene.getTransformMatrix()),seen=[];
    mirror.getCustomRenderList=(_,list,n)=>{Frustum.GetPlanesToRef(scene.getTransformMatrix(),planes);seen.length=0;
      for(let i=0;i<n;i++){const m=list[i];if(m.isVisible&&(m.alwaysSelectAsActiveMesh||m.isInFrustum(planes)))seen.push(m);}return seen;};
    mats.push(water);
    for(const m of mats)for(let i=0;i<3;i++)m.setVector3('uWick'+i,Vector3.FromArray(wickPoint(i)));
    const doorEye=new Vector3();const setEye=(v,reflection)=>{doorEye.set(ORIGIN.x+v.x,v.y,ORIGIN.z+v.z);door.setVector3('uCameraPos',doorEye);sky.setVector3('uEye',v);for(const m of mats){m.setVector3('uEye',v);m.setFloat('uReflection',reflection);}};
    mirror.onBeforeRenderObservable.add(()=>{virtualEye.set(eye.x,-eye.y,eye.z);setEye(virtualEye,1);});
    mirror.onAfterRenderObservable.add(()=>setEye(eye,0));
  }
  return {meshes,actions:[action,...skiff.actions],ferry:skiff,get mirror(){return mirror;},get sunlightReady(){return lightmap?.ready??false;},
    show(on){if(on&&!mirror)prepare();visible=on;for(const m of meshes)m.setEnabled(on);if(!on){target(false);clock.reset();skiff.reset();}},
    update(time,dt,camera,light,reflections,haze){
      const p=camera.position;eye.set(p.x-ORIGIN.x,p.y,p.z-ORIGIN.z);if(light)lamp.set(light.x-ORIGIN.x,light.y,light.z-ORIGIN.z);
      skiff.update(dt);const b=skiff.boat;for(const m of boatMeshes){m.position.set(ORIGIN.x+b.x,b.y,ORIGIN.z+b.z);m.rotation.set(b.roll,b.yaw,0);m.computeWorldMatrix(true);}
      boatMeshes[0].getWorldMatrix().invertToRef(inverse);water.setMatrix('uInvBoat',inverse);water.setVector2('uRoute',axis.set(Math.cos(b.yaw),-Math.sin(b.yaw)));water.setVector2('uMotion',motion.set(b.heaveRate,b.roll));
      for(let i=0;i<5;i++){const q=FAIRWAY.at(b.s-(3.8+i*5)*Math.sign(b.speed));trail[i*2]=q.x;trail[i*2+1]=q.z;}water.setArray2('uTail',trail);
      for(let i=0;i<oars.length;i++){const m=oars[i],bladeTip=bladeTips[i],s=strokePose(time,b.speed,Math.min(b.s,FAIRWAY.length-b.s),i?1:-1);m.rotation.set(0,s.yaw,s.dip);
        Vector3.TransformCoordinatesToRef(tip,m.computeWorldMatrix(true),bladeTip);bladeTip.subtractInPlace(origin);water.setVector3('uBlade'+i,bladeTip);}
      Vector3.TransformCoordinatesToRef(mount,boatMeshes[0].getWorldMatrix(),ridingLight);ridingLight.subtractInPlace(origin);vessel.set(b.x,b.speed,b.z);water.setVector3('uVessel',vessel);water.setVector3('uBoatLamp',ridingLight);
      if(!lightmap.ready){for(const t of groves)t.hi.isVisible=true;for(const t of understory)t.mesh.isVisible=true;lightmap.bake();}
      for(const {hi,lo,minimum:a,maximum:b} of groves){const dx=Math.max(a.x-eye.x,0,eye.x-b.x),dz=Math.max(a.z-eye.z,0,eye.z-b.z);hi.isVisible=dx*dx+dz*dz<60**2;lo.isVisible=!hi.isVisible;}
      sky.setVector3('uEye',eye);sky.setFloat('uTime',time);door.setFloat('uTime',time);door.setVector3('uCameraPos',p);wick.setFloat('uTime',time);
      for(const {mesh,minimum:a,maximum:b} of understory){const dx=Math.max(a.x-eye.x,0,eye.x-b.x),dz=Math.max(a.z-eye.z,0,eye.z-b.z);mesh.isVisible=dx*dx+dz*dz<67**2;}
      clock.update(dt);gear.pose(clock.idle?0:clock.age);
      for(const m of mats){m.setVector3('uEye',eye);m.setVector3('uLamp',lamp);m.setFloat('uTime',time);m.setFloat('uFire',light?.intensity??0);m.setFloat('uHaze',Number(haze));m.setFloat('uBaked',Number(lightmap.ready));m.setFloat('uReflection',0);}
      target(reflections&&camera.isInFrustum(waterMesh));
    },
  };
}
