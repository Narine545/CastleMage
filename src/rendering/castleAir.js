import { CASTLE_MOON_GLSL } from './castleMoon.js';
import { LINEAR_DEPTH } from '../world/forest/forestShaders.js';
import { LOGGIA_LAMP as lamp } from '../world/castle/loggiaPlan.js';

// The air pass is local to these rooms, not a new fog colour over the whole
// exterior. In particular a view across the abyss cannot acquire a luminous
// coating from the Observatory's interior. Entry/exit bounded by real depth.
export function castleAirZone({x,y,z}) {
  if(x>-6&&x<6&&z>-8.6&&z<12.5&&y>-.25&&y<10)return 'nave';
  if(x>15&&x<47&&z>-15.8&&z<-4.6&&y>-.4&&y<15.7)return 'east';
  return null;
}
export const CASTLE_AIR_SHADER=`precision highp float;
  varying vec2 vUV;uniform vec3 uCam,uFwd,uRight,uUp;uniform float uTime;
  uniform sampler2D uShadow;
  ${LINEAR_DEPTH}
  ${CASTLE_MOON_GLSL}
  void main(){
    vec3 ray=uFwd+(2.*vUV.x-1.)*uRight+(2.*vUV.y-1.)*uUp;
    float lenRay=length(ray),end=min(linearDepth(vUV)*lenRay,24.);vec3 rd=ray/lenRay;
    vec3 S=vec3(0.);float T=1.,dt=end/16.;
    vec2 pixel=mod(floor(gl_FragCoord.xy),4.);
    float jitter=fract(dot(pixel,vec2(.25,.5625))+.03125);
    for(int i=0;i<16;i++){
      vec3 p=uCam+rd*((float(i)+jitter)*dt);
      float nave=(1.-smoothstep(4.4,5.0,abs(p.x)))*smoothstep(-8.,-6.8,p.z)*(1.-smoothstep(10.3,11.6,p.z));
      float dome=1.-smoothstep(5.75,6.18,length(p.xz-vec2(39.80,-12.20)));
      float oriel=(1.-smoothstep(2.1,2.7,abs(p.x-22.4)))*(1.-smoothstep(1.4,2.1,abs(p.z+7.5)));
      float density=max(max(nave*.032,dome*.039)*(1.-smoothstep(8.0,14.,p.y)),oriel*.019*(1.-smoothstep(3.,5.,p.y)))*smoothstep(.08,.42,p.y);
      if(density<.0001)continue;
      float wave=.84+.16*sin(dot(p,vec3(.45,.51,.34))+uTime*.28);
      float seg=1.-exp(-density*dt*wave);
      float lit=moonTap(uShadow,moonUV(p),p.z+.05);
      vec3 d=p-vec3(${lamp.x},${lamp.y},${lamp.z});
      vec3 scatter=vec3(.021,.024,.036)+lit*vec3(.20,.28,.43)+vec3(.50,.21,.054)/pow(1.+dot(d,d)*2.4,2.);
      S+=T*seg*scatter;T*=1.-seg;
    }
    gl_FragColor=vec4(S,T);
  }`;
