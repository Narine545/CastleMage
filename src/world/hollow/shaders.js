import { Effect } from '@babylonjs/core/Materials/effect.js';

import { PROJECTION,SUNLIGHT } from './tidelight.js';
const noise=`
float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float val(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float folds(vec2 p){mat2 m=mat2(1.64,1.06,-1.06,1.64);float a=.53*val(p);p=m*p+3.17;a+=.27*val(p);p=m*p-6.29;a+=.133*val(p);return a+.067*val(m*p);}
`;
const air=`
uniform vec3 uEye,uLamp,uGate,uWick0,uWick1,uWick2;uniform float uTime,uReflection,uHaze,uFire;
${noise}
${SUNLIGHT}
float pool(vec3 p,vec3 n,vec3 wick){vec3 l=wick-p;float d2=max(.01,dot(l,l));return (.22+.78*max(0.,dot(n,l)*inversesqrt(d2)))*max(0.,1.-d2/63.)/(1.+d2*.69);}
vec3 aerial(vec3 col,vec3 p){
 vec3 eye=uEye;if(uReflection>.5 && eye.y<0. && p.y>0.)eye=mix(eye,p,-eye.y/(p.y-eye.y));
 vec3 ray=p-eye;float dist=length(ray);vec3 dir=ray/max(.01,dist);float sunward=pow(max(0.,dot(dir,key)),4.);
 // Integrate just the slice of the ray inside the cold marine layer. On
 // the high fell the air is clear, even with miles of water behind it.
 float lo=0.,hi=1.;if(abs(ray.y)>.001){float f=(5.8-eye.y)/ray.y;if(ray.y>0.)hi=clamp(f,0.,1.);else lo=clamp(f,0.,1.);}else if(eye.y>5.8)hi=0.;
 float trans=1.;vec3 scatter=vec3(0.);float span=(hi-lo)*dist;
 if(uHaze>.5 && span>.05){for(int i=0;i<6;i++){
  vec3 q=mix(eye,p,mix(lo,hi,(float(i)+.5)/6.));vec2 w=q.xz*vec2(.057,.097)+vec2(uTime*.019,-uTime*.006);
  float eddy=.68*val(w)+.32*val(w*2.53+9.);float height=.63+1.17*eddy+.32*sin(q.x*.083-q.z*.054+uTime*.051);
  float dh=(max(q.y,0.)-height)/(.56+.93*eddy);float mass=exp(-dh*dh)*smoothstep(.22,.67,eddy);
  float k=1.-exp(-.030*min(span,190.)*mass/6.);float lit=clearanceAt(q);
  vec3 mist=mix(vec3(.115,.117,.171),vec3(.46,.377,.391)+sunward*vec3(.23,.095,.018),lit);
  mist+=vec3(.19,.31,.44)*exp(-.016*dot(q.xz-uGate.xz,q.xz-uGate.xz));vec2 lamp=q.xz-uWick0.xz;vec2 ferry=q.xz-uWick1.xz;
  mist+=vec3(.61,.27,.064)*max(exp(-.16*dot(lamp,lamp)),exp(-.16*dot(ferry,ferry)));scatter+=trans*k*mist;trans*=1.-k;
 }}
 vec3 airlight=mix(vec3(.168,.120,.182),vec3(.44,.209,.171),sunward);
 col=mix(col,airlight,1.-exp(-max(0.,dist-12.)*.0036));return col*trans+scatter;}
`;
const sky=`
const vec3 cresDir=vec3(.21854,.38766,-.89553);
float stars(vec2 st,float scale,float salt){vec2 q=st*scale+salt,id=floor(q);float r=hash(id+71.3);vec2 s=vec2(hash(id+.33),hash(id+7.81));vec2 f=fract(q)-(.10+.80*s);
 float aa=clamp(max(fwidth(q.x),fwidth(q.y)),.01,.85);float size=.021+.050*r*r;float pin=1.-smoothstep(max(0.,size-.33*aa),size+aa*.62,length(f));return pin*size/(size+.36*aa)*step(.54,r)*(.32+.68*r);}
vec3 heavens(vec3 d){
 float y=max(d.y,0.);vec3 col=mix(vec3(.378,.085,.113),vec3(.048,.027,.068),smoothstep(-.025,.44,y));
 col=mix(col,vec3(.017,.018,.044),smoothstep(.32,.94,y));
 vec2 plane=d.xz/(.24+y*.97);float t=uTime*.0022;
 vec2 warp=vec2(folds(plane*.91+7.1),folds(plane*1.23-14.2));vec2 curled=plane*2.45+warp*1.69+vec2(t,-.32*t);
 float haze=folds(curled)*.76+.24*folds(curled*3.4+warp*.7);
 float clouds=smoothstep(.46,.655,haze)*(.91-.64*smoothstep(.18,.76,y));
 float lit=smoothstep(.432,.523,haze)*(1.-smoothstep(.515,.63,haze));
 float opening=pow(max(0.,dot(normalize(vec3(-.60,.45,.66)),d)),13.);
 col+=opening*vec3(.63,.305,.154)*(1.-.8*clouds);
 vec2 oct=d.xz/(abs(d.x)+abs(d.z)+abs(d.y)+.0001);
 float dust=folds(d.xz*10.+d.y*5.7);float lane=exp(-10.*abs(d.y*.49+d.x*.32+d.z*.18-.265));
 col+=vec3(.038,.042,.075)*lane*dust;
 float pin=(stars(oct,123.,33.)+.39*stars(oct,213.,-9.))*smoothstep(.005,.14,y)*(.46+.49*dust);
 col+=vec3(.89,.79,.90)*pin;
 vec3 md=normalize(cresDir),right=normalize(cross(md,vec3(0,1,0))),up=cross(right,md);
 vec2 m=vec2(dot(d,right),dot(d,up))/.052;float radius=length(m),front=step(.96,dot(md,d));
 float aa=max(.014,fwidth(radius));float disc=front*(1.-smoothstep(1.-aa,1.+aa,radius));
 float light=disc*smoothstep(.991-aa,1.004+aa,length(m-vec2(.255,.261)));
 col=mix(col,vec3(.065,.032,.068),disc*.83);col+=front*vec3(.35,.12,.17)*exp(-2.1*radius)+light*vec3(1.7,1.28,1.14);
 col=mix(col,vec3(.127,.039,.057)+lit*vec3(.237,.071,.078),clouds*.86);
 col+=lit*vec3(.036,.006,.007);
 // Let the lowest bank dissolve into the horizon, rather than aliasing a
 // stack of ever thinner black cloud lines in the 1997 preset.
 return mix(vec3(.30,.108,.144)+opening*vec3(.31,.17,.055),max(vec3(.005),col),smoothstep(-.008,.18,d.y));}
`;
const surfaceVertex=`precision highp float;
attribute vec3 position,normal;attribute vec2 uv;attribute vec4 color,aux;uniform mat4 worldViewProjection;uniform float uTime;
varying vec3 p,N,col;varying vec2 vUV;varying vec2 bed;
#ifdef SKIFF
uniform mat4 world;uniform vec3 uOrigin;
#endif
#ifdef BELL
uniform vec3 uPivot;uniform float uSwing;
#endif
void main(){p=position;N=normal;
#if defined(LEAF) || defined(BLADE)
 p.xz+=aux.y*(.118*sin(dot(p.xz,vec2(.23,.13))+uTime*1.31)+.043*sin(p.z*.63+uTime*1.92))*vec2(1.,.52);
#endif
#ifdef BELL
 mat2 rot=mat2(cos(uSwing),sin(uSwing),-sin(uSwing),cos(uSwing));p.yz=uPivot.yz+rot*(p.yz-uPivot.yz);N.yz=rot*N.yz;
#endif
 gl_Position=worldViewProjection*vec4(p,1.);
#ifdef SKIFF
 p=(world*vec4(position,1.)).xyz-uOrigin;N=mat3(world)*normal;
#endif
 col=color.rgb*2.;bed=vec2(aux.x,color.a);vUV=uv;}`;
export function registerHollowShaders(){const S=Effect.ShadersStore;if(S.hsSkyVertexShader)return;
 S.hsSkyVertexShader=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;uniform vec3 uEye;varying vec3 vDir;
 void main(){vDir=position;vec4 q=worldViewProjection*vec4(uEye+position*310.,1.);gl_Position=q.xyww;gl_Position.z*=.99997;}`;
 S.hsSkyFragmentShader=`precision highp float;varying vec3 vDir;uniform float uTime;${noise}${sky}
 void main(){gl_FragColor=vec4(heavens(normalize(vDir)),1.);}`;
 S.hsCastVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;varying vec2 vUV;${PROJECTION}
 void main(){vUV=uv;gl_Position=vec4(plate(position),1.);}`;
 S.hsCastFragmentShader=`precision highp float;varying vec2 vUV;
 #ifdef CUT
 uniform sampler2D uAtlas;
 #endif
 void main(){
 #ifdef CUT
 if(texture2D(uAtlas,vUV).a<.40)discard;
 #endif
 vec2 e=fract(min(gl_FragCoord.z,.9999)*vec2(1.,255.));gl_FragColor=vec4(e.r-e.g/255.,e.g,0.,1.);}`;
 S.hsSolidVertexShader=surfaceVertex;
 S.hsSolidFragmentShader=`precision highp float;varying vec3 p,N,col;varying vec2 vUV,bed;uniform sampler2D uTile;
 #ifdef ROCK
 uniform sampler2D uTufa;
 #endif
 #if defined(BARK) || defined(GROUND)
 uniform sampler2D uRelief;
 vec3 tangentNormal(vec3 n,vec2 uv,vec2 slope){vec3 px=dFdx(p),py=dFdy(p);vec2 ax=dFdx(uv),ay=dFdy(uv);
 vec3 v=cross(py,n),w=cross(n,px),t=v*ax.x+w*ay.x,b=v*ax.y+w*ay.y;float scale=inversesqrt(max(1e-9,max(dot(t,t),dot(b,b))));return normalize(n+(t*slope.x+b*slope.y)*scale);}
 #endif
 #ifdef GROUND
 uniform sampler2D uSoil,uCrag,uStoneGrain;
 #endif
 ${air}
 void main(){if(uReflection>.5 && p.y<-.015)discard;vec3 n=normalize(N),v=normalize(uEye-p);vec4 tile=texture2D(uTile,vUV);
 vec3 base=col;float spec=.021,transmission=0.;float large=val(p.xz*.41+p.y*.22);
 #ifdef LEAF
 float cut=mix(.38,.19,smoothstep(11.,56.,distance(p,uEye)));if(tile.a<cut)discard;base*=pow(max(tile.rgb,.001),vec3(1.47))*1.04;transmission=.17;spec=.008;
 #ifdef HERB
 if(distance(p.xz,uEye.xz)>mix(49.,66.,hash(floor(p.xz*9.))))discard;
 #endif
 #elif defined(BARK)
 vec3 b=texture2D(uRelief,vUV).rgb;n=tangentNormal(n,vUV,(b.rg-.5)*2.65);float bleached=val(p.xz*.44+p.y*.12);
 base*=tile.rgb*mix(1.55,2.0,bleached)*(.65+.48*b.b);spec=.045+.075*b.b;
 #elif defined(GROUND)
 float soil=clamp(bed.y+.72*(large-.51),0.,1.);vec3 geom=n;float slope=1.-smoothstep(.58,.91,n.y);vec2 st=vUV*.83+vec2(.35,-.49);
 vec3 duff=texture2D(uSoil,st).rgb,relief=texture2D(uRelief,st).rgb;
 n=tangentNormal(n,st,(relief.rg-.5)*(1.1+soil*1.58));float seam=smoothstep(.06,.31,abs(sin(p.z*2.5+p.x*1.31+6.*large)));
 vec3 salt=col*(.49+tile.rgb*1.06)*(.85+.14*seam);base=mix(salt,duff*(1.17+.42*large),soil);
 if(slope>.001){
   // Cross-bedded shale breaks into cool faces and rusty scars. Project each
   // side separately; interpolating UV planes made distant slopes band.
   float az=abs(geom.z)/(abs(geom.x)+abs(geom.z)+.001);vec2 xz=p.zy*vec2(.23,.33),zz=p.xy*vec2(.23,.33)+.34;
   float wear=folds(vec2(.079*p.x+.037*p.z,.081*p.y+.026*p.z));
   vec3 rock=mix(texture2D(uCrag,xz).rgb,texture2D(uCrag,zz).rgb,az);
   vec3 bx=texture2D(uStoneGrain,xz*.86).rgb-.5,bz=texture2D(uStoneGrain,zz*.86).rgb-.5;
   vec3 face=mix(vec3(.185,.182,.211),vec3(.385,.349,.315),smoothstep(.27,.72,wear));
   base=mix(base,face*(.67+.92*rock)*(.88+.22*large),slope);
   n=normalize(mix(n,normalize(geom+mix(vec3(0,bx.y,bx.x),vec3(bz.x,bz.y,0.),az)*1.23),slope));}
 spec=mix(.27,.037,smoothstep(.04,.94,p.y));
 #elif defined(BLADE)
 transmission=.19;
 #else
 base*=.65+dot(tile.rgb,vec3(.30,.56,.14))*.84+large*.14;
 #ifdef OAK
 base=col*tile.rgb*(1.05+.33*large);
 #endif
 #ifdef METAL
 float patina=smoothstep(.41,.67,.51*folds(p.xz*2.7+p.y*1.71)+.49*tile.g);spec=.21+.22*(1.-patina);
 base=col*mix(tile.rgb*1.19,vec3(.138,.223,.186),patina*.73);
 #endif
 #ifdef ROCK
 // Surface grain in all three planes, including the back of the head.
 // RG encodes the gradient of the vesicles, B the iron/mineral stain.
 vec3 w=pow(abs(n),vec3(4.));w/=max(.001,w.x+w.y+w.z);vec3 tc=p*.225;
 vec3 tx=texture2D(uTufa,tc.zy).rgb,ty=texture2D(uTufa,tc.xz+4.13).rgb,tz=texture2D(uTufa,tc.xy+1.64).rgb;
 float mineral=dot(w,vec3(tx.b,ty.b,tz.b));vec2 bx=tx.rg-.5,by=ty.rg-.5,bz=tz.rg-.5;
 vec3 bump=w.x*vec3(0,bx.y,bx.x)+w.y*vec3(by.x,0,by.y)+w.z*vec3(bz.x,bz.y,0);
 n=normalize(n+bump*1.08);
 float lichen=smoothstep(.37,.69,folds(p.xy*.39+p.zy*.17)+.23*(mineral-.42));
 base*=mix(vec3(.72,.69,.66),vec3(1.23,1.17,1.04),smoothstep(.19,.68,mineral));base*=mix(vec3(.79,.82,.86),vec3(1.09,1.04,.90),lichen);
 #ifdef EFFIGY
 float strat=sin(2.9*p.y+2.9*large+p.x*.23+p.z*.18);float seam=1.-smoothstep(.024,.105,abs(strat));base*=1.-.15*seam;
 #endif
 #endif
 #endif
 float lit=clearanceAt(p+n*.059),ndl=max(0.,dot(n,key));float wrap=transmission*max(0.,dot(-n,key));
 float up=clamp(.52+.48*n.y,0.,1.);vec3 moon=normalize(vec3(.21854,.38766,-.89553));
 vec3 lighting=vec3(.079,.085,.124)+up*vec3(.116,.146,.185)+max(0.,dot(n,moon))*vec3(.18,.235,.324);
 lighting+=lit*(ndl+wrap)*vec3(.99,.745,.548);lighting+=max(0.,-n.y)*vec3(.158,.061,.060);
 #ifdef GROUND
 lighting+=smoothstep(3.,13.,p.y)*(1.-lit)*vec3(.088,.105,.146);
 #endif
 vec3 l=uLamp-p;float dl=max(.08,length(l));lighting+=uFire*vec3(1.,.53,.25)*max(.15,dot(n,l/dl))/(1.+dl*dl*.42);
 vec3 g=uGate+vec3(0,1.72,0)-p;float dg=length(g);lighting+=vec3(.48,.92,1.32)*max(.23,dot(n,g/max(.05,dg)))/(1.+dg*dg*.18);
 lighting+=vec3(1.93,.92,.32)*(pool(p,n,uWick0)+pool(p,n,uWick1)+pool(p,n,uWick2));
 vec3 shaded=base*lighting*(.19+.81*bed.x)+lit*spec*vec3(.83,.66,.47)*pow(max(0.,dot(n,normalize(v+key))),29.);
 gl_FragColor=vec4(aerial(shaded,p),1.);}`;
 S.hsWaterVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;
 varying vec3 p;varying vec4 clip;varying float depth;void main(){p=position;depth=uv.x;clip=worldViewProjection*vec4(p,1.);gl_Position=clip;}`;
 S.hsWaterFragmentShader=`precision highp float;varying vec3 p;varying vec4 clip;varying float depth;uniform sampler2D uMirror;uniform float uLive;uniform vec3 uVessel,uBoatLamp;uniform vec2 uRoute;${air}
 void main(){if(depth<.001)discard;vec3 v=normalize(uEye-p);float dist=distance(p,uEye),t=uTime;
 float n=val(p.xz*.83);vec2 r=vec2(sin(3.8*p.z+.82*p.x+t*.79+2.8*n)+.42*sin(9.4*p.x+2.8*p.z-t*1.12),sin(4.1*p.x-2.3*p.z+t*.53+3.1*n));
 float calm=1.-smoothstep(34.,90.,dist);vec2 pos=clip.xy/clip.w*.5+.5;vec2 duv=r*(.0011+.0015*calm);
 vec3 skyFallback=mix(vec3(.34,.071,.116),vec3(.11,.028,.074),abs(v.y));
 vec3 reflected=uLive>.5?texture2D(uMirror,clamp(pos+duv,.002,.998)).rgb:skyFallback;
 // The suspended sediment absorbs green even in a reflection. Leave the
 // brightest glints from the moon and the returning light nearly silver.
 float glint=smoothstep(.59,.94,min(reflected.r,min(reflected.g,reflected.b)));
 reflected*=mix(vec3(1.02,.54,.62),vec3(1.),glint);
 float fres=.23+.65*pow(1.-clamp(v.y,0.,1.),2.6);float salt=1.-smoothstep(.015,.32,depth);
 vec3 ink=mix(vec3(.32,.091,.090),vec3(.235,.016,.044),smoothstep(0.,.83,depth));ink*=.81+.23*val(p.xz*.17)+.063*r.x;
 float foam=(1.-smoothstep(.025,.073,abs(depth-.073-.046*r.y)))*(.18+.54*n)*salt;
 vec3 normal=normalize(vec3(r.x*.059,1.,r.y*.067));float lit=clearanceAt(p),gloss=pow(max(0.,dot(normal,normalize(key+v))),76.);
 vec3 water=mix(ink*(.63+.37*lit),reflected,fres*.95)+foam*vec3(.36,.28,.30)+lit*gloss*vec3(.87,.45,.29);
 // Rings at the chain and two diverging crests behind the stem.
 vec2 delta=p.xz-uVessel.xz;vec2 axis=uRoute;float keel=dot(delta,axis),back=-keel*sign(uVessel.y),beam=abs(dot(delta,vec2(-axis.y,axis.x)));
 float tHull=keel/4.6,stem=pow(abs(tHull),2.6),beamAtWater=((1.-stem)*(1.+.09*tHull)+.035)*(.19+.88*(.39-.46*stem)/.92);
 if(abs(tHull)<1. && beam<max(0.,beamAtWater-.024))discard;
 float wake=exp(-1.6*abs(beam-.85-.23*back))*smoothstep(1.,4.5,back)*(1.-smoothstep(4.5,18.,back));water+=abs(uVessel.y)*wake*vec3(.21,.14,.16)*(.52+.48*cos(5.6*back-2.3*t));
 vec2 lamp=p.xz-uBoatLamp.xz;water+=vec3(.84,.42,.105)*exp(-dot(lamp,lamp)*.40)*(.18+.082*r.x);
 gl_FragColor=vec4(mix(water,aerial(water,p),.72),clamp(.71+depth*1.2,0.,1.));}`;
 S.hsWickVertexShader=`precision highp float;attribute vec3 position,normal;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;
 S.hsWickFragmentShader=`precision highp float;varying vec2 vUV;uniform float uTime;void main(){float face=abs(fract(8.*vUV.x)-.5);float h=clamp(vUV.y,0.,1.);float wick=exp(-4.*face-5.*abs(h-.36));float warm=.92+.08*sin(7.*uTime+8.*h);
 gl_FragColor=vec4(mix(vec3(.70,.27,.055),vec3(1.83,1.42,.68),wick)*warm*(1.-.43*h),1.);}`;
}
