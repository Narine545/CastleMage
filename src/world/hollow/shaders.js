import { Effect } from '@babylonjs/core/Materials/effect.js';

const noise=`
float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float val(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float folds(vec2 p){mat2 m=mat2(1.64,1.06,-1.06,1.64);float a=.53*val(p);p=m*p+3.17;a+=.27*val(p);p=m*p-6.29;a+=.133*val(p);return a+.067*val(m*p);}
`;
const air=`
uniform vec3 uEye;uniform vec3 uLamp;uniform vec3 uGate;
uniform float uTime,uReflection,uHaze,uFire;
${noise}
// Integrate only the part of the view ray in the shallow bank above the water.
// Four samples of drifting density, no camera-facing fog sheets across the face.
vec3 aerial(vec3 col,vec3 p){
 vec3 eye=uEye;
 if(uReflection>.5 && eye.y<0. && p.y>0.)eye=mix(eye,p,-eye.y/(p.y-eye.y));
 float farD=length(p-eye);eye.y=max(.08,eye.y);
 float yTop=5.1, endY=max(.04,p.y),dy=endY-eye.y;
 float a=0.,b=1.;if(abs(dy)>.001){float cut=(yTop-eye.y)/dy;if(dy>0.)b=clamp(cut,0.,1.);else a=clamp(cut,0.,1.);}else if(eye.y>yTop)b=0.;
 float optical=0.,glow=0.;
 if(b>a && uHaze>.01){for(int i=0;i<4;i++){float f=mix(a,b,(float(i)+.5)*.25);vec2 q=mix(eye.xz,p.xz,f);float h=mix(eye.y,endY,f);
 float n=val(q*vec2(.057,.086)+vec2(uTime*.032,0.));float grove=exp(-.00155*dot(q-uGate.xz,q-uGate.xz));
 float height=.62+.79*n+grove*.38;float dh=(h-height)/(.56+.61*n+.18*grove);
 float density=exp(-dh*dh)*(.19+.95*smoothstep(.17,.79,n))*(1.+.84*grove);
 density*=smoothstep(.5,4.,f*farD);optical+=density;glow+=density*exp(-.008*dot(q-uGate.xz,q-uGate.xz));}}
 float haze=min(.54,1.-exp(-.0105*farD*(b-a)*optical));
 col=mix(col,vec3(.303,.265,.311)+vec3(.24,.226,.177)*glow/max(.001,optical),haze);
 return mix(col,vec3(.345,.169,.195),min(.58,1.-exp(-farD*.0019)));}
`;
const sky=`
const vec3 cresDir=vec3(.21854,.38766,-.89553);
float stars(vec2 st,float scale,float salt){vec2 q=st*scale+salt,id=floor(q);float r=hash(id+71.3);vec2 s=vec2(hash(id+.33),hash(id+7.81));vec2 f=fract(q)-(.10+.80*s);
 float aa=clamp(max(fwidth(q.x),fwidth(q.y)),.01,.85);float size=.021+.050*r*r;float pin=1.-smoothstep(max(0.,size-.33*aa),size+aa*.62,length(f));return pin*size/(size+.36*aa)*step(.54,r)*(.32+.68*r);}
vec3 heavens(vec3 d){
 float y=max(d.y,0.);vec3 col=mix(vec3(.36,.077,.095),vec3(.046,.021,.049),smoothstep(-.025,.44,y));
 col=mix(col,vec3(.017,.018,.044),smoothstep(.32,.94,y));
 vec2 plane=d.xz/max(.095,y+.083);float t=uTime*.0022;
 vec2 warp=vec2(folds(plane*.91+7.1),folds(plane*1.23-14.2));vec2 curled=plane*1.67+warp*2.15+vec2(t,-.32*t);
 float haze=folds(curled)*.76+.24*folds(curled*3.4+warp*.7);
 float clouds=smoothstep(.46,.655,haze)*(.91-.64*smoothstep(.18,.76,y));
 float lit=smoothstep(.432,.523,haze)*(1.-smoothstep(.515,.63,haze));
 vec2 oct=d.xz/(abs(d.x)+abs(d.z)+abs(d.y)+.0001);
 float dust=folds(d.xz*10.+d.y*5.7);float lane=exp(-10.*abs(d.y*.49+d.x*.32+d.z*.18-.265));
 col+=vec3(.038,.042,.075)*lane*dust;
 float pin=(stars(oct,123.,33.)+.39*stars(oct,213.,-9.))*smoothstep(.005,.14,y)*(.68+.57*dust);
 col+=vec3(.89,.79,.90)*pin;
 vec3 md=normalize(cresDir),right=normalize(cross(md,vec3(0,1,0))),up=cross(right,md);
 vec2 m=vec2(dot(d,right),dot(d,up))/.052;float radius=length(m),front=step(.96,dot(md,d));
 float aa=max(.014,fwidth(radius));float disc=front*(1.-smoothstep(1.-aa,1.+aa,radius));
 float light=disc*smoothstep(.991-aa,1.004+aa,length(m-vec2(.255,.261)));
 col=mix(col,vec3(.065,.032,.068),disc*.83);col+=front*vec3(.35,.12,.17)*exp(-2.1*radius)+light*vec3(1.7,1.28,1.14);
 col=mix(col,vec3(.127,.039,.057)+lit*vec3(.237,.071,.078),clouds*.96);
 col+=lit*vec3(.036,.006,.007);
 // Let the lowest bank dissolve into the horizon, rather than aliasing a
 // stack of ever thinner black cloud lines in the 1997 preset.
 return mix(vec3(.34,.097,.126),max(vec3(.005),col),.27+.73*smoothstep(.0,.12,y));}
`;
const surfaceVertex=`precision highp float;
attribute vec3 position,normal;attribute vec2 uv;attribute vec4 color,aux;
uniform mat4 worldViewProjection;uniform float uTime;
varying vec3 p,N,col;varying vec2 vUV;varying float ao;
void main(){p=position;
#ifdef LEAF
 p.x+=aux.y*(.046*sin(p.x*.91+p.z*.37+uTime*1.13)+.027*sin(p.z*1.09+uTime*.77));
#endif
 N=normal;col=color.rgb*2.;ao=aux.x;vUV=uv;gl_Position=worldViewProjection*vec4(p,1.);}`;
export function registerHollowShaders(){const S=Effect.ShadersStore;if(S.hsSkyVertexShader)return;
 S.hsSkyVertexShader=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;uniform vec3 uEye;varying vec3 vDir;
 void main(){vDir=position;vec4 q=worldViewProjection*vec4(uEye+position*310.,1.);gl_Position=q.xyww;gl_Position.z*=.99997;}`;
 S.hsSkyFragmentShader=`precision highp float;varying vec3 vDir;uniform float uTime;${noise}${sky}
 void main(){gl_FragColor=vec4(heavens(normalize(vDir)),1.);}`;
 S.hsSolidVertexShader=surfaceVertex;
 S.hsSolidFragmentShader=`precision highp float;varying vec3 p,N,col;varying vec2 vUV;varying float ao;uniform sampler2D uTile;
 #ifdef ROCK
 uniform sampler2D uTufa;
 #endif
 ${air}
 void main(){if(uReflection>.5 && p.y<-.015)discard;vec3 n=normalize(N),v=normalize(uEye-p),key=normalize(vec3(-.60,.68,.47));vec4 tile=texture2D(uTile,vUV);
 vec3 base=col;float nd=max(0.,dot(n,key)),skyFill=clamp(n.y*.46+.53,.06,1.);
 #ifdef LEAF
 if(tile.a<.36)discard;base*=tile.rgb;nd=.48;skyFill=.81;
 #else
 float grain=dot(tile.rgb,vec3(.30,.56,.14));float large=val(p.xz*.47+p.y*.22);
 base*=.65+grain*.84+large*.14;
 #ifdef ROCK
 // Surface grain in all three planes, including the back of the head.
 // RG encodes the gradient of the vesicles, B the iron/mineral stain.
 vec3 w=pow(abs(n),vec3(4.));w/=max(.001,w.x+w.y+w.z);vec3 tc=p*.225;
 vec3 tx=texture2D(uTufa,tc.zy).rgb,ty=texture2D(uTufa,tc.xz+4.13).rgb,tz=texture2D(uTufa,tc.xy+1.64).rgb;
 float mineral=dot(w,vec3(tx.b,ty.b,tz.b));vec2 bx=tx.rg-.5,by=ty.rg-.5,bz=tz.rg-.5;
 vec3 bump=w.x*vec3(0,bx.y,bx.x)+w.y*vec3(by.x,0,by.y)+w.z*vec3(bz.x,bz.y,0);
 n=normalize(n+bump*1.08);nd=max(0.,dot(n,key));
 float lichen=smoothstep(.37,.69,folds(p.xy*.39+p.zy*.17)+.23*(mineral-.42));
 base*=mix(vec3(.72,.69,.66),vec3(1.23,1.17,1.04),smoothstep(.19,.68,mineral));base*=mix(vec3(.79,.82,.86),vec3(1.09,1.04,.90),lichen);
 #ifdef EFFIGY
 float strat=sin(2.9*p.y+2.9*large+p.x*.23+p.z*.18);float seam=1.-smoothstep(.024,.105,abs(strat));base*=1.-.15*seam;
 #endif
 #endif
 #endif
 vec3 lighting=vec3(.089,.088,.115)+skyFill*vec3(.121,.124,.16)+nd*vec3(.73,.66,.53);
 lighting+=max(0.,dot(n,normalize(vec3(.62,.24,-.61))))*vec3(.19,.075,.091);
 vec3 l=uLamp-p;float dl=max(.08,length(l));lighting+=uFire*vec3(1.,.52,.23)*max(.16,dot(n,l/dl))/(1.+dl*dl*.46);
 vec3 g=uGate+vec3(0,1.55,0)-p;float dg=length(g);lighting+=vec3(.90,.63,.46)*max(.17,dot(n,g/max(.05,dg)))/(1.+dg*dg*.11);
 vec3 shaded=base*lighting*(.24+.76*ao);gl_FragColor=vec4(aerial(shaded,p),1.);}`;
 S.hsWaterVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;
 varying vec3 p;varying vec4 clip;varying float depth;void main(){p=position;depth=uv.x;clip=worldViewProjection*vec4(p,1.);gl_Position=clip;}`;
 S.hsWaterFragmentShader=`precision highp float;varying vec3 p;varying vec4 clip;varying float depth;uniform sampler2D uMirror;uniform float uLive;${air}
 void main(){if(depth<.001)discard;vec3 v=normalize(uEye-p);float dist=distance(p,uEye),t=uTime;
 float n=val(p.xz*.83);vec2 r=vec2(sin(3.8*p.z+.82*p.x+t*.79+2.8*n)+.42*sin(9.4*p.x+2.8*p.z-t*1.12),sin(4.1*p.x-2.3*p.z+t*.53+3.1*n));
 float calm=1.-smoothstep(34.,90.,dist);vec2 pos=clip.xy/clip.w*.5+.5;vec2 duv=r*(.0011+.0015*calm);
 vec3 skyFallback=mix(vec3(.34,.071,.116),vec3(.11,.028,.074),abs(v.y));
 vec3 reflected=mix(skyFallback,texture2D(uMirror,clamp(pos+duv,.002,.998)).rgb,uLive);
 // The suspended sediment absorbs green even in a reflection. Leave the
 // brightest glints from the moon and the returning light nearly silver.
 float glint=smoothstep(.59,.94,min(reflected.r,min(reflected.g,reflected.b)));
 reflected*=mix(vec3(1.02,.54,.62),vec3(1.),glint);
 float fres=.23+.65*pow(1.-clamp(v.y,0.,1.),2.6);float salt=1.-smoothstep(.015,.32,depth);
 vec3 ink=mix(vec3(.41,.113,.116),vec3(.327,.016,.043),smoothstep(0.,.83,depth));ink*=.81+.23*val(p.xz*.17)+.063*r.x;
 float foam=(1.-smoothstep(.025,.073,abs(depth-.073-.046*r.y)))*(.18+.54*n)*salt;
 vec3 water=mix(ink,reflected,fres*.83)+foam*vec3(.40,.28,.29);
 gl_FragColor=vec4(mix(water,aerial(water,p),.72),clamp(.71+depth*1.2,0.,1.));}`;
 S.hsCleftVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;
 S.hsCleftFragmentShader=`precision highp float;varying vec2 vUV;uniform float uTime;${noise}
 void main(){float h=vUV.y,x=(vUV.x-.5)*2.;float rad=.07+.52*pow(max(0.,sin(3.14159*clamp((h+.12)/1.09,0.,1.))),.67);
 float drift=.117*h*h+.028*sin(h*8.4);float d=abs(x-drift)-rad;float vein=val(vec2(x*12.+.3*sin(9.*h),h*1.7-uTime*.15));
 float core=(1.-smoothstep(-.036,.026,d))*(1.-smoothstep(.86,.998,h));float pen=exp(-max(0.,d)*8.6)*(1.-smoothstep(.88,1.,h));
 float silk=folds(vec2(x*17.+.3*sin(h*8.),h*1.67-uTime*.09));
 vec3 c=mix(vec3(.55,.42,.345),vec3(1.18,1.09,.85),.26+.50*vein+.24*silk);
 c*=.79+.21*(1.-smoothstep(.19,.78,abs(x)));float alpha=core+pen*.33;
 if(alpha<.008)discard;gl_FragColor=vec4(mix(vec3(.64,.41,.28),c,core),min(1.,alpha));}`;
}
