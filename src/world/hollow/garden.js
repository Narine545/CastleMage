// Terrestrial plants in the garden grow in real pockets on the counterscarp,
// at the spring of an arch and in two stone basins, never in a tread. The
// fronds have a folded rachis; pendent ivy leaves have a midrib and lobes.
import {TAU} from './survey.js';
const S=Math.sin,C=Math.cos;
export function tuft(g,[x,y,z],rng,size=1){const n=rng.int(6,9);
  for(let j=0;j<n;j++){const a=TAU*j/n+rng.range(-.36,.36),reach=size*rng.range(.32,.71),h=size*rng.range(.23,.52),w=size*rng.range(.072,.125),tilt=rng.range(-.39,.44);
    const at=(f,t)=>{const width=w*(.67+.33*S(Math.PI*f)),u=reach*f;
      return [x+C(a)*u-S(a)*t*width,y+h*(Math.sin(2.93*f)+tilt*f)+.042*(1-Math.abs(t))*S(Math.PI*f),z+S(a)*u+C(a)*t*width];};
    const uv=(f,t)=>[(t+1)*.5,f],k=rng.range(.67,1.03);g.setTint(.77*k,.84*k,.70*k);
    for(let k=0;k<3;k++)for(const t of [-1,0]){const f=k/3,F=(k+1)/3;g.addQuad(at(f,t),at(F,t),at(F,t+1),at(f,t+1),[C(a)*f,.89,S(a)*f],[uv(f,t),uv(F,t),uv(F,t+1),uv(f,t+1)]);}}
}
// Growing plane returned by at(u,drop,normalOffset) follows a cylindrical
// wall just as well as a masonry pier. Local leaves alternate along a stem.
export function tendril(g,at,face,rng,len,spread=.32,size=.105){const drift=rng.range(-spread,spread),wave=rng.range(0,6.28),p=t=>drift*t+.095*S(t*6+wave)+.056*S(t*10-wave),n=Math.max(5,Math.ceil(len/.19));
  for(let i=0;i<n;i++){const t=i/n,T=(i+1)/n,u=p(t),v=t*len;liana(g,at(u,v,.033),at(p(T),T*len,.029),rng);
    for(const k of [-1,1]){const r=size*rng.range(.63,1.47)*(1-.38*t),s=k*(i%2?.89:1.10),U=u+s*r*.64,V=v+r*.49,
      leaf=(dx,dy,d)=>at(U+k*r*dx,V+r*dy,.045+.36*r+d*r),centre=leaf(.14,.12,.24);
      const rim=[[-.49,-.52],[-.14,-.32],[.10,-.80],[.42,-.29],[.92,-.28],[.66,.11],[1.03,.27],[.32,.53],[.05,1.12],[-.25,.65],[-.65,.51],[-.51,.19],[-.87,.06]];
      const q=rng.range(.77,1.30);for(let j=0;j<rim.length;j++){const a=rim[j],b=rim[(j+1)%rim.length],lit=q*(j<6?.96:.74);g.setTint(.27*lit,.421*lit,.22*lit);g.addTri(centre,leaf(...a,-.09),leaf(...b,-.09),face);}}}}
function liana(g,a,b,rng){g.setTint(.25,.208,.141);g.addStrut(a,b,.009,.007,4,1,false,false);}
