import { Effect } from '@babylonjs/core/Materials/effect.js';

import { waterlineCut } from './hullLines.js';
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
 // Intersect the sight line with the whole 12 m marine layer. Five
 // advected banks integrate over *distance*, including sight lines to sky.
 // Finer noisy six-point samples of an almost 1 m layer vanished at eye height.
 vec3 dry=mix(vec3(.155,.111,.169),vec3(.41,.215,.169),sunward);
 col=mix(col,dry,1.-exp(-max(0.,dist-12.)*.0029));if(uHaze<.5)return col;
 float lo=0.,hi=min(1.,185./max(dist,.01));if(abs(ray.y)>.001){float f=(12.-eye.y)/ray.y;if(ray.y>0.)hi=min(hi,max(0.,f));else lo=clamp(f,0.,hi);}else if(eye.y>12.)hi=0.;
 float span=(hi-lo)*dist;if(span<=.02)return col;
 float trans=1.;vec3 scatter=vec3(0.);
 for(int i=0;i<5;i++){vec3 q=mix(eye,p,mix(lo,hi,(float(i)+.5)/5.));
  vec2 w=vec2(q.x*.026+q.z*.012,q.z*.043-q.x*.016)+vec2(uTime*.012,-uTime*.008);
  float bank=.68*val(w)+.32*val(w*2.13+7.);float ceilH=2.7+5.1*bank;
  float mass=(.32+1.03*smoothstep(.21,.75,bank))*(1.-smoothstep(.9,ceilH+3.5,max(q.y,0.)))*exp(-.086*max(q.y,0.));
  float k=1.-exp(-span/(1.+span/162.)*.034*mass/5.);vec3 mist=mix(vec3(.214,.191,.244),vec3(.381,.306,.323),bank)+sunward*vec3(.123,.072,.033);
  mist+=vec3(.165,.233,.32)*exp(-.014*dot(q.xz-uGate.xz,q.xz-uGate.xz));vec2 l=q.xz-uWick0.xz,j=q.xz-uWick1.xz;
  mist+=vec3(.48,.22,.07)*max(exp(-.12*dot(l,l)),exp(-.12*dot(j,j)));scatter+=mist*(trans*k);trans*=1.-k;}
 return col*trans+scatter;}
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
#ifdef MOBILE
uniform mat4 world;uniform vec3 uOrigin;
#endif
void main(){p=position;N=normal;
#if defined(LEAF) || defined(BLADE)
 p.xz+=aux.y*(.118*sin(dot(p.xz,vec2(.23,.13))+uTime*1.31)+.043*sin(p.z*.63+uTime*1.92))*vec2(1.,.52);
#endif
 gl_Position=worldViewProjection*vec4(p,1.);
#ifdef MOBILE
 p=(world*vec4(position,1.)).xyz-uOrigin;N=mat3(world)*normal;
#endif
 col=color.rgb*2.;bed=vec2(aux.x,color.a);vUV=uv;}`;
export function registerHollowShaders(){const S=Effect.ShadersStore;if(S.hsSkyVertexShader)return;
 S.hsSkyVertexShader=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;uniform vec3 uEye;varying vec3 vDir;
 void main(){vDir=position;vec4 q=worldViewProjection*vec4(uEye+position*310.,1.);gl_Position=q.xyww;gl_Position.z*=.99997;}`;
 S.hsSkyFragmentShader=`precision highp float;varying vec3 vDir;${air}${sky}
 void main(){vec3 d=normalize(vDir),c=heavens(d);if(d.y<.24&&uHaze>.5){vec3 mist=aerial(c,uEye+d*232.);c=mix(c,mist,1.-smoothstep(.025,.24,d.y));}gl_FragColor=vec4(c,1.);}`;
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
 #ifdef FIGURE
 uniform sampler2D uWeather;
 #endif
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
 #ifdef GARDEN
 base=col*(.052+tile.rgb*1.42)*vec3(.88,1.09,.82);transmission=.28;
 #endif
 #ifdef HERB
 if(distance(p.xz,uEye.xz)>mix(49.,66.,hash(floor(p.xz*9.))))discard;
 #endif
 #elif defined(BARK)
 vec3 b=texture2D(uRelief,vUV).rgb;n=tangentNormal(n,vUV,(b.rg-.5)*2.65);float bleached=val(p.xz*.44+p.y*.12);
 base*=tile.rgb*mix(1.55,2.0,bleached)*(.65+.48*b.b);spec=.045+.075*b.b;
 #elif defined(GROUND)
 float soil=clamp(bed.y+.72*(large-.51),0.,1.);vec3 geom=n;float slope=1.-smoothstep(.58,.91,n.y);vec2 st=vUV*.83+vec2(.35,-.49);
 vec3 duff=texture2D(uSoil,st).rgb,relief=texture2D(uRelief,st).rgb;
 n=tangentNormal(n,st,(relief.rg-.5)*soil*2.24);
 vec2 grit=p.xz*.81;vec3 chips=texture2D(uTile,grit).rgb;
 vec3 smaller=texture2D(uTile,mat2(.71,-1.19,1.19,.71)*grit+vec2(3.8,1.4)).rgb;
 vec3 salt=mix(chips,smaller,.22+.36*large)*vec3(.97,.85,.83)*(.85+.24*val(p.xz*.15));base=mix(salt,duff*(1.17+.42*large),soil);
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
 #ifdef MASONRY
 vec3 weights=pow(abs(n),vec3(4.));weights/=max(.001,weights.x+weights.y+weights.z);
 vec3 albedo=texture2D(uTile,p.zy*.83).rgb*weights.x+texture2D(uTile,p.xz*.83+.69).rgb*weights.y+texture2D(uTile,p.xy*.83-.39).rgb*weights.z;
 float moss=smoothstep(.46,.68,folds(vec2(.44*p.x+.12*p.z,.31*p.z+.36*p.y))+.12*n.y);
 base=col*albedo*mix(vec3(1.16,1.14,1.09),vec3(.59,.72,.32),moss*.83);spec=.033;
 #endif
 #ifdef RUBBLE
 base=col*(.08+1.37*tile.rgb)*vec3(1.03,1.01,.94);spec=.028;
 #endif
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
 vec3 geomNormal=n;n=normalize(n+bump*1.08);
 float lichen=smoothstep(.37,.69,folds(p.xy*.39+p.zy*.17)+.23*(mineral-.42));
 base*=mix(vec3(.72,.69,.66),vec3(1.23,1.17,1.04),smoothstep(.19,.68,mineral));base*=mix(vec3(.79,.82,.86),vec3(1.09,1.04,.90),lichen);

 #ifdef FIGURE
 // Forward pockets retain their sculpted occlusion. The uncarved rear is
 // continuous, rain-worn greywacke, with broader salt blooms, no strata.
 if(bed.y>.001){vec3 rock=w.x*texture2D(uWeather,p.zy*.39).rgb+w.y*texture2D(uWeather,p.xz*.39).rgb+w.z*texture2D(uWeather,p.xy*.39).rgb;
  n=normalize(mix(n,geomNormal+.33*bump,bed.y));float crust=smoothstep(.31,.73,folds(p.xy*.15+p.zy*.083)+.24*(mineral-.47));
  base=mix(base,col*(.18+1.38*rock)*mix(vec3(.76,.78,.81),vec3(1.18,1.11,.94),crust),bed.y);}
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
 // At 200–400 m do not sample tufa pores, texel-sized procedural stains
 // or shadow depths. The survey itself supplies the broad windward faces.
 S.hsRangeVertexShader=`precision highp float;attribute vec3 position,normal;attribute vec4 color;uniform mat4 worldViewProjection;varying vec3 p,n,c;
 void main(){p=position;n=normal;c=color.rgb*2.;gl_Position=worldViewProjection*vec4(p,1.);}`;
 S.hsRangeFragmentShader=`precision highp float;varying vec3 p,n,c;${air}void main(){float ridge=max(0.,dot(normalize(n),key));float bed=val(vec2(.018*p.x+.007*p.z,.026*p.y+.011*p.z));
 vec3 chalk=c*(vec3(.37,.36,.49)+ridge*vec3(.54,.40,.36))*(.90+.22*bed);gl_FragColor=vec4(aerial(chalk,p),1.);}`;
 const sea=`uniform vec3 uVessel;uniform vec2 uRoute,uMotion;uniform float uTime;
 vec2 abeam(vec2 p){vec2 d=p-uVessel.xz;return vec2(dot(d,uRoute),dot(d,vec2(-uRoute.y,uRoute.x)));}
 float tideLift(vec2 p){vec2 k=abeam(p);float beam=abs(k.y),w=clamp(1.-pow(abs(k.x)/4.6,2.45),0.,1.)*.69;
 float d=length(vec2(max(0.,abs(k.x)-4.48),max(0.,beam-w)));return .037*sin(6.9*d-2.14*uTime)*exp(-.74*d)*(.66+1.8*abs(uMotion.x)+.82*abs(uVessel.y));}`;
 S.hsWaterVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;${sea}
 varying vec3 p;varying vec4 clip;varying float depth;void main(){p=position;depth=uv.x;p.y=tideLift(p.xz)*smoothstep(.01,.48,depth);clip=worldViewProjection*vec4(p,1.);gl_Position=clip;}`;
 S.hsWaterFragmentShader=`precision highp float;varying vec3 p;varying vec4 clip;varying float depth;uniform sampler2D uMirror;uniform float uLive;uniform vec3 uVessel,uBoatLamp,uBlade0,uBlade1;uniform vec2 uRoute,uMotion,uTail[5];uniform mat4 uInvBoat;uniform vec3 uOrigin;${waterlineCut}${air}
 void main(){if(depth<.001)discard;vec3 v=normalize(uEye-p);float dist=distance(p,uEye),t=uTime;
 float n=val(p.xz*.83);vec2 r=vec2(sin(3.8*p.z+.82*p.x+t*.79+2.8*n)+.42*sin(9.4*p.x+2.8*p.z-t*1.12),sin(4.1*p.x-2.3*p.z+t*.53+3.1*n));
 // Project the water fragment into the rocking, heaving hull. Interpolate
 // adjacent *built* stations, not a nominal still-water ellipse.
 if(dryBilge((uInvBoat*vec4(p+uOrigin,1.)).xyz))discard;
 vec2 delta=p.xz-uVessel.xz;float kx=dot(delta,uRoute),kz=dot(delta,vec2(-uRoute.y,uRoute.x)),speed=abs(uVessel.y);
 float foamBoat=0.;if(dot(delta,delta)<900.){
   float side=abs(kz),dir=sign(uVessel.y),lead=kx*dir,beam=.66*clamp(1.-pow(abs(kx/4.6),2.45),0.,1.);
   vec2 flow=vec2(kx*.86-t*.42*dir,kz*1.49),slip=vec2(val(flow*.93+9.3),val(flow*1.93-6.8));
   float lace=.55*val(flow*4.7+slip*2.8)+.45*val(flow*10.1+slip*.9);
   float foamCut=smoothstep(.27,.76,lace+.24*(slip.x-.5));
   // The rocking flank pushes a short irregular pressure ridge, not a
   // glowing closed ring around the silhouette. A wedge peels off the bow.
   float flank=exp(-2.3*abs(side-beam-.19-.23*(slip.x-.5)))*(1.-smoothstep(2.35,4.67,abs(kx)));
   float slap=.21+.19*sin(kx*1.06+2.67*n-t*1.57)+2.6*abs(uMotion.x)+3.6*max(0.,uMotion.y*sign(kz));
   float aft=4.28-lead,wr=beam+.10+.18*max(aft,0.)+.28*(slip.y-.5);
   float bow=speed*exp(-3.1*abs(side-wr))*smoothstep(-.28,1.04,aft)*(1.-smoothstep(6.9,10.2,aft));
   // Four recent keel segments make the stern V follow the bend. Exclude
   // the circular end of the first segment in front of the transom.
   float nearest=1e3,trail=0.;if(speed>.008&&lead<-2.2){for(int j=0;j<4;j++){vec2 u=uTail[j+1]-uTail[j],dd=p.xz-uTail[j];float f=clamp(dot(dd,u)/max(.0001,dot(u,u)),0.,1.),gap=length(dd-u*f);if(gap<nearest){nearest=gap;trail=(float(j)+f)*5.;}}}
   float feather=nearest-(.77+.245*trail+.67*(slip.x-.5)),stern=speed*exp(-1.68*abs(feather))*(1.-smoothstep(12.,20.,trail))*smoothstep(3.5,6.1,-lead);
   float eddy=.5+.5*cos(feather*5.7+.72*trail-t*2.51+4.3*slip.y);
   vec2 D0=p.xz-uBlade0.xz,D1=p.xz-uBlade1.xz,L=dot(D0,D0)<dot(D1,D1)?D0:D1;float bd=length(vec2(dot(L,uRoute)*.78,dot(L,vec2(-uRoute.y,uRoute.x))*1.18));
   float oarlet=speed*exp(-2.9*bd)*(1.-smoothstep(.016,.31,min(uBlade0.y,uBlade1.y))),ripple=sin(12.*bd-t*5.7+2.*n);
   foamBoat=foamCut*(flank*slap*(.25+.33*slip.y)+bow*(.42+.39*slip.x)+stern*(.19+.62*eddy)+oarlet*(.33+.63*lace));
   vec2 lateral=vec2(-uRoute.y,uRoute.x)*sign(kz);r+=lateral*(flank*slap*sin(5.1*side-t*1.8+kx*.74)+1.64*bow+stern*(eddy-.5)*3.1)+oarlet*ripple*vec2(1.82,-1.36);
 }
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
 // Aerated water borrows light from the sky: wet silver on the red tide,
 // never an additive light tube. The reflected image also bends at the crest.
 water=mix(water,vec3(.54,.43,.44)*(.62+.38*lit),clamp(foamBoat,0.,.82));
 vec2 lamp=p.xz-uBoatLamp.xz;water+=vec3(.84,.42,.105)*exp(-dot(lamp,lamp)*.40)*(.18+.082*r.x);
 gl_FragColor=vec4(aerial(water,p),clamp(.71+depth*1.2,0.,1.));}`;
 S.hsWickVertexShader=`precision highp float;attribute vec3 position,normal;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUV;void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;
 S.hsWickFragmentShader=`precision highp float;varying vec2 vUV;uniform float uTime;void main(){float x=abs(vUV.x-.5)*2.,h=vUV.y,seed=sin(7.2*uTime)*.027+sin(11.3*uTime)*.014;
 float flame=exp(-3.8*x*x-11.*abs(h-.32-seed));float edge=smoothstep(.70,1.,x)+smoothstep(.81,1.,h);
 vec3 glass=mix(vec3(.79,.344,.105),vec3(1.62,1.24,.57),flame)*(1.-.28*edge);gl_FragColor=vec4(glass,1.);}`;
}
