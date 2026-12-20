import '@babylonjs/core/Rendering/depthRendererSceneComponent.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';

// Two-scale screen-space contact on opaque scene depth. The opposite taps
// reject ordinary slopes; distance gating prevents far silhouettes bleeding.
export const WORLD_AO_GLSL = `
uniform sampler2D uSceneDepth;
uniform vec2 uDepthTexel;
uniform float uAOEnabled, uAOProjectionScale, uPackedDepth, uDepthRange;
float depthAt(vec2 uv) {
  vec4 d=texture2D(uSceneDepth,clamp(uv,uDepthTexel*.5,1.-uDepthTexel*.5));
  return (uPackedDepth>.5 ? dot(d,vec4(1./16581375.,1./65025.,1./255.,1.)) : d.r)*uDepthRange;
}
float occlusion(vec2 uv,vec2 axis,float z,float scale) {
  float a=depthAt(uv+axis*scale), b=depthAt(uv-axis*scale);
  float front=max(z-a,z-b), back=max(a-z,b-z);
  // Opposite samples cancel a sloped surface; reject unrelated foreground edges.
  float cavity=max(0.,front-back*.9);
  return smoothstep(.018,.20,cavity)*(1.-smoothstep(.25,.95,front));
}
float worldAO(vec2 uv) {
  if(uAOEnabled<.5) return 1.;
  float z=depthAt(uv);
  if(z<=.12 || z>=80.) return 1.;
  float r=clamp(uAOProjectionScale/max(z,.5),2.,18.);
  vec2 h=vec2(uDepthTexel.x,0.), v=vec2(0.,uDepthTexel.y);
  vec2 a=(h+v)*.707, b=(h-v)*.707;
  float wide=occlusion(uv,h,z,r)+occlusion(uv,v,z,r)+occlusion(uv,a,z,r)+occlusion(uv,b,z,r);
  r=max(1.,r*.45);
  float near=occlusion(uv,h,z,r)+occlusion(uv,v,z,r)+occlusion(uv,a,z,r)+occlusion(uv,b,z,r);
  return 1.-clamp((wide*.45+near*.55)*.30,0.,.48)*(1.-smoothstep(42.,80.,z));
}
`;

export function makeWorldAO(scene, camera) {
  // The Babylon depth renderer substitutes its own depth shader, so custom
  // opaque world materials also write depth without requiring a prepass MRT.
  const depth = scene.enableDepthRenderer(camera, false, false, Texture.NEAREST_SAMPLINGMODE);
  depth.enabled = false;
  const map = depth.getDepthMap();
  map.resize({ratio:.65});
  return {
    setEnabled(enabled) { depth.enabled = enabled; },
    bind(effect) {
      const {width,height}=map.getSize();
      effect.setTexture('uSceneDepth',map);
      effect.setFloat2('uDepthTexel',1/width,1/height);
      effect.setFloat('uAOProjectionScale', .42*height/(2*Math.tan(camera.fov/2)));
      effect.setFloat('uPackedDepth',depth.isPacked?1:0);
      effect.setFloat('uDepthRange',camera.maxZ+camera.minZ);
      effect.setFloat('uAOEnabled',depth.enabled?1:0);
    },
  };
}
