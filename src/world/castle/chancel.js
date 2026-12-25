import { capitalLeaves, masonryBays } from './loggiaMasonry.js';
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
    mould(b.chapelMarble,dy,[[.16,.45],[.156,.60],[.135,3.50],[.155,3.60]],12);
    mould(b.brass,dy+.46,[[.16,0],[.173,.032],[.155,.08]],12);
    mould(b.chapelLime,spring-.36,[[.157,0],[.18,.057],[.16,.096],[.20,.19],[.24,.27],[.22,.31],[.25,.38]]);
    capitalLeaves(b.chapelTrim,x,spring-.31,z,.155,.30,6);
    mould(b.chapelLime,spring+.02,[[.145,0],[.13,.13],[.115,peak-1.46-spring-.02]]);
    b.dressed.addLathe(x,peak-1.46,z,[[.105,0],[.13,.19],[.083,.29],[.068,.37],[.014,.78]],8);
    colliders.push({type:'circle',x,z,r:.275,tag:'ciborium'});
  }
  // Each offset edge is mitered to the next bay, including the inner arris
  // of the tester. Eight folded pitches now share a single closed envelope.
  for(const [k,{w:len,p:along,out}] of masonryBays(pier,true).entries()){
    const p=(t,y,d=0)=>along((t-.5)*len,y,d),w=len/2,rise=k%2?1.16:1.49;
    const arc=samplePointedArch(w,spring,rise,10,.73), full=arc.map(([u,y])=>p(.5+u/len,y));
    const roof=t=>peak-1.43*Math.abs(2*t-1), front=.068, back=-.14, skin=.064;
    const crown=[0,6.87,cz],soffit=[0,crown[1]-skin,cz];
    b.chapelLime.addSweptTube(full,.098,{sides:8});
    b.chapelTrim.addSweptTube(arc.map(([u,y])=>p(.5+u/len,y-.038,.085)),.026,{sides:6});
    const last=arc.length-1;
    for(let j=0;j<last;j++){
      const t=j/last,s=(j+1)/last, solid=j<2||j>=last-2;
      const high=t=>roof(t)-.14;
      const bottom=(i,q)=>solid?Math.min(high(q),arc[i][1]-.03):high(q);
      const a=roof(t),c=roof(s),lo=bottom(j,t),hi=bottom(j+1,s);
      b.dressed.addQuad(p(t,lo,front),p(s,hi,front),p(s,c,front),p(t,a,front),out);
      b.dressed.addQuad(p(t,lo,back),p(s,hi,back),p(s,c-skin,back),p(t,a-skin,back),out.map(v=>-v));
      b.dressed.addQuad(p(t,lo,front),p(s,hi,front),p(s,hi,back),p(t,lo,back),[0,-1,0]);
      b.dressed.addQuad(p(t,a,front),p(s,c,front),p(s,c,back),p(t,a,back),[0,1,0]);
      if(j===1 || j===last-2){
        const left=j===1,q=left?s:t,y=left?hi:lo;
        const toward=p(left?1:0,y).map((v,i)=>v-p(q,y)[i]);
        b.dressed.addQuad(p(q,y,front),p(q,y,back),p(q,high(q),back),p(q,high(q),front),toward);
      }
      const uv=[[t,0],[s,0],[.5,1]];
      b.vault.addTri(p(t,a,back),p(s,c,back),crown,[0,1,0],uv);
      b.vault.addTri(p(t,a-skin,back),p(s,c-skin,back),soffit,[0,-1,0],uv);
    }
    b.brass.addSweptTube([p(0,roof(0)+.018,.066),p(.5,peak+.018,.066),p(1,roof(1)+.018,.066)],.028,{sides:5});
    // On each panel an open wheel of six carved cusps, between the two mouldings.
    for(const t of [.255,.745]){
      const h=roof(t)-.24,R=.12,pts=Array.from({length:32},(_,j)=>{const q=j*2*Math.PI/32,r=R*(.86+.14*Math.cos(6*q));return p(t+Math.cos(q)*r/len,h+r*Math.sin(q),.028);});
      b.brass.addSweptTube(pts,.020,{closed:true,sides:5});
      b.brass.addStrut(p(t,h+R*.78,.028),p(t,roof(t)-.095,.028),.019,.025,5);
    }
    b.brass.addSweptTube([p(0,roof(0)-.04,-.12),[0,6.80,cz]],.027,{sides:6});
  }
  b.brass.addLathe(0,6.77,cz,[[.085,0],[.143,.09],[.10,.19],[.055,.24],[.065,.31],[.008,.66]],8);
}
