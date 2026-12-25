import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Batch } from './forest/forestBatch.js';
import { ORIGIN, ROOT, shoreHeight } from './hollowShoreState.js';
import { strand, shoalWater, badlands, growth, shingle } from './hollow/landscape.js';
import { effigies, tideEye, rootFrame } from './hollow/effigies.js';
import { registerHollowShaders } from './hollow/shaders.js';

// The two sculpts, their one small herbarium tile, and the water target are
// made on FIRST arrival. The castle never draws, reflects, or loads the shore.
export function createHollowShore(scene,tex){
  const meshes=[],mats=[],eye=new Vector3(),virtualEye=new Vector3(),lamp=new Vector3();
  let mirror,water,sky,waterMesh;
  function target(on){if(!mirror)return;const list=scene.customRenderTargets,i=list.indexOf(mirror);
    if(on&&i<0){mirror.resetRefreshCounter();list.push(mirror);}else if(!on&&i>=0)list.splice(i,1);
    water.setFloat('uLive',Number(on));}
  function prepare(){
    registerHollowShaders();
    const gate=new Vector3(ROOT.x,shoreHeight(ROOT.x,ROOT.z),ROOT.z);
    const material=(name,key,attributes,uniforms,samplers=[],defines=[],blend=false)=>{
      const m=new ShaderMaterial(`shore_${name}`,scene,{vertex:key,fragment:key},{attributes,uniforms:['worldViewProjection',...uniforms],samplers,defines,needAlphaBlending:blend});
      if(blend)m.alphaMode=Constants.ALPHA_COMBINE;
      return m;};
    const shared=['uTime','uEye','uLamp','uGate','uReflection','uHaze','uFire'];
    const tufa=new Texture('./textures/shore_tufa.webp',scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);
    const surface=(name,tile,defines=[])=>{const m=material(name,'hsSolid',['position','normal','uv','color','aux'],shared,defines.includes('#define ROCK')?['uTile','uTufa']:['uTile'],defines);
      if(defines.includes('#define ROCK'))m.setTexture('uTufa',tufa);
      m.setTexture('uTile',tile);m.setVector3('uGate',gate);mats.push(m);return m;};
    const place=m=>{m.doNotSyncBoundingInfo=false;m.unfreezeWorldMatrix();m.position.set(ORIGIN.x,0,ORIGIN.z);m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;meshes.push(m);return m;};
    const emit=(name,b,mat)=>place(b.toMesh(`shore_${name}`,scene,mat));
    sky=material('sky','hsSky',['position'],['uTime','uEye']);sky.backFaceCulling=false;sky.disableDepthWrite=true;
    const dome=new Batch();dome.skin(12,40,(i,j)=>{const t=i*Math.PI/12,a=j*Math.PI/20;return {p:[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)],uv:[0,0]};},p=>p.map(v=>-v));
    emit('sky',dome,sky).alwaysSelectAsActiveMesh=true;
    const ground=surface('salt',tex.grottoGravel),chalk=surface('chalk',tex.grottoLimestone,['#define ROCK']),relief=surface('effigy',tex.grottoLimestone,['#define EFFIGY','#define ROCK']);
    const dark=surface('heartwood',tex.grottoSchist);
    emit('strand',strand(),ground);emit('badlands',badlands(),chalk);emit('shingle',shingle(),chalk);
    const faces=new Batch();effigies(faces);emit('faces',faces,relief);
    const shell=new Batch();tideEye(shell);emit('tidalEye',shell,relief);
    const atlas=new Texture('./textures/shore_herbarium.webp',scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);atlas.hasAlpha=true;atlas.anisotropicFilteringLevel=4;
    const leaf=surface('leaf',atlas,['#define LEAF']);leaf.backFaceCulling=false; // paper-thin blades only
    const {bark,plants}=growth();rootFrame(bark);emit('grove',bark,dark);
    for(const m of plants.toMeshes('shore_sprays',scene,leaf))place(m);
    const cleft=material('returnLight','hsCleft',['position','uv'],['uTime'],[],[],true);cleft.backFaceCulling=false;cleft.disableDepthWrite=true;mats.push(cleft);
    const veil=new Batch();veil.quad([gate.x-2.59,gate.y-.92,gate.z],[gate.x+2.59,gate.y-.92,gate.z],[gate.x+2.59,gate.y+6.11,gate.z],[gate.x-2.59,gate.y+6.11,gate.z],[0,0,-1],[[0,0],[1,0],[1,1],[0,1]]);
    emit('rootLight',veil,cleft).alphaIndex=2;
    mirror=new MirrorTexture('shore_lagoonReflection',384,scene,false);mirror.mirrorPlane=new Plane(0,-1,0,0);
    // No recursive water, castle, player, or other realm in the lagoon.
    mirror.renderList=[...meshes];
    water=material('carmine','hsWater',['position','uv'],[...shared,'uLive'],['uMirror'],[],true);
    water.setTexture('uMirror',mirror);water.setVector3('uGate',gate);waterMesh=emit('lagoon',shoalWater(),water);waterMesh.alphaIndex=1;
    const setEye=(v,reflection)=>{sky.setVector3('uEye',v);for(const m of mats){m.setVector3('uEye',v);m.setFloat('uReflection',reflection);}};
    mirror.onBeforeRenderObservable.add(()=>{virtualEye.set(eye.x,-eye.y,eye.z);setEye(virtualEye,1);});
    mirror.onAfterRenderObservable.add(()=>setEye(eye,0));
  }
  return {meshes,get mirror(){return mirror;},
    show(on){if(on&&!mirror)prepare();for(const m of meshes)m.setEnabled(on);if(!on)target(false);},
    update(time,camera,light,reflections,haze){
      const p=camera.position;eye.set(p.x-ORIGIN.x,p.y,p.z-ORIGIN.z);if(light)lamp.set(light.x-ORIGIN.x,light.y,light.z-ORIGIN.z);
      sky.setVector3('uEye',eye);sky.setFloat('uTime',time);
      for(const m of [...mats,water]){m.setVector3('uEye',eye);m.setVector3('uLamp',lamp);m.setFloat('uTime',time);m.setFloat('uFire',light?.intensity??0);m.setFloat('uHaze',Number(haze));m.setFloat('uReflection',0);}
      target(reflections&&camera.isInFrustum(waterMesh));
    },
  };
}
