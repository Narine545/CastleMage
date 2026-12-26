import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Color4 } from '@babylonjs/core/Maths/math.color.js';

// The low break in the SW cloud deck is the key; the opposite crescent rims
// the silhouettes. Ground, masonry, plants and water query the same static shadow depth.
export const PROJECTION=`
const vec3 key=normalize(vec3(-.60,.45,.66));
vec3 plate(vec3 p){const vec3 right=normalize(vec3(.66,0.,.60));vec3 up=cross(key,right);
 p-=vec3(-38.,10.,-38.);return vec3(dot(right,p)/169.,dot(up,p)/91.,-dot(key,p)/230.);}`;
export const SUNLIGHT=`${PROJECTION}
uniform sampler2D uDepth;uniform float uBaked;
float depthCmp(vec2 uv,float d){vec2 e=texture2D(uDepth,uv).rg;return step(d,e.r+e.g/255.);}
float clearanceAt(vec3 p){vec3 s=plate(p)*.5+.5;if(uBaked<.5||any(lessThan(s.xy,vec2(.001)))||any(greaterThan(s.xy,vec2(.999))))return 1.;
 vec2 res=vec2(1536.,1024.),q=s.xy*res-.5,uv=(floor(q)+.5)/res,t=1./res,f=fract(q);float z=s.z-.00056;
 return mix(mix(depthCmp(uv,z),depthCmp(uv+vec2(t.x,0.),z),f.x),mix(depthCmp(uv+vec2(0.,t.y),z),depthCmp(uv+t,z),f.x),f.y);}`;
export function makeTideLight(scene){
  const sheet=new RenderTargetTexture('shore_tideShadow',{width:1536,height:1024},scene,{generateMipMaps:false,samplingMode:Texture.NEAREST_SAMPLINGMODE,generateDepthBuffer:true});
  sheet.clearColor=new Color4(1,1,1,1);sheet.wrapU=sheet.wrapV=Texture.CLAMP_ADDRESSMODE;sheet.ignoreCameraViewport=true;sheet.renderList=[];
  let ready=false;
  // A bake, not a permanent customRenderTarget. Restore it on WebGL recovery.
  scene.getEngine().onContextRestoredObservable.add(()=>{ready=false;});
  return {sheet,get ready(){return ready;},
    cast(meshes,texture,leaves=false){const m=new ShaderMaterial(`shore_cast_${leaves?'leaves':'solid'}`,scene,{vertex:'hsCast',fragment:'hsCast'},{attributes:['position','uv'],uniforms:[],samplers:leaves?['uAtlas']:[],defines:leaves?['#define CUT']:[]});m.backFaceCulling=false;
      if(leaves)m.setTexture('uAtlas',texture);sheet.setMaterialForRendering(meshes,m);sheet.renderList.push(...meshes);},
    bake(){if(!ready&&sheet.isReadyForRendering()){sheet.render(false);ready=true;}},
  };
}
