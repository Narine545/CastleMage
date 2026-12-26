// The high ward is composed from the inside out. The roof over the bells has a floor,
// a ring of piers and daylight between them. The gate is a hole with a vaulted soffit.
// No picture of a castle and no texture atlas of windows.
import { Batch, LightField } from '../forest/forestBatch.js';
import { MOON_SKY_DIR } from '../../config.js';
import { createRng } from '../../utils/rng.js';
import { samplePointedArch } from '../../utils/archMath.js';
import { grainNoise } from '../../rendering/castleTiles.js';

const TAU=Math.PI*2, UP=[0,1,0], axis=[[1,0,0],UP,[0,0,1]];
const WALL=0, SLATE=1, ROCK=2, SILK=3, IRON=4, LIGHT=5, RECESS=6, GILT=7;
const mix=(a,b,t)=>a+(b-a)*t, sat=t=>Math.max(0,Math.min(1,t));
const noise=grainNoise(617);
const ridge=x=>1-Math.abs(x*2-1);
const unit=a=>{const l=Math.hypot(...a);return a.map(n=>n/l);};

/** Depth from a fixed direction rasterized once on the CPU, then sampled at the
 * vertices. Sloping roofs, machicolations and the floor of the belfry cast shadows. */
function bakeDirection(b, light, size, write) {
  const side=unit([light[2],0,-light[0]]), up=[-side[2]*light[1], side[2]*light[0]-side[0]*light[2], side[0]*light[1]];
  const proj = new Float32Array(b.n*3), depth=new Float32Array(size*size).fill(-1e4);
  let loX=1e4,hiX=-1e4,loY=1e4,hiY=-1e4;
  for(let i=0;i<b.n*3;i+=3){const x=b.pos[i],y=b.pos[i+1],z=b.pos[i+2];
    const u=proj[i]=x*side[0]+z*side[2],v=proj[i+1]=x*up[0]+y*up[1]+z*up[2];proj[i+2]=x*light[0]+y*light[1]+z*light[2];
    loX=Math.min(loX,u);hiX=Math.max(hiX,u);loY=Math.min(loY,v);hiY=Math.max(hiY,v);
  }
  const scale=(size-3)/Math.max(hiX-loX,hiY-loY);
  for(let i=0;i<b.n*3;i+=3){proj[i]=(proj[i]-loX)*scale+1;proj[i+1]=(proj[i+1]-loY)*scale+1;}
  for(let k=0;k<b.m;k+=3){const a=b.idx[k]*3,q=b.idx[k+1]*3,r=b.idx[k+2]*3,ax=proj[a],ay=proj[a+1],az=proj[a+2];
    const ux=proj[q]-ax,uy=proj[q+1]-ay,uz=proj[q+2]-az,vx=proj[r]-ax,vy=proj[r+1]-ay,vz=proj[r+2]-az,det=ux*vy-uy*vx;
    if(Math.abs(det)<1e-5)continue;
    const x0=Math.floor(Math.min(ax,ax+ux,ax+vx)),x1=Math.ceil(Math.max(ax,ax+ux,ax+vx)),y1=Math.ceil(Math.max(ay,ay+uy,ay+vy));
    for(let y=Math.floor(Math.min(ay,ay+uy,ay+vy));y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x-ax,dy=y-ay,s=(dx*vy-dy*vx)/det,t=(ux*dy-uy*dx)/det;
      if(s>=0&&t>=0&&s+t<=1){const id=y*size+x; depth[id]=Math.max(depth[id],az+s*uz+t*vz);}
    }
  }
  for(let i=0;i<b.n;i++){
    const p=i*3,x=Math.round(proj[p]),y=Math.round(proj[p+1]),h=proj[p+2],j=y*size+x;
    let sum=0;
    for(const d of [0,-1,1,-size,size])sum+=1-sat((depth[j+d]-h-.32)*1.35);
    write(i,sum*.2);
  }
}

export function buildWard(site) {
  const b=new Batch(), lights=new LightField(), rng=createRng(4109), hero=site.id==='high-ward', abbey=site.id==='bell-ward';
  const look=(type,tint=[1,1,1])=>b.set({fox:type/7,tint});
  const wall=(t=1)=>look(WALL,[t,t*.99,t*.97]);
  const block=(x,y,z,w,h,d,turn=0)=>{ const c=Math.cos(turn),s=Math.sin(turn); b.box([x,y+h/2,z],[w/2,h/2,d/2],turn?[[c,0,-s],UP,[s,0,c]]:axis,2.4); };
  const drum=(x,z,profile,r,facets=20,uv=2.4)=>b.lathe(x,0,z,profile,facets,{u:Math.max(1,Math.round(TAU*r/uv)),v:uv});
  const rod=(a,c,r,tip=r)=>b.tube([a,c],[r,tip],{sides:6,capEnd:true});

  function pennon(x,y,z,length) {
    look(IRON); rod([x,y-.35,z],[x,y+length*.54+.35,z],.088,.053);
    look(GILT);drum(x,z,[[.03,y+length*.54+.30],[.10,y+length*.54+.48],[.015,y+length*.54+.74]],.1,6);
    look(SILK);const height=length*.355, base=b.n, slices=16, bands=8;
    for(let j=0;j<=bands;j++)for(let i=0;i<=slices;i++){
      const u=i/slices,v=j/bands, tail=Math.pow(u,3)*(.015+.42*(1-Math.abs(2*v-1))+.17*Math.max(0,Math.sin(v*12.7+.5)));
      const s=(u-tail)*length;
      b.v(x+.04+s,y+length*.54-v*height-.16*u+.12*Math.sin(u*3+.25)*u,z+.12*s+.21*u*Math.sin(u*8),0,.08,-1,u,v);
    }
    for(let j=0;j<bands;j++)for(let i=0;i<slices;i++){const a=base+j*(slices+1)+i,c=a+slices+1;b.t(a,c,a+1);b.t(a+1,c,c+1);}
  }
  // Plane of masonry subdivided in metres to catch the shadow of the next wall.
  function face(x,z,angle,len,y0,y1,tint=1) {
    wall(tint);const c=Math.cos(angle),s=Math.sin(angle),cols=Math.max(1,Math.ceil(len/1.25)),rows=Math.max(1,Math.ceil((y1-y0)/1.3));
    b.skin(rows,cols,(i,j)=>{const u=(j/cols-.5)*len,y=mix(y0,y1,i/rows);
      return {p:[x+c*u,y,z-s*u],uv:[u/2.4,y/2.4]};},()=>[-s,0,-c]);
  }
  // Recessed lancet on a dressed facet. The three nested archivolts have actual reveals.
  function lancet(x,z,nx,nz,y,w,h,lit) {
    const half=w/2,sp=h*.68,A=samplePointedArch(half,sp,h-sp,4),outline=[[-half,0],...A,[half,0]];
    const pt=(p,s,d)=>[x+p[0]*s*nz+d*nx,y+(p[1]-h*.45)*s+h*.45,z-p[0]*s*nx+d*nz];
    const glow=noise(x+12.91,z+y*.37), tint=[.83+.17*glow,.70+.28*glow,.52+.36*glow];
    if(lit)lights.addWarm(x+nx*.49,y+h*.37,z+nz*.49,2.3,1.52);
    for(let i=0;i<outline.length;i++){
      const a=outline[i],c=outline[(i+1)%outline.length],f=[nx,.15,nz],uv=[[0,0],[1,0],[1,.26],[0,.26]];
      wall(.84);b.quad(pt(a,1.28,.005),pt(c,1.28,.005),pt(c,1.12,.17),pt(a,1.12,.17),f,uv);
      wall(1.14);b.quad(pt(a,1.12,.17),pt(c,1.12,.17),pt(c,1,.036),pt(a,1,.036),f,uv);
      const pane=[a,c,[0,sp*.6]];
      look(lit?LIGHT:RECESS,lit?tint:[1,1,1]);
      b.tri(...pane.map(q=>pt(q,1,.032)),f,pane.map(([u,v])=>[u/w+.5,v/h]));
    }
    if(w>.79){look(IRON);rod(pt([0,0],1,.06),pt([0,h*.93],1,.06),.04);rod(pt([-half,sp*.57],1,.06),pt([half,sp*.57],1,.06),.037);}
  }
  function tower(x,z,r,y0,h,roof,options={}) {
    const top=y0+h,n=r<1.5?12:20, gallery=r*1.14, lip=h*.05, count=Math.max(7,Math.round(TAU*r/1.38));
    wall();const profile=[[r*1.15,y0-.7],[r*1.14,y0+.13],[r,y0+Math.min(2,h*.14)]];
    for(let i=1;i<=8;i++)profile.push([mix(r,r*.94,i/8),mix(profile[2][1],top-lip-1.03,i/8)]);
    drum(x,z,profile,r,n);
    wall(.95);drum(x,z,[[r*.94,top-lip-1.05],[r*.995,top-lip-.88],[r*.985,top-lip-.72],[r*.96,top-.58],[gallery,top-.33],[gallery,top+.06],[gallery*.97,top+.15],[0,top+.15]],r,n);
    for(let j=0;j<count;j++){
      const a=j*TAU/count,c=Math.cos(a),s=Math.sin(a),yaw=Math.PI/2-a;
      wall(.76);block(x+c*r,top-1.17,z+s*r,.28,.84,r*.26,yaw);
      if(!roof){wall();block(x+c*(gallery-.12),top+.1,z+s*(gallery-.12),.65,.76,.32,yaw);}
    }
    if(r>2){wall(1.10);const k=y0+h*.46;drum(x,z,[[r*.98,k-.18],[r*1.035,k-.08],[r*1.035,k+.03],[r*.98,k+.15]],r,n);}
    if(roof){look(SLATE);const y=top+.12,R=gallery*1.04;
      // Overlapping courses cast a narrow shadow at the foot of each shingle skirt.
      const shape=t=>R*(1-t)*(.20+.80*Math.exp(-t*1.45)), courses=Math.max(4,Math.round(roof/.74));
      const pr=[[R*.95,y-.14],[R*1.025,y]];
      for(let j=1;j<=courses;j++){
        const t=j/courses,h=y+t*roof,q=shape(t);pr.push([Math.max(.024,q),h-.10]);
        if(j<courses)pr.push([q+.052*(1-.6*t),h-.085],[q+.052*(1-.6*t),h]);
      }
      pr.push([.012,y+roof]);drum(x,z,pr,r,n,2.8);
      if(r>2.5){
        // Four hooded lucarnes break the roof, each with a smaller pitched roof of its own.
        for(let j=0;j<4;j++){const a=(j+.5)*TAU/4,c=Math.cos(a),s=Math.sin(a),rad=shape(.16),px=x+c*rad,pz=z+s*rad;
          wall(.88);drum(px,pz,[[.52,y+roof*.12],[.46,y+roof*.21+.28]],.5,6);
          look(SLATE);drum(px,pz,[[.70,y+roof*.21+.22],[.59,y+roof*.21+.45],[.04,y+roof*.21+1.55]],.6,6);
        }
      }
      if(options.flag)pennon(x,y+roof,z,options.flag);
    }
    if(r>1.7){for(let tier=0;tier<(h>10.5?2:1);tier++) for(let j=0;j<n;j+=tier?5:4){
      const a=(j+.5)*TAU/n, c=Math.cos(a),s=Math.sin(a), y=y0+h*(tier?.32:.62),rad=r*(tier?.983:.962)*Math.cos(Math.PI/n)+.05;
      const occupied=noise(x*2.7+j*.91,y*.57+z+tier)> .53 || (r>3&&((tier===0&&j===16)||(tier===1&&j===15)));
      lancet(x+c*rad,z+s*rad,c,s,y,Math.min(r*.34,1.04),Math.min(h*.19,2.7),occupied);
    }}
  }
  // A through-arch between two piers; both faces, bed of the arch and top are filled.
  function span(x,z,angle,w,d,floor,spring,rise,cap) {
    const c=Math.cos(angle),s=Math.sin(angle),h=w*.37,arc=samplePointedArch(h,spring,rise,5);
    const pt=(u,y,k)=>[x+u*c+k*s,y,z-u*s+k*c];
    wall();for(const sign of [-1,1]){
      const facing=[s*sign,0,c*sign],k=sign*d/2;
      for(let i=1;i<arc.length;i++){const [u,a]=arc[i-1],[v,g]=arc[i];b.quad(pt(u,a,k),pt(v,g,k),pt(v,cap,k),pt(u,cap,k),facing,[[u/2.4,a/2.4],[v/2.4,g/2.4],[v/2.4,cap/2.4],[u/2.4,cap/2.4]]);}
    }
    for(let i=1;i<arc.length;i++){const [u,a]=arc[i-1],[v,g]=arc[i];wall(.73);b.quad(pt(u,a,-d/2),pt(v,g,-d/2),pt(v,g,d/2),pt(u,a,d/2),[0,-1,0],[[0,0],[.4,0],[.4,d/2.4],[0,d/2.4]]);}
    for(const dir of [-1,1]){const p=pt(dir*(h+w*.5)/2,floor,0);wall();block(p[0],floor,p[2],w*.5-h,cap-floor,d,angle);}
    wall(1.15);const path=arc.map(([u,y])=>pt(u,y,-d/2-.04));b.tube(path,path.map(()=>Math.min(.18,w*.038)),{sides:6});
    b.quad(pt(-h,cap,-d/2),pt(h,cap,-d/2),pt(h,cap,d/2),pt(-h,cap,d/2),UP,[[0,0],[2,0],[2,1],[0,1]]);
  }
  function curtain(ax,az,cx,cz,base,top) {
    const dx=cx-ax,dz=cz-az,L=Math.hypot(dx,dz),rot=-Math.atan2(dz,dx),n=Math.ceil(L/1.5);
    wall();block((ax+cx)/2,top-.12,(az+cz)/2,L,.12,1.28,rot);
    for(const sign of [-1,1])face((ax+cx)/2-Math.sin(rot)*sign*.64,(az+cz)/2-Math.cos(rot)*sign*.64,rot+(sign<0?Math.PI:0),L,base,top);
    wall(1.12);block((ax+cx)/2,top-.44,(az+cz)/2,L,.27,1.52,rot);
    for(let j=0;j<n;j++){const t=(j+.5)/n;wall();block(mix(ax,cx,t),top,mix(az,cz,t),L/n*.55,.77,1.22,rot);}
  }
  function roofHall(x,z,w,d,y,h) {
    face(x,z-d/2,0,w,-1,y);face(x,z+d/2,Math.PI,w,-1,y);face(x-w/2,z,Math.PI/2,d,-1,y);face(x+w/2,z,-Math.PI/2,d,-1,y);
    wall();block(x,y-.35,z,w+.32,.25,d+.32);
    look(SLATE);const p=(u,v,t)=>[x+u*(w+.6)/2,y+t*h,z+v*(d+.65)/2];
    for(const j of [-1,1])b.quad(p(-1,j,0),p(1,j,0),p(.84,0,1),p(-.84,0,1),[0,1,j],[[0,0],[w/2,0],[w*.46,h/2],[w*.04,h/2]]);
    for(const i of [-1,1])b.tri(p(i,-1,0),p(i,1,0),p(i*.84,0,1),[i,.4,0],[[0,0],[d/2,0],[d/4,h/2]]);
    // Buttresses and gabled clerestory dormers measure the length of the hall.
    for(let j=0;j<5;j++){const px=x+(j-2)*w*.237;wall(.98);block(px,-.65,z-d*.5-.27,.53,y*.69,.72);block(px,y*.68-.78,z-d*.5-.15,.43,y*.33,.49);}
    for(const j of [-1,0,1]){
      const xx=x+j*w*.29,zz=z-d*.33,bot=y+h*.23,ww=w*.057,hh=1.65;
      wall(1.12);block(xx,bot,zz,ww*2,hh,1.8);b.tri([xx-ww,bot+hh,zz-.9],[xx+ww,bot+hh,zz-.9],[xx,bot+hh+1.12,zz-.9],[0,0,-1],[[0,0],[1,0],[.5,.6]]);
      look(SLATE);for(const dir of [-1,1])b.quad([xx+dir*(ww+.12),bot+hh,zz-1.02],[xx+dir*(ww+.12),bot+hh,zz+1.04],[xx,bot+hh+1.28,zz+1.04],[xx,bot+hh+1.28,zz-1.02],[dir,.6,0],[[0,0],[1,0],[1,1],[0,1]]);
      lancet(xx,zz-.91,0,-1,bot+.27,.53,1.35,j===0);
    }
    for(const i of [-.34,.38]){const px=x+w*i;wall(.76);block(px,y+h*.81,z+.62,.58,2.0,.79);wall();block(px,y+h*.81+1.87,z+.62,.75,.24,.96);}
    for(let i=0;i<4;i++)lancet(x+(i-1.5)*w/4,z-d/2,0,-1,y-3.1,.83,2.29,i===1||i===3);
  }
  function belfry(x,z,r,y,openH) {
    const sides=8;wall();drum(x,z,[[r*1.13,-1],[r*1.05,3],[r*.94,y-.65],[r*1.08,y-.42],[r*1.08,y],[0,y]],r,sides);
    const R=r*.99*Math.cos(Math.PI/sides),w=2*r*Math.sin(Math.PI/sides);
    for(let j=0;j<sides;j++){const a=(j+.5)*TAU/sides, nx=Math.cos(a),nz=Math.sin(a);
      span(x+R*nx,z+R*nz,Math.atan2(nx,nz),w,.52,y,y+openH*.53,openH*.36,y+openH);
    }
    const h=y+openH;look(IRON);drum(x,z,[[r*.49,y+.64],[r*.45,y+.86],[r*.28,y+2.05],[r*.21,y+2.50]],r*.45,16);
    look(SLATE);drum(x,z,[[r*1.18,h],[r*1.16,h+.25],[r*.82,h+1],[r*.45,h+3.1],[.12,h+5.3],[0,h+5.8]],r,sides);pennon(x,h+5.8,z,2.1);
  }

  // Timber hoard on the outer flank: battered oak struts under a projecting
  // covered walk. Its openings stay dark between shuttered, lamp-lit rooms.
  function hoard(ax,az,cx,cz,y) {
    const dx=cx-ax,dz=cz-az,L=Math.hypot(dx,dz),nx=dz/L,nz=-dx/L,rot=-Math.atan2(dz,dx),bays=Math.round(L/1.31);
    const p=(t,h,k)=>[ax+t*dx+nx*k,h,az+t*dz+nz*k];
    for(const [k,h,thick,width,type] of [[.79,y,.19,1.5,IRON],[1.40,y+.81,.13,.16,IRON],[1.46,y+1.61,.18,.20,IRON]]){
      const [x,,z]=p(.5,h,k);look(type);block(x,h,z,L,thick,width,rot);
    }
    look(SLATE);b.quad(p(0,y+2.4,-.03),p(1,y+2.4,-.03),p(1,y+1.76,1.68),p(0,y+1.76,1.68),[nx*.3,1,nz*.3],[[0,0],[L/2.1,0],[L/2.1,1],[0,1]]);
    for(let j=0;j<=bays;j++){
      const t=j/bays;look(IRON);rod(p(t,y-.04,1.27),p(t,y-1.26,.40),.090);rod(p(t,y,1.36),p(t,y+1.74,1.36),.086);
      if(j===bays)break;
      rod(p(t,y+.11,1.36),p((j+1)/bays,y+.80,1.36),.062);
      const [x,,z]=p(t+.5/bays,y+.25,1.34); look(WALL,[.65,.46,.36]);block(x,y+.12,z,L/bays*.96,.52,.12,rot);
    }
  }
  // The crag: vertically bedded fins, slumped talus, a crown broad enough to
  // actually carry the walls. The bottom disappears into the same mist as the bridge footings.
  const rx=hero?21:abbey?17:12,rz=hero?16:abbey?12:10;
  // Three families of oblique joints cut across the face; all ridges are part
  // of the same shell. The walls stand on its continuous, weathered crown.
  function rock(a,t){
    const angle=a+.21*t+.068*Math.sin(a*3-t*5),c=Math.cos(angle),s=Math.sin(angle);
    const f=noise(c*3+2+t*.52,s*3+1-t*.32),joint=ridge(noise(c*8+2*t,s*8+1-t*.56)),split=ridge(noise(c*15-t,s*15+t*2.2));
    const bed=t*5.7+f*2.8+joint*1.17, ledge=Math.tanh((bed-Math.floor(bed)-.44)*6);
    const t1=Math.min(1,t*4.2),base=1+.07*Math.sin(4*a)+.085*(f-.5);
    const radius=base+t*.61+t1*((joint-.48)*.31+(split-.5)*.112+(f-.5)*.34+ledge*.046);
    return [c*rx*radius,(1-t)*(.58+1.7*(f-.5)) - 29*t+2.5*t1*(1-t)*Math.sin(a*6+t*3.1),s*rz*radius];
  }
  const cols=hero?152:96,rows=hero?38:26;
  look(ROCK);b.skin(rows,cols,(i,j)=>{const p=rock(TAU*j/cols,i/rows);return {p,uv:[j/cols*22+p[1]*.047,p[1]/4+p[0]*.043]};},p=>[p[0],.34,p[2]],{wrap:true});
  b.skin(4,cols,(i,j)=>{const p=rock(TAU*j/cols,0),k=1-i/4;p[0]*=k;p[2]*=k;p[1]=mix(1.05,p[1],k);return {p,uv:[p[0]/4,p[2]/4]};},()=>UP,{wrap:true});
  // Fallen plates and blocks keyed into the exposed ledges. Truncate a tilted
  // prism along its joints. A shared peak or a stack of concentric collars here
  // reads as tree trunks in the snow at player distance.
  const stones=hero?112:53;
  for(let i=0;i<stones;i++){
    const a=rng()*TAU,t=rng.range(.05,.96),p=rock(a,t),turn=a+rng.range(-.53,1.23),c=Math.cos(turn),s=Math.sin(turn);
    const r=rng.range(.82,2.48)*(i%9===0?1.51:.95),width=r*rng.range(.91,1.91),depth=r*rng.range(.61,1.10),h=r*rng.range(.58,1.34);
    const corners=6,tilt=rng.range(-.62,.62),tiltZ=rng.range(-.45,.45),rings=[[],[],[]];
    for(let j=0;j<corners;j++){
      const angle=TAU*(j+rng.range(-.14,.14))/corners,cu=Math.cos(angle)*width,sn=Math.sin(angle)*depth;
      const bed=cu*tilt+sn*tiltZ,cut=rng.range(.54,1.0),lip=rng.range(-.2,.65)*h;
      for(const [k,scale,offset,dy] of [[0,.86,-.15,-h],[1,1,0,lip],[2,cut,.21,h]]){
        const x=(cu*scale+offset*width),z=sn*scale;
        rings[k].push([p[0]+c*x+s*z,p[1]+dy+bed,p[2]-s*x+c*z]);
      }
    }
    const col=rng.range(.74,1.04);look(ROCK,[col,col*.97,col]);
    for(let j=0;j<corners;j++){
      const k=(j+1)%corners,A=rings[1][j],B=rings[1][k],f=unit([(A[0]+B[0])*.5-p[0],.12,(A[2]+B[2])*.5-p[2]]),uv=[[0,0],[width*.45,0],[width*.45,h*.34],[0,h*.34]];
      for(let l=0;l<2;l++)b.quad(rings[l][j],rings[l][k],rings[l+1][k],rings[l+1][j],f,uv);
    }
    for(let j=1;j<corners-1;j++){
      const q=[rings[2][0],rings[2][j],rings[2][j+1]];
      b.tri(...q,UP,q.map(([x,,z])=>[x/3.3,z/3.3]));
    }
  }
  if(hero){
    // Outer ward with a split gate; the halls and the narrower upper ward stand behind it.
    const ring=[[-14,-7],[-5,-12.2],[4.2,-12.7],[13.6,-8],[16,1],[10.6,9.1],[-8,11],[-16,3.1]];
    for(let i=0;i<ring.length;i++){const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length];if(i!==1)curtain(x,z,X,Z,-2.1,5.7);}
    span(-.4,-12.45,.054,8.0,3.2,-.3,2.8,2.25,6.6);wall();block(-.45,6.6,-12.45,8.1,.34,3.4,.054);
    for(const x of [-3.4,-1.9,-.4,1.1,2.6])block(x,6.93,-13.9,.8,.68,.48);
    // Portcullis raised under its arch. Warmth in the recess comes from two braziers, not glowing masonry.
    look(IRON);for(let i=-3;i<=3;i++)rod([-.45+i*.55,5.45,-12.9],[-.45+i*.55,3.86-.11*Math.cos(i),-12.9],.055,.019);
    // Distant LOD: the same corbel / iron cup silhouette. This is scenery
    // across the gulf, outside the player floor and collision contour.
    for(const u of [-3.26,3.26]){
      const z=-12.45-u*Math.sin(.054)-1.60*Math.cos(.054),x=-.4+u*Math.cos(.054)-1.6*Math.sin(.054);
      wall(.89);block(x,1.25,z-.18,.54,.24,.50,.054);block(x,1.49,z-.29,.69,.14,.77,.054);
      look(IRON);drum(x,z-.45,[[.18,1.63],[.19,1.69],[.12,1.76],[.26,1.90],[.31,2.01],[.28,2.05]],.31,8);
      lights.addWarm(x,2.16,z-.45,6,2.2);look(LIGHT);drum(x,z-.45,[[.09,2.01],[.15,2.24],[0,2.65]],.15,5);
    }
    // Old approach: a switchback gallery along the crag. Its arches, seen from
    // below, give the gate a foundation and establish the scale of the precipice.
    wall();block(-.48,-2.15,-14.85,4.96,2.55,6.1);curtain(-2.91,-12.9,-2.91,-17.84,-3.1,1.03);
    const rampLen=17.6, bays=5;
    for(let j=0;j<bays;j++){
      const px=-.4+(j+.5)*rampLen/bays,top=.44-(j+.5)*.64,zz=-16.9;
      span(px,zz,0,rampLen/bays,2.68,-14.5,top-4.2,2.65,top-.34);
      for(let t=0;t<4;t++){
        const xx=px+(t-1.5)*rampLen/bays/4,y=top-(t-1.5)*.16;
        wall(.90);block(xx,top-.36,zz,rampLen/bays/4+.008,Math.max(.09,y-top+.36),2.85);
        wall(1.04);block(xx,y-.02,zz-1.38,rampLen/bays/4,.53,.23);
      }
    }
    tower(17.3,-16.5,1.68,-10,8.1,0);
    lights.addWarm(-.45,1.8,-9.7,8,2.8);
    tower(-5,-12.2,1.95,-1,9.25,4.1);tower(4.2,-12.7,2.21,-1,10.35,5.2);
    tower(-14,-7,2.44,-1.5,11.3,5.4);tower(13.6,-8,2.85,-1.5,12.2,6.7,{flag:2.4});
    hoard(13.6,-8,16,1,6.05);hoard(4.2,-12.7,13.6,-8,5.55);
    tower(16,1,1.62,-1,11.1,0);tower(-16,3.1,1.62,-1,10,0);
    roofHall(1,-2.0,15.4,9.0,14.2,5.3);roofHall(-9,3.0,8.1,7.0,11.8,4.6);
    // The main donjon rises in two offsets. Small suspended bartizans interrupt the eaves.
    tower(-2.8,3.4,5.0,.2,19.2,0);tower(-3.4,4.0,3.46,17.7,11.9,10.6,{flag:5.1});
    for(const [x,z] of [[.8,2],[-6,.35],[-6.1,5.8]])tower(x,z,1.08,14,8.0,3.2);
    tower(9.5,4.9,3.08,-.8,22.7,9.2,{flag:3.5});belfry(-12.5,-.15,2.53,13.4,4.65);
  }else if(abbey){
    roofHall(.8,.8,19,7.1,11.7,6.3);belfry(-6.1,-1.7,3.22,14.5,6.2);
    tower(8.4,-1.3,2.54,-1.4,15.8,5.3);for(let i=-2;i<=2;i++)span(i*4.1,-6.2,0,4.1,1.4,-1,4.4,2.4,7.3);
    tower(-11,-4,1.85,-.6,9.1,0);curtain(-11,-4,-12,3,-1,5.4);
  }else{
    tower(-1,1,3.52,-.5,17.6,8.2,{flag:3.3});roofHall(3,-2.1,8.9,5.0,8.45,3.3);
    tower(-6.2,-4.8,1.65,-1,8.8,3.1);tower(6.6,-3.9,1.77,-1,8.1,0);curtain(-6.2,-4.8,6.6,-3.9,-1,4.8);
  }
  b.bake(lights,.42);
  // Transform into castle coordinates before baking, so all wards share the same moon as the sky and the playable castle.
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw),k=site.scale;
  for(let i=0;i<b.n*3;i+=3){const x=b.pos[i],z=b.pos[i+2],nx=b.nor[i],nz=b.nor[i+2];
    b.pos[i]=site.x+k*(c*x+s*z);b.pos[i+1]=site.y+k*b.pos[i+1];b.pos[i+2]=site.z+k*(c*z-s*x);
    b.nor[i]=c*nx+s*nz;b.nor[i+2]=c*nz-s*nx;
  }
  bakeDirection(b,MOON_SKY_DIR,256,(i,v)=>b.aux[i*4+1]=Math.round(255*v));
  bakeDirection(b,unit([-.29,.93,.21]),128,(i,v)=>b.aux[i*4]=Math.round(255*(.34+.66*v)));
  return b;
}
