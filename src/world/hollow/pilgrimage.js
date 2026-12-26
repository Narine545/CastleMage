// The remains of a porter's way, in order from water to ringing room. The
// course edges are the same surveyed edges the walking controller steps on.
import {shoreHeight} from '../hollowShoreState.js';
import {tendril,tuft} from './garden.js';
import {createRng} from '../../utils/rng.js';
import {ASCENT,courses,courseAt,TOWER as T,WINDERS,winderY,polar,ARCH_STATIONS,wallHeight} from './pilgrimPlan.js';
import {BRIDGE,bridgeLevel} from './ferryPlan.js';
import {offset,TAU} from './survey.js';
import {geom,batch,flag,hewn} from './workshop.js';
const pi=Math.PI,C=Math.cos,S=Math.sin;
const strip=(a,b,l,r)=>[offset(a,l),offset(a,r),offset(b,r),offset(b,l)];
const atY=([x,z],y)=>[x,y,z];
function stone(g,k){g.setTint(k*.98,k,k*.93);}

// Clinging fans, not a green wall coating. Three hinged panels follow the
// supporting face; the silhouette and holes come from a cut ivy texture.
function drape(g,pt,w,h,f,k=.90){const a=(u,v)=>pt((u-.5)*w,v*h,.026+.045*Math.sin(u*3.14)*Math.sin(v*3.14));g.setTint(k*1.29,k*1.32,k*1.15);
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){const u=i/3,v=j/2,U=(i+1)/3,V=(j+1)/2;g.addQuad(a(u,v),a(U,v),a(U,V),a(u,V),f,[[u,1-v],[U,1-v],[U,1-V],[u,1-V]]);}}
function galleryArch(g,ivy,vines,beds,f,y,r,rng,broken){const P=(u,h,d)=>atY(offset(f,u,d),y+h),spring=1.98,rim=.49;
  const foot=(a,b,d,D,h)=>[P(a,h,d),P(b,h,d),P(b,h,D),P(a,h,D)];
  for(const k of [-1,1]){
    for(let j=0;j<6;j++){const toe=j===0?.12:j===5?.09:0,h=-.26+j*.37;stone(g,rng.range(.71,1.12));
      hewn(g,foot(k*(r-toe),k*(r+rim+.11+toe),-.46-toe,.46+toe,h),foot(k*(r-toe),k*(r+rim+.11+toe),-.46-toe,.46+toe,h+.369));}
    stone(g,1.13);hewn(g,foot(k*(r-.05),k*(r+rim+.18),-.56,.56,1.86),foot(k*(r-.08),k*(r+rim+.20),-.59,.59,spring));}
  const ring=(ang,R,d)=>P(R*C(ang),spring+R*S(ang)*1.12,d);
  for(let j=0;j<15;j++){const a=j*pi/15,b=(j+1)*pi/15,R=r+rim+(j===7?.13:0);stone(g,rng.range(.83,1.27));
    const slice=q=>[ring(q,r,-.46),ring(q,R,-.46),ring(q,R,.46),ring(q,r,.46)];hewn(g,slice(a),slice(b));
    for(const s of [-1,1]){stone(g,.96+.15*C(3*j));const mould=q=>[ring(q,r+.042,s*.46),ring(q,r+.133,s*.46),ring(q,r+.128,s*.52),ring(q,r+.063,s*.53)];hewn(g,mould(a),mould(b));}}
  // Shoulder walls make this a gateway, rather than a freestanding hoop.
  // A furnished crown shelters the doorway; its opposite shoulder is broken.
  for(const k of [-1,1]){
    const steps=k<0?3:2;for(let j=0;j<steps;j++){const u=r+.58+j*.48,lip=(steps-j)*.29,H=2.16+lip+(broken&&k===1?.42:0);
      stone(g,rng.range(.69,.96));hewn(g,foot(k*u,k*(u+.48),-.425,.425,-.69),foot(k*u,k*(u+.48),-.425,.425,H));
      stone(g,.97);hewn(g,foot(k*(u-.03),k*(u+.51),-.476,.476,H),foot(k*(u-.04),k*(u+.52),-.49,.49,H+.113));
      if(j===0||j===steps-1&&k<0)tuft(beds,P(k*(u+.23),H+.116,-.04),rng,rng.range(.75,1.11));}
    for(const side of [-1,1]){const face=[side*f.dx,0,side*f.dz];
      for(let j=0;j<3;j++){const u=k*(r+.15+.24*j);tendril(vines,(du,h,d)=>P(u+du,2.46-h,side*(.565+d)),face,rng,rng.range(1.3,2.39),.15,.092);}}
    // Low carved garden basins stand outside the passage, on stone feet.
    const [X,Y,Z]=P(k*2.06,-.24,-.98);stone(g,.89);g.addLathe(X,Y,Z,[[.31,-.42],[.34,.12],[.26,.18],[.22,.27],[.25,.36],[.395,.47],[.476,.69],[.49,.75],[.455,.79],[.399,.75],[.368,.59]],12,{capTop:true});
    tuft(beds,[X,Y+.70,Z],rng,1.64);}
  for(const side of [-1,1])for(const k of [-1,1]){const u=k*(r+.23);drape(ivy,(dx,h,d)=>P(u+dx,2.46-h,side*(.52+d)),.77+rng()*.31,1.37+rng()*.83,[-f.dx*side,0,-f.dz*side]);}
  for(const k of [-1,1]){const u=k*r*.57,h=spring+1.12*Math.sqrt((r+rim)**2-u*u);drape(ivy,(dx,dh,d)=>P(u+dx,h-dh,-.48-d),1.18,broken?.95:.69,[-f.dx,0,-f.dz]);}
}
function stairGarden(g,wall,ivy,vines,beds,rng){
  // Blind relieving arches in the outward scarp. The deep reveals stop
  // against masonry, not an invisible movement wall across an open doorway.
  const bays=[.14,.37,.60,.83].map(t=>{const s=ASCENT.stops[7]+t*(ASCENT.stops[8]-ASCENT.stops[7]);return {s,r:1.42,sp:courseAt(s).y-2.67};});
  for(const [i,c] of courses.entries()){
    const splits=[c.s,c.end];for(const v of bays)for(let j=0;j<=13;j++){const s=v.s+v.r*C(pi*j/13);if(s>c.s&&s<c.end)splits.push(s);}splits.sort((a,b)=>a-b);
    for(let j=1;j<splits.length;j++){
      const a=splits[j-1],b=splits[j],f=ASCENT.at(a),n=ASCENT.at(b),q=strip(f,n,-1.77,1.77),base=q.map(p=>Math.min(c.y-1.04,shoreHeight(...p)-.46)),top=c.y-.51,
        bay=bays.find(v=>Math.abs((a+b)/2-v.s)<v.r),ring=(h)=>q.map((p,i)=>atY(p,h[i]));stone(wall,1.04);
      if(!bay){hewn(wall,ring(base),q.map(p=>atY(p,top)));continue;}
      const sill=bay.sp-1.84,crown=s=>bay.sp+1.3*Math.sqrt(Math.max(0,1-((s-bay.s)/bay.r)**2)),head=[crown(a),crown(a),crown(b),crown(b)];
      hewn(wall,ring(base.map(h=>Math.min(h,sill-.12))),q.map(p=>atY(p,sill)));hewn(wall,ring(head),q.map(p=>atY(p,top)));
      const back=strip(f,n,-1.24,1.24);hewn(wall,back.map(p=>atY(p,sill)),back.map((p,i)=>atY(p,head[i])));}
    // One dressed nosing, sometimes two flags sharing a staggered joint.
    const split=-.27+.56*rng(),cuts=i%5===2?[-1.43,split,1.43]:[-1.43,1.43];
    for(let k=1;k<cuts.length;k++){stone(g,rng.range(.76,1.20));flag(g,strip(c.foot,c.head,cuts[k-1],cuts[k]),c.y,.98,.033);}}
  for(const v of bays)for(const k of [-1,1])for(let j=0;j<13;j++){
    const P=(a,th,d)=>atY(offset(ASCENT.at(v.s+(v.r+th)*C(a)),k*(1.77+d)),v.sp+(1.3+th)*S(a));
    const slice=a=>[P(a,0,-.014),P(a,.27,-.014),P(a,.27,.083),P(a,0,.083)];stone(g,rng.range(.75,1.14));hewn(g,slice(j*pi/13),slice((j+1)*pi/13));}
  for(const k of [-1,1])for(let s=4.8;s<ASCENT.length-7;){const len=rng.range(.73,1.16),S=Math.min(ASCENT.length,s+len),at=(s+S)*.5,f=ASCENT.at(s),n=ASCENT.at(S),height=wallHeight(at,k);s=S;
    if(height<.20)continue;const y=courseAt(at).y+.04,q=strip(f,n,k*1.35,k*1.84),base=y-.98,H=y+height;
    stone(wall,rng.range(.86,1.23));hewn(wall,q.map(p=>atY(p,base)),q.map(p=>atY(p,H-.14)));
    stone(g,rng.range(.68,1.06));flag(g,strip(f,n,k*1.31,k*1.89),H,.18,.04);
    if(rng()<.49+.27*C(at*.52)){const c=ASCENT.at(at);tuft(beds,atY(offset(c,k*1.69),H+.012),rng,rng.range(.57,1.16));}
    if(rng()<.39){const c=ASCENT.at(at),w=k*1.339;drape(ivy,(u,h,d)=>atY(offset(c,w-k*d,u),H+.018-h),rng.range(.56,1.38),rng.range(.33,1.03),[k*c.dz,0,-k*c.dx],rng.range(.72,1.12));}}
  ARCH_STATIONS.forEach((s,i)=>galleryArch(g,ivy,vines,beds,ASCENT.at(s),courseAt(s).y,1.23,rng,i===1));
}
function tideBridge(g,wall,ivy,rng){const P=(s,w,h)=>atY(offset(BRIDGE,w,s),h),F=(s,w)=>offset(BRIDGE,w,s);
  const spring=.76,r=5.58,rise=4.62,under=s=>spring+rise*Math.sqrt(Math.max(0,1-(s/r)**2));
  // Carry a real barrel vault from spring to spring, with a barrel course
  // visible from the boat and two projecting rings of cut voussoirs.
  for(let j=0;j<31;j++){const a=j*pi/31,b=(j+1)*pi/31,sa=r*C(a),sb=r*C(b),ring=(a,d,R)=>P((r+R)*C(a),d,spring+(rise+R)*S(a));
    stone(wall,.89);hewn(wall,[P(sa,-2.31,under(sa)),P(sb,-2.31,under(sb)),P(sb,2.31,under(sb)),P(sa,2.31,under(sa))],[P(sa,-2.31,bridgeLevel(sa)-.14),P(sb,-2.31,bridgeLevel(sb)-.14),P(sb,2.31,bridgeLevel(sb)-.14),P(sa,2.31,bridgeLevel(sa)-.14)]);
    for(const k of [-1,1]){const sl=q=>[ring(q,k*2.3,0),ring(q,k*2.3,.54),ring(q,k*2.49,.54),ring(q,k*2.49,0)];stone(g,rng.range(.89,1.22));hewn(g,sl(a),sl(b));}}
  for(const k of [-1,1])for(let i=0;i<7;i++){const a=k*(r+i*(14.2-r)/7),b=k*(r+(i+1)*(14.2-r)/7),q=[F(a,-2.31),F(b,-2.31),F(b,2.31),F(a,2.31)];stone(wall,1.02);hewn(wall,q.map(p=>atY(p,-2.8)),q.map((p,i)=>atY(p,bridgeLevel(i===0||i===3?a:b)-.13)));}
  for(let i=0;i<39;i++){const a=-14.2+i*28.4/39,b=a+28.4/39,Y=bridgeLevel((a+b)*.5);
    for(const [l,h] of [[-2.35,-.44+.69*(i%2)],[-.44+.69*(i%2),2.35]]){stone(g,rng.range(.75,1.12));flag(g,[F(a,l),F(b,l),F(b,h),F(a,h)],Y,.22);}
    for(const k of [-1,1]){const H=Y+.71+.068*C(i*.36+k),q=[F(a,k*2.03),F(b,k*2.03),F(b,k*2.46),F(a,k*2.46)];stone(wall,.96);hewn(wall,q.map(p=>atY(p,Y-.19)),q.map(p=>atY(p,H)));stone(g,rng.range(.87,1.07));flag(g,q,H+.09,.12);if(i%4===1){drape(ivy,(u,h,d)=>P((a+b)/2+u,k*(2.47+d),H+.08-h),1.27,1.19,[k*-BRIDGE.dz,0,k*BRIDGE.dx]);}}}
}
const radial=(a,r,y)=>atY(polar(a,r),y),R=T.r,I=T.inner;
// A radial sector with actual reveals, soffit and inner wall. Circumferential
// UVs give metre-sized, horizontal masonry courses even on a curved wall.
function sector(g,a,b,ri,ro,low,high){const p=(ang,r,y)=>radial(ang,r,y),uv=(ang,y,r)=>[ang*r/2.08,y/2.08];
  const sec=(angle,j)=>[p(angle,ri,low[j]),p(angle,ro,low[j]),p(angle,ro,high[j]),p(angle,ri,high[j])],A=sec(a,0),B=sec(b,1),m=(a+b)*.5;
  for(const [r,s,i,j] of [[ro,1,1,2],[ri,-1,0,3]])g.addQuad(A[i],B[i],B[j],A[j],[s*C(m),0,s*S(m)],[uv(a,low[0],r),uv(b,low[1],r),uv(b,high[1],r),uv(a,high[0],r)]);
  g.addQuad(A[0],B[0],B[1],A[1],[0,-1,0]);g.addQuad(A[3],A[2],B[2],B[3],[0,1,0]);g.addQuad(...A,[S(a),0,-C(a)]);g.addQuad(...B,[-S(b),0,C(b)]);}
const crown=a=>T.deck+4.86+.52*C(a+.72)+.24*S(3*a-.14)+(C(a*2.0-.30)>.53?.77:0);
function tower(g,w,ivy,vines,beds,rng){
  const bells=[0,1,2,3].map(i=>({a:T.end+i*pi/2,v:i===2?1.24:i?.91:1.19,broken:i===2,sill:i?T.deck+.83:T.deck-.05,sp:T.deck+2.68+(i%2)*.20}));
  const slits=[.23,2.39,4.28].map((a,i)=>({a,v:.355,sill:T.base+3.13+i*.76,sp:T.base+4.72+i*.76}));
  const gaps=[...slits,...bells],angles=[0,TAU,...Array.from({length:66},(_,i)=>i*TAU/66)];
  for(const f of gaps)for(let i=0;i<=14;i++){const a=(f.a+f.v/R*C(pi*i/14)+TAU)%TAU;angles.push(a);}
  angles.sort((a,b)=>a-b);const head=(ang,f)=>f.sp+f.v*1.25*Math.sqrt(Math.max(0,1-(Math.atan2(S(ang-f.a),C(ang-f.a))*R/f.v)**2));
  for(let i=1;i<angles.length;i++){const a=angles[i-1],b=angles[i];if(b-a<1e-5)continue;const m=(a+b)/2;
    const holes=gaps.filter(f=>Math.abs(Math.atan2(S(m-f.a),C(m-f.a)))*R<f.v);
    let low=[a,b].map(q=>Math.min(T.base-2,shoreHeight(...polar(q,R))-.74));for(const f of holes){stone(w,1.10);sector(w,a,b,I,R,low,[f.sill,f.sill]);low=[head(a,f),head(b,f)];}
    // The waterside opening has lost its crown but not its jambs or sill.
    // Break right through to the sky, not a black patch on the drum.
    const torn=holes.find(f=>f.broken),u=torn?Math.atan2(S(m-torn.a),C(m-torn.a))*R/torn.v:2;
    if(torn&&u>C(11*pi/14)&&u<C(4*pi/14))continue;
    const h=Math.max(low[0]+.14,low[1]+.14,crown(Math.round(m*19)/19)-(torn?.57:0));stone(w,1.13);sector(w,a,b,I,R,low,[h,h]);
    // Slightly flared, broken parapet cap. Not a ring of identical merlons.
    stone(g,.88+.16*C(a*5));sector(g,a,b,I-.035,R+.077,[h-.025,h-.025],[h+.145,h+.145]);}
  for(const f of gaps){const rr=f.v>.5?.269:.177;
    const P=(u,h,d)=>radial(f.a+u/R,R+d,h),section=(a,d)=>[P((f.v+d)*C(a),f.sp+(1.25*f.v+d)*S(a),.005),P((f.v+d)*C(a),f.sp+(1.25*f.v+d)*S(a),.13)];
    const n=f.broken?14:f.v>.5?15:9;for(let i=0;i<n;i++){if(f.broken&&i>=4&&i<11)continue;const at=a=>[section(a,0)[0],section(a,rr)[0],section(a,rr)[1],section(a,0)[1]];stone(g,rng.range(.85,1.23));hewn(g,at(i*pi/n),at((i+1)*pi/n));}
    for(const k of [-1,1]){const n=Math.ceil((f.sp-f.sill)/.39);for(let i=0;i<n;i++){const h=f.sill+(f.sp-f.sill)*i/n,H=h+(f.sp-f.sill)/n;stone(g,rng.range(.81,1.19));sector(g,f.a+Math.min(k*f.v,k*(f.v+rr))/R,f.a+Math.max(k*f.v,k*(f.v+rr))/R,R-.03,R+.13,[h,h],[H,H]);}}
  }
  // Solid drum below the outside stair; worn annular wedge treads and coping
  // stones have the exact radial boundaries used by towerAt().
  const niches=[.61,1.97,3.48].map((a,i)=>({a,v:i===1?1.02:.77,sill:T.base-.33,sp:T.base+1.42+i*.54}));
  for(let i=0;i<WINDERS+5;i++){const da=(T.end-T.start)/WINDERS,a=T.start+i*da,b=a+da,Y=winderY(Math.min(i+1,WINDERS));
    stone(w,1.01+.035*S(i*.8));const split=[a,b];for(const f of niches)for(let j=0;j<=12;j++){const q=f.a+f.v/T.outer*C(j*pi/12);if(q>a&&q<b)split.push(q);}split.sort((a,b)=>a-b);
    for(let j=1;j<split.length;j++){const l=split[j-1],r=split[j],f=niches.find(f=>Math.abs((l+r)*.5-f.a)*T.outer<f.v),bottom=[l,r].map(q=>Math.min(T.base-1.45,shoreHeight(...polar(q,T.outer))-.85));
      if(!f){sector(w,l,r,R-.09,T.outer,bottom,[Y-.21,Y-.21]);continue;}
      const head=[l,r].map(q=>f.sp+1.14*Math.sqrt(Math.max(0,f.v**2-((q-f.a)*T.outer)**2)));
      sector(w,l,r,R-.09,T.outer,bottom,[f.sill,f.sill]);stone(w,.47);sector(w,l,r,R-.09,T.outer-.92,[f.sill,f.sill],head);stone(w,1.02);sector(w,l,r,R-.09,T.outer,head,[Y-.21,Y-.21]);}

    const q=[polar(a,R-.075),polar(b,R-.075),polar(b,T.outer+.13),polar(a,T.outer+.13)];stone(g,rng.range(.77,1.15));flag(g,q,Y,.28,.034);
    if(i>1){const H=Y+.48+.145*S(i*.48)+.11*C(i*.97);stone(w,.99);sector(w,a,b,T.outer-.013,T.outer+.30,[Y-.24,Y-.24],[H,H]);stone(g,.87+.13*C(i*7));flag(g,[polar(a,T.outer-.07),polar(b,T.outer-.07),polar(b,T.outer+.34),polar(a,T.outer+.34)],H+.075,.12);}
    if(i%7===4&&i>5)drape(ivy,(u,h,d)=>radial((a+b)*.5+u/T.outer,T.outer+.31+d,Y+.53-h),1.53,2.32,[C(a),0,S(a)]);}
  const end=T.end+5*(T.end-T.start)/WINDERS,q=[polar(end-.04,R-.014),polar(end+.015,R-.014),polar(end+.015,T.outer+.30),polar(end-.04,T.outer+.30)];
  stone(w,.92);hewn(w,q.map(p=>atY(p,T.deck-.18)),q.map(p=>atY(p,T.deck+.65)));stone(g,.96);flag(g,q,T.deck+.73,.14);
  for(const f of niches){const p=(q,th,d)=>radial(f.a+(f.v+th)*C(q)/T.outer,T.outer+d,f.sp+(f.v*1.14+th)*S(q));
    for(let j=0;j<13;j++){const sl=q=>[p(q,0,-.018),p(q,.245,-.018),p(q,.245,.079),p(q,0,.079)];stone(g,.94+.11*S(j));hewn(g,sl(j*pi/13),sl((j+1)*pi/13));}}
  // The arcaded stair leans on battered spur buttresses. Each is bedded
  // on the actual shelf and steps back at its weather courses. The narrow
  // head always finishes below the outer tread, never obstructing the stair.
  for(const [j,a]of [.12,1.23,2.67,3.93].entries()){
    const high=winderY(Math.floor((a-T.start)/((T.end-T.start)/WINDERS))+1)-.46,ground=shoreHeight(...polar(a,T.outer+.71)),rise=high-ground;
    if(rise<.85)continue;const layer=(d,span,h)=>[radial(a-span,T.outer-.065,h),radial(a+span,T.outer-.065,h),radial(a+span*.78,T.outer+d,h),radial(a-span*.78,T.outer+d,h)];
    let foot=layer(.99,.075,ground-.65);for(const [t,d,span] of [[.39,.78,.069],[.44,.62,.068],[.79,.54,.064],[.84,.38,.063],[1,.20,.06]]){const cap=layer(d,span,ground+t*rise);stone(w,1.06);hewn(w,foot,cap);foot=cap;}
    stone(g,.94);hewn(g,foot,layer(.16,.062,high+.12));tuft(beds,radial(a,T.outer+.08,high+.115),rng,.68);
    if(j%2===1)drape(ivy,(u,y,d)=>radial(a+u/T.outer,T.outer+.55+d,ground+.78*rise-y),1.01,Math.min(2.71,.59*rise),[C(a),0,S(a)]);}
  // Paved ringing floor, supported by a continuous timber/stone diaphragm.
  stone(g,.82);g.addLathe(T.x,T.deck-.41,T.z,[[R-.28,0],[R-.25,.35],[R+.01,.40]],64);
  for(let ring=0;ring<4;ring++){const ri=.50+ring*.80,ro=Math.min(R,ri+.80),n=7+ring*4;
    for(let j=0;j<n;j++){const a=(j+ring*.36)*TAU/n,b=a+TAU/n;stone(g,rng.range(.78,1.15));flag(g,[polar(a,ri),polar(b,ri),polar(b,ro),polar(a,ro)],T.deck,.06,.012);}}
  // Springing course of the belfry, interrupted at the stair door. Short
  // returned dripstones, corbel feet and sills cast a readable skyline.
  for(let j=0;j<64;j++){const a=j*TAU/64,b=(j+1)*TAU/64,near=Math.abs(Math.atan2(S((a+b)/2-T.end),C((a+b)/2-T.end)));
    if(near<.47)continue;stone(g,.89+.10*C(j*.9));sector(g,a,b,R-.014,R+.17,[T.deck+.36,T.deck+.36],[T.deck+.54,T.deck+.54]);
    if(j%3===0)sector(g,a,b,R-.016,R+.10,[T.deck+.084,T.deck+.084],[T.deck+.36,T.deck+.36]);}
  for(const f of bells.slice(1)){stone(g,.99);sector(g,f.a-.31,f.a+.31,R-.06,R+.224,[f.sill-.14,f.sill-.14],[f.sill+.016,f.sill+.016]);}
  for(const a of [1.43,1.54,1.65,2.04,2.39,2.82,2.91,4.32,4.48,5.89,.20,.32]){
    const h=crown(a)+.12;const gap=bells[2];if(Math.abs(Math.atan2(S(a-gap.a),C(a-gap.a)))<.25)continue;tuft(beds,radial(a,R-.21,h+.015),rng,rng.range(.73,1.18));
    tendril(vines,(u,y,d)=>radial(a+u/R,R+.156+d,h-y),[C(a),0,S(a)],rng,rng.range(1.5,4.26),.59,.135);}
  // Large trailing masses beside, not covering, the belfry openings.
  for(const a of [1.23,2.78,4.23,5.75,1.55,2.67,5.51,4.91]){if(Math.abs(Math.atan2(S(a-bells[2].a),C(a-bells[2].a)))<.25)continue;const h=crown(a)+.09,H=rng.range(2.10,4.92);drape(ivy,(u,y,d)=>radial(a+u/R,R+.095+d,h-y),rng.range(.75,1.48),H,[C(a),0,S(a)],rng.range(.81,1.1));}
  for(const a of [.35,.47,.52,.60,.69,1.69,1.81,1.93,2.06]){const r=T.outer+.025,h=T.base+2.6+1.94*S(a),rngLen=rng.range(4.3,8.7);
    drape(ivy,(u,y,d)=>radial(a+u/r,r+d,h-y),rng.range(1.02,1.85),rngLen,[C(a),0,S(a)]);}
  for(const a of [1.43,1.63,1.9,2.06,2.82,3.27,3.46,4.04,5.20,5.47])drape(ivy,(u,y,d)=>radial(a+u/R,R+.04+d,T.deck-.71-y),rng.range(1.05,2.27),rng.range(4,8),[C(a),0,S(a)]);
}
// Keep bridge and tower bounds separate. A look at a near abutment needn't
// submit stone/ivy detail on the opposite headland, including in the mirror.
export function pilgrimage(){const rng=createRng(79833);
  return ['stair','bridge','belfry'].map(site=>{const g=geom(),w=geom(),v=geom(),vines=geom(),beds=geom();
    if(site==='stair')stairGarden(g,w,v,vines,beds,rng);else if(site==='bridge')tideBridge(g,w,v,rng);else tower(g,w,v,vines,beds,rng);
    const output={site,ashlar:batch(g),rubble:batch(w),ivy:batch(v)};
    if(vines.vertexCount)output.vines=batch(vines);if(beds.vertexCount)output.ferns=batch(beds);return output;});}
