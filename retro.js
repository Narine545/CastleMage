import {Effect,PostProcess,Texture} from '@babylonjs/core';

export function retroDisplay(camera,engine){
  Effect.ShadersStore.psxOutputFragmentShader=`
    precision highp float;
    varying vec2 vUV;
    uniform sampler2D textureSampler;
    float bayer2(vec2 p){p=mod(p,2.0);return 2.0*p.x+3.0*p.y-4.0*p.x*p.y;}
    void main(){
      vec3 rgb=texture2D(textureSampler,vUV).rgb;
      vec2 p=floor(vUV*vec2(480.0,270.0));
      float d=(4.0*bayer2(p)+bayer2(floor(p/2.0))+0.5)/16.0;
      gl_FragColor=vec4(floor(clamp(rgb,0.0,1.0)*31.0+d)/31.0,1.0);
    }`;
  // Babylon's fixed-size postprocess input is the scene render target.
  const pass=new PostProcess('PSX framebuffer','psxOutput',null,null,{width:480,height:270},camera,Texture.NEAREST_SAMPLINGMODE,engine);
  pass.adaptScaleToCurrentViewport=false;
  return pass;
}
