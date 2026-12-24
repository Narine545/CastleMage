import { samplePointedArch } from '../../utils/archMath.js';
import { LOGGIA as L, LOGGIA_EDGE as edge } from './loggiaPlan.js';

/** A corbelled chain of bays: two dark colonnettes in front of a wide arch,
 * open flanks and a low pierced rail. New geometry in existing material batches. */
export function buildLoggia(b){
  const {cx,join,left,right,count,rise,tread}=L, y=count*rise, landing=join+count*tread;
  for(let i=0;i<count;i++){
    const top=(i+1)*rise;
    b.dressed.addBox(cx,top/2-.085,join+(i+.5)*tread,right-left,top+.17,tread,0,2.4);
  }
  const deck=edge.slice(1,-1),cy=-7.32;
  for(let i=0;i<deck.length;i++){
    const [x,z]=deck[i],[a,c]=deck[(i+1)%deck.length];
    b.viaductCobble.addTri([cx,y,cy],[x,y,z],[a,y,c],[0,1,0],[[cx/2.3,cy/2.3],[x/2.3,z/2.3],[a/2.3,c/2.3]]);
  }
  // Tie the underside back into the bridge footing, not a floating balcony.
  for(const x of [left+.17,right-.17]){
    b.dressed.addSweptTube([[x,-7.4,join-.25],[x,-4.45,join+.26],[x,-2.2,landing+.44],[x,-1.15,cy],[x,-.36,-5.56]],.32,{sides:8});
  }
  for(let i=0;i<edge.length-1;i++){
    const [x,z]=edge[i],[a,c]=edge[i+1],dx=a-x,dz=c-z,len=Math.hypot(dx,dz),rot=-Math.atan2(dz,dx),midX=(x+a)/2, midZ=(z+c)/2;
    const foundation=(pX,pZ,k,h)=>[cx+(pX-cx)*k,h,pZ-(pZ-join)*(1-k)];
    const ux=dz/len,uz=-dx/len;
    for(const [k0,h0,k1,h1] of [[.48,-4.5,.71,-2.25],[.71,-2.25,.94,-.85],[.94,-.85,1,-.45],[1,-.45,1,y-.01]]){
      b.obsStone.addQuad(foundation(x,z,k0,h0),foundation(a,c,k0,h0),foundation(a,c,k1,h1),foundation(x,z,k1,h1),[ux,-.4,uz]);
    }
    const rail=(Y,w,h,mat)=>mat.addBox(midX,Y,midZ,len+.012,h,w,rot,2.4,.015);
    rail(y-.36,.38,.27,b.dressed);rail(y+.105,.26,.21,b.obsStone);rail(y+.87,.24,.105,b.dressed);
    // Mouchettes below the sill. Keep eye-height open even in the crouched view.
    const bays=Math.max(2,Math.round(len/.47)),p=(t,h)=>[x+dx*t,y+h,z+dz*t];
    for(let j=0;j<bays;j++){
      const arc=samplePointedArch(len/bays*.45,.48,.30,4).map(([u,h])=>p((j+.5)/bays+u/len,h));
      b.dressed.addSweptTube(arc,.036,{sides:6});
      b.dressed.addStrut(p(j/bays,.19),p(j/bays,.52),.048,.041,6);
    }
  }
  const z=-5.28;
  for(const x of [20.76,24.04]){
    b.obsStone.addLathe(x,y,z,[[.30,-.35],[.34,.17],[.27,.33],[.22,.55],[.20,2.83],[.26,2.98],[.32,3.14],[.32,3.22]],8,{smooth:false});
    for(const a of [.45,2.54,4.63])b.dressed.addLathe(x+Math.cos(a)*.205,y,z+Math.sin(a)*.205,[[.086,.29],[.074,.45],[.063,2.88],[.108,3.09]],8);
    b.brass.addLathe(x,y+2.94,z,[[.26,0],[.276,.04],[.265,.078]],12);
    b.obsStone.addLathe(x,y+3.2,z,[[.32,0],[.24,.23],[.13,.67],[.016,1.12]],8,{smooth:false});
  }
  for(const [rad,dz,dy,mat] of [[.13,0,0,b.dressed],[.084,-.082,.14,b.obsStone],[.024,-.147,.054,b.brass]]){
    const q=samplePointedArch(1.64,y+3.10+dy,1.57,12).map(([u,h])=>[cx+u,h,z+dz]);
    mat.addSweptTube(q,rad,{sides:8});
  }
}
