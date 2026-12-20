import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
const idleUrl=new URL('../../idle_opt.webp',import.meta.url).href;
const talkUrl=new URL('../../tallk_opt.webp',import.meta.url).href;

const sideUrl=name=>`${import.meta.env?.BASE_URL??'./'}textures/mage/${name}.webp`;
const frames={
  idle:[idleUrl,768,184,2626], talk:[talkUrl,763,182,2626],
  left:[sideUrl('idle_left_side'),829,182,2634],
  right:[sideUrl('idle_right_side'),743,195,2648],
  back:[sideUrl('idle_back'),764,180,2634],
};

// The mage faces south. From the east his nose points to screen left.
export function mageView(dx,dz) {
  if(-dz>=Math.abs(dx)) return 'idle';
  if(dz>=Math.abs(dx)) return 'back';
  return dx>0?'left':'right';
}

export function buildMagePreview(scene, colliders) {
  const x=1.45,z=-1.95,height=1.94;
  const sprite=CreatePlane('mage-preview',{width:1536,height:2752},scene);

  sprite.isPickable=false;
  const poses=Object.fromEntries(Object.entries(frames).map(([name,[url,anchor,top,feet]])=>{
    const texture=new Texture(url,scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);
    texture.hasAlpha=true;
    texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
    const mat=new ShaderMaterial(`mage-preview-${name}`,scene,{
      vertexSource:`precision highp float;
        attribute vec3 position; attribute vec2 uv;
        uniform mat4 worldViewProjection; varying vec2 texCoord;
        void main(){ texCoord=uv; gl_Position=worldViewProjection*vec4(position,1.0); }`,
      fragmentSource:`precision highp float;
        uniform sampler2D portrait; varying vec2 texCoord;
        void main(){ vec4 texel=texture2D(portrait,texCoord);
          if(texel.a<0.48) discard;
          gl_FragColor=vec4(texel.rgb*vec3(0.82,0.80,0.78),1.0); }`,
    },{attributes:['position','uv'],uniforms:['worldViewProjection'],samplers:['portrait']});
    mat.setTexture('portrait',texture);
    return [name,{mat,anchor,top,feet}];
  }));
  colliders.push({type:'circle',x,z,r:.36,tag:'mage-preview'});
  let isSpeaking=()=>false;
  const action={id:'mage-preview-talk',x,z,y:1.58,radius:2.65,maxDy:1.2,minDot:.65,
    prompt:()=> 'ПОГОВОРИТЬ С МАГОМ',
    activate(ctx) {
      isSpeaking=ctx?.dialogue?.({speaker:'Маг',x,z,lines:[
        'Тише. В этом зале даже камень умеет слушать.',
        'Видишь свет за витражами? Здесь его называют памятью звёзд.',
        'Если пойдёшь к озеру, задержись на мосту. Снизу звёзды видны не хуже, чем сверху.',
      ]})??(()=>false);
    }};
  function update(_time,camera) {
    const dx=camera.x-x,dz=camera.z-z;
    const yaw=Math.atan2(-dx,-dz);
    const view=mageView(dx,dz);
    const {mat,anchor,top,feet}=poses[view==='idle'&&isSpeaking()?'talk':view];
    const scale=height/(feet-top),offset=(768-anchor)*scale;
    sprite.rotation.y=yaw;
    sprite.scaling.set(scale,scale,1);
    sprite.position.set(x+Math.cos(yaw)*offset,(feet-1376)*scale,z-Math.sin(yaw)*offset);
    sprite.material=mat;
  }
  update(0,{x,z:z-1});
  return {action,update};
}
