import { NECROPOLIS as N, NECROPOLIS_CRYPT_BAYS, NECROPOLIS_CRYPT_FACE_Z, NECROPOLIS_RECTS as R, NECROPOLIS_FIRES } from './necropolisState.js';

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
  lightDefs.push({x,y,z,range:blue?15:11.5,r:blue?0.34:0.98,g:blue?0.60:0.56,b:blue?1:0.24,base,intensity:base,fl:0.06,sp:2.1,phase:x});
}
function lantern(b, anchors, x, y, z, wallZ) {
  b.iron.addSweptTube([[x, y+.34, wallZ], [x, y+.42, (wallZ+z)/2], [x, y+.38, z], [x, y+.24, z]], .021, {sides:6});
  b.iron.addLathe(x,y-.16,z,[[.038,0],[.13,.065],[.135,.10]],8);
  b.iron.addLathe(x,y+.13,z,[[.15,0],[.12,.065],[.022,.13]],8);
  for(const [dx,dz] of [[.105,.065],[-.105,.065],[.105,-.065],[-.105,-.065]]) {
    b.iron.addStrut([x+dx,y-.075,z+dz],[x+dx,y+.15,z+dz],.012,.012,5);
  }
  b.wax.addLathe(x,y-.09,z,[[.033,0],[.031,.083]],8);
  anchors.push([x,y-.007,z,.105]);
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
}

// A fully closed pitched roof. Use real depth for the silhouettes because
// both the stair and the viaduct overlook the roofs from oblique angles.
function pitchedRoof(b,x0,x1,z0,z1,eave,ridge,southGableBase=eave) {
  const x=(x0+x1)/2;
  for(const xx of [x0,x1]) {
    const run=Math.hypot(xx-x,ridge-eave);
    b.necroCopper.addQuad([xx,eave,z0],[xx,eave,z1],[x,ridge,z1],[x,ridge,z0],
      [(ridge-eave)*Math.sign(xx-x),Math.abs(xx-x),0],
      [[0,0],[(z1-z0)/2.8,0],[(z1-z0)/2.8,run/2.8],[0,run/2.8]]);
  }
  for(const [z,n,y] of [[z0,-1,southGableBase],[z1,1,eave]]) {
    if(y>=ridge) continue;
    const f=(ridge-y)/(ridge-eave), l=x+(x0-x)*f, r=x+(x1-x)*f;
    b.necroStone.addTri([l,y,z],[r,y,z],[x,ridge,z],[0,0,n],[[l/TILE,y/TILE],[r/TILE,y/TILE],[x/TILE,ridge/TILE]]);
  }
}

// Recessed carved fascia follows the actual wall plane, replacing its upper
// strip rather than overlaying it. Align the ivy horizontally along the run.
function frieze(b,p,n,length) {
  b.necroFrieze.addQuad(...p,n,[[0,.29],[length/2.1,.29],[length/2.1,.69],[0,.69]]);
}

function arcade(b,c,x,z1,side) {
  const start=NECROPOLIS_CRYPT_FACE_Z, end=z1+.36;
  const z0=start+.36;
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
  // The spring line is inside the arcade wall, above every opening. The
  // barrel ends AT the wall rather than piercing the arch or a separate rib.
  barrel(b,mid,hw,start,end,soffit,.72);
  const roof=soffit+.91;
  pitchedRoof(b,Math.min(front,outer),Math.max(front,outer),start,end,roof,roof+1.55,FLOOR+6.22);
  const band=roof-.30;
  quad(b.necroStone,[[front,top,start],[front,top,end],[front,band,end],[front,band,start]],[-side,0,0],[[start,top],[end,top],[end,band],[start,band]]);
  frieze(b,[[front,band,start],[front,band,end],[front,roof,end],[front,roof,start]],[-side,0,0],end-start);
  for(const [z,sign] of [[end,1]]) {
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

  // Gothic exterior pilasters, plinths, capitals & court-facing proud arch keystones
  const pf=front-side*.065;
  for(let i=0;i<=4;i++) {
    const pz=z0+i*bay;
    b.necroSlate.addBox(pf-side*.015,FLOOR+.14,pz,.13,.28,.56,0,TILE,.02);
    b.necroStone.addBox(pf,FLOOR+1.18,pz,.095,1.88,.34,0,TILE,.02);
    b.necroSlate.addBox(pf-side*.015,spring+.04,pz,.14,.16,.50,0,TILE,.02);
    // Subtle forged wall iron ring below each capital
    b.iron.addBox(pf-side*.04,spring-.36,pz,.04,.06,.38,0,TILE,.008);
  }
  // Proud carved keystones crowning each arcade opening
  for(const [bz,br,bh] of openings) {
    b.necroSlate.addBox(pf-side*.012,spring+bh+.19,bz,.11,.36,.22,0,TILE,.018);
  }
  // Verdigris copper ridge cresting & iron finial spears along each gallery roof
  const ridgeX=(front+outer)/2, ridgeY=roof+1.55;
  b.iron.addStrut([ridgeX,ridgeY+.06,start+.18],[ridgeX,ridgeY+.06,end-.18],.032,.032,6);
  for(let z=start+.65;z<=end-.35;z+=1.35) {
    b.iron.addLathe(ridgeX,ridgeY+.04,z,[[.045,0],[.025,.24],[.06,.30],[.012,.48]],6);
  }
  b.iron.addLathe(ridgeX,ridgeY+.02,end-.08,[[.11,0],[.06,.18],[.03,.76],[.12,.92],[.016,1.38]],8);
  b.iron.addStrut([ridgeX-.26,ridgeY+.90,end-.08],[ridgeX+.26,ridgeY+.90,end-.08],.022,.022,6);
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
  // Proud Gothic archivolts, keystones & soaring flanking obelisk finials
  for(const [az,sgn] of [[z-.055,-1],[front+.055,1]]) {
    const pts=Array.from({length:17},(_,i)=>{
      const t=PI*i/16;
      return [cx-Math.cos(t)*((x1-x0)/2+.09),spring+Math.sin(t)*1.10,az];
    });
    b.necroSlate.addSweptTube(pts,.058,{sides:6});
    for(const side of [-1,1]) {
      const ix=cx+side*((x1-x0)/2+.09);
      b.necroSlate.addBox(ix,spring-.06,az,.22,.16,.18,0,TILE,.015);
      b.necroStone.addBox(ix,spring-.20,az,.16,.14,.14,0,TILE,.012);
    }
    b.necroPortal.addBox(cx,spring+1.16,az+sgn*.02,.28,.38,.12,0,TILE,.02);
  }
  for(const ox of [left+.22,right-.22]) {
    b.necroStone.addLathe(ox,top+.158,(front+z)/2,[[.28,0],[.26,.22],[.19,.32],[.16,1.15],[.21,1.24],[.12,1.88],[.03,2.10]],4,{capBottom:false});
    b.necroCopper.addLathe(ox,top+2.20,(front+z)/2,[[.08,0],[.05,.18],[.015,.46]],6);
  }
  for(const x of [x0-.38,x1+.38]) {
    const y=FLOOR+2.22;
    lantern(b,anchors,x,y,z-.23,z);
    lamp(lights,x,y+.05,z-.39,3.2);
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
  for(const x of [x0-.52,x1]) for(const [a,d] of [[z0-.52,NECROPOLIS_CRYPT_FACE_Z],[-31.24,z1]]) {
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
  arcade(b,c,13.3,-31.6,-1);
  arcade(b,c,34.7,-31.6,1);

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
  // Carved lid ridge rib & corner iron funerary finials
  b.necroPortal.addBox(9.34,FLOOR+1.01,z,.14,.11,1.62,0,TILE,.02);
  for(const sz of [-1,1]) {
    const pz=z+sz*1.32;
    b.necroStone.addLathe(10.12,FLOOR+.22,pz,[[.16,0],[.14,.18],[.10,.26],[.08,.96],[.12,1.04],[.06,1.38],[.015,1.52]],4,{capBottom:false});
    b.iron.addLathe(10.12,FLOOR+1.70,pz,[[.06,0],[.08,.06],[.02,.18]],6);
  }
  // Low forged iron mourning rail along the outer plinth lip
  for(let k=-2;k<=2;k++) {
    const rz=z+k*.52;
    b.iron.addStrut([10.22,FLOOR+.22,rz],[10.22,FLOOR+.64,rz],.018,.018,6);
  }
  b.iron.addStrut([10.22,FLOOR+.62,z-1.15],[10.22,FLOOR+.62,z+1.15],.020,.020,6);
  archedWall(b,(u,v,d)=>[x+d,v,z+u],-1.55,1.55,[[0,1.24,.93]],.42,0,FLOOR+1.71,FLOOR+3.03,FLOOR+.22);
  masonry(b.necroSlate,x,x+.46,z-1.55,z+1.55,FLOOR+3.03,FLOOR+3.16,.019);
  mountedRelief(b,(u,v,d)=>[x+d,v,z+u],FLOOR+1.03,1.48,1.28);
  collision(c,x,10.35,z-1.54,z+1.54,'keeper-tomb');
}

function ossuaryScreen(b,c) {
  const z=N.COURT_MIN_Z, x=37.1, scale=.82, half=2.25*scale;
  // A recessed three-bay reliquary screen finishes the eastern crypt.
  archedWall(b,(u,v,d)=>[x+u*scale,v,z+d],-2.25,2.25,[[-1.25,.46,.45],[0,.54,.56],[1.25,.46,.45]],
    .54,0,FLOOR+1.44,FLOOR+2.4,FLOOR+.32);
  masonry(b.necroSlate,x-half,x+half,z,z+.56,FLOOR,FLOOR+.32,.025);
  masonry(b.necroSlate,x-half,x+half,z,z+.58,FLOOR+2.4,FLOOR+2.53,.021);
  // Wrought-iron reliquary grille bars & top cornice spear finials
  for(const [u,r] of [[-1.25,.46],[0,.54],[1.25,.46]]) {
    panel(b.necroVotive,x+u*scale,z+.042,FLOOR+.71,.79*scale,.79*scale);
    for(const ox of [-.22,0,.22]) {
      b.iron.addStrut([x+(u+ox)*scale,FLOOR+.32,z+.46],[x+(u+ox)*scale,FLOOR+1.44+(Math.abs(ox)<.01?r*.9:r*.72),z+.46],.014,.014,5);
    }
    b.iron.addStrut([x+(u-r)*scale,FLOOR+.94,z+.46],[x+(u+r)*scale,FLOOR+.94,z+.46],.014,.014,5);
  }
  for(const ox of [-1.85,-.95,0,.95,1.85]) {
    b.iron.addLathe(x+ox*scale,FLOOR+2.53,z+.34,[[.048,0],[.025,.24],[.065,.31],[.01,.52]],6);
  }
  collision(c,x-half,x+half,z,z+.58,'reliquary-screen');
}

function bellShrine(b,c) {
  const x=30.8,z=-37.8, base=FLOOR+.28, head=FLOOR+3.38;
  // Stepped Gothic Funerary Bell-Cote with clustered-shaft piers, steep
  // verdigris copper pitched gable, pierced oculus, cresting & tall spire!
  masonry(b.necroStone,x-1.52,x+1.52,z-.82,z+.82,FLOOR,base,.07);
  masonry(b.necroSlate,x-1.42,x+1.42,z-.74,z+.74,base-.03,base+.06,.03);
  for(const s of [-1,1]) {
    const px=x+s*1.19;
    b.necroStone.addLathe(px,base,z,[[.35,0],[.32,.15],[.26,.25],[.23,2.83],[.32,3.03],[.34,3.10]],8,{capBottom:false});
    // Shaft collar rings & flared slate abacus capital
    b.necroSlate.addLathe(px,base+1.15,z,[[.28,0],[.29,.06],[.26,.11]],8);
    b.necroSlate.addLathe(px,base+2.20,z,[[.27,0],[.29,.06],[.25,.11]],8);
    b.necroSlate.addBox(px,head-.06,z,.68,.12,.68,0,TILE,.02);
  }
  // Steep soaring Gothic gable roof (eave -> tall ridge + spire finial)
  const e=head+.29, r=e+1.48, x0=x-1.74, x1=x+1.74, z0=z-.78, z1=z+.78;
  for(const sx of [-1,1]) {
    const xx=sx<0?x0:x1;
    b.necroStone.addTri([xx,e,z0],[xx,e,z1],[xx,r,z],[sx,0,0],[[0,0],[1,0],[.5,1.1]]);
    quad(b.necroStone,[[xx,head,z0],[xx,head,z1],[xx,e,z1],[xx,e,z0]],[sx,0,0],[[0,0],[1.56,0],[1.56,e-head],[0,e-head]]);
    // Carved limestone gable coping rakes & small recessed oculus ring
    b.necroSlate.addStrut([xx+sx*.04,e-.02,z0-.04],[xx+sx*.04,r+.04,z],.065,.065,6);
    b.necroSlate.addStrut([xx+sx*.04,e-.02,z1+.04],[xx+sx*.04,r+.04,z],.065,.065,6);
    const oc=Array.from({length:16},(_,i)=>{
      const t=i*2*PI/16;
      return [xx+sx*.05,e+.52+Math.sin(t)*.24,z+Math.cos(t)*.24];
    });
    b.necroSlate.addSweptTube(oc,.032,{sides:6,closed:true});
  }
  for(const s of [-1,1]) {
    const zz=z+s*.78;
    quad(b.necroCopper,[[x0,e,zz],[x1,e,zz],[x1,r,z],[x0,r,z]],[0,.65,s*.76],[[0,0],[3.48/2.8,0],[3.48/2.8,1.72/2.8],[0,1.72/2.8]]);
    quad(b.necroStone,[[x0,head,zz],[x1,head,zz],[x1,e,zz],[x0,e,zz]],[0,0,s],[[0,0],[3.48,0],[3.48,e-head],[0,e-head]]);
    // Eave moulding drip band
    b.necroSlate.addBox(x,e-.02,zz+s*.03,3.56,.09,.08,0,TILE,.015);
  }
  quad(b.necroStone,[[x0,head,z0],[x1,head,z0],[x1,head,z1],[x0,head,z1]],[0,-1,0],[[0,0],[3.48,0],[3.48,1.56],[0,1.56]]);
  // Ridge cresting & tall copper-and-iron spire finial rising high over the court
  b.iron.addStrut([x0+.15,r+.04,z],[x1-.15,r+.04,z],.030,.030,6);
  for(const dx of [-1.25,-.62,.62,1.25]) {
    b.iron.addLathe(x+dx,r+.02,z,[[.042,0],[.022,.22],[.055,.28],[.010,.44]],6);
  }
  b.necroCopper.addLathe(x,r-.04,z,[[.24,0],[.20,.26],[.12,.92],[.04,1.38]],8);
  b.iron.addLathe(x,r+1.30,z,[[.065,0],[.03,.32],[.09,.40],[.014,.88]],6);
  b.iron.addStrut([x-.22,r+1.68,z],[x+.22,r+1.68,z],.020,.020,6);
  collision(c,x-1.52,x+1.52,z-.87,z+.87,'funerary-bell');
}

function votive(b, x, z, y, side, w, h) {
  b.addQuad([x,y,z-side*w/2],[x,y,z+side*w/2],[x,y+h,z+side*w/2],[x,y+h,z-side*w/2],
    [-side,0,0],[[0,0],[1,0],[1,1],[0,1]]);
}

function crypt(b,c,lights) {
  const z=N.CRYPT_FRONT, spring=FLOOR+2.65, top=FLOOR+6.0;
  const bays=NECROPOLIS_CRYPT_BAYS;
  const front=NECROPOLIS_CRYPT_FACE_Z, back=z-.60;
  archedWall(b,(u,v,d)=>[u,v,d],N.COURT_MIN_X,N.COURT_MAX_X,bays,front,back,spring,top,FLOOR);
  let last=N.COURT_MIN_X;
  for(const [x,r,h] of bays) {
    masonry(b.necroStone,last,x-r,N.COURT_MIN_Z,back,FLOOR,top,0);
    collision(c,last,x-r,N.COURT_MIN_Z,front,'crypt-pier');
    barrel(b,x,r,N.COURT_MIN_Z,back,spring,h);
    last=x+r;
  }
  masonry(b.necroStone,last,N.COURT_MAX_X,N.COURT_MIN_Z,back,FLOOR,top,0);
  collision(c,last,N.COURT_MAX_X,N.COURT_MIN_Z,front,'crypt-pier');
  // Proud carved archivolts, grounded jamb shafts & keystones framing all 5 crypt arch openings
  for(const [bx,br,bh] of bays) {
    const pts=Array.from({length:21},(_,i)=>{
      const t=PI*i/20;
      return [bx-Math.cos(t)*(br+.10),spring+Math.sin(t)*(bh+.10),front+.068];
    });
    b.necroSlate.addSweptTube(pts,.068,{sides:6});
    b.necroPortal.addBox(bx,spring+bh+.17,front+.092,.30,.40,.14,0,TILE,.02);
    // Grounded jamb colonnette shafts under every archivolt spring so zero arches float!
    for(const s of [-1,1]) {
      const jx=bx+s*(br+.10);
      b.necroSlate.addLathe(jx,FLOOR,front+.068,[[.11,0],[.10,.14],[.068,.20],[.068,spring-FLOOR-.10],[.11,spring-FLOOR]],8,{capBottom:false});
    }
  }
  // Stepped Gothic Buttresses rising past the cornice into tall pinnacles!
  for(const bx of [13.70,20.38,27.62,34.30]) {
    const main=(bx>19 && bx<29);
    const w=main?.66:.54, d0=main?.62:.42;
    b.necroSlate.addBox(bx,FLOOR+.24,front+d0/2,w+.14,.48,d0+.12,0,TILE,.03);
    b.necroStone.addBox(bx,FLOOR+1.95,front+d0/2,w,2.98,d0,0,TILE,.03);
    b.necroSlate.addBox(bx,FLOOR+3.52,front+d0/2+.02,w+.12,.18,d0+.10,0,TILE,.02);
    b.necroStone.addBox(bx,FLOOR+4.80,front+(d0*.74)/2,w*.84,2.42,d0*.74,0,TILE,.03);
    // Tall octagonal pinnacle rising above cornice
    const pTop=top+.22, ph=main?2.85:1.95;
    b.necroStone.addLathe(bx,pTop,front+.18,[[main?.34:.27,0],[main?.31:.25,.28],[main?.23:.19,.38],[main?.21:.17,ph*.62],[main?.25:.20,ph*.68],[main?.09:.08,ph]],8,{capBottom:false});
    b.necroCopper.addLathe(bx,pTop+ph-.05,front+.18,[[main?.15:.12,0],[main?.07:.06,.38],[.015,main?.92:.68]],6);
    if(main) {
      b.iron.addStrut([bx-.18,pTop+ph+.62,front+.18],[bx+.18,pTop+ph+.62,front+.18],.018,.018,6);
    }
  }
  // Inside Central Crypt Bay 3: Gothic vault ribs anchored on floor-to-spring shafts, keystone star boss & colonnettes
  const [cx,cr,ch]=bays[2];
  for(const rz of [-48.2,-52.9,-55.8]) {
    const ribPts=Array.from({length:21},(_,i)=>{
      const t=PI*i/20;
      return [cx-Math.cos(t)*(cr-.04),spring+Math.sin(t)*(ch-.04),rz];
    });
    b.necroSlate.addSweptTube(ribPts,.095,{sides:6});
    for(const s of [-1,1]) {
      b.necroSlate.addLathe(cx+s*(cr-.04),FLOOR,rz,[[.15,0],[.13,.16],[.09,.24],[.088,spring-FLOOR-.14],[.15,spring-FLOOR+.02]],8,{capBottom:false});
    }
  }
  // Quadripartite diagonal crossing vault ribs anchored straight onto the transverse bays
  for(const s of [-1,1]) {
    const diag=Array.from({length:17},(_,i)=>{
      const u=i/16, t=PI*u;
      return [cx-Math.cos(t)*(cr-.05)*s,spring+Math.sin(t)*(ch-.045),-48.2-u*7.6];
    });
    b.necroSlate.addSweptTube(diag,.072,{sides:6});
  }
  b.necroPortal.addLathe(cx,spring+ch-.26,-52.9,[[.26,0],[.30,.08],[.16,.24]],8);
  // Engaged limestone colonnettes framing the rear sanctuary wall
  for(const s of [-1,1]) {
    b.necroSlate.addLathe(cx+s*3.05,FLOOR,N.COURT_MIN_Z+.18,[[.22,0],[.20,.26],[.13,.38],[.12,spring+.2-FLOOR],[.19,spring+.42-FLOOR],[.22,spring+.55-FLOOR]],8,{capBottom:false});
  }
  // Pointed Gothic arch frame moulding around the carved owl-and-star relief
  const rPts=Array.from({length:17},(_,i)=>{
    const t=PI*i/16;
    return [cx-Math.cos(t)*1.08,FLOOR+2.85+Math.sin(t)*.78,N.COURT_MIN_Z+.11];
  });
  b.necroSlate.addSweptTube(rPts,.068,{sides:6});
  b.necroSlate.addBox(cx,FLOOR+.96,N.COURT_MIN_Z+.13,2.30,.22,.26,0,TILE,.025);
  for(const s of [-1,1]) {
    b.necroSlate.addBox(cx+s*1.04,FLOOR+1.96,N.COURT_MIN_Z+.10,.16,1.88,.18,0,TILE,.02);
  }

  // One continuous cornice, not individual roof blocks that leave seams.
  masonry(b.necroSlate,N.COURT_MIN_X,N.COURT_MAX_X,N.COURT_MIN_Z,front+.05,top,top+.22,0);
  // Central pitched roof + moulded gable rakes + SOARING Gothic Lantern Fleche!
  const seat=top+.22, ridgeY=top+2.75;
  pitchedRoof(b,20.04,27.96,N.COURT_MIN_Z,front+.05,seat,ridgeY);
  b.necroSlate.addStrut([20.02,seat-.02,front+.09],[24,ridgeY+.06,front+.09],.12,.12,6);
  b.necroSlate.addStrut([27.98,seat-.02,front+.09],[24,ridgeY+.06,front+.09],.12,.12,6);
  // Soaring octagonal Gothic Lantern Fleche rising above the central roof ridge
  const fz=front-1.35, fy=ridgeY-.75;
  b.necroStone.addLathe(24,fy,fz,[[1.22,0],[1.18,1.05],[1.06,1.35],[.98,1.75]],8,{capBottom:false});
  b.necroSlate.addLathe(24,fy+1.70,fz,[[1.12,0],[1.16,.14],[1.02,.24]],8);
  for(let i=0;i<8;i++) {
    const t=i*PI/4;
    b.necroStone.addStrut([24+Math.cos(t)*.82,fy+1.88,fz+Math.sin(t)*.82],[24+Math.cos(t)*.80,fy+3.72,fz+Math.sin(t)*.80],.10,.09,6);
  }
  b.necroSlate.addLathe(24,fy+3.68,fz,[[1.04,0],[1.08,.14],[.92,.28]],8);
  b.necroCopper.addLathe(24,fy+3.92,fz,[[.90,0],[.72,.78],[.46,1.88],[.24,3.10],[.09,4.08],[.02,4.55]],8);
  // Iron astral spire cross atop the fleche
  b.iron.addLathe(24,fy+8.38,fz,[[.09,0],[.035,.68],[.11,.82],[.015,1.58]],6);
  b.iron.addStrut([24-.42,fy+9.16,fz],[24+.42,fy+9.16,fz],.024,.024,6);
  b.iron.addStrut([24,fy+9.16,fz-.42],[24,fy+9.16,fz+.42],.024,.024,6);

  // Pierced Gothic wing parapets with alternating stepped pinnacles
  for(const [lo,hi] of [[N.COURT_MIN_X,20.04],[27.96,N.COURT_MAX_X]]) {
    const zz=front+.05;
    b.necroStone.addBox((lo+hi)/2,seat+.155,zz-.23,hi-lo,.31,.46,0,TILE,0,62);
    frieze(b,[[lo,seat,zz],[hi,seat,zz],[hi,seat+.31,zz],[lo,seat+.31,zz]],[0,0,1],hi-lo);
    const count=6, step=(hi-lo)/count;
    for(let i=0;i<count;i++) {
      const mx=lo+(i+.5)*step, tall=(i===0||i===count-1);
      const h=tall?1.08:.72;
      masonry(b.necroStone,mx-.36,mx+.36,zz-.44,zz,seat+.31,seat+.31+h,.042);
      b.necroCopper.addLathe(mx,seat+.31+h,zz-.22,[[.26,0],[.21,.16],[.08,.48],[.015,tall?.92:.56]],4);
      if(i<count-1) {
        // Low stone balustrade connecting standards
        masonry(b.necroSlate,mx+.36,mx+step-.36,zz-.32,zz-.14,seat+.31,seat+.54,.018);
      }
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
  // Upright Astral Portal monolith — also used for the return doors in the wood and the verge.
  emitStarPortalArch(b, 24, FLOOR, -52.9, 1, {
    colliders: c,
    lights,
    backStele: true,
    withWater: true,
  });
  mountedRelief(b,(u,v,d)=>[24+u,v,N.COURT_MIN_Z+d],FLOOR+1.07,1.82,1.82);
  ossuaryScreen(b,c);
  lamp(lights, 24, FLOOR + 1.95, -52.66 + 0.72, 4.4, true);
}

/**
 * Shared Star Portal builder used identically in the Lower Necropolis (dirZ = +1, facing south)
 * and as the exact twin return monolith in other portal realms (dirZ = -1, facing north, open back).
 * Heights clear the central crypt transverse rib at x = 24 ± 1.56 (rib soffit ≈ FLOOR + 4.79)
 * with >0.45 m of visible breathing room above the bronze finials.
 */
export const STAR_PORTAL = Object.freeze({
  HALF_W: 1.25,
  Y0_OFF: 0.56,
  Y1_OFF: 3.16,
  VEIL_DZ: 0.24,
  FRAME_INSET_X: 0.012,
  FRAME_BAR: 0.06,
});

export function emitStarPortalArch(b, x, y, cz, dirZ = 1, opts = {}) {
  const { colliders = null, lights = null, backStele = true, withWater = true } = opts;
  const wIron = b.necroWroughtIron || b.iron;
  const pFrame = b.necroPortalFrame || b.necroSlate;
  const pGlyph = b.necroPortalGlyphs || b.necroStone;
  const pBronze = b.necroBell || b.necroCopper;
  const hw = STAR_PORTAL.HALF_W;
  const y0 = y + STAR_PORTAL.Y0_OFF;
  const y1 = y + STAR_PORTAL.Y1_OFF;
  const pZ = cz + dirZ * STAR_PORTAL.VEIL_DZ;
  const dMin = (a, z) => (dirZ > 0 ? cz + a : cz - z);
  const dMax = (a, z) => (dirZ > 0 ? cz + z : cz - a);

  // Two-stepped dark basalt ritual dais; top carved course stops cleanly BELOW smooth threshold slab
  masonry(b.necroSlate, x - 2.10, x + 2.10, dMin(-0.66, 0.88), dMax(-0.66, 0.88), y, y + 0.16, 0.04);
  masonry(b.necroSlate, x - 1.88, x + 1.88, dMin(-0.46, 0.62), dMax(-0.46, 0.62), y + 0.16, y + 0.34, 0.03);
  masonry(pFrame, x - 1.79, x + 1.79, dMin(-0.34, 0.42), dMax(-0.34, 0.42), y + 0.34, y0 - 0.06, 0.02);
  // Smooth non-bevelled threshold cap sitting strictly below the iron frame bottom bar (zero z-fighting!)
  b.necroSlate.addBox(x, y0 - 0.03, cz + dirZ * 0.04, 3.58, 0.06, 0.78, 0, 2.0, 0.0);

  // Massive carved obsidian backing stele (kept in Necropolis crypt, omitted at the return doors for open horizon)
  if (backStele) {
    pFrame.addBox(x, (y0 + y1) * 0.5, cz - dirZ * 0.12, 2.66, y1 - y0 + 0.06, 0.28, 0, 2.2, 0.02);
  }

  // Flanking carved pillar monoliths pushed cleanly outside inner iron frame (inner faces at x ± 1.33)
  for (const s of [-1, 1]) {
    const px = x + s * 1.56;
    pFrame.addBox(px, (y + 0.34 + y1 + 0.04) * 0.5, cz + dirZ * 0.03, 0.46, y1 - y + 0.04 - 0.34, 0.58, 0, 2.2, 0.025);
    // Three proportioned coffered relief panels facing both front and rear
    for (const [ya, yb] of [[y + 0.54, y + 1.24], [y + 1.40, y + 2.12], [y + 2.28, y + 2.98]]) {
      const fz = cz + dirZ * 0.325;
      const bz = cz - dirZ * 0.265;
      quad(pGlyph,
        dirZ > 0
          ? [[px - 0.20, ya, fz], [px + 0.20, ya, fz], [px + 0.20, yb, fz], [px - 0.20, yb, fz]]
          : [[px + 0.20, ya, fz], [px - 0.20, ya, fz], [px - 0.20, yb, fz], [px + 0.20, yb, fz]],
        [0, 0, dirZ], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      quad(pGlyph,
        dirZ > 0
          ? [[px + 0.20, ya, bz], [px - 0.20, ya, bz], [px - 0.20, yb, bz], [px + 0.20, yb, bz]]
          : [[px - 0.20, ya, bz], [px + 0.20, ya, bz], [px + 0.20, yb, bz], [px - 0.20, yb, bz]],
        [0, 0, -dirZ], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    // Forged wrought-iron strap collars (inner edge clear of water & inner frame)
    for (const cy of [y + 0.46, y + 1.32, y + 2.20, y + 3.06]) {
      wIron.addBox(px, cy, cz + dirZ * 0.03, 0.49, 0.075, 0.62, 0, 1.5, 0.008);
    }
    // Capital cornice & proportionate gothic pinnacle (peak at y + 4.33 — 0.46..0.59m clear of crypt vault rib!)
    pFrame.addBox(px, y1 + 0.14, cz + dirZ * 0.03, 0.60, 0.20, 0.70, 0, 1.8, 0.02);
    wIron.addBox(px, y1 + 0.64, cz + dirZ * 0.03, 0.50, 0.05, 0.50, 0, 1.4, 0.008);
    pFrame.addLathe(px, y1 + 0.665, cz + dirZ * 0.03, [[0.22, 0], [0.18, 0.11], [0.12, 0.18], [0.06, 0.36], [0.02, 0.44]], 4);
    pBronze.addLathe(px, y1 + 1.10, cz + dirZ * 0.03, [[0.038, 0], [0.048, 0.03], [0.034, 0.056], [0.008, 0.16]], 8);
    // Flanking miniature ritual pedestal & cold sapphire-lit votive bowl on front dais corners
    const bx = x + s * 1.96, bz = cz + dirZ * 0.64;
    b.necroSlate.addLathe(bx, y + 0.16, bz, [[0.17, 0], [0.15, 0.10], [0.11, 0.16], [0.10, 0.62], [0.16, 0.70]], 8);
    wIron.addLathe(bx, y + 0.86, bz, [[0.12, 0], [0.16, 0.07], [0.14, 0.12]], 8);
    if (lights) lamp(lights, bx, y + 1.06, bz, 1.9, true);
  }

  // Heavy carved basalt lintel crown bridging the pillars + bronze 8-point keystone star
  pFrame.addBox(x, y1 + 0.28, cz + dirZ * 0.03, 3.82, 0.48, 0.62, 0, 2.2, 0.025);
  b.necroSlate.addBox(x, y1 + 0.56, cz + dirZ * 0.03, 4.04, 0.11, 0.74, 0, 2.0, 0.02);
  const ky = y1 + 0.28, kz = cz + dirZ * 0.36;
  pBronze.addLathe(x, ky, kz, [[0.03, 0], [0.14, 0.025], [0.14, 0.04]], 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    const len = i % 2 === 0 ? 0.30 : 0.20;
    pBronze.addStrut([x, ky, kz + dirZ * 0.02], [x + Math.cos(a) * len, ky + Math.sin(a) * len, kz + dirZ * 0.02], 0.026, 0.006, 4);
  }

  // Inner forged wrought-iron retaining frame seated cleanly ON TOP of smooth threshold (y0..y1, zero overlap!)
  const fBar = STAR_PORTAL.FRAME_BAR;
  const fZ = pZ + dirZ * 0.02;
  wIron.addBox(x - hw - fBar * 0.5, (y0 + y1) * 0.5, fZ, fBar, y1 - y0, 0.12, 0, 1.5, 0.006);
  wIron.addBox(x + hw + fBar * 0.5, (y0 + y1) * 0.5, fZ, fBar, y1 - y0, 0.12, 0, 1.5, 0.006);
  wIron.addBox(x, y0 + fBar * 0.5, fZ, hw * 2 + fBar * 2, fBar, 0.12, 0, 1.5, 0.006);
  wIron.addBox(x, y1 - fBar * 0.5, fZ, hw * 2 + fBar * 2, fBar, 0.12, 0, 1.5, 0.006);
  // Corner bronze clasps seated cleanly ON the outer front face of the iron frame (clear of threshold & water!)
  for (const sx of [-1, 1]) for (const py of [y0 + 0.07, y1 - 0.07]) {
    pBronze.addBox(x + sx * (hw + 0.015), py, pZ + dirZ * 0.095, 0.14, 0.14, 0.032, 0, 1.0, 0.006);
  }

  // Exactly 2 vertical portal water triangles tucked strictly inside the inner iron frame aperture!
  if (withWater && b.necroWater) {
    const padX = STAR_PORTAL.FRAME_INSET_X;
    const padY = fBar + 0.008;
    const qPts = dirZ > 0
      ? [[x - hw + padX, y0 + padY, pZ], [x + hw - padX, y0 + padY, pZ], [x + hw - padX, y1 - padY, pZ], [x - hw + padX, y1 - padY, pZ]]
      : [[x + hw - padX, y0 + padY, pZ], [x - hw + padX, y0 + padY, pZ], [x - hw + padX, y1 - padY, pZ], [x + hw - padX, y1 - padY, pZ]];
    b.necroWater.addQuad(qPts[0], qPts[1], qPts[2], qPts[3], [0, 0, dirZ], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  // Split colliders: flanking pillars block sideways, rear stele (when present) sits behind the portal veil
  // so the player can physically step up into the shimmering opening!
  if (colliders) {
    collision(colliders, x - 1.88, x - 1.24, cz - 0.56, cz + 0.56, 'star-basin');
    collision(colliders, x + 1.24, x + 1.88, cz - 0.56, cz + 0.56, 'star-basin-r');
    if (backStele) {
      collision(colliders, x - 1.32, x + 1.32, dMin(-0.56, -0.14), dMax(-0.56, -0.14), 'star-basin-back');
    }
  }
}

function addBrazier(b, colliders, brazierSpots, lightDefs, x, z, phase) {
  const wIron = b.necroWroughtIron || b.iron;
  const scale=1.08, baseY=FLOOR+.97, rBowl=.42, rBase=.46;
  // Monumental fluted Gothic stone pedestal (16-sided top cap matches iron bowl cleanly — zero corner ears!)
  b.necroStone.addLathe(x,FLOOR,z,[[rBase,0],[rBase,.13],[.36,.24],[.27,.34],
    [.24,.69],[.30,.79],[.365,.88],[.365,.97]],16,{capBottom:false,capTop:true});
  // Forged base flange ring seating the hammered wrought-iron bowl solidly onto the pedestal
  wIron.addLathe(x,baseY-.015,z,[[.39,0],[.39,.036],[.355,.046]],16,{capBottom:true,capTop:false});
  // Thick hammered wrought-iron bowl with rolled outer rim collar (clear of prongs!)
  wIron.addLathe(x,baseY,z,[
    [.36,0],[.34,.045],[.23,.10],[.23,.155],
    [.34,.25],[rBowl,.33],[rBowl+.036,.355],[rBowl+.036,.405],[rBowl-.022,.418],
    [.35,.35],[.28,.27],[0,.24],
  ],16,{capBottom:false,capTop:false});
  // 6 forged spear prongs bolted cleanly to the OUTER vertical face of the bowl rim (zero clipping!)
  for(let i=0;i<6;i++) {
    const a=i*PI/3;
    const dx=Math.cos(a), dz=Math.sin(a);
    // Forged mounting shoe bracket seated flush on outside of rim collar
    wIron.addBox(x+dx*(rBowl+.042), baseY+.38, z+dz*(rBowl+.042), .055, .072, .055, -a, 1.0, .006);
    wIron.addSweptTube([
      [x+dx*(rBowl+.048), baseY+.38, z+dz*(rBowl+.048)],
      [x+dx*(rBowl+.082), baseY+.54, z+dz*(rBowl+.082)],
      [x+dx*(rBowl+.035), baseY+.77, z+dz*(rBowl+.035)],
    ],.017,{sides:6,smooth:true});
    wIron.addLathe(x+dx*(rBowl+.035), baseY+.76, z+dz*(rBowl+.035), [[.032,0],[.010,.11]], 6);
  }
  b.ember.addLathe(x,baseY+.27,z,[[.305,0],[.30,.055],[.21,.095],[.015,.118]],16,{capBottom:false});
  const flameY = baseY+.38;
  brazierSpots.push({ x, y: flameY, z, scale });
  // Grounded nocturnal firelight (no bleached/glowing flagstones beneath the pedestals!)
  lightDefs.push({
    x, y: flameY + 0.24, z, range: 11.2, r: 0.98, g: 0.44, b: 0.14,
    base: 5.8, fl: 0.16, sp: 7.4, phase, intensity: 5.8,
  });
  colliders.push({ type: 'circle', x, z, r: rBase + 0.06, tag: 'necro-brazier' });
}

export function buildNecropolis(b, colliders, lanternAnchors, candleSpots=[]) {
  const brazierSpots=[], lightDefs=[];
  stair(b,lightDefs,lanternAnchors);
  court(b,colliders,lightDefs,lanternAnchors,candleSpots);
  crypt(b,colliders,lightDefs);
  NECROPOLIS_FIRES.forEach(([x,z],i)=>addBrazier(b,colliders,brazierSpots,lightDefs,x,z,1.2+2.5*i));
  return {lightDefs,brazierSpots};
}
