// Local coordinates for a mason working along one face of the polygon. Positive
// depth is outside. Pieces described here have beds and reveals on *both* faces.
// An offset bay ends at the intersection of the TWO offset face lines,
// not above the endpoint of the centreline. Use the same arris at every
// course height, on both skins, even on the re-entrant stair returns.
export function masonryBays(points, closed=false) {
  const n=points.length, count=closed?n:n-1;
  const bays=Array.from({length:count},(_,i)=>{
    const [x,z]=points[i],[a,c]=points[(i+1)%n],w=Math.hypot(a-x,c-z);
    return {w,out:[(c-z)/w,0,(x-a)/w]};
  });
  const miters=points.map((_,i)=>{
    const a=bays[closed?(i+n-1)%n:Math.max(0,i-1)].out, b=bays[i%count].out;
    if(!closed && i===count)return a;
    const k=1/(1+a[0]*b[0]+a[2]*b[2]);return [(a[0]+b[0])*k,0,(a[2]+b[2])*k];
  });
  return bays.map(({w,out},i)=>{
    const j=(i+1)%n, A=points[i], B=points[j], a=miters[i], b=miters[j];
    const p=(u,y,d=0)=>{
      const t=u/w+.5, s=1-t;
      return [s*(A[0]+d*a[0])+t*(B[0]+d*b[0]),y,s*(A[1]+d*a[2])+t*(B[1]+d*b[2])];
    };
    return {w,out,p};
  });
}

// Pierce one slab, not a foil stuck onto a solid wall. Four intersecting compass
// arcs form the cusps. Connect the arrises through a chamfer to the actual throat.
export function piercedPanel(mat,{p,out},cx,cy,hw,bottom,top,r,depth) {
  const rings=[], steps=32;
  for(let i=0;i<=steps;i++) {
    const a=(i%steps)*2*Math.PI/steps, co=Math.cos(a), si=Math.sin(a);
    const k=Math.max(Math.abs(co),Math.abs(si)), u=cx+hw*co/k;
    const edge=d=>p(u,bottom+(top(u,d)-bottom)*(.5+.5*si/k),d);
    // Union of four equal discs whose centres are on the four axes.
    const lobe=.53*r, offset=r-lobe, rim=offset*k+Math.sqrt(lobe*lobe-offset*offset*(1-k*k));
    const at=(rad,d)=>p(cx+rad*co,cy+rad*si,d);
    rings.push([edge(-depth),at(rim+.024,-depth),at(rim,-depth+.027),at(rim,depth-.027),at(rim+.024,depth),edge(depth)]);
  }
  for(let i=1;i<rings.length;i++) {
    const a=rings[i-1],b=rings[i];
    for(let k=0;k<5;k++) {
      const m=a[k+1],n=b[k+1],core=p(cx,cy,0);
      const facing=k===0?out.map(v=>-v):k===4?out:core.map((v,j)=>v-(m[j]+n[j])/2);
      mat.addQuad(a[k],b[k],n,m,facing);
    }
  }
}

// True two-centre arch. Each bed runs towards its arc's compass centre.
// The key joint is vertical for all the concentric orders, not a gap at the tip.
function archPoint(t,half,rise,spring,dr) {
  const k=(rise*rise-half*half)/(2*half), r=half+k+dr;
  const a=Math.acos(k/r)*2*Math.min(t,1-t);
  return [(t<.5?-1:1)*(r*Math.cos(a)-k),spring+r*Math.sin(a)];
}

/** Deep orders, spandrel walls and curved vault web all spring from one capital. */
export function arcadeBay(b,frame,{front,rear,spring,roofAt,boss}) {
  const {w,p,out}=frame, band=.235, half=w/2-band, rise=half*(front?1.36:rear?1.10:1.46);
  // A pair of cusps cut from the inner order. The outer hood runs on past
  // them; the broad rear bay leaves its whole two-centred opening free.
  const arc=(t,dr)=>{
    const lobe=Math.max(0,1-Math.abs(Math.min(t,1-t)-1/3)*6.6);
    const notch=rear?0:Math.min(.22,half*.23)*lobe*lobe*Math.max(0,1-dr/.15);
    return archPoint(t,half,rise,spring,dr-notch);
  };
  const top=(u,d=0)=>roofAt(p(u,0,d)[0]);
  const head=front?spring+rise+band+.09:null;
  // Soffit -> hollowed and rolled face mould -> drip -> outer masonry.
  const mould=[[0,-.105],[0,.105],[.042,.16],[.067,.16],[.088,.14],[.104,.18],[.13,.19],[.15,.17],[.178,.128],[.206,.19],[band,.17],[band,.115]];
  const stones=front?18:rear?20:12;
  const web=(t,s)=>{
    const [u,y]=arc(t,band), from=p(u,y+.055);
    const x=from[0]+(boss[0]-from[0])*s, z=from[2]+(boss[2]-from[2])*s;
    return [x,Math.min(roofAt(x)-.14,from[1]+(boss[1]-from[1])*Math.sin(s*Math.PI/2)),z];
  };
  // Trace the CLOSED section in bed order. Depth is sheared at a miter:
  // the bay normal is not a valid winding hint for a steep hollow there.
  // With t increasing left to right, front edges run soffit -> extrados;
  // the rear edges return in the opposite order. This also winds the arris
  // on the back of the drip (which faces away from the arch opening).
  const section=[...mould,...mould.slice(1).reverse().map(([r,d])=>[r,-d])];
  for(let i=0;i<stones;i++) {
    const t=i/stones,v=(i+1)/stones;
    const q=(t,[dr,d])=>p(...arc(t,dr),d);
    const tint=.82+.16*((i*7)%11)/10;
    b.chapelLime.setTint(.83*tint,.80*tint,.76*tint);
    for(let j=1;j<section.length;j++) {
      const A=section[j-1],B=section[j];
      b.chapelLime.addQuad(q(t,A),q(v,A),q(v,B),q(t,B),null);
    }
    // Bottom beds of the two springers, on the abacus. Use the same
    // profile vertices, not an oversized plug across the arch opening.
    if(i===0 || i===stones-1) {
      const end=i===0?t:v;
      for(let j=2;j<mould.length;j++) {
        const [r,d]=mould[j-1],[R,D]=mould[j];
        if(R!==r)b.chapelLime.addQuad(q(end,[r,d]),q(end,[R,D]),q(end,[R,-D]),q(end,[r,-d]),[0,-1,0]);
      }
    }
    b.chapelLime.resetTint();
    const [u,y]=arc(t,band),[U,Y]=arc(v,band);
    for(const side of [-1,1])b.obsStone.addQuad(p(u,y,side*.115),p(U,Y,side*.115),p(U,head??top(U,side*.115),side*.115),p(u,head??top(u,side*.115),side*.115),out.map(k=>side*k));
    // The vault is not the underside of the roof: webs bow up between the ribs.
    for(let j=0;j<5;j++) {
      const a=web(t,j/5), c=web(v,j/5), d=web(t,(j+1)/5);
      if(j===4)b.vaultPlain.addTri(a,c,d,[0,-1,0]);
      else b.vaultPlain.addQuad(a,c,web(v,(j+1)/5),d,[0,-1,0]);
    }
  }
  if(front) piercedPanel(b.obsStone,frame,0,(head+top(0))/2,w/2,head,top,.34,.115);
  // The diagonal rib lands on the pier below this very corner. The adjacent
  // bay supplies the other web against it, not a second coplanar rib.
  const rib=Array.from({length:9},(_,i)=>{const q=web(0,i/8);q[1]-=.049;return q;});
  b.chapelTrim.addSweptTube(rib,.087,{sides:8});
}

// A stiff stalk springs from the neck ring; the three lobes of its leaf curl
// back under the abacus. Casts a real undercut, even in profile against the sky.
export function capitalLeaves(mat,x,y,z,r,h,count=8) {
  for(let i=0;i<count;i++) {
    const a=(i+.5)*2*Math.PI/count, c=Math.cos(a),s=Math.sin(a);
    const p=(rad,t,w=0)=>[x+c*rad-s*w,y+h*t,z+s*rad+c*w];
    const sprig=[p(r,0),p(r*1.04,.32),p(r*1.21,.64),p(r*1.38,.84)];
    mat.addSweptTube(sprig,r*.077,{sides:5,radiusEnd:r*.099});
    for(const side of [-1,0,1]) {
      const w=r*.32*side;
      const path=[p(r*1.13,.44),p(r*1.28,.69,w*.65),p(r*1.42,side?.79:.90,w),p(r*1.48,side?.64:.81,w*1.16)];
      // A four-arris leaf with a keel, a back and a rolled tip, not a card.
      mat.addSweptTube(path,r,{refUp:[c,0,s],profile2D:[[-r*.145,0],[0,r*.069],[r*.145,0],[0,-r*.043]],
        radiusFn:t=>r*(.12+.88*Math.sin(Math.PI*t)**.7)});
    }
  }
}
