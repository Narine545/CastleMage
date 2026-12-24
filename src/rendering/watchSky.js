// Relief of the noctilucent banks. Splat the *front surface* of branching cloud
// lobes, wrinkle it, then trace towards the last light. No cloud image or per-frame
// volume march. RGBA carries light / sky exposure / silver lining / coverage.
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { createRng } from '../utils/rng.js';
import { grainNoise } from './castleTiles.js';

const W=2048,H=256, sat=x=>Math.max(0,Math.min(1,x));
export const WATCH_BAND=[-.065,.720];
export function makeCloudRelief() {
  const rng=createRng(4049), field=new Float32Array(W*H).fill(-1000), n=grainNoise(237,64);
  // Pixel units in the angular chart. x wraps at the meridian. Deposition, not
  // marching through empty sky, keeps the cost proportional to covered area.
  function dome(x,y,z,r,stretch,flat,depth) {
    const rx=r*stretch, ry=r*flat, sy=Math.max(0,Math.floor(y-ry)),ey=Math.min(H-1,Math.ceil(y+ry));
    for(let j=sy;j<=ey;j++){
      const t=(j-y)/ry,disc=1-t*t;if(disc<=0)continue;
      const w=rx*Math.sqrt(disc),off=j*W;
      for(let i=Math.ceil(x-w);i<=x+w;i++){
        const u=(i-x)/rx,h=z+r*Math.sqrt(Math.max(0,disc-u*u)),k=off+(i&(W-1)); if(h>field[k])field[k]=h;
      }
    }
    if(!depth||r<2.3)return;
    const count=depth===3?11:depth===2?7:5, phase=rng()*6.28;
    for(let i=0;i<count;i++){
      const a=phase+(i+rng()*.6)/count*6.283, v=rng()*.92, s=Math.sqrt(1-v*v),q=r*rng.range(.28,.48);
      dome(x+Math.cos(a)*s*rx*.88,y+Math.sin(a)*s*ry*.84,z+r*v*.84,q,rng.range(.83,1.27),rng.range(.80,1.10),depth-1);
    }
  }
  // x relative to due north. Distinct massing: a high procession in the west,
  // a split over the keep and moon, wind-torn pale banks over the eastern peaks.
  const banks=[[-252,105,81],[-151,68,53],[-76,43,38],[117,54,44],[212,78,54],
    [365,39,43],[476,88,64],[578,48,51],[754,51,48],[878,105,77],[977,52,42],
    [-927,39,40],[-802,77,58],[-686,47,42],[-500,48,42],[-415,53,44]];
  for(const [az,y,r] of banks){
    const x=az+W*.5;
    dome(x-22,14,-18,r*1.15,1.6,.43,2);
    dome(x+18,y*.52,-6,r*1.03,1.28,.82,3);
    dome(x,y*.85,5,r*.73,1.02,1.15,3);
    dome(x+r*.78,y*.48,12,r*.55,1.13,.73,2);
  }
  // A periodic displacement shared by adjacent lobes interrupts round contours
  // without tearing holes in the interior. Smooth lighting before the fine rind.
  const surf=new Float32Array(W*H), wrinkle=new Float32Array(W*H);
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    const a=n(x/16,y/16),d=n(x/4,y/4),f=n(x/2,y/2+23),t=n(x/32+18,y/32-11);
    const xx=(Math.round(x+8*(a-.5)+3*(d-.5)+11*(t-.5)))&(W-1), yy=Math.max(0,Math.min(H-1,Math.round(y+9*(n(x/16+19,y/16+33)-.5)+3*(n(x/4-9,y/4)-.5))));
    surf[i]=field[yy*W+xx]+3.6*(a-.5)+1.9*(d-.5);wrinkle[i]=d*.56+f*.44;
  }
  const out=new Uint8Array(W*H*4), at=(x,y)=>surf[Math.max(0,Math.min(H-1,y))*W+(x&(W-1))];
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    const z=surf[i];if(z< -200)continue;
    const grad=(d,e)=>Math.max(-d,Math.min(d,e));
    const nx=grad(5,(at(x-1,y)-at(x+1,y))*.28)+grad(4,(at(x-3,y)-at(x+3,y))*.073),
          ny=grad(5,(at(x,y-1)-at(x,y+1))*.28)+grad(4,(at(x,y-3)-at(x,y+3))*.073),l=Math.sqrt(nx*nx+ny*ny+1);
    let shade=0;
    for(const d of [3,7,14,26,43]) shade=Math.max(shade,(at(x+Math.round(d*.67),y+Math.round(d*.75))-z-d*.37)/(.8+d*.42));
    const sun=sat((nx*.62+ny*.68+.38)/l)*(.23+.77*(1-sat(shade))), high=sat((y-14)/114);
    const lit=sun*(.38+.62*high),blue=.20+.48*sat(ny/l*.65+.35)+.28*high;
    const glint=sat((.77-1/l)*1.7)*sat((nx*.62+ny*.68)/l+.44)*(.20+.8*(1-sat(shade)));
    const o=i*4,grain=wrinkle[i]-.5;
    out[o]=255*sat(lit+.10*grain);out[o+1]=255*sat(blue+.10*grain);
    out[o+2]=255*sat(glint*(.35+.65*high));out[o+3]=255;
  }
  return out;
}
export function createWatchSky(scene){
  const t=RawTexture.CreateRGBATexture(makeCloudRelief(),W,H,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  t.name='night_cloud_relief';t.wrapU=Texture.WRAP_ADDRESSMODE;t.wrapV=Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=1;return t;
}

export const WATCH_CLOUDS=`
  uniform sampler2D uCloudRelief;
  // Surface intersections at different distances give the low banks parallax
  // against the higher, sunlit procession when crossing the viaduct.
  vec3 shellDir(vec3 eye,vec3 d,float r){
    float b=dot(eye,d),t=-b+sqrt(max(0.,b*b+r*r-dot(eye,eye)));
    return normalize(eye+d*t);
  }
  vec4 reliefSample(vec3 d,float time,float shift,float stretch){
    float el=asin(clamp(d.y,-1.,1.))*stretch;
    vec2 uv=vec2(.5+atan(d.x,d.z)/6.2831853+time*.000031+shift,(el+${-WATCH_BAND[0]})/${WATCH_BAND[1]-WATCH_BAND[0]});
    uv.y+=sin(uv.x*37.699+time*.024)*.004+sin(uv.x*81.681-time*.017)*.003;
    vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
    if(uv.y<=0.||uv.y>=1.) return vec4(0.);
    #if __VERSION__ >= 300
      return textureGrad(uCloudRelief,uv,dx,dy);
    #else
      return texture2D(uCloudRelief,uv);
    #endif
  }
  vec4 cloudChart(vec3 d,vec3 eye,float time){
    vec4 cirrus=reliefSample(shellDir(eye,d,840.),time,0.,1.);
    if(d.y>.32) return cirrus;
    vec4 scud=reliefSample(shellDir(eye,d,210.),time*2.6,.307,2.35);
    float a=scud.a*.72*(1.-smoothstep(.11,.30,d.y));
    return vec4(cirrus.rgb*(1.-a)+scud.rgb*vec3(.49,.59,.68)*a/max(.001,scud.a),a+cirrus.a*(1.-a));
  }
`;
