import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
const idleUrl=new URL('../../idle_opt.webp',import.meta.url).href;
const talkUrl=new URL('../../tallk_opt.webp',import.meta.url).href;

export function buildMagePreview(scene, colliders) {
  const x=1.45,z=-1.95,height=2.04;
  const sprite=CreatePlane('mage-preview',{width:height*1536/2752,height},scene);
  // Both source frames share the same canvas and foot line (~95.8% down).
  sprite.position.set(x,height*.458,z);
  sprite.isPickable=false;
  const poses=[idleUrl,talkUrl].map((url,i)=>{
    const texture=new Texture(url,scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);
    texture.hasAlpha=true;
    texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
    const mat=new ShaderMaterial(`mage-preview-${i?'talk':'idle'}`,scene,{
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
    return mat;
  });
  sprite.material=poses[0];
  colliders.push({type:'circle',x,z,r:.36,tag:'mage-preview'});
  let now=0,talkUntil=-1;
  return {
    action:{id:'mage-preview-talk',x,z,y:1.46,radius:2.65,maxDy:1.2,minDot:.65,
      prompt:()=> 'ПОГОВОРИТЬ С МАГОМ',
      activate(ctx) {
        talkUntil=now+3.3;
        ctx?.toast?.('МАГ: Тише. В этом зале даже камень умеет слушать.');
      }},
    update(time,camera) {
      now=time;
      sprite.rotation.y=Math.atan2(x-camera.x,z-camera.z);
      sprite.material=poses[time<talkUntil&&Math.hypot(camera.x-x,camera.z-z)<3.5?1:0];
    },
  };
}
