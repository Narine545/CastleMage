import { C, S, service, down, sill } from './plan';
import { hinges } from './lighting';
// One afternoon vector for the sun camera, outside print, casement projections
// and suspended dust. Apertures are in house space; view rays stop at surfaces.
export const SUN = [-0.21, 0.69, -1.33] as const;
export const houseSpace = `vec3 home(vec3 v){return vec3(${C}*v.x-(${S})*v.z,v.y,(${S})*v.x+${C}*v.z);}`;
export const daylight = `
float lightsOfSash(vec2 q,float r,float s,float foot){
 float mask=lancet(q,r-.045,s,foot+.026);
 vec2 rails=abs(vec2(q.x,q.y-s));float bars=smoothstep(.012,.044,min(rails.x,rails.y));
 return mask*(.14+.86*bars)*(.35+.65*smoothstep(.012,.047,abs(q.y-mix(foot,s,.51))));
}
float dayAt(vec3 q){
 vec3 ray=home(sun);vec3 f=q+ray*(.15-q.z)/ray.z;
 float front=lightsOfSash(f.xy-vec2(-2.81,0),.42,2.48,1.62);
 // A ray has to cross the actual swinging leaf's plane BEFORE going outdoors.
 vec2 normal=vec2(-sin(ajar),cos(ajar)),axis=vec2(cos(ajar),sin(ajar));
 vec2 hinge=vec2(${sill.x},${sill.z})-normal*${sill.inset};
 float den=dot(normal,ray.xz);float t=dot(normal,hinge-q.xz)/(abs(den)<.0001?.0001:den);
 vec3 cut=q+t*ray;float along=dot(cut.xz-hinge,axis);
 float blocked=lancet(vec2(along-.91,cut.y),.91,3.07,.90)*step(0.,t);
 front+=lancet(f.xy,.855,3.07,.905)*(1.-blocked);
 vec3 w=q+ray*(-4.29-q.x)/ray.x;
 float west=lightsOfSash(vec2(w.z-1.14,w.y),.40,2.52,1.67)+lightsOfSash(vec2(w.z-6.83,w.y),.40,3.66,3.01)+lightsOfSash(vec2(w.z-11.66,w.y),.40,2.52,1.67);
 // The cellar has no exterior sun receivers; the cross-wall separates the rooms.
 return max(front*step(q.z,7.78),west*step(0.,(q.z-${service.wall})*(w.z-${service.wall})))*smoothstep(.82,.94,q.y)*(1.-step(1.02,q.x)*step(7.98,q.z));
}
float dust(vec3 q,vec3 camera){vec3 d=camera-q;float l=length(d),t=min(l,10.)/6.;d/=max(.01,l);float v=0.;
 for(int i=0;i<6;i++){vec3 a=q+d*t*(float(i)+.5);if(a.x>-4.20&&a.x<3.21&&a.z>.22&&a.z<14.74&&a.y<4.38&&a.y>.92)v+=dayAt(a)*t;}
 return 1.-exp(-.111*v);}
`;
export const practicals = hinges
  .map((_, i) => {
    const well = i === 4,
      porch = i === 5,
      rear = i === 2 || i === 3;
    const domain = porch
      ? '(1.-smoothstep(.01,.60,hp.z))'
      : well
        ? 'smoothstep(11.4,13.7,hp.z)'
        : rear
          ? 'smoothstep(7.65,8.02,hp.z)'
          : '(1.-smoothstep(7.71,7.98,hp.z))';
    return `illum+=lamp(hp,wicks[${i}],hn,${well ? '4.8' : porch ? '3.6' : '5.7'},${well ? '2.30' : rear ? '1.48' : '1.44'})*${domain}*(.97+.030*sin(clock*7.2+${i}.3));`;
  })
  .join('\n');
export const roomLight = `vec3 illum=mix(vec3(.305,.319,.345),vec3(.435,.42,.372),.5+.5*hn.y);
 float cellar=smoothstep(${down.start},14.2,hp.z)*(1.-smoothstep(-1.,1.,hp.y));illum*=1.-.66*cellar;
 float wallAO=clamp(min(min(hp.x+4.22,3.22-hp.x),min(hp.z-.20,14.76-hp.z)),0.,1.);
 float seam=.78+.22*smoothstep(0.,.52,max(wallAO,hp.y-.90));
 float under=1.-.25*exp(-2.4*abs(hp.z-5.5))*exp(-1.2*max(0.,abs(hp.x-.93)-2.19))*(1.-smoothstep(.91,1.32,hp.y));
 illum*=mix(1.,seam*under,ao);
 illum+=vec3(.24,.30,.30)*exp(-.25*distance(hp,vec3(-3.76,2.52,1.15)))+vec3(.18,.19,.16)*exp(-.25*distance(hp,vec3(.03,2.08,.18)));
 ${practicals}
 float sunPatch=dayAt(hp+.035*hn);illum+=vec3(1.47,1.11,.59)*max(0.,dot(hn,home(sun)))*sunPatch;
 c*=illum/(vec3(.88)+.205*illum);`;
