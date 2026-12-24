import { LOGGIA as L, LOGGIA_EDGE as edge, LOGGIA_ROOF, LOGGIA_LAMP } from './loggiaPlan.js';
import { masonryBays, piercedPanel, arcadeBay, capitalLeaves } from './loggiaMasonry.js';

const floor=L.rise*L.count, landing=L.join+L.tread*L.count;
const UP=[0,1,0], insideZ=-7.28;

function foundation(b) {
  for(let i=0;i<L.count;i++) {
    const top=(i+1)*L.rise;
    b.dressed.addBox(L.cx,top/2-.085,L.join+(i+.5)*L.tread,L.right-L.left,top+.17,L.tread,0,1.35);
  }
  // In section the loggia spans two existing bridge piers (20.40 and 24.40),
  // not the empty crown of the arch between them. Each half starts buried in
  // a pier at -7.6 m and corbels out until their inner faces meet below the deck.
  const half=[[L.cx,L.join],...edge.slice(0,5),[L.cx,edge[4][1]]];
  const bed=[[.09,-7.6],[.16,-5.9],[.40,-3.7],[.55,-3.16],[.57,-3.04],
    [.71,-2.37],[.74,-2.35],[.74,-2.20],[.89,-1.46],[.92,-1.43],
    [.92,-1.27],[1,-.77],[1,-.68],[1,floor]];
  for(const sign of [-1,1]) {
    const pier=L.cx+sign*2;
    const seat=([x,z],[k,h])=>[
      pier+k*(L.cx+sign*(x-L.cx)-pier),
      h===floor ? floor*Math.min(1,(z-L.join)/(landing-L.join)) : h,
      L.join+k*(z-L.join),
    ];
    for(let i=1;i<=half.length;i++) {
      const A=half[i-1],B=half[i%half.length];
      const face=[sign*(B[1]-A[1]),-.14,A[0]-B[0]];
      for(let j=1;j<bed.length;j++) {
        if(i===half.length && bed[j-1][0]===1)break; // already joined on centreline
        const m=[4,7,10,12].includes(j)?b.dressed:b.obsStone;
        m.addQuad(seat(A,bed[j-1]),seat(B,bed[j-1]),seat(B,bed[j]),seat(A,bed[j]),face);
      }
    }
  }
}

function pavement(b) {
  // The compass replaces a patch of floor. Its centre, rays, brass fillet and
  // the surrounding paving partition one plane; no overlay on top of a tile.
  const deck=edge.slice(1,-1), centre=[L.cx,floor,insideZ];
  const planar=q=>[q[0]/2.2,q[2]/2.2];
  const tri=(m,...q)=>m.addTri(...q,UP,q.map(planar));
  const quad=(m,...q)=>m.addQuad(...q,UP,q.map(planar));
  const at=(a,r)=>[L.cx+Math.cos(a)*r,floor,insideZ+Math.sin(a)*r];
  const perimeter=a=>{
    const dx=Math.cos(a),dz=Math.sin(a);
    // Ray against each of the eight deck edges, including its stairhead.
    let near=Infinity;
    for(let i=0;i<deck.length;i++) {
      const [x,z]=deck[i],[X,Z]=deck[(i+1)%deck.length],vx=X-x,vz=Z-z,det=dx*vz-dz*vx;
      if(Math.abs(det)<1e-8)continue;
      const t=((x-L.cx)*vz-(z-insideZ)*vx)/det,u=((x-L.cx)*dz-(z-insideZ)*dx)/det;
      if(t>0 && u>=-1e-6 && u<=1+1e-6)near=Math.min(near,t);
    }
    return at(a,near);
  };
  // Include deck corners in the outer fan. Where that splits a sector,
  // interpolate along the chord of the 32-sided ring, not along a new circle.
  const tau=2*Math.PI, step=tau/32;
  const angles=[...Array.from({length:32},(_,i)=>i*step),...deck.map(([x,z])=>(Math.atan2(z-insideZ,x-L.cx)+tau)%tau)].sort((a,c)=>a-c);
  const rim=a=>at(a,.64*Math.cos(step/2)/Math.cos((a%step)-step/2));
  for(let i=0;i<angles.length;i++) {
    const a=angles[i],v=angles[(i+1)%angles.length];
    quad(b.watchFlags,rim(a),rim(v),perimeter(v),perimeter(a));
  }
  for(let i=0;i<32;i++) {
    const a=i*step,v=(i+1)*step;
    quad(b.dressed,at(a,.60),at(v,.60),at(v,.64),at(a,.64));
    quad(b.brass,at(a,.58),at(v,.58),at(v,.60),at(a,.60));
  }
  for(let i=0;i<16;i++) {
    const a=i*tau/16,v=(i+1)*tau/16, odd=i%2;
    const r=j=>j%2?.14:j%4?.36:.52;
    const A=at(a,r(i)),B=at(v,r(i+1)),M=at((a+v)/2,.58);
    tri(odd?b.obsCopper:b.dressed,centre,A,B);
    tri(b.chapelTrim,A,B,M);tri(b.chapelTrim,A,M,at(a,.58));tri(b.chapelTrim,B,at(v,.58),M);
  }
}

function parapet(b) {
  const base=z=>floor*Math.min(1,Math.max(0,(z-L.join)/(landing-L.join)));
  const bays=masonryBays(edge);
  // Miter the continuous plinth and the sloping weathered coping round the
  // polygon. Don't close the south side: this is the player's entrance.
  const station=(i,d,h)=>{
    const f=bays[Math.min(i,bays.length-1)];return f.p((i===bays.length?.5:-.5)*f.w,base(edge[i][1])+h,d);
  };
  const band=(m,prof)=>{
    for(let i=0;i<bays.length;i++)for(let j=0;j<prof.length;j++) {
      const a=prof[j],c=prof[(j+1)%prof.length],{out}=bays[i];
      m.addQuad(station(i,...a),station(i+1,...a),station(i+1,...c),station(i,...c),[out[0]*(c[1]-a[1]),a[0]-c[0],out[2]*(c[1]-a[1])]);
    }
    for(const i of [0,bays.length])for(let j=1;j<prof.length-1;j++)m.addTri(station(i,...prof[0]),station(i,...prof[j]),station(i,...prof[j+1]),[0,0,-1]);
  };
  band(b.obsStone,[[-.135,-.04],[.17,-.04],[.17,.20],[.13,.27],[-.13,.27]]);
  band(b.chapelTrim,[[-.16,.77],[.16,.77],[.19,.81],[.19,.87],[.09,.93],[-.09,.93],[-.19,.87],[-.19,.81]]);
  bays.forEach((f,i)=>{
    const count=Math.max(1,Math.round(f.w/.64)), hw=f.w/count/2;
    const p=(u,h,d)=>f.p(u,h+base(f.p(u,0)[2]),d);
    // Quarried, veined stone in the panels; leave the pale fillets on the arch orders.
    for(let j=0;j<count;j++)piercedPanel(b.watchPanel,{...f,p},(2*j+1)*hw-f.w/2,.52,hw,.27,()=>.77,Math.min(.194,hw*.77),.10);
    if(i===0 || i===bays.length-1){
      const u=(i===0?-.5:.5)*f.w;
      b.watchPanel.addQuad(p(u,.27,-.1),p(u,.27,.1),p(u,.77,.1),p(u,.77,-.1),[0,0,-1]);
    }
  });
}

function pier(b,x,z,colliders) {
  const turn=Math.PI/8;
  const lathe=(g,profile,rX=x,rZ=z)=>g.addLathe(rX,floor,rZ,profile,8,{rotY:turn,smooth:false});
  lathe(b.obsStone,[[.30,-.19],[.32,.06],[.32,.21],[.27,.29],[.26,.37],[.22,.44],[.21,2.10],[.245,2.23],[.30,2.31],[.31,2.39]]);
  // Dark shafts between pale fillets. The capital's bell flares out to the
  // flat abacus on which the two arch orders and the diagonal rib meet.
  for(let k=0;k<4;k++) {
    const a=k*Math.PI/2+turn,cx=x+.185*Math.cos(a),cz=z+.185*Math.sin(a);
    lathe(b.chapelTrim,[[.096,.30],[.102,.365],[.076,.426]],cx,cz);
    lathe(b.chapelMarble,[[.076,.426],[.072,2.025],[.084,2.075]],cx,cz);
    lathe(b.chapelTrim,[[.084,2.075],[.095,2.101],[.086,2.14],[.105,2.22],[.137,2.275]],cx,cz);
  }
  lathe(b.chapelTrim,[[.258,2.215],[.305,2.30],[.329,2.32],[.326,2.38],[.296,2.41]]);
  capitalLeaves(b.chapelLime,x,floor+2.02,z,.24,.30);
  colliders.push({type:'circle',x,z,r:.315,tag:'watch-pier'});
}

export function buildLoggia(b,colliders=[]) {
  foundation(b);pavement(b);parapet(b);
  const points=edge.slice(2,-2), boss=[L.cx,5.70,-6.90], roofAt=x=>LOGGIA_ROOF-.58*Math.abs(x-L.cx);
  for(const [x,z] of points)pier(b,x,z,colliders);
  const arcade=masonryBays(points,true);
  for(let i=0;i<points.length;i++) {
    const a=points[i],c=points[(i+1)%points.length],frame=arcade[i];
    arcadeBay(b,frame,{front:a[1]===c[1]&&a[1]>insideZ,rear:a[1]===c[1]&&a[1]<insideZ,spring:floor+2.39,roofAt,boss});
    const outer=q=>[L.cx+1.06*(q[0]-L.cx),q[1],boss[2]+1.11*(q[2]-boss[2])];
    const roofPoint=(q,h)=>{const [x,,z]=outer(q);return [x,roofAt(x)+h,z];};
    // Split the gables on the same ridge as the two slate pitches. Close the
    // underside of the projecting eave rather than leaving a slit of sky.
    const cuts=[-frame.w/2,...(a[0]<L.cx&&c[0]>L.cx||a[0]>L.cx&&c[0]<L.cx?[0]:[]),frame.w/2];
    for(let j=1;j<cuts.length;j++) {
      const P=frame.p(cuts[j-1],0),Q=frame.p(cuts[j],0), A=roofPoint(P,.08),B=roofPoint(Q,.08),C=[boss[0],roofAt(boss[0])+.08,boss[2]];
      b.chancelSlate.addTri(A,B,C,UP,[A,B,C].map(([x,,z])=>[x/2.2,z/1.8]));
      const E=roofPoint(P,-.025),F=roofPoint(Q,-.025);
      b.dressed.addQuad(A,B,F,E,frame.out);
      b.dressed.addQuad(E,F,frame.p(cuts[j],roofAt(Q[0])-.025),frame.p(cuts[j-1],roofAt(P[0])-.025),[0,-1,0]);
    }
  }
  const lamp=LOGGIA_LAMP, hook=[lamp.x,lamp.y+.38,lamp.z];
  b.iron.addStrut([19.78,hook[1],-8.26],hook,.032,.023,6);
  b.iron.addSweptTube([[19.81,hook[1]-.29,-8.25],[19.93,hook[1]-.16,-8.11],hook],.023,{sides:6});
  // A carved pendant at the meeting of the six ribs.
  b.chapelLime.addLathe(boss[0],boss[1]-.22,boss[2],[[.035,0],[.13,.045],[.18,.13],[.145,.21]],8);
}
