// The marks and fittings repeat between the tide gate, the skiff and the
// signal bell. No quest markers: the road continues past all three.
import { GeoBuilder } from '../../utils/geoBuilder.js';
import { Batch } from '../forest/forestBatch.js';
import { GATE,BELL,TIDE_STONES,LAMPS,shoreHeight as soil } from '../hollowShoreState.js';
import { LANDINGS,QUAYS } from './ferryPlan.js';
const tau=Math.PI*2;
const geom=()=>new GeoBuilder('crossing',null);
const box=(b,x,y,z,w,h,d,bev=.025,rot=0)=>b.addBox(x,y,z,w,h,d,rot,1.4,bev);
const member=(b,a,c,r,s=r,n=10)=>b.addStrut(a,c,r,s,n,1.4);
const batch=g=>{const b=new Batch();b.absorb(g); // preserve stone-by-stone tints from the builder
  for(let i=0;i<b.n;i++)for(let j=0;j<3;j++)b.col[4*i+j]=Math.min(255,Math.round(127.5*g.colors[4*i+j]));return b;};
export const GATE_R=1.56,GATE_SPRING=2.29;
const gy=()=>soil(GATE.x,GATE.z);
export function threshold(){
  const g=geom(),m=geom(),{x,z}=GATE,y=gy();
  for(const s of [-1,1]){
    const X=x+s*1.96;g.setTint(.46,.43,.47);box(g,X,y+.13,z,1.22,.63,1.54,.069);
    for(let j=0;j<5;j++){const k=.72+.15*Math.sin(3.4*j+s);g.setTint(k*.77,k*.80,k*.80);box(g,X,y+.51+j*.335,z,.81,.337,1.1,.023);}
    g.setTint(.63,.63,.67);box(g,X,y+2.16,z,.99,.25,1.29,.042);
    // A narrow reed mould on each face, with a bronze water-line wrapped over it.
    for(const side of [-1,1]){const Z=z+side*.55;
      g.addLathe(X,y+.39,Z,[[.15,0],[.19,.065],[.135,.16],[.109,.21],[.106,1.44],[.152,1.52],[.16,1.62],[.123,1.68]],12);}
    for(const h of [.53,1.97]){m.setTint(.49,.36,.20);box(m,X,y+h,z,.855,.057,1.14,.011);}
  }
  // A true masonry arch: front/back mouldings, intrados, extrados and radial
  // mortar beds. Both the back view and the silhouette through the door work.
  for(let i=0;i<17;i++){
    const a=Math.PI*i/17+.002,c=Math.PI*(i+1)/17-.002, keystone=i===8;
    const P=(ang,r,d)=>[x+Math.cos(ang)*r,y+GATE_SPRING+Math.sin(ang)*r,z+d];
    const section=[[GATE_R,-.52],[GATE_R+.07,-.61],[GATE_R+.16,-.61],[GATE_R+.18,-.55],[GATE_R+.43,-.55],[GATE_R+.48,-.61],[GATE_R+.64+(keystone?.15:0),-.55],
      [GATE_R+.64+(keystone?.15:0),.55],[GATE_R+.48,.61],[GATE_R+.43,.55],[GATE_R+.18,.55],[GATE_R+.16,.61],[GATE_R+.07,.61],[GATE_R,.52]];
    const mid=P((a+c)*.5,GATE_R+.32,0),k=.81+.15*Math.sin(i*3.9);g.setTint(.79*k,.80*k,.83*k);
    for(let j=0;j<section.length;j++){
      const A=section[j],B=section[(j+1)%section.length],f=P((a+c)*.5,(A[0]+B[0])*.5,(A[1]+B[1])*.5);
      g.addQuad(P(a,...A),P(c,...A),P(c,...B),P(a,...B),f.map((v,k)=>v-mid[k]));
      for(const [ang,dir] of [[a,-1],[c,1]])g.addTri(P(ang,...A),P(ang,...B),P(ang,GATE_R+.32,0),[-Math.sin(ang)*dir,Math.cos(ang)*dir,0]);
    }
  }
  g.setTint(.42,.45,.48);box(g,x,y-.055,z,3.24,.16,1.42,.04);
  // Membrane triangulates the clear opening; it isn't a glowing rectangle
  // outside the masonry. UV bounds match the star mirror in the crypt.
  const veil=new Batch(),outline=[[-GATE_R,-.08],[GATE_R,-.08]];
  for(let i=0;i<=48;i++){const a=Math.PI*i/48;outline.push([GATE_R*Math.cos(a),GATE_SPRING+GATE_R*Math.sin(a)]);}
  const uv=([u,h])=>[.5+u/(2*GATE_R),Math.max(0,h)/(GATE_SPRING+GATE_R)],p=([u,h])=>[x+u,y+h,z];for(let i=0;i<outline.length;i++){
    const a=outline[i],c=outline[(i+1)%outline.length],o=[0,1.55];veil.tri(p(o),p(a),p(c),[0,0,-1],[o,a,c].map(uv));}
  return {stone:batch(g),bronze:batch(m),veil};
}
export function crossing(){
  const g=geom(),w=geom(),m=geom(),moving=geom(),hullWood=geom(),cabin=geom();m.setTint(.28,.25,.21);const {x,z}=BELL,y=soil(x,z),top=y+4.86;
  for(const s of [-1,1]){
    const X=x+s*1.53;g.setTint(.45,.44,.41);box(g,X,y+.08,z,1.12,.86,1.51,.09);
    w.setTint(.89,.75,.62);member(w,[X,y+.16,z],[X-s*.16,top+.32,z],.245,.188,9);
    member(w,[X,y+.29,z-.49],[X-s*.13,top-1.15,z],.12,.103,8);
    member(w,[X,y+.29,z+.49],[X-s*.13,top-1.15,z],.12,.103,8);
    member(w,[X,y+2.83,z],[x+s*.59,top-.05,z],.118,.142,8);
    for(const h of [.55,2.78,4.63])m.addLathe(X-s*.16*h/5,y+h,z,[[.23,0],[.242,.033],[.232,.15]],10);
  }
  box(w,x,top+.16,z,3.96,.43,.49,.055);member(m,[x-.93,top-.17,z],[x+.93,top-.17,z],.095,.095);
  const axle=top-.17;
  // Entire bell is a closed, internally surfaced casting about the axle.
  moving.setTint(.68,.68,.61);moving.addLathe(x,axle,z,[[.00,-.39],[.14,-.39],[.33,-.46],[.46,-.61],[.49,-.93],[.58,-1.36],[.75,-1.69],[.91,-1.84],[.94,-1.90],[.89,-2.02],[.77,-2.01],[.67,-1.77],[.50,-1.41],[.43,-.90],[.38,-.68],[.14,-.55],[.0,-.55]].reverse(),48,{capTop:false,capBottom:false,uvScaleU:2,uvScaleV:1.4});
  for(const [h,r] of [[-1.92,.94],[-1.69,.752],[-.71,.475]])moving.addLathe(x,axle+h,z,[[r-.018,0],[r+.017,.013],[r+.025,.031],[r-.02,.048]],48,{capTop:false,capBottom:false});
  for(let j=0;j<28;j++){
    const a=j*tau/28;const at=(a,h,r)=>[x+Math.cos(a)*r,axle+h,z+Math.sin(a)*r];
    moving.addSweptTube([at(a-.077,-1.73,.80),at(a,-1.81,.897),at(a+.077,-1.73,.80)],.015,{sides:5});}
  box(moving,x,axle-.13,z,1.32,.31,.38,.045);member(moving,[x,axle-.17,z],[x,axle-.46,z],.087);
  member(moving,[x,axle-.52,z],[x+.11,axle-1.99,z+.07],.043,.062);moving.addLathe(x+.11,axle-2.12,z+.07,[[.068,0],[.14,.10],[.127,.18],[.056,.24]],12);
  const rope=[[x+.61,axle-.11,z+.12],[x+.73,axle-.66,z+.39],[x+.78,y+2.1,z+.56],[x+.74,y+1.63,z+.62]];
  moving.addSweptTube(rope,.026,{sides:9});moving.addSweptTube(Array.from({length:25},(_,i)=>[x+.74+.086*Math.sin(tau*i/24),y+1.47+.16*Math.cos(tau*i/24),z+.62]),.026,{sides:9,closed:true});
  // A chain ferry with flared stems, clinker laps, ribs, thwarts, and an
  // amber riding light. The hull stays in boat space, not baked into land.
  const hull=(t,side,k)=>{const stem=Math.abs(t)**2.6,breadth=(1-stem)*(1.0+.09*t)+.035;
    return [t*4.6,-.39+.92*k+.46*stem, side*breadth*(.19+.88*k)];};
  for(const side of [-1,1])for(let row=0;row<5;row++)for(let j=0;j<24;j++){
    const a=-1+j/12,b=-1+(j+1)/12,k=row/5,n=(row+1)/5;
    hullWood.setTint(.84+.056*(row%2),.70,.58);const A=hull(a,side,k),B=hull(b,side,k),C=hull(b,side,n),D=hull(a,side,n);
    const uv=[[a*3,k],[b*3,k],[b*3,n],[a*3,n]];
    hullWood.addQuad(A,B,C,D,[0,0,side],uv);hullWood.addQuad(A,B,C,D,[0,0,-side],uv);
    if(row>=2)member(hullWood,D,C,row===4?.057:.027,row===4?.057:.027,6);
  }
  for(let j=0;j<24;j++){
    const a=-1+j/12,b=a+1/12;
    for(const [h,dir] of [[.43,1],[0,-1]]){const gap=h?.0015:0;
      hullWood.addQuad(hull(a+gap,-1,h),hull(b-gap,-1,h),hull(b-gap,1,h),hull(a+gap,1,h),[0,dir,0],[[0,0],[.19,0],[.19,1],[0,1]]);}}
  for(const t of [-.68,-.36,0,.36,.68])hullWood.addSweptTube([hull(t,-1,1),hull(t,-1,.40),[t*4.6,-.28,0],hull(t,1,.40),hull(t,1,1)],.075,{sides:7});
  for(const t of [-.58,-.08,.51]){const A=hull(t,-1,.78),D=hull(t,1,.78);box(hullWood,A[0],(A[1]+D[1])*.5,0,.34,.10,D[2]-A[2]);}
  for(const s of [-1,1]){member(hullWood,[s*4.51,.32,0],[s*4.73,1.19,0],.11,.08);hullWood.addLathe(s*4.73,1.15,0,[[.085,0],[.11,.059],[.07,.16]],10);}
  for(const z of [-.78,.78]){member(hullWood,[2.31,.29,z],[2.31,2.28,z*.81],.075,.057);}
  member(hullWood,[2.31,2.24,-.69],[2.31,2.24,.69],.07,.07);member(hullWood,[2.31,2.24,0],[2.31,2.04,0],.024,.024);
  hullWood.addLathe(2.31,1.74,0,[[.10,-.25],[.16,-.21],[.18,-.18]],8);hullWood.addLathe(2.31,1.74,0,[[.18,.16],[.17,.20],[.055,.32]],8);
  cabin.addLathe(2.31,1.74,0,[[.13,-.19],[.17,.17]],8,{smooth:false});
  for(let j=0;j<6;j++){const a=tau*j/6;member(hullWood,[2.31+.132*Math.cos(a),1.54,.132*Math.sin(a)],[2.31+.172*Math.cos(a),1.91,.172*Math.sin(a)],.012,.012,5);}
  const sheaves=[];
  for(const [i,{bank:[bx,bz]}] of LANDINGS.entries()){
    const {stop,posts,drum}=QUAYS[i];
    // The gangboard ends at the stem, not below the moving boat.
    const a=Math.atan2(stop[0]-bx,stop[1]-bz),l=Math.hypot(stop[0]-bx,stop[1]-bz),rise=soil(bx,bz);
    for(let j=0;j<8;j++){const t=(j+.5)/8;w.setTint(.76+.06*(j%2),.72,.61);
      box(w,bx+(stop[0]-bx)*t,rise*(1-t)+.59*t-.024,bz+(stop[1]-bz)*t,1.23,.104,l/8-.012,.013,a);}
    for(const [j,[X,Z]] of posts.entries()){
      const H=.95+.19*Math.sin(3.7*j+i);
      w.setTint(.69,.60,.53);member(w,[X,soil(X,Z)-.35,Z],[X+.035,H+.14,Z],.139,.117,11);
      for(let k=0;k<3;k++)m.addLathe(X+.035,H-.17+k*.053,Z,[[.123,0],[.129,.019],[.123,.035]],12);
      if(j)sheaves.push([X,.83,Z]);}
    const [X,Z]=drum;member(w,[X,rise-.28,Z],[X,rise+1.07,Z],.12,.12);
    for(const j of [-1,1])m.addLathe(X,rise+.54+j*.096,Z,[[.22,0],[.24,.026],[.23,.052]],14);
    member(m,[X-.10,rise+.56,Z],[X+.10,rise+.76,Z],.155,.155,12);
  }
  if(sheaves.length===2){const [a,b]=sheaves;
    const marks=Array.from({length:33},(_,i)=>{const t=i/32;return [a[0]+(b[0]-a[0])*t,.83-3.78*Math.sin(Math.PI*t)**.81,a[2]+(b[2]-a[2])*t];});w.addSweptTube(marks,.022,{sides:6});}
  // Tide stones stand beside (never on) the path; each shares the brass
  // datum cut into the gate. The closer pair is visible from the first fork.
  for(const [X,Z,h] of TIDE_STONES){
    const y=soil(X,Z);g.setTint(.50,.46,.47);g.addLathe(X,y-.56,Z,[[.64,0],[.67,.67],[.53,.79],[.47,1.04],[.31,h+.41],[.13,h+.66]],6,{smooth:false});
    m.setTint(.58,.45,.30);for(let j=0;j<3;j++)m.addLathe(X,y+h*.64+j*.095,Z,[[.42-j*.009,0],[.43-j*.009,.022],[.42-j*.009,.041]],6,{smooth:false});}
  const glass=geom();
  for(const [px,pz] of LAMPS){
    const h=soil(px,pz),X=px-.52,Y=h+2.22,Z=pz;
    m.setTint(.29,.25,.22);member(m,[px,h-.26,pz],[px,h+3.02,pz],.077,.04,9);
    m.addSweptTube([[px,h+2.79,pz],[px-.16,h+3.06,pz],[px-.43,h+3.08,pz],[X,h+2.96,pz],[X,h+2.73,pz]],.032,{sides:8});
    m.addLathe(X,Y,Z,[[.05,-.33],[.16,-.28],[.22,-.21],[.20,-.16]],8);m.addLathe(X,Y,Z,[[.23,.25],[.22,.31],[.13,.39],[.08,.45],[.036,.53]],8);
    for(let k=0;k<8;k++){const a=k*tau/8;member(m,[X+.158*Math.cos(a),Y-.22,Z+.158*Math.sin(a)],[X+.214*Math.cos(a),Y+.265,Z+.214*Math.sin(a)],.015,.013,5);}
    glass.addLathe(X,Y,Z,[[.156,-.217],[.211,.263]],8,{smooth:false,uvScaleV:.55});
  }
  return {hull:batch(hullWood),cabin:batch(cabin),glass:batch(glass),stone:batch(g),wood:batch(w),metal:batch(m),bell:batch(moving),pivot:[x,axle,z]};
}
