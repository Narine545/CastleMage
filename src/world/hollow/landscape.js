import { Batch, CellSet } from '../forest/forestBatch.js';
import { createRng } from '../../utils/rng.js';
import { shoreHeight, shoreInset, shoreBed, SHORE_GRID, TREES, ROOT, smooth, clamp } from '../hollowShoreState.js';
const TAU=Math.PI*2;
const path=[[-26,9],[-21,20],[-9,27],[0,28],[10,23],[18.5,16],[20,6],[26,-9],[24,-19],[25,-29],[24,-40],[14,-50],[0,-57],[-13,-58],[-24,-45],[-29,-33],[-26,-20],[-26,-9],[-30,1],[-26,9]];
function track(x,z){let d=1e4;for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[c,h]=path[i],u=c-a,v=h-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);d=Math.min(d,(x-a-t*u)**2+(z-b-t*v)**2);}return Math.sqrt(d);}
export function strand(){
  const b=new Batch(), {x0,z0,nx,nz}=SHORE_GRID,H=shoreBed();
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=x0+i,z=z0+j,k=i+j*nx,y=H[k],nx0=H[k-(i>0)]-H[k+(i<nx-1)],nz0=H[k-(j>0?nx:0)]-H[k+(j<nz-1?nx:0)];
    const band=.49*Math.sin(.19*x+.15*z)+.32*Math.sin(.36*z-.13*x)+.19*Math.cos(.91*x+.83*z);
    const turf=smooth(.68,1.79,y+.78*band)*smooth(.68,2.6,track(x,z)+.42*band),silt=1-smooth(-.18,.48,y+.12*band),stain=band*.044;
    b.set({tint:[.58-.334*turf-.237*silt+stain,.48-.257*turf-.272*silt+stain,.50-.235*turf-.197*silt+stain]});
    let ao=1;
    for(const t of TREES){const dx=x-t.x,dz=z-t.z,r=t.h*.42;
      if(Math.abs(dx)>2*t.h||Math.abs(dz)>2*t.h)continue;
      const shade=Math.hypot((dx-t.h*.49)/r,(dz+t.h*.35)/(r*1.12));
      ao=Math.min(ao,.47+.53*smooth(.34,1.20,shade+band*.10),.36+.64*smooth(.05,.99,Math.hypot(dx,dz)/(t.r*3.5)));}
    b.v(x,y,z,nx0,2,nz0,x*.43,z*.43,ao);
  }
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const a=i+nx*j,c=a+nx+1;if(Math.max(H[a],H[a+1],H[c],H[c-1])<-.68)continue;
    b.t(a,a+1,c);b.t(a,c,c-1);
  }return b;
}
export function shoalWater(){
  const b=new Batch(),{x0,z0,nx,nz}=SHORE_GRID,H=shoreBed();
  // Include a submerged outer ring out to the hill feet, without a second
  // coplanar sea. Interpolated UV.x is the actual sounding below each vertex.
  const xs=[-260,...Array.from({length:nx},(_,i)=>x0+i),260],zs=[-270,...Array.from({length:nz},(_,i)=>z0+i),245];
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const depth=i===0||j===0||i>nx||j>nz?5:-H[i-1+(j-1)*nx];b.v(xs[i],0,zs[j],0,1,0,depth,0);
  }
  const n=xs.length;
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<n-1;i++){const a=i+j*n,c=a+n+1;if(Math.max(...[a,a+1,c,c-1].map(k=>b.uv[k*2]))<0)continue;b.t(a,a+1,c);b.t(a,c,c-1);}
  return b;
}
// Chalk badlands encircle the water, not a castle skyline. The rear ridges
// shoulder through several saddles; the low middle still shows the red horizon.
export function badlands(){
  const b=new Batch(),N=205;
  for(let k=0;k<3;k++){
    const base=b.n;
    for(let row=0;row<8;row++)for(let i=0;i<=N;i++){
      const a=TAU*(i%N)/N,s=Math.sin,c=Math.cos,f=row/7;
      const ridge=.5+.21*s(a*7+k*3.1)+.12*s(a*15+.6+k)+.09*c(a*28-1.6)+.043*s(a*53+.2)+.038*c(a*72-1.1*k);
      const saddle=.20+.80*(.5+.5*s(2.98*c(a)+a*2+.69*k))**.76;
      const dist=92+k*43+f*(40+k*4)+9*s(a*5+.6)+4.6*c(a*13)+2.2*s(a*24+f*4);
      const x=dist*c(a),z=-16+dist*s(a),h=-3.5+(15+13*k)*ridge*saddle*Math.sin(Math.PI*f)**(.88-k*.10)+2.1*Math.sin(f*7.2)*s(a*17+2*f);
      const chalk=.69+.18*Math.sin(a*16+row*.28)+.09*Math.sin(a*51+row*1.7);
      b.tint=[(.64-k*.034)*chalk,(.558-k*.043)*chalk,(.55-k*.008)*chalk];
      // Temporary normal, weld face normals below to catch the raked light.
      b.v(x,h,z,0,1,0,i/N*(84+11*k),f*8,1);
    }
    for(let j=0;j<7;j++)for(let i=0;i<N;i++){
      const a=base+j*(N+1)+i,c=a+N+2;b.t(a,c,a+1);b.t(a,c-1,c);
    }
  }
  // Row direction is radial, columns advance CCW in XZ: the windward folds
  // face up. Accumulate triangle normals, not a uniform up vector on a cliff.
  b.nor.fill(0);
  for(let n=0;n<b.m;n+=3){const I=[b.idx[n],b.idx[n+1],b.idx[n+2]],a=I[0]*3,u=I[1]*3,v=I[2]*3,P=b.pos;
    const ux=P[u]-P[a],uy=P[u+1]-P[a+1],uz=P[u+2]-P[a+2],vx=P[v]-P[a],vy=P[v+1]-P[a+1],vz=P[v+2]-P[a+2];
    for(const j of I){b.nor[j*3]+=vy*uz-vz*uy;b.nor[j*3+1]+=vz*ux-vx*uz;b.nor[j*3+2]+=vx*uy-vy*ux;}}
  return b;
}
// One painted branch/tuft per card, with anchored feet and wind only at its tip.
function spray(b,x,y,z,angle,w,h,tile,reach=0,wind=.45){
  const r=[Math.cos(angle)*w*.5,Math.sin(angle)*w*.5],p=[-Math.sin(angle)*reach,Math.cos(angle)*reach];
  const col=tile%2,row=1-(tile>>1),uv=(u,v)=>[(col+.008+.984*u)*.5,(row+.008+.984*v)*.5];
  b.quad([x-r[0],y,z-r[1]],[x+r[0],y,z+r[1]],[x+r[0]+p[0],y+h,z+r[1]+p[1]],[x-r[0]+p[0],y+h,z-r[1]+p[1]],[0,1,0],
    [uv(0,0),uv(1,0),uv(1,1),uv(0,1)],{normal:[0,1,0],sways:[0,0,wind,wind]});
}
function tamarisk(b,leaves,{x,z,h,r,seed}){
  const rng=createRng(seed),y=shoreHeight(x,z),lx=rng.range(-.19,.19)*h,lz=rng.range(-.14,.14)*h;
  const at=f=>[x+lx*f+.035*h*Math.sin(f*5),y+h*f,z+lz*f];
  b.set({tint:[.097,.085,.103]});b.tube([at(-.04),at(.09),at(.33),at(.52),at(.66),at(.81)], [1.38,1,.78,.63,.35,.08].map(k=>k*r),{sides:8,capEnd:true});
  for(let j=0;j<5;j++){const a=rng()*TAU,l=r*rng.range(1.9,3.5),ex=x+l*Math.cos(a),ez=z+l*Math.sin(a);
    b.tube([[ex,shoreHeight(ex,ez)-.051,ez],[x+l*.47*Math.cos(a),y+.14,z+l*.47*Math.sin(a)],at(.095)],[r*.08,r*.28,r*.63],{sides:6,capStart:true});}
  const n=rng.int(9,13);
  for(let j=0;j<n;j++){
    const a=j*2.399+rng.range(-.4,.4),f=.32+j*.035,root=at(f),spread=h*rng.range(.30,.48)*(1.16-.48*j/n);
    const limb=(t,dh,da=0)=>[root[0]+spread*t*Math.cos(a+da),y+h*dh,root[2]+spread*t*Math.sin(a+da)];
    const elbow=limb(.51,f+.21),fork=limb(.77,f+.35,.11),tip=limb(1,f+.38,.05);
    b.tube([root,elbow,fork,tip],[r*.43,r*.29,r*.19,.025],{sides:6,capEnd:true});
    for(const side of [-1,0,1]){
      const A=side?elbow:fork,q=a+side*.93+rng.range(-.33,.33),vx=h*.29*Math.cos(q),vz=h*.29*Math.sin(q);
      const B=[A[0]+vx*.7,A[1]+h*.14,A[2]+vz*.7],C=[A[0]+vx,A[1]+h*.145,A[2]+vz];
      b.tube([A,B,C],[r*.17,r*.075,.021],{sides:5,capEnd:true});
      for(let m=0;m<6;m++){
        const v=rng(),u=rng()*TAU,side=h*.102*(.36+rng());
        const px=B[0]+(C[0]-B[0])*v+Math.cos(u)*side,pz=B[2]+(C[2]-B[2])*v+Math.sin(u)*side;
        leaves.tint=rng.pick([[.31,.40,.41],[.42,.47,.41],[.33,.39,.36]]);
        spray(leaves,px,B[1]+rng.range(-.08,.08)*h,pz,u,h*rng.range(.22,.38),h*rng.range(.105,.235),0,h*rng.range(.08,.22),.7);
      }
    }
  }
}
// Nodding fritillaries with hollow bells. At walking distance the player can
// look into a calyx and see the stamens, not just a crossed flower texture.
function fritillaries(b,rng){
  for(const [cx,cz,rx,rz,count,pale] of [[-22,-25,10,19,88,false],[-14,18,11,8,62,false],[4,26,11,10,102,true],[24,-20,7,15,45,true]]){
    for(let i=0;i<count;i++){
      const x=cx+rng.range(-rx,rx),z=cz+rng.range(-rz,rz),y=shoreHeight(x,z);
      if(y<.44||track(x,z)<1.2||Math.hypot(x-ROOT.x,z-ROOT.z)<2.9)continue;
      const a=rng()*TAU,c=Math.cos(a),s=Math.sin(a),h=rng.range(.47,.92),r=h*rng.range(.092,.154),lean=h*.18;
      const p=(u,v,w=0)=>[x+c*u-s*w,y+v,z+s*u+c*w];
      b.set({tint:[.18,.21,.166]});b.tube([p(0,-.02),p(lean*.1,h*.42),p(lean*.38,h*.89),p(lean*.73,h+.021),p(lean,h*.94)],[.011,.010,.008,.006,.005],{sides:4,capEnd:true});
      for(const dir of [-1,1]){
        const A=p(lean*.10,h*.38),B=p(lean*.53,h*.66,r*dir),C=p(lean*1.67,h*.77,r*dir*2.28),E=p(lean*.25,h*.61,r*dir*1.76);
        b.quad(A,B,C,E,[0,1,0],[[0,0],[1,0],[1,1],[0,1]]);}
      for(let j=0;j<6;j++){
        const q=j*TAU/6+a,at=(ang,d,k)=>[x+lean*c+Math.cos(ang)*d*r,y+h*.945-k*r,z+lean*s+Math.sin(ang)*d*r];
        const tip=at(q,.88,1.72),top=at(q,.14,0),L=at(q-.51,.78,1.21),R=at(q+.51,.78,1.21),keel=at(q,.93,.84);
        const out=[Math.cos(q),.19,Math.sin(q)];b.tint=pale?[.88,.77,.74]:[.215,.103,.198];
        for(const tri of [[top,L,keel],[top,keel,R],[L,tip,keel],[keel,tip,R]])b.tri(...tri,out,[[0,0],[1,0],[.5,1]]);
        b.tint=pale?[.53,.44,.49]:[.11,.074,.136];b.tri(top,R,tip,out.map(v=>-v),[[0,0],[1,0],[.5,1]]);b.tri(top,tip,L,out.map(v=>-v),[[0,0],[1,0],[.5,1]]);
      }
      b.tint=[.68,.43,.20];b.tube([p(lean,h*.945),p(lean,h*.945-r*1.55)],[.004,.010],{sides:5,capEnd:true});
    }
  }
}
export function growth(){
  const bark=new Batch(),plants=new CellSet(23,-52,-80),rng=createRng(917124);
  TREES.forEach(t=>tamarisk(bark,plants.at(t.x,t.z),t));
  // White salt asters close to the returning light; nearly black poppies on
  // the other bank. Dense colonies open onto strips of bare shell and sand.
  for(let i=0;i<16800;i++){
    const x=rng.range(-44,45),z=rng.range(-70,41),h=shoreHeight(x,z);if(h<.24||track(x,z)<1.21)continue;
    const grove=Math.hypot(x-ROOT.x,z-ROOT.z)<27,band=.52+.29*Math.sin(.32*x+.15*z)+.19*Math.sin(.19*x-.37*z);
    if(rng()>.27+.72*band)continue;
    const b=plants.at(x,z),a=rng()*TAU,grass=rng()<.58,flower=grove||Math.sin(x*.18-z*.09)>.53?2:3,tile=grass?1:flower;
    const height=grass?rng.range(.25,.68):rng.range(.27,.61),w=grass?height*1.75:height*1.67;
    b.tint=grass?[.72,.74,.64]:[.98,1,.92];
    for(let j=0;j<2;j++)spray(b,x,h-.025,z,a+j*1.59,w,height,tile,.033,.32);
  }
  fritillaries(bark,rng);
  return {bark,plants};
}
// Small grounded scree catches pale lines along both wet margins. Larger
// eroded stacks stand beyond wading depth, not in traversable meadow.
export function shingle(){
  const b=new Batch(),rng=createRng(7234);
  function slab(x,y,z,r,h,a,ratio,k){
    const n=rng.int(5,8),rim=[];for(let j=0;j<n;j++){
      const t=TAU*(j+rng.range(-.19,.19))/n,rad=rng.range(.68,1.17)*r,c=Math.cos(t)*rad,s=Math.sin(t)*rad*ratio;
      rim.push([c*Math.cos(a)-s*Math.sin(a),s*Math.cos(a)+c*Math.sin(a),rng.range(.16,.67)]);}
    const base=rim.map(([u,v])=>[x+u*.96,y-.21*h,z+v*.96]),edge=rim.map(([u,v,f])=>[x+u,y+(f+.2*u/r)*h,z+v]),
      shelf=rim.map(([u,v,f])=>[x+u*.78+r*.13,y+(f+.17+.26*u/r)*h,z+v*.79]);
    const peak=[x+.23*r,y+.88*h,z+.13*r];
    for(let i=0;i<n;i++){const j=(i+1)%n,[u,v]=rim[i],dir=[u,.08,v],uv=[[0,0],[1,0],[1,1],[0,1]];
      b.tint=[.416*k,.35*k,.399*k];b.quad(base[i],base[j],edge[j],edge[i],dir,uv);
      b.tint=[.60*k,.54*k,.536*k];b.quad(edge[i],edge[j],shelf[j],shelf[i],dir,uv);
      b.tint=[.53*k,.48*k,.492*k];b.tri(shelf[i],shelf[j],peak,[0,1,0],[[0,0],[1,0],[.5,1]]);}
  }
  for(let i=0;i<2500;i++){
    const x=rng.range(-48,49),z=rng.range(-73,44),d=shoreInset(x,z),big=d< -3.2&&d> -8.8&&rng()<.11;
    if(!big&&(d< -1||d>6||rng()>.80))continue;
    // Keep the long reflection lane in open water. Mica shelves break away
    // in low, slanted clusters, not evenly spaced vertical teeth.
    if(big && Math.abs(x)<23 && z> -49&&z<23)continue;
    const r=big?rng.range(1.2,2.7):rng.range(.095,.37),h=big?rng.range(.44,1.65):r*.43,a=.65+rng.range(-.67,.67),y=big?-.17:shoreHeight(x,z)-.039;
    slab(x,y,z,r,h,a,rng.range(.39,.76),rng.range(.76,1.19));
    if(big)slab(x+r*.76,y-.09,z-.29*r,r*.81,h*.53,a+.19,.54,.93);
  }return b;
}
