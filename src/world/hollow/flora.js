import { Batch, CellSet } from '../forest/forestBatch.js';
import { createRng } from '../../utils/rng.js';
import { TREES,GATE,BELL,SUN,SHORE_GRID,shoreHeight as soil,roadDistance,smooth } from '../hollowShoreState.js';
import {quaySpace} from './ferryPlan.js';
import {TOWER} from './pilgrimPlan.js';
import { fritillaries } from './landscape.js';
const tau=2*Math.PI,C=Math.cos,S=Math.sin;
const ink=(col,k)=>col.map(c=>c*k);
// A bent spray has a raised keel and four facets. Normals follow the outer
// envelope of foliage, not a constant up vector. Shade the attached end.
function frond(b,x,y,z,a,w,h,reach,tile,up,ao=.84,wind=.6,grounded=false){
  const dx=C(a),dz=S(a),nx=-dz,nz=dx,base=b.n;
  const uv=(u,v)=>[((tile%4)+.012+.976*u)/4,(1-(tile>>2)+.012+.976*v)/2];
  // A spray parallel to a contour can have level corner roots even on an
  // almost vertical face. Sample across the contour too; leave bare rock
  // on the scarp, retaining the established scatter on adjacent soil.
  if(grounded&&Math.hypot(soil(x+.55,z)-soil(x-.55,z),soil(x,z+.55)-soil(x,z-.55))>1.10)return;
  const root=grounded?[-.5,0,.5].map(k=>soil(x+k*w*dx,z+k*w*dz)-.043):null;
  if(root&&Math.max(...root)-Math.min(...root)>.70*Math.abs(h)+.18)return; // rock face, not a planting shelf
  for(const [u,v,bend,lift] of [[0,0,0,0],[.5,0,0,0],[1,0,0,0],[0,1,.87,-.05],[.5,1,1.08,.07],[1,1,.86,-.03]]){
    const t=(u-.5)*w,k=.54+.46*v;
    b.v(x+t*dx+nx*bend*reach,(root?root[2*u]:y)+h*(v+lift),z+t*dz+nz*bend*reach,nx*k+(u-.5)*dx,up+v*.33,nz*k+(u-.5)*dz,...uv(u,v),ao+(1-ao)*v,v*wind);
  }
  for(let j=0;j<2;j++){const p=base+j;b.t(p,p+1,p+4);b.t(p,p+4,p+3);}
}
function alder(b,canopy,far,{x,z,h,r,seed}){
  const rng=createRng(seed),y=soil(x,z),sign=rng()<.5?1:-1,bx=h*rng.range(.04,.21)*sign,bz=h*rng.range(-.16,.16);
  const stem=f=>[x+bx*(f*f+.12*S(f*8)),y+h*f,z+bz*f+.24*S(f*9)];
  const wood=ink([.98,.93,.90],rng.range(.84,1.15));b.set({tint:wood});
  b.tube([-.10,.015,.10,.23,.39,.54,.72,.84].map(stem),[1.77,1.60,1.12,.97,.80,.61,.32,.05].map(k=>k*r),{
    sides:13,u:Math.max(1,Math.round(r*3.6)),v:1.52,capEnd:true,ao:(_,t)=>.66+.34*t,
    wob:(i,a)=>1+(.16+.24*Math.exp(-i*.67))*C(5*a+i*.17)+.09*S(3*a-i*.25)});
  far.set({tint:wood});far.tube([-.10,.10,.39,.72,.84].map(stem),[1.51,1.12,.80,.32,.05].map(k=>k*r),{sides:7,u:2});
  const count=rng.int(7,10);
  for(let i=0;i<count;i++){
    const a=i*2.40+rng.range(-.38,.38),f=.22+.46*i/count,L=h*rng.range(.24,.47)*(1.20-f*.74),org=stem(f);
    const knot=(d,k,da=0)=>[org[0]+C(a+da)*L*d,org[1]+h*k,org[2]+S(a+da)*L*d];
    const elbow=knot(.42,.12),fork=knot(.64,.27,.14),tip=knot(.86,.33,-.05);
    far.tube([org,elbow,tip],[r*.60,r*.37,.024],{sides:4});
    b.tube([org,knot(.19,.04,-.13),elbow,fork,tip],[r*.61,r*.45,r*.37,r*.21,.024],{sides:7,v:1.55,u:1,capEnd:true});
    for(let j=0;j<3;j++){
      const base=j%2?elbow:fork,q=a+(j-1.5)*.63+rng.range(-.34,.34),reach=h*rng.range(.17,.34),d=C(q)*reach,e=S(q)*reach;
      const A=[base[0]+d*.52,base[1]+h*.15,base[2]+e*.52],T=[base[0]+d,base[1]+h*rng.range(.17,.28),base[2]+e];
      b.tube([base,A,T],[r*.23,r*.13,.012],{sides:5,v:1.45,capEnd:true});
      const palette=rng.pick([[.97,1.07,.93],[1.19,1.08,.85],[.88,1.14,1.04],[1.12,.99,.77]]);
      for(let k=0;k<5;k++){
        const angle=k*2.4+rng(),f=rng.range(.32,.99),dx=C(angle)*h*.091,dz=S(angle)*h*.091;
        canopy.tint=ink(palette,rng.range(.72,1.27));
        frond(canopy,A[0]+(T[0]-A[0])*f+dx,A[1]+(T[1]-A[1])*f-h*rng.range(.01,.13),A[2]+(T[2]-A[2])*f+dz,angle-Math.PI/2,h*rng.range(.22,.41),h*rng.range(.09,.23),h*rng.range(.06,.18),0,.58,.55+.35*f);
      }
      if(j===1 && rng()<.73){canopy.tint=[.89,.89,.76];frond(canopy,A[0],A[1],A[2],a,h*.14,-h*.20,h*.025,7,.31,.64,.33);}
    }
  }
}
function pine(b,canopy,far,{x,z,h,r,seed}){
  const rng=createRng(seed),y=soil(x,z),lean=rng.range(-.063,.063)*h,sway=rng.range(-.035,.035)*h;
  b.set({tint:[.85,.82,.80]});const at=f=>[x+lean*f*f,y+h*f,z+sway*f];
  b.tube([-.06,0,.08,.24,.47,.68,.84,1].map(at),[1.6,1.40,1.04,.88,.66,.43,.24,.018].map(k=>r*k),{sides:10,u:2,v:1.65,capEnd:true,wob:(i,a)=>1+.12*C(7*a+i*.11)});
  far.set({tint:b.tint});far.tube([-.06,.08,.47,.84,1].map(at),[1.42,1.04,.66,.24,.018].map(k=>k*r),{sides:6,u:2});
  const skirt=rng.range(.18,.44);
  for(let t=0;t<8;t++){
    const f=skirt+(1-skirt)*t/8,org=at(f),n=t>5?4:6;
    for(let i=0;i<n;i++){
      const q=(i/n+t*.29)*tau+rng.range(-.25,.25),reach=h*(1-f)**.73*rng.range(.21,.38),dx=C(q),dz=S(q);
      const P=[org[0]+dx*reach*.46,org[1]+.07*reach,org[2]+dz*reach*.46],T=[org[0]+dx*reach,org[1]-.29*reach,org[2]+dz*reach];
      if(t<6)b.tube([org,P,T],[r*(1-f)*.38,r*.12,.009],{sides:4,capEnd:true});
      for(const side of [-1,0,1]){
        const a=q+side*.65,r0=side?.40:.61;
        canopy.tint=ink([.85,1.04,.99],rng.range(.71,1.33));
        frond(canopy,org[0]+dx*r0*reach,org[1]+reach*.16,org[2]+dz*r0*reach,a-Math.PI/2,reach*(side?.96:1.11),-reach*rng.range(.25,.64),reach*(side?.61:.79),1,.58,.66,.4);
      }
    }
  }
}
// Folded straps bending into the wind. These supply the silhouettes and lit
// edges between the denser atlas sprays at the player's feet.
function tussock(b,x,y,z,h,rng,wet){
  const n=wet?8:6;
  for(let k=0;k<n;k++){
    const a=k*2.4+rng(),dx=C(a),dz=S(a),l=h*rng.range(.51,1.24),w=l*rng.range(.022,.044),o=b.n;
    b.tint=ink(wet?[.39,.47,.24]:[.32,.43,.24],rng.range(.67,1.31));
    for(const [d,k,wide] of [[.03,0,.64],[.12,.46,1],[.34,.81,.69],[.61,.97,0]])for(const v of [-1,0,1]){
      const drift=l*d+(v===0?w*.32:0);b.v(x+drift*dx-dz*v*w*wide,y+k*l,z+drift*dz+dx*v*w*wide,dx*.45-dz*v,.28+.43*d,dz*.45+dx*v,v*.5+.5,k,.47+.52*k,k*.42);}
    for(let j=0;j<3;j++)for(let u=0;u<2;u++){const i=o+j*3+u;b.t(i,i+1,i+4);b.t(i,i+4,i+3);}
  }
}
export function vegetation(){
  const wood=new CellSet(32,-170,-156),crowns=new CellSet(32,-170,-156),far=new CellSet(32,-170,-156),herbs=new CellSet(21,-170,-156),ribbons=new CellSet(21,-170,-156),flowers=new Batch();
  for(const t of TREES)(t.kind==='pine'?pine:alder)(wood.at(t.x,t.z),crowns.at(t.x,t.z),far.at(t.x,t.z),t);
  const rng=createRng(57089),{x0,z0,nx,nz}=SHORE_GRID;
  // Jittered colonies instead of scattering a uniform number of props over
  // the bounding rectangle. Even young undergrowth has a carpet below it.
  for(let v=z0;v<z0+nz;v+=1.03)for(let u=x0;u<x0+nx;u+=1.03){
    const x=u+rng(),z=v+rng(),y=soil(x,z);if(y<-.11)continue;
    const trail=roadDistance(x,z),wet=y<1.27,bog=x>38,heath=(S(x*.16+z*.21)+C(z*.23-x*.11)>.05 && !bog), patch=.5+.25*S(.23*x+.19*z)+.25*C(.41*z-.13*x);
    if(Math.abs(x-GATE.x)<2.9&&Math.abs(z-GATE.z)<3.6||Math.hypot(x-SUN.x,z-SUN.z)<2.7||Math.hypot(x-BELL.x,z-BELL.z)<2.1)continue;
    if(trail<1.9||quaySpace(x,z)>-1.6||Math.hypot(x-TOWER.x,z-TOWER.z)<7||rng()>(wet?.89:.90)*(.43+.57*patch))continue;
    const variant=rng(),tile=wet?(variant<.43?3:variant<.60?6:2):heath?(variant<.74?4:2):(variant<.31?5:variant<.92?2:6);
    const size=rng.range(.42,1.05)*(tile===3?1.37:tile===4?.84:1.0)*(1+.31*patch),a=rng()*tau;
    // Reserve the envelope of the bent spray, including its wind travel,
    // not just the stem. No random exceptions on the worn surface.
    if(trail<1.36+size*(tile===3?.67:tile===5?1.01:.84)+.17)continue;
    const b=herbs.at(x,z);b.tint=ink(tile===6?[1.21,1.20,1.11]:[1.12,1.10,.97],rng.range(.83,1.21));
    for(let k=0;k<3;k++)frond(b,x,y-.042,z,a+k*2.09,size*(tile===3?.96:1.41),size*(tile===5?.54:tile===6?.81:1),size*(tile===5?.61:.28),tile,.61,.58,.57,true);
    if(rng()<.14&&Math.hypot(soil(x+.45,z)-soil(x-.45,z),soil(x,z+.45)-soil(x,z-.45))<.91)tussock(ribbons.at(x,z),x+.21,y-.03,z,size*.88,rng,wet);
  }
  // Wind-pruned islands of ling survive above the fern belt. They have a
  // silhouette from the other shore, even when the small sedges are culled.
  const scrub=new CellSet(32,-170,-156);
  for(let j=0;j<4000;j++){
    const x=rng.range(-149,-45),z=rng.range(-136,-33),y=soil(x,z),fern=S(.12*x+.074*z)+.55*C(.29*z-.17*x);
    if(y<2.3||roadDistance(x,z)<2.9||fern<.43||Math.hypot(x-BELL.x,z-BELL.z)<5.6)continue;
    const b=scrub.at(x,z),h=rng.range(.52,1.37),angle=rng()*tau;
    b.tint=ink([1.23,.97,.84],rng.range(.91,1.29));
    for(let k=0;k<5;k++){const a=angle+k*2.4;frond(b,x+.28*C(a),y-.06,z+.27*S(a),a,h*1.8,h*(.81+.16*S(k)),h*.46,4,.51,.53,.38,true);}
  }
  fritillaries(flowers,rng);return {wood,far,crowns,herbs,ribbons,flowers,scrub};
}
