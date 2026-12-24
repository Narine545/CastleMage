import { ARCH } from '../../config.js';
import { samplePointedArch } from '../../utils/archMath.js';

/** Ciborium over the armillary. Four shafts carry cusped arches and a folded
 * blue-and-gold tester. No surface behind the orb: the glass is its backdrop. */
export function buildCiborium(b,colliders){
  const dy=ARCH.DAIS_Y,cz=9.75,pier=[[-1.69,8.46],[1.69,8.46],[1.43,10.97],[-1.43,10.97]];
  const spring=dy+3.93, peak=6.66;
  for(const [x,z] of pier){
    const mould=(g,y,profile,segs=8)=>g.addLathe(x,y,z,profile,segs,{smooth:false,rotY:Math.PI/8});
    mould(b.dressed,dy,[[.28,0],[.28,.12],[.24,.18],[.25,.22],[.175,.32],[.17,.48]]);
    b.dressed.setTint(.39,.28,.39);
    mould(b.dressed,dy,[[.16,.45],[.156,.60],[.135,3.50],[.155,3.60]],12);b.dressed.resetTint();
    mould(b.brass,dy+.46,[[.16,0],[.173,.032],[.155,.08]],12);
    mould(b.brass,spring-.36,[[.157,0],[.18,.057],[.16,.096],[.20,.19],[.24,.27],[.22,.31],[.25,.38]]);
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3,p=(r,h,turn)=>[x+Math.cos(a+turn)*r,h,z+Math.sin(a+turn)*r];
      b.dressed.addSweptTube([p(.14,spring-.31,0),p(.204,spring-.21,.04),p(.247,spring-.14,.14),p(.228,spring-.079,.22)],.034,{sides:6});
    }
    b.dressed.addLathe(x,peak-1.46,z,[[.105,0],[.13,.19],[.083,.29],[.068,.37],[.014,.78]],8);
    colliders.push({type:'circle',x,z,r:.275,tag:'ciborium'});
  }
  for(let k=0;k<4;k++){
    const [x,z]=pier[k],[a,c]=pier[(k+1)%4],dx=a-x,dz=c-z,len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
    const p=(t,y,d=0)=>[x+dx*t+nx*d,y,z+dz*t+nz*d],w=len/2,rise=k%2?1.16:1.49;
    const arc=samplePointedArch(w,spring,rise,10,.73), full=arc.map(([u,y])=>p(.5+u/len,y));
    // A perforated spandrel: a pointed head under a straight-sided gable. Solid
    // springers, a narrow crown and dark open tympana to either side of the head.
    const roof=(t)=>peak-1.43*Math.abs(2*t-1);
    b.dressed.addSweptTube(full,.098,{sides:8});
    b.brass.addSweptTube(arc.map(([u,y])=>p(.5+u/len,y-.038,.085)),.026,{sides:6});
    for(let j=1;j<arc.length;j++){
      const [u,h]=arc[j-1],[v,f]=arc[j],t=.5+u/len,s=.5+v/len;
      const ha=roof(t),hb=roof(s),A=p(t,ha,.052),B=p(s,hb,.052),C=p(s,hb,-.18),D=p(t,ha,-.18);
      b.dressed.addQuad(A,B,p(s,hb-.12,.052),p(t,ha-.12,.052),[nx,.1,nz]);
      b.dressed.addQuad(A,B,C,D,[0,1,0]);
      if(t<.095||s>.905)b.dressed.addQuad(p(t,h,.045),p(s,f,.045),B,A,[nx,0,nz]);
    }
    b.brass.addSweptTube([p(0,roof(0)+.018,.066),p(.5,peak+.018,.066),p(1,roof(1)+.018,.066)],.028,{sides:5});
    // On each panel an open wheel of eight carved cusps, between the two mouldings.
    for(const t of [.255,.745]){
      const h=roof(t)-.24,R=.12,pts=Array.from({length:32},(_,j)=>{const q=j*2*Math.PI/32,r=R*(.86+.14*Math.cos(6*q));return p(t+Math.cos(q)*r/len,h+r*Math.sin(q),.028);});
      b.brass.addSweptTube(pts,.020,{closed:true,sides:5});
      b.brass.addStrut(p(t,h+R*.78,.028),p(t,roof(t)-.095,.028),.019,.025,5);
    }
    const crown=[0,6.87,cz];
    for(const [t,s] of [[0,.5],[.5,1]]){
      const A=p(t,roof(t)+.023,-.10),B=p(s,roof(s)+.023,-.10);
      b.vault.addTri(A,B,crown,[nx,.85,nz],[[t,0],[s,0],[.5,1]]);
      b.vault.addTri(A.map((v,i)=>i===1?v-.055:v),B.map((v,i)=>i===1?v-.055:v),[0,6.815,cz],[-nx,-.85,-nz],[[t,0],[s,0],[.5,1]]);
    }
    b.brass.addSweptTube([p(0,roof(0)-.04,-.12),[0,6.80,cz]],.027,{sides:6});
  }
  b.brass.addLathe(0,6.77,cz,[[.085,0],[.143,.09],[.10,.19],[.055,.24],[.065,.31],[.008,.66]],8);
}

/** Roof seen on the near side of the chasm. Gabled nave, hipped apse and stone
 * gutter. Keep the old vaulted interior and its sightlines entirely underneath. */
export function buildChancelRoof(b){
  const eave=10.46,ridge=15.20,half=6.59,back=-8.66,front=8.92,tip=13.24;
  for(const dir of [-1,1]){
    const x=dir*half,A=[x,eave,back],B=[x,eave,front],C=[0,ridge,front],D=[0,ridge,back];
    b.ghRoofSlate.addQuad(A,B,C,D,[dir,1,0],[[0,0],[(front-back)/2.6,0],[(front-back)/2.6,2.5],[0,2.5]]);
    b.dressed.addBox(dir*(half-.14),eave-.095,(front+back)/2,.34,.19,front-back,0,2.6,.026);
    b.ghRoofSlate.addQuad(B,[dir*2.62,eave,tip],[0,ridge-1.40,tip-2.18],C,[dir,.9,.6],[[0,0],[2,0],[1.68,2.42],[0,2.7]]);
    for(const z of [-8.0,-2.7,2.7,8.1]){
      b.ashlar.addBox(dir*(half-.24),4.31,z,1.13,8.62,.66,0,2.6,.05);
      b.dressed.addBox(dir*(half-.22),8.63,z,1.16,.19,.75,0,2.6,.043);
    }
    // Opaque knee-wall above the lancets, its bottom always higher than their heads.
    b.ashlar.addBox(dir*(half-.34),9.53,(back+front)/2,.34,1.73,front-back,0,2.6);
  }
  b.ashlar.addTri([-half,eave,back],[half,eave,back],[0,ridge,back],[0,0,-1],[[0,0],[4.8,0],[2.4,1.85]]);
  b.ghRoofSlate.addTri([-2.62,eave,tip],[2.62,eave,tip],[0,ridge-1.40,tip-2.18],[0,.62,1],[[0,0],[2,0],[1,1.55]]);
  b.dressed.addStrut([0,ridge+.003,back-.08],[0,ridge+.003,front+.02],.12,.12,8);
}
