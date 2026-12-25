import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { Vector2,Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Batch } from './forest/forestBatch.js';
import { ORIGIN,GATE,BELL,LAMPS,shoreHeight } from './hollowShoreState.js';
import { strand,shoalWater,badlands,shingle } from './hollow/landscape.js';
import { vegetation } from './hollow/flora.js';
import { effigies,tideEye } from './hollow/effigies.js';
import { threshold,crossing } from './hollow/crossing.js';
import { KEEL_YAW } from './hollow/ferryPlan.js';
import { createFerry } from './hollow/ferry.js';
import { makeTideLight } from './hollow/tidelight.js';
import { registerHollowShaders } from './hollow/shaders.js';

export function createHollowShore(scene,tex){
  const meshes=[],mats=[],understory=[],groves=[],eye=new Vector3(),virtualEye=new Vector3(),lamp=new Vector3();
  let mirror,water,sky,waterMesh,lightmap,bellMat,door,wick,visible=false,now=0,strike=-Infinity;
  const boatMeshes=[],skiff=createFerry(()=>visible),origin=new Vector3(ORIGIN.x,0,ORIGIN.z),vessel=new Vector3(),ridingLight=new Vector3(),mount=new Vector3(2.31,1.74,0);
  const action={id:'shore_ferry_bell',x:ORIGIN.x+BELL.x+.74,z:ORIGIN.z+BELL.z+.62,
    get y(){return visible?shoreHeight(BELL.x,BELL.z)+1.48:0;},radius:2.65,maxDy:1.6,
    isEnabled:()=>visible&&now-strike>5.4,prompt:'ПОЗВОНИТЬ ПЕРЕВОЗЧИКУ',
    activate({audio,toast}={}){if(!action.isEnabled())return;strike=now;const called=skiff.summon();audio?.playFerrySignal?.();toast?.(called?'ЗВОНАРЬ · ЛОДКА ИДЁТ К ПОДНОЖИЮ':'ЗВОН УХОДИТ ЧЕРЕЗ ВОДУ');return {ok:true};}};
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
    const tufa=load('tufa.webp'),wood=load('alder.avif'),barkRelief=load('alder_relief.webp'),atlas=load('marsh_atlas.webp');atlas.hasAlpha=true;
    const surface=(name,tile,defs=[],extra={})=>{const m=material(name,'hsSolid',['position','normal','uv','color','aux'],[...shared,'uPivot','uSwing','world','uOrigin'],['uTile','uDepth',...Object.keys(extra)],defs.map(d=>`#define ${d}`));
      m.setTexture('uTile',tile);m.setTexture('uDepth',lightmap.sheet);m.setVector3('uGate',gate);for(const [k,t] of Object.entries(extra))m.setTexture(k,t);mats.push(m);return m;};
    const place=m=>{m.doNotSyncBoundingInfo=false;m.unfreezeWorldMatrix();m.position.set(ORIGIN.x,0,ORIGIN.z);m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;meshes.push(m);return m;};
    const emit=(name,b,mat)=>place(b.toMesh(`shore_${name}`,scene,mat));
    const cells=(name,set,mat)=>set.toMeshes(`shore_${name}`,scene,mat).map(place);
    sky=material('sky','hsSky',['position'],['uTime','uEye']);sky.backFaceCulling=false;sky.disableDepthWrite=true;
    const dome=new Batch();dome.skin(12,40,(i,j)=>{const t=i*Math.PI/12,a=j*Math.PI/20;return {p:[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)],uv:[0,0]};},p=>p.map(v=>-v));
    emit('sky',dome,sky).alwaysSelectAsActiveMesh=true;
    const ground=surface('salt',tex.grottoGravel,['GROUND'],{uSoil:load('duff.avif'),uRelief:load('duff_relief.webp'),uCrag:tex.grottoLimestone,uStoneGrain:tufa});
    const chalk=surface('chalk',tex.grottoLimestone,['ROCK'],{uTufa:tufa}),relief=surface('effigy',tex.grottoLimestone,['EFFIGY','ROCK'],{uTufa:tufa});
    const bark=surface('heartwood',wood,['BARK'],{uRelief:barkRelief}),bronze=surface('bronze',tex.necroBell??tex.grottoSchist,['METAL']);
    const solid=[emit('strand',strand(),ground),emit('shingle',shingle(),chalk)];emit('badlands',badlands(),chalk);
    const faces=new Batch();effigies(faces);solid.push(emit('faces',faces,relief));const shell=new Batch();tideEye(shell);solid.push(emit('tidalEye',shell,relief));
    const gatework=threshold(),ferry=crossing();
    solid.push(emit('gate',gatework.stone,chalk),emit('gateBands',gatework.bronze,bronze),emit('mileStones',ferry.stone,chalk),emit('headstockAndPiers',ferry.wood,surface('oak',tex.bellOak,['OAK'])),emit('ironwork',ferry.metal,bronze));
    bellMat=surface('castBell',tex.necroBell??tex.grottoSchist,['METAL','BELL']);bellMat.setVector3('uPivot',Vector3.FromArray(ferry.pivot));bellMat.setFloat('uSwing',0);solid.push(emit('bell',ferry.bell,bellMat));
    // Same three-depth star mirror as the crypt and the forest return.
    door=new ShaderMaterial('shore_passage',scene,'necroWater',{attributes:['position','uv'],uniforms:['world','viewProjection','uTime','uCameraPos','uStarVisibility','uPortalLive','uTintA','uTintB'],samplers:['uPortalTex']});
    door.setFloat('uStarVisibility',1);door.setFloat('uPortalLive',0);door.setColor3('uTintA',Color3.FromHexString('#324c71'));door.setColor3('uTintB',Color3.FromHexString('#8bbbc8'));door.setTexture('uPortalTex',tex.grottoGravel);door.backFaceCulling=false;emit('passage',gatework.veil,door);
    wick=material('lamplight','hsWick',['position','normal','uv'],['uTime']);emit('lamplight',ferry.glass,wick);
    const hullMat=surface('clinker',tex.bellOak,['OAK','SKIFF']);hullMat.setVector3('uOrigin',origin);
    boatMeshes.push(emit('chainFerry',ferry.hull,hullMat),emit('ridingLight',ferry.cabin,wick));
    for(const m of boatMeshes){m.doNotSyncBoundingInfo=false;m.unfreezeWorldMatrix();m.rotation.y=KEEL_YAW;}
    const leaf=surface('crown',atlas,['LEAF']),herb=surface('underleaf',atlas,['LEAF','HERB']),blade=surface('grass',tex.grottoGravel,['BLADE']);
    for(const m of [leaf,herb,blade])m.backFaceCulling=false;
    const v=vegetation(),hi=cells('trunks',v.wood,bark),lo=cells('farTrunks',v.far,bark);solid.push(...hi);
    for(let i=0;i<hi.length;i++){const {minimum,maximum}=hi[i].getBoundingInfo().boundingBox;groves.push({hi:hi[i],lo:lo[i],minimum,maximum});}
    const crowns=cells('bough',v.crowns,leaf);
    lightmap.cast(solid);lightmap.cast(crowns,atlas,true);
    cells('scrub',v.scrub,leaf);emit('flowers',v.flowers,blade);
    for(const mesh of [...cells('sprays',v.herbs,herb),...cells('sedge',v.ribbons,blade)]){const {minimum,maximum}=mesh.getBoundingInfo().boundingBox;understory.push({mesh,minimum,maximum});}
    mirror=new MirrorTexture('shore_lagoonReflection',384,scene,false);mirror.mirrorPlane=new Plane(0,-1,0,0);mirror.renderList=[...meshes];
    water=material('carmine','hsWater',['position','uv'],[...shared,'uLive','uVessel','uBoatLamp','uRoute'],['uMirror','uDepth'],[],true);
    water.setVector2('uRoute',new Vector2(Math.cos(KEEL_YAW),-Math.sin(KEEL_YAW)));water.setTexture('uMirror',mirror);water.setTexture('uDepth',lightmap.sheet);water.setVector3('uGate',gate);waterMesh=emit('lagoon',shoalWater(),water);waterMesh.alphaIndex=1;
    // A MirrorTexture with a fixed renderList submits even the bank behind
    // the reflected eye. Cull against the *reflected* frustum, not the real one.
    const planes=Frustum.GetPlanes(scene.getTransformMatrix()),seen=[];
    mirror.getCustomRenderList=(_,list,n)=>{Frustum.GetPlanesToRef(scene.getTransformMatrix(),planes);seen.length=0;
      for(let i=0;i<n;i++){const m=list[i];if(m.isVisible&&(m.alwaysSelectAsActiveMesh||m.isInFrustum(planes)))seen.push(m);}return seen;};
    mats.push(water);
    for(const m of mats)LAMPS.forEach(([x,z],i)=>m.setVector3('uWick'+i,new Vector3(x-.52,shoreHeight(x,z)+2.22,z)));
    const doorEye=new Vector3();const setEye=(v,reflection)=>{doorEye.set(ORIGIN.x+v.x,v.y,ORIGIN.z+v.z);door.setVector3('uCameraPos',doorEye);sky.setVector3('uEye',v);for(const m of mats){m.setVector3('uEye',v);m.setFloat('uReflection',reflection);}};
    mirror.onBeforeRenderObservable.add(()=>{virtualEye.set(eye.x,-eye.y,eye.z);setEye(virtualEye,1);});
    mirror.onAfterRenderObservable.add(()=>setEye(eye,0));
  }
  return {meshes,actions:[action,...skiff.actions],ferry:skiff,get mirror(){return mirror;},get sunlightReady(){return lightmap?.ready??false;},
    show(on){if(on&&!mirror)prepare();visible=on;for(const m of meshes)m.setEnabled(on);if(!on){target(false);strike=-Infinity;skiff.reset();}},
    update(time,dt,camera,light,reflections,haze){
      now=time;const p=camera.position;eye.set(p.x-ORIGIN.x,p.y,p.z-ORIGIN.z);if(light)lamp.set(light.x-ORIGIN.x,light.y,light.z-ORIGIN.z);
      skiff.update(dt);const b=skiff.boat;for(const m of boatMeshes){m.position.set(ORIGIN.x+b.x,b.y,ORIGIN.z+b.z);m.rotation.x=b.roll;m.computeWorldMatrix(true);}
      Vector3.TransformCoordinatesToRef(mount,boatMeshes[0].getWorldMatrix(),ridingLight);ridingLight.subtractInPlace(origin);vessel.set(b.x,b.speed,b.z);water.setVector3('uVessel',vessel);water.setVector3('uBoatLamp',ridingLight);
      if(!lightmap.ready){for(const t of groves)t.hi.isVisible=true;lightmap.bake();}
      for(const {hi,lo,minimum:a,maximum:b} of groves){const dx=Math.max(a.x-eye.x,0,eye.x-b.x),dz=Math.max(a.z-eye.z,0,eye.z-b.z);hi.isVisible=dx*dx+dz*dz<60**2;lo.isVisible=!hi.isVisible;}
      sky.setVector3('uEye',eye);sky.setFloat('uTime',time);door.setFloat('uTime',time);door.setVector3('uCameraPos',p);wick.setFloat('uTime',time);
      for(const {mesh,minimum:a,maximum:b} of understory){const dx=Math.max(a.x-eye.x,0,eye.x-b.x),dz=Math.max(a.z-eye.z,0,eye.z-b.z);mesh.isVisible=dx*dx+dz*dz<67**2;}
      const age=time-strike;bellMat.setFloat('uSwing',age<8?.48*Math.sin(age*4.35)*Math.exp(-.67*age):0);
      for(const m of mats){m.setVector3('uEye',eye);m.setVector3('uLamp',lamp);m.setFloat('uTime',time);m.setFloat('uFire',light?.intensity??0);m.setFloat('uHaze',Number(haze));m.setFloat('uBaked',Number(lightmap.ready));m.setFloat('uReflection',0);}
      target(reflections&&camera.isInFrustum(waterMesh));
    },
  };
}
