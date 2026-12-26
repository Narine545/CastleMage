import { Batch } from '../forest/forestBatch.js';
import { createRng } from '../../utils/rng.js';
import { shoreHeight, shoreInset, shoreBed, SHORE_GRID, TREES, GATE, smooth, roadDistance as track } from '../hollowShoreState.js';
import { inFairway,quaySpace } from './ferryPlan.js';
const TAU=Math.PI*2;
export function strand(){
  const b=new Batch(), {x0,z0,nx,nz}=SHORE_GRID,H=shoreBed();
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=x0+i,z=z0+j,k=i+j*nx,y=H[k],nx0=H[k-(i>0)]-H[k+(i<nx-1)],nz0=H[k-(j>0?nx:0)]-H[k+(j<nz-1?nx:0)];
    const band=.49*Math.sin(.19*x+.15*z)+.32*Math.sin(.36*z-.13*x)+.19*Math.cos(.91*x+.83*z);
    const turf=smooth(.12,1.12,y+.62*band)*smooth(1.17,2.18,track(x,z)+.23*band);
    const wet=1-smooth(.05,1.1,y),grain=.87+.18*band;
    b.set({tint:[(.52-.21*wet)*grain,(.457-.18*wet)*grain,(.425-.13*wet)*grain]});
    let ao=1; // Only foot contact. Directional shadows come from the casters.
    for(const t of TREES){const dx=x-t.x,dz=z-t.z;if(Math.abs(dx)>3||Math.abs(dz)>3)continue;
      ao=Math.min(ao,.45+.55*smooth(t.r,3*t.r+.3,Math.hypot(dx,dz)));}
    b.v(x,y,z,nx0,2,nz0,x*.68,z*.68,ao,0,turf);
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
  const xs=[-480,...Array.from({length:nx},(_,i)=>x0+i),480],zs=[-475,...Array.from({length:nz},(_,i)=>z0+i),480];
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const depth=i===0||j===0||i>nx||j>nz?5:-H[i-1+(j-1)*nx];b.v(xs[i],0,zs[j],0,1,0,depth,0);
  }
  const n=xs.length;
  // A deep, flat patch needs two triangles, not 128. The finely sampled
  // shore fringe keeps its exact terrain depths; every vertex is at Y=0.
  for(let j=0;j<zs.length-1;j+=8)for(let i=0;i<n-1;i+=8){
    const J=Math.min(zs.length-1,j+8),I=Math.min(n-1,i+8);let deep=true,land=true;
    for(let v=j;v<=J;v++)for(let u=i;u<=I;u++){const d=b.uv[(u+v*n)*2];if(d<1.6)deep=false;if(d>0)land=false;}
    if(land)continue;
    if(deep&&!inFairway(xs[(i+I)>>1],zs[(j+J)>>1],10)){b.t(i+j*n,I+j*n,I+J*n);b.t(i+j*n,I+J*n,i+J*n);continue;}
    for(let v=j;v<J;v++)for(let u=i;u<I;u++){const a=u+v*n,c=a+n+1;if(Math.max(b.uv[2*a],b.uv[2*(a+1)],b.uv[2*c],b.uv[2*(c-1)])<=0)continue;b.t(a,a+1,c);b.t(a,c,c-1);}
  }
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
      const dist=198+k*55+f*(49+k*4)+9*s(a*5+.6)+4.6*c(a*13)+2.2*s(a*24+f*4);
      const massif=.23+.77*(.5+.5*c(a*2.0-1.5))**.75;
      const x=dist*c(a)-18,z=-24+dist*s(a),h=-4.2+(43+25*k)*ridge*saddle*massif*Math.sin(Math.PI*f)**(.88-k*.10)+2.1*Math.sin(f*7.2)*s(a*17+2*f);
      const chalk=.69+.18*Math.sin(a*16+row*.28)+.09*Math.sin(a*51+row*1.7);
      b.tint=[(.40-k*.033)*chalk,(.40-k*.034)*chalk,(.46-k*.022)*chalk];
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
// Nodding fritillaries with hollow bells. At walking distance the player can
// look into a calyx and see the stamens, not just a crossed flower texture.
export function fritillaries(b,rng){
  for(const [cx,cz,rx,rz,count,pale] of [[-22,-25,10,19,88,false],[-14,18,11,8,62,false],[4,26,11,10,102,true],[24,-20,7,15,45,true]]){
    for(let i=0;i<count;i++){
      const x=cx+rng.range(-rx,rx),z=cz+rng.range(-rz,rz),y=shoreHeight(x,z);
      if(y<.44||track(x,z)<1.92||quaySpace(x,z)>-.9||Math.hypot(x-GATE.x,z-GATE.z)<2.9)continue;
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
// Small grounded scree catches pale lines along both wet margins. Larger
// eroded stacks stand beyond wading depth, not in traversable meadow.
export function shingle(){
  const b=new Batch(),rng=createRng(7234);
  function slab(x,y,z,r,h,a,ratio,k){
    const n=rng.int(5,8),rim=[];for(let j=0;j<n;j++){
      const t=TAU*(j+rng.range(-.19,.19))/n,rad=rng.range(.68,1.17)*r,c=Math.cos(t)*rad,s=Math.sin(t)*rad*ratio;
      rim.push([c*Math.cos(a)-s*Math.sin(a),s*Math.cos(a)+c*Math.sin(a),rng.range(.16,.67)]);}
    // Three nested, star-convex rings. Emit oriented triangles in cyclic
    // order; a normal hint from the *first* corner of a skew quad used to
    // turn individual ledges inside out. Close even the submerged underside.
    const base=rim.map(([u,v])=>[x+u*.91,y-.31*h,z+v*.91]),edge=rim.map(([u,v,f])=>[x+u,y+(f*.69+.14*u/r)*h,z+v]),
      shelf=rim.map(([u,v,f])=>[x+u*.73,y+(.34+f*.65+.21*u/r)*h,z+v*.73]);
    const uv=p=>[p[0]*.57+.13*p[1],p[2]*.57+p[1]*.53];
    function face(A,B,C){const ux=C[0]-A[0],uy=C[1]-A[1],uz=C[2]-A[2],vx=B[0]-A[0],vy=B[1]-A[1],vz=B[2]-A[2],f=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];b.tri(A,B,C,f,[A,B,C].map(uv));}
    for(let i=0;i<n;i++){const j=(i+1)%n;
      b.tint=[.416*k,.35*k,.399*k];face(base[i],base[j],edge[j]);face(base[i],edge[j],edge[i]);
      b.tint=[.60*k,.54*k,.536*k];face(edge[i],edge[j],shelf[j]);face(edge[i],shelf[j],shelf[i]);
      b.tint=[.53*k,.48*k,.492*k];face(shelf[i],shelf[j],[x,y+.94*h,z]);face(base[j],base[i],[x,y-.31*h,z]);}
  }
  // The large sill visible from the north berth (report 29) stays in place;
  // revisit the weather side and the reverse after repairing the cyclic skin.
  slab(-92.964,-.17,-86.760,2.145,1.195,.733,.715,.923);
  slab(-91.334,-.26,-87.382,1.737,.633,.923,.54,.93);
  for(let i=0;i<6500;i++){
    const x=rng.range(-155,91),z=rng.range(-144,58),d=shoreInset(x,z),big=d< -3.2&&d> -8.8&&rng()<.11;
    if(quaySpace(x,z)>-.8||Math.hypot(x+92.964,z+86.760)<3.5)continue;
    if(!big&&(d< -1||d>6||rng()>.80))continue;
    // Keep the long reflection lane in open water. Mica shelves break away
    // in low, slanted clusters, not evenly spaced vertical teeth.
    if(big && (Math.abs(x)<23 && z> -49&&z<23 || inFairway(x,z,6.2)))continue;
    const r=big?rng.range(1.2,2.7):rng.range(.095,.37),h=big?rng.range(.44,1.65):r*.43,a=.65+rng.range(-.67,.67),y=big?-.17:shoreHeight(x,z)-.039;
    if(!big&&Math.max(Math.abs(shoreHeight(x+r,z)-shoreHeight(x-r,z)),Math.abs(shoreHeight(x,z+r)-shoreHeight(x,z-r)))>.44*r)continue;
    slab(x,y,z,r,h,a,rng.range(.39,.76),rng.range(.76,1.19));
    if(big)slab(x+r*.76,y-.09,z-.29*r,r*.81,h*.53,a+.19,.54,.93);
  }return b;
}
