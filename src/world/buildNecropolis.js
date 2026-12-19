import { NECROPOLIS as N, NECROPOLIS_RECTS as R, NECROPOLIS_FIRES } from './necropolisState.js';

const FLOOR = N.COURT_FLOOR_Y;
const TILE = 3.1;
const PI = Math.PI;
const LOWER_WALL = .54;
const LOWER_COPING = .88;
const LANDING_WALL_TOP = N.STAIR_LANDING_Y+1.10;
const LANDING_HIGH_TOP = N.STAIR_LANDING_Y+1.95;
const COURT_WALL_TOP = FLOOR+2.85;
const lowerWallY = z => N.STAIR_LANDING_Y+LOWER_COPING - N.STAIR_RISE / N.STAIR_RUN * (R.lower.z1-z);

function quad(b, p, facing, uv, shade = null) {
  b.addQuad(...p, facing, uv.map(([u, v]) => [u / TILE, v / TILE]), shade);
}
function paving(b, x0, x1, z0, z1, y) {
  quad(b, [[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]], [0,1,0], [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]);
}
function masonry(b, x0, x1, z0, z1, y0, y1, bevel = 0.04) {
  b.addBox((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,0,TILE,bevel);
}
function collision(c, x0,x1,z0,z1,tag) {
  c.push({type:'box', minX:x0,maxX:x1,minZ:z0,maxZ:z1,tag:`necro-${tag}`});
}
/** Facing, arch stones and soffit share the same boundary samples. No trim
 * plane is laid over another, and the band never extends into the next bay. */
function archedWall(b, at, start, end, bays, front, back, spring, top, foot, trim=b.necroSlate) {
  const face = (builder,u0,u1,l0,l1,h0,h1,d,sign) => {
    if(u1-u0<1e-6 || Math.max(h0-l0,h1-l1)<1e-6) return;
    const o=at(0,0,0), n=at(0,0,sign).map((v,i)=>v-o[i]);
    quad(builder,[at(u0,l0,d),at(u1,l1,d),at(u1,h1,d),at(u0,h0,d)],n,[[u0,l0],[u1,l1],[u1,h1],[u0,h0]]);
  };
  let last=start;
  for(const [x,r,h] of bays) {
    const points=Array.from({length:25},(_,i)=>[x-r*Math.cos(PI*i/24),spring+h*Math.sin(PI*i/24)]);
    for(const [d,sign] of (back===0?[[front,1]]:[[front,1],[back,-1]])) {
      face(b.necroStone,last,x-r,foot,foot,top,top,d,sign);
      for(let i=1;i<points.length;i++) {
        const [u,y]=points[i-1], [v,z]=points[i];
        face(trim,u,v,y,z,y+.25,z+.25,d,sign);
        face(b.necroStone,u,v,y+.25,z+.25,top,top,d,sign);
      }
    }
    let arc=0;
    for(let i=1;i<points.length;i++) {
      const [u,y]=points[i-1], [v,z]=points[i], w=Math.hypot(v-u,z-y);
      quad(b.necroStone,[at(u,y,front),at(v,z,front),at(v,z,back),at(u,y,back)],[0,-1,0],[[arc,front],[arc+w,front],[arc+w,back],[arc,back]]);
      arc+=w;
    }
    for(const [u,sign] of [[x-r,1],[x+r,-1]]) {
      const o=at(0,0,0), n=at(sign,0,0).map((v,i)=>v-o[i]);
      quad(b.necroStone,[at(u,foot,front),at(u,foot,back),at(u,spring,back),at(u,spring,front)],n,[[front,foot],[back,foot],[back,spring],[front,spring]]);
    }
    last=x+r;
  }
  for(const [d,sign] of (back===0?[[front,1]]:[[front,1],[back,-1]])) face(b.necroStone,last,end,foot,foot,top,top,d,sign);
  if(back===0) {
    // A wall-mounted portal has no rear face, but it still needs returns
    // from the front arrises all the way to the substrate.
    const o=at(0,0,0);
    for(const [u,s] of [[start,-1],[end,1]]) {
      const n=at(s,0,0).map((v,i)=>v-o[i]);
      quad(b.necroStone,[at(u,foot,back),at(u,foot,front),at(u,top,front),at(u,top,back)],n,
        [[back,foot],[front,foot],[front,top],[back,top]]);
    }
  }
}

function barrel(b, x, r, z0,z1,spring,rise) {
  const pos=(i,z)=>[x+r*Math.cos(i*PI/24),spring+rise*Math.sin(i*PI/24),z];
  for(let i=0;i<24;i++) {
    const t=(i+0.5)*PI/24, v=r*PI/24;
    quad(b.necroStone,[pos(i,z0),pos(i+1,z0),pos(i+1,z1),pos(i,z1)],[-Math.cos(t),-Math.sin(t),0],[[i*v,z0],[(i+1)*v,z0],[(i+1)*v,z1],[i*v,z1]], [0.76,0.81,0.91,1]);
  }
}

function flight(b,r,y,count,covered) {
  for(let i=0;i<count;i++) {
    const za=r.z1-i*N.STAIR_RUN, zb=za-N.STAIR_RUN;
    const ya=y-i*N.STAIR_RISE, yb=ya-N.STAIR_RISE;
    paving(b.necroSlate,r.x0,r.x1,zb,za,yb);
    quad(b.necroStone,[[r.x0,yb,za],[r.x1,yb,za],[r.x1,ya,za],[r.x0,ya,za]],[0,0,-1],[[r.x0,0],[r.x1,0],[r.x1,N.STAIR_RISE],[r.x0,N.STAIR_RISE]]);
  }
  const width=covered?N.PORTAL_WALL:LOWER_WALL;
  const h=covered?2.42:LOWER_COPING;
  const hw=(r.x1-r.x0)/2, cx=(r.x0+r.x1)/2;
  const cuts=covered?[r.z1,r.z1-.38,r.z0]:[r.z1,r.z0];
  const top=z=>y+h-count*N.STAIR_RISE*Math.max(0,(cuts[cuts.length-2]-z)/(cuts[cuts.length-2]-r.z0));
  for(const side of [-1,1]) {
    const x=cx+side*hw, outer=x+side*width;
    for(let k=0;k<cuts.length-1;k++) {
      const a=cuts[k], d=cuts[k+1], ya=top(a), yd=top(d);
      for(const [xx,f] of [[x,-side],[outer,side]]) {
        quad(b.necroStone,[[xx,-12,d],[xx,-12,a],[xx,ya,a],[xx,yd,d]],[f,0,0],[[d,-12],[a,-12],[a,ya],[d,yd]]);
      }
      if(!covered) quad(b.necroSlate,[[x,yd,d],[outer,yd,d],[outer,ya,a],[x,ya,a]],[0,1,0],[[0,d],[width,d],[width,a],[0,a]]);
    }
    if(covered) {
      for(const [z,base,dir] of [[r.z1,-12,1],[r.z0,side<0?LANDING_WALL_TOP:LANDING_HIGH_TOP,-1]]) {
        const yz=top(z);
        quad(b.necroSlate,[[x,base,z],[outer,base,z],[outer,yz,z],[x,yz,z]],[0,0,dir],[[0,base],[width,base],[width,yz],[0,yz]]);
      }
    }
  }
  if(covered) {
    // Jambs, vault and front/back ring meet on the same sampled section.
    const p=(i,z,th)=>[cx+(hw+th)*Math.cos(i*PI/24),top(z)+(hw+th)*Math.sin(i*PI/24),z];
    for(let i=0;i<24;i++) {
      const t=(i+.5)*PI/24, f=[Math.cos(t),Math.sin(t),0];
      for(let k=0;k<cuts.length-1;k++) {
        const a=cuts[k], d=cuts[k+1];
        const uv=[[i*.19,d],[(i+1)*.19,d],[(i+1)*.19,a],[i*.19,a]];
        for(const [th,sgn] of [[0,-1],[width,1]]) {
          quad(b.necroStone,[p(i,d,th),p(i+1,d,th),p(i+1,a,th),p(i,a,th)],f.map(v=>v*sgn),uv);
        }
      }
      for(const [z,dir] of [[r.z1,1],[r.z0,-1]]) {
        quad(b.necroSlate,[p(i,z,0),p(i+1,z,0),p(i+1,z,width),p(i,z,width)],[0,0,dir],[[i*.19,0],[(i+1)*.19,0],[(i+1)*.19,width],[i*.19,width]]);
      }
    }
  }

}

function panel(b,x,z,y,w,h) {
  b.addQuad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],[0,0,1],[[0,0],[1,0],[1,1],[0,1]]);
}
function lamp(lightDefs,x,y,z,base,blue=false) {
  lightDefs.push({x,y,z,range:blue?14:10,r:blue?0.34:0.96,g:blue?0.58:0.52,b:blue?1:0.23,base,intensity:base,fl:0.06,sp:2.1,phase:x});
}
function lantern(b, anchors, x, y, z, wallZ) {
  b.iron.addSweptTube([[x, y+.34, wallZ], [x, y+.42, (wallZ+z)/2], [x, y+.38, z], [x, y+.24, z]], .021, {sides:6});
  b.iron.addLathe(x,y-.16,z,[[.038,0],[.13,.065],[.135,.10]],8);
  b.iron.addLathe(x,y+.13,z,[[.15,0],[.12,.065],[.022,.13]],8);
  for(const [dx,dz] of [[.105,.065],[-.105,.065],[.105,-.065],[-.105,-.065]]) {
    b.iron.addStrut([x+dx,y-.075,z+dz],[x+dx,y+.15,z+dz],.012,.012,5);
  }
  b.wax.addLathe(x,y-.09,z,[[.033,0],[.031,.083]],8);
  anchors.push([x,y+.04,z]);
}

// Emit just the exposed upper part of an end wall where it shares its
// plane with a sloping stringer. Both surfaces use the same world UVs.
function aboveLowerStringer(b,x,z0,z1,top,facing) {
  const a=lowerWallY(z0),d=lowerWallY(z1);
  quad(b.necroStone,[[x,a,z0],[x,d,z1],[x,top,z1],[x,top,z0]],[facing,0,0],[[z0,a],[z1,d],[z1,top],[z0,top]]);
}

function landingWall(b,x0,x1,z0,z1,top,omit) {
  const floor=N.STAIR_LANDING_Y-.56;
  for(const [bit,z,f] of [[1,z1,1],[2,z0,-1]]) if(!(omit&bit)) {
    quad(b.necroStone,[[x0,floor,z],[x1,floor,z],[x1,top,z],[x0,top,z]],[0,0,f],[[x0,floor],[x1,floor],[x1,top],[x0,top]]);
  }
  for(const [bit,x,f] of [[4,x1,1],[8,x0,-1]]) if(!(omit&bit)) {
    quad(b.necroStone,[[x,floor,z0],[x,floor,z1],[x,top,z1],[x,top,z0]],[f,0,0],[[z0,floor],[z1,floor],[z1,top],[z0,top]]);
  }
  paving(b.necroSlate,x0,x1,z0,z1,top);
}

function stair(b,lights,lanterns) {
  const {upper:a,landing:l,lower:c}=R;
  const y=N.STAIR_LANDING_Y, x=(a.x0+a.x1)/2;
  flight(b,a,0,N.STAIR_UPPER_STEPS,true);
  flight(b,c,y,N.STAIR_LOWER_STEPS,false);
  paving(b.necroSlate,l.x0,l.x1,l.z0,l.z1,y);
  masonry(b.necroStone,l.x0,l.x1,l.z0,l.z1,y-.55,y-.02);
  // Four retaining runs tile the corners without intersecting caps. The
  // flight walls meet the inner faces at the landing survey boundaries.
  landingWall(b,l.x0-N.PORTAL_WALL,l.x0,l.z0,l.z1,LANDING_WALL_TOP,1);
  landingWall(b,l.x1,l.x1+LOWER_WALL,l.z0,l.z1,LANDING_WALL_TOP,0);
  landingWall(b,l.x0,c.x0,l.z0-LOWER_WALL,l.z0,LANDING_WALL_TOP,4);
  aboveLowerStringer(b,c.x0,l.z0-LOWER_WALL,l.z0,LANDING_WALL_TOP,1);
  landingWall(b,a.x1,l.x1+LOWER_WALL,l.z1,l.z1+.48,LANDING_HIGH_TOP,8);
  lantern(b,lanterns,x-1.51,1.84,a.z1+.19,a.z1);
  lantern(b,lanterns,24.75,y+1.45,l.z1-.19,l.z1);
  lamp(lights,x-1.51,1.88,a.z1+.21,3.1);
  lamp(lights,22.4,0.44,-17.3,3.3);
  lamp(lights,24.75,y+1.52,l.z1-.26,4.1);
  lamp(lights,27.3,FLOOR+3.4,-28.5,3.6,true);
}

// A fully closed pitched roof. Use real depth for the silhouettes because
// both the stair and the viaduct overlook the roofs from oblique angles.
function pitchedRoof(b,x0,x1,z0,z1,eave,ridge) {
  const x=(x0+x1)/2;
  for(const xx of [x0,x1]) {
    const run=Math.hypot(xx-x,ridge-eave);
    b.necroCopper.addQuad([xx,eave,z0],[xx,eave,z1],[x,ridge,z1],[x,ridge,z0],
      [(ridge-eave)*Math.sign(xx-x),Math.abs(xx-x),0],
      [[0,0],[(z1-z0)/2.8,0],[(z1-z0)/2.8,run/2.8],[0,run/2.8]]);
  }
  for(const [z,n] of [[z0,-1],[z1,1]])
    b.necroStone.addTri([x0,eave,z],[x1,eave,z],[x,ridge,z],[0,0,n],[[x0/TILE,eave/TILE],[x1/TILE,eave/TILE],[x/TILE,ridge/TILE]]);
}

// Recessed carved fascia follows the actual wall plane, replacing its upper
// strip rather than overlaying it. Align the ivy horizontally along the run.
function frieze(b,p,n,length) {
  b.necroFrieze.addQuad(...p,n,[[0,.29],[length/2.1,.29],[length/2.1,.69],[0,.69]]);
}

function arcade(b,c,x,z0,z1,side) {
  const bay=(z1-z0)/4, spring=FLOOR+2.22, top=FLOOR+3.87;
  const front=x-side*.40, back=x+side*.40;
  const outer=side<0?N.COURT_MIN_X:N.COURT_MAX_X, mid=(back+outer)/2;
  const hw=Math.abs(back-outer)/2, soffit=top-.04;
  const openings=Array.from({length:4},(_,i)=>[z0+(i+.5)*bay,bay/2-.36,1.16]);
  // Depth axis increases toward the court on either side.
  archedWall(b,(u,v,d)=>[x-side*d,v,u],z0-.36,z1+.36,openings,.40,-.40,spring,top,FLOOR);
  for(let i=0;i<=4;i++) {
    const z=z0+i*bay;
    collision(c,Math.min(front,back),Math.max(front,back),z-.36,z+.36,'gallery-pier');
  }
  const start=z0-.36,end=z1+.36;
  // The spring line is inside the arcade wall, above every opening. The
  // barrel ends AT the wall rather than piercing the arch or a separate rib.
  barrel(b,mid,hw,start,end,soffit,.72);
  const roof=soffit+.91;
  pitchedRoof(b,Math.min(front,outer),Math.max(front,outer),start,end,roof,roof+1.55);
  const band=roof-.30;
  quad(b.necroStone,[[front,top,start],[front,top,end],[front,band,end],[front,band,start]],[-side,0,0],[[start,top],[end,top],[end,band],[start,band]]);
  frieze(b,[[front,band,start],[front,band,end],[front,roof,end],[front,roof,start]],[-side,0,0],end-start);
  for(const [z,sign] of [[start,-1],[end,1]]) {
    for(let i=0;i<24;i++) {
      const p=j=>[mid+hw*Math.cos(j*PI/24),soffit+.72*Math.sin(j*PI/24),z];
      const a=p(i),d=p(i+1),h=q=>[q[0],roof,z];
      quad(b.necroStone,[a,d,h(d),h(a)],[0,0,sign],[[a[0],a[1]],[d[0],d[1]],[d[0],roof],[a[0],roof]]);
    }
    // End return of the arcade thickness, separate from the barrel fascia.
    quad(b.necroStone,[[front,FLOOR,z],[back,FLOOR,z],[back,roof,z],[front,roof,z]],[0,0,sign],[[front,FLOOR],[back,FLOOR],[back,roof],[front,roof]]);
  }
  // Raise the gallery-side perimeter to the exact roof termination.
  const ox=outer+side*.52;
  masonry(b.necroStone,Math.min(outer,ox),Math.max(outer,ox),start,end,FLOOR,roof,0);
}

// A processional compass set in the pavement. Wide tapered tesserae survive
// PSX sampling better than filigree or a floating decal.
function pavementCompass(b,x,z) {
  const at=(r,t,y)=>[x+r*Math.cos(t),FLOOR+y,z+r*Math.sin(t)];
  const shade=(r,g,b)=>[r,g,b,1];
  for(let i=0;i<48;i++) {
    const a=i*PI/24, d=(i+1)*PI/24;
    const tile=i%6<3?shade(.63,.73,.91):shade(.93,.84,.68);
    quad(b,[at(3.85,a,.018),at(4.12,a,.018),at(4.12,d,.018),at(3.85,d,.018)], [0,1,0], [[0,0],[.27,0],[.27,.52],[0,.52]],tile);
  }
  for(let i=0;i<8;i++) {
    const a=i*PI/4, tip=i%2===0?3.72:2.95;
    const origin=at(0,a,.018), point=at(tip,a,.018);
    for(const s of [-1,1]) b.addTri(origin,point,at(1.22,a+s*PI/8,.018),[0,1,0],[[0,0],[0,1],[.43,.35]],s<0?shade(.48,.53,.61):shade(.80,.78,.70));
  }
}

// The gateway occupies the same depth as the entrance wall. The lower
// cheeks are already built by court(); only their exposed tops are capped.
function courtGateway(b,z,lights,anchors) {
  const {x0,x1}=R.lower, front=z+LOWER_WALL, cx=(x0+x1)/2;
  const left=x0-.74, right=x1+.74;
  const spring=COURT_WALL_TOP, top=spring+1.43;
  archedWall(b,(u,v,d)=>[u,v,d],left,right,[[cx,(x1-x0)/2,1.03]],
    front,z,spring,top,spring,b.necroPortal);
  for(const [x,normal] of [[left,-1],[right,1]]) {
    quad(b.necroStone,[[x,spring,z],[x,spring,front],[x,top,front],[x,top,z]],
      [normal,0,0],[[z,spring],[front,spring],[front,top],[z,top]]);
  }
  // A single coping closes the crown, with no overlay on the arch faces.
  b.necroSlate.addBox(cx,top+.079,(front+z)/2,right-left+.20,.158,LOWER_WALL+.14,0,TILE,.023);
  for(const x of [x0-.38,x1+.38]) {
    const y=FLOOR+2.22;
    lantern(b,anchors,x,y,z-.23,z);
    lamp(lights,x,y+.05,z-.39,2.45);
  }
}

// Distinct groups, tucked back under the galleries rather than across the
// processional axis: spent wax, a shallow bowl and a few still-burning candles.
function votiveShelf(b,c,lights,candles,x,z,side,variant) {
  const y=FLOOR+.56, depth=.77, length=variant?1.48:1.18;
  masonry(b.necroStone,x-depth/2,x+depth/2,z-length/2,z+length/2,FLOOR,y-.105,.045);
  masonry(b.necroSlate,x-depth/2-.045,x+depth/2+.045,z-length/2-.045,z+length/2+.045,y-.105,y,.028);
  collision(c,x-depth/2-.045,x+depth/2+.045,z-length/2-.045,z+length/2+.045,'votive-shelf');
  const bowlZ=z+(variant?.32:-.25), bowlX=x+side*.11;
  b.necroCeramic.addLathe(bowlX,y,bowlZ,[[.098,0],[.113,.024],[.155,.067],[.168,.115],
    [.157,.128],[.143,.113],[.128,.064],[.075,.042],[0,.042]],16,{uvScaleU:2,uvScaleV:.45});
  b.wax.addLathe(bowlX,y+.045,bowlZ,[[.063,0],[.068,.015],[.04,.033],[0,.037]],8);
  const group=variant?[[-.12,-.42,.11],[.23,-.11,.21],[-.16,.05,.16],[.12,.54,.085]]:
    [[-.16,.16,.18],[.19,.26,.11],[.03,-.04,.245]];
  for(const [dx,dz,h] of group) candles.push({x:x+dx*side,y,z:z+dz,h,r:.036,halo:.21});
  for(const [dx,dz,k] of [[.16,-.18,1],[-.09,.44,.74]])
    b.wax.addLathe(x+dx*side,y,z+dz,[[.085*k,0],[.074*k,.012],[.029*k,.019],[.024*k,.048*k],[0,.049*k]],10);
  lamp(lights,x+side*.13,y+.22,z,variant?1.37:1.13);
}

function court(b,c,lights,anchors,candles) {
  const {x0,x1,z0,z1}=R.court;
  paving(b.necroSlate,x0,x1,z0,z1,FLOOR);
  pavementCompass(b.necroSlate,24,-39.6);
  masonry(b.necroStone,x0-.35,x1+.35,z0-.35,z1+.35,FLOOR-4.4,FLOOR-.04);
  for(const x of [x0-.52,x1]) for(const [a,d] of [[z0-.52,-46.16],[-31.24,z1]]) {
    masonry(b.necroStone,x,x+.52,a,d,FLOOR-.22,FLOOR+3.45,0);
  }
  masonry(b.necroStone,x0,x1,z0-.52,z0,FLOOR-.22,FLOOR+6.1,0);
  for(const [a,d,s] of [[x0,R.lower.x0,1],[R.lower.x1,x1,-1]]) {
    const zTop=z1+LOWER_WALL;
    const sideBit=s>0?4:8;
    b.necroStone.addBox((a+d)/2,(FLOOR-.22+COURT_WALL_TOP)/2,(z1+zTop)/2,
      d-a,COURT_WALL_TOP-FLOOR+.22,LOWER_WALL,0,TILE,0,63^sideBit^16);
    // Leave only the two bearing seats uncapped.
    paving(b.necroSlate,s>0?a:a+.74,s>0?d-.74:d,z1,zTop,COURT_WALL_TOP);
    aboveLowerStringer(b,s>0?d:a,z1,zTop,COURT_WALL_TOP,s);
  }
  courtGateway(b,z1,lights,anchors);
  arcade(b,c,13.3,-45.8,-31.6,-1);
  arcade(b,c,34.7,-45.8,-31.6,1);

  votiveShelf(b,c,lights,candles,9.25,-35.75,1,0);
  votiveShelf(b,c,lights,candles,38.72,-41.9,-1,1);
  keeperTomb(b,c);
  bellShrine(b,c);
  for(const [rx,rz,dx,dz] of [[8.08,-43.8,.07,1],[39.92,-39.9,.07,-1]]) {
    b.necroRoots.addQuad([rx-dx*.73,FLOOR+.17,rz-dz*.73],[rx+dx*.73,FLOOR+.17,rz+dz*.73],[rx+dx*.73,FLOOR+2.41,rz+dz*.73],[rx-dx*.73,FLOOR+2.41,rz-dz*.73],[dz,0,-dx],[[0,0],[1,0],[1,1],[0,1]]);
  }
  votive(b.necroVotive,8.025,-35.7,FLOOR+.87,-1,1.04,1.04);
  votive(b.necroVotive,39.975,-37.45,FLOOR+.87,1,1.18,1.18);


}

function mountedRelief(b,at,y,w,h) {
  // The texture IS the stone tablet front. The rim and rear extend to the
  // substrate; no rectangular sheet or duplicate face under the engraving.
  const a=-w/2,d=w/2, t=.105;
  const points=[[a,y],[d,y],[d,y+h],[a,y+h]];
  const o=at(0,0,0), f=at(0,0,1).map((v,i)=>v-o[i]);
  b.necroRelief.addQuad(...points.map(([u,v])=>at(u,v,t)),f,[[0,0],[1,0],[1,1],[0,1]]);
  for(let i=0;i<4;i++) {
    const [u,v]=points[i],[w,k]=points[(i+1)%4];
    const n=at(k-v,u-w,0).map((p,j)=>p-o[j]);
    quad(b.necroSlate,[at(u,v,0),at(w,k,0),at(w,k,t),at(u,v,t)],n,[[0,0],[Math.hypot(w-u,k-v),0],[Math.hypot(w-u,k-v),t],[0,t]]);
  }
}

function keeperTomb(b,c) {
  const z=-40.2, x=N.COURT_MIN_X;
  masonry(b.necroStone,x,10.35,z-1.54,z+1.54,FLOOR,FLOOR+.22);
  b.necroSlate.addLathe(9.34,FLOOR+.22,z,[[.73,0],[.78,.07],[.68,.14],[.65,.48],
    [.73,.52],[.76,.62],[.58,.75]],8,{scaleZ:1.6,capBottom:false});
  archedWall(b,(u,v,d)=>[x+d,v,z+u],-1.55,1.55,[[0,1.24,.93]],.42,0,FLOOR+1.71,FLOOR+3.03,FLOOR+.22);
  masonry(b.necroSlate,x,x+.46,z-1.55,z+1.55,FLOOR+3.03,FLOOR+3.16,.019);
  mountedRelief(b,(u,v,d)=>[x+d,v,z+u],FLOOR+1.03,1.48,1.28);
  collision(c,x,10.35,z-1.54,z+1.54,'keeper-tomb');
}

function ossuaryScreen(b,c) {
  const z=N.COURT_MIN_Z, x=37.1;
  // A recessed three-bay reliquary screen finishes the eastern crypt.
  archedWall(b,(u,v,d)=>[x+u,v,z+d],-2.25,2.25,[[-1.25,.46,.45],[0,.54,.56],[1.25,.46,.45]],
    .54,0,FLOOR+1.44,FLOOR+2.4,FLOOR+.32);
  masonry(b.necroSlate,x-2.25,x+2.25,z,z+.56,FLOOR,FLOOR+.32,.025);
  masonry(b.necroSlate,x-2.25,x+2.25,z,z+.58,FLOOR+2.4,FLOOR+2.53,.021);
  for(const u of [-1.25,0,1.25]) panel(b.necroVotive,x+u,z+.042,FLOOR+.71,.79,.79);
  collision(c,x-2.25,x+2.25,z,z+.58,'reliquary-screen');
}

function bellShrine(b,c) {
  const x=30.8,z=-37.8, base=FLOOR+.28, head=FLOOR+3.38;
  // Two monolithic piers carry a lintel and a pitched stone canopy. The
  // funerary bell hangs off-axis, leaving the processional compass walkable.
  masonry(b.necroStone,x-1.52,x+1.52,z-.82,z+.82,FLOOR,base,.07);
  for(const s of [-1,1]) {
    b.necroStone.addLathe(x+s*1.19,base,z,[[.35,0],[.32,.15],[.26,.25],[.24,2.83],[.32,3.03],[.34,3.10]],8,{capBottom:false});
  }
  const e=head+.27,r=e+.64, x0=x-1.66,x1=x+1.66, z0=z-.70,z1=z+.70;
  // Closed triangular prism. The wall plate is integrated into the bottom
  // edge; the fascia, soffit and gables all share the exact same arrises.
  for(const sx of [-1,1]) {
    const xx=sx<0?x0:x1;
    b.necroStone.addTri([xx,e,z0],[xx,e,z1],[xx,r,z],[sx,0,0],[[0,0],[1,0],[.5,.55]]);
    quad(b.necroStone,[[xx,head,z0],[xx,head,z1],[xx,e,z1],[xx,e,z0]],[sx,0,0],[[0,0],[1.4,0],[1.4,e-head],[0,e-head]]);
  }
  for(const s of [-1,1]) {
    const zz=z+s*.70;
    quad(b.necroCopper,[[x0,e,zz],[x1,e,zz],[x1,r,z],[x0,r,z]],[0,1,0],[[0,0],[3.32,0],[3.32,.95],[0,.95]]);
    quad(b.necroStone,[[x0,head,zz],[x1,head,zz],[x1,e,zz],[x0,e,zz]],[0,0,s],[[0,0],[3.32,0],[3.32,e-head],[0,e-head]]);
  }
  quad(b.necroStone,[[x0,head,z0],[x1,head,z0],[x1,head,z1],[x0,head,z1]],[0,-1,0],[[0,0],[3.32,0],[3.32,1.4],[0,1.4]]);
  collision(c,x-1.52,x+1.52,z-.87,z+.87,'funerary-bell');
}

function votive(b, x, z, y, side, w, h) {
  b.addQuad([x,y,z-side*w/2],[x,y,z+side*w/2],[x,y+h,z+side*w/2],[x,y+h,z-side*w/2],
    [-side,0,0],[[0,0],[1,0],[1,1],[0,1]]);
}

function crypt(b,c,lights) {
  const z=N.CRYPT_FRONT, spring=FLOOR+2.65, top=FLOOR+6.0;
  const bays=[[10.9,2.25,1.75],[17.1,2.65,2],[24,3.25,2.75],[30.9,2.65,2],[37.1,2.25,1.75]];
  const front=z+.60, back=z-.60;
  archedWall(b,(u,v,d)=>[u,v,d],N.COURT_MIN_X,N.COURT_MAX_X,bays,front,back,spring,top,FLOOR);
  let last=N.COURT_MIN_X;
  for(const [x,r,h] of bays) {
    masonry(b.necroStone,last,x-r,N.COURT_MIN_Z,back,FLOOR,top,0);
    collision(c,last,x-r,N.COURT_MIN_Z,front,'crypt-pier');
    barrel(b,x,r,N.COURT_MIN_Z,back,spring,h);
    lamp(lights,x,FLOOR+2.35,-49,2.5,true);
    last=x+r;
  }
  masonry(b.necroStone,last,N.COURT_MAX_X,N.COURT_MIN_Z,back,FLOOR,top,0);
  collision(c,last,N.COURT_MAX_X,N.COURT_MIN_Z,front,'crypt-pier');
  // One continuous cornice, not individual roof blocks that leave seams.
  masonry(b.necroSlate,N.COURT_MIN_X,N.COURT_MAX_X,N.COURT_MIN_Z,front+.05,top,top+.22,0);
  // The central pediment now terminates a real pitched roof all the way
  // to the rear. Low crenellated wings step back from the processional axis.
  const seat=top+.22;
  pitchedRoof(b,20.04,27.96,N.COURT_MIN_Z,front+.05,seat,top+2.75);
  for(const [lo,hi] of [[N.COURT_MIN_X,20.04],[27.96,N.COURT_MAX_X]]) {
    const zz=front+.05;
    b.necroStone.addBox((lo+hi)/2,seat+.155,zz-.23,hi-lo,.31,.46,0,TILE,0,62);
    frieze(b,[[lo,seat,zz],[hi,seat,zz],[hi,seat+.31,zz],[lo,seat+.31,zz]],[0,0,1],hi-lo);
    const count=6, step=(hi-lo)/count;
    for(let i=0;i<count;i++) {
      const cx=lo+(i+.5)*step, h=i===0||i===count-1?.82:.64;
      masonry(b.necroStone,cx-.42,cx+.42,zz-.46,zz,seat+.31,seat+.31+h,.046);
      masonry(b.necroCopper,cx-.46,cx+.46,zz-.50,zz+.04,seat+.31+h,seat+.39+h,.02);
    }
  }

  const oculus=Array.from({length:32},(_,i)=>{
    const t=i*2*PI/32;
    return [24+Math.cos(t)*.62,top+.98+Math.sin(t)*.62,front+.064];
  });
  b.necroSlate.addSweptTube(oculus,.089,{sides:8,closed:true});
  for(let i=0;i<8;i++) {
    const t=i*PI/4;
    const tip=[24+Math.cos(t)*.56,top+.98+Math.sin(t)*.56,front+.080];
    const joint=[24+Math.cos(t+.19)*.24,top+.98+Math.sin(t+.19)*.24,z+.71];
    b.necroSlate.addSweptTube([tip,joint,[24,top+.98,front+.125]],.036,{sides:6});
  }
  // Basin and stepped rim. The water shader shows a quivering sky only when
  // looking into the basin; neither the crypt ceiling nor courtyard is tinted.
  const x=24, cz=-52.9, y=FLOOR;
  masonry(b.necroStone,x-1.79,x+1.79,cz-2.23,cz+2.23,y,y+.29,.12);
  for(const s of [-1,1]) {
    masonry(b.necroSlate,x+s*1.6-.18,x+s*1.6+.18,cz-2.23,cz+2.23,y+.27,y+.49,.07);
    masonry(b.necroSlate,x-1.42,x+1.42,cz+s*2.05-.18,cz+s*2.05+.18,y+.27,y+.49,.07);
  }
  paving(b.necroWater,x-1.50,x+1.50,cz-1.95,cz+1.95,y+.365);
  collision(c,x-1.8,x+1.8,cz-2.23,cz+2.23,'star-basin');
  mountedRelief(b,(u,v,d)=>[x+u,v,N.COURT_MIN_Z+d],FLOOR+1.07,1.82,1.82);
  ossuaryScreen(b,c);
  lamp(lights,x,FLOOR+1.02,cz,4.6,true);
}

function addBrazier(b, colliders, brazierSpots, lightDefs, x, z, phase) {
  const scale=.98, baseY=FLOOR+.97, rBowl=.40, rBase=.43;
  // Matching stone standards mark the vestibule, leaving the centre open.
  b.necroStone.addLathe(x,FLOOR,z,[[rBase,0],[rBase,.12],[.34,.22],[.26,.31],
    [.23,.69],[.29,.77],[.37,.86],[.37,.97]],8,{capBottom:false,capTop:false});
  b.iron.addLathe(x,baseY,z,[[.37,0],[.35,.055],[.24,.11],[.23,.16],
    [.33,.25],[rBowl,.34],[rBowl+.026,.38],[rBowl-.012,.41],[.33,.34],[.27,.25]],20,
  {capBottom:false,capTop:false});
  b.ember.addLathe(x,baseY+.25,z,[[.27,0],[.26,.055],[.16,.086],[.015,.105]],16,{capBottom:false});
  const flameY = baseY+.38;
  brazierSpots.push({ x, y: flameY, z, scale });
  lightDefs.push({
    x, y: flameY + 0.18, z, range: 12.0, r: 1.0, g: 0.36, b: 0.12,
    base: 8.5, fl: 0.17, sp: 7.4, phase, intensity: 8.5,
  });
  colliders.push({ type: 'circle', x, z, r: rBase + 0.06, tag: 'necro-brazier' });
}

export function buildNecropolis(b, colliders, lanternAnchors, candleSpots=[]) {
  const brazierSpots=[], lightDefs=[];
  stair(b,lightDefs,lanternAnchors);
  court(b,colliders,lightDefs,lanternAnchors,candleSpots);
  crypt(b,colliders,lightDefs);
  NECROPOLIS_FIRES.forEach(([x,z],i)=>addBrazier(b,colliders,brazierSpots,lightDefs,x,z,1.2+2.5*i));
  lamp(lightDefs,10,FLOOR+2.1,-40.2,4.2);
  lamp(lightDefs,33.9,FLOOR+3.6,-37.8,4.5,true);
  lamp(lightDefs,23.5,FLOOR+4.5,-46,6.2,true);
  return {lightDefs,brazierSpots};
}
