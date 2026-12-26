import {geom,batch,member,box} from './workshop.js';
import {HULL,hullPoint} from './hullLines.js';
const N=HULL.stations;
export const OAR_PIN=[.12,.648,1.14];
// A leathered loom turns inside each upright rowlock. The blade is lenticular
// in section with a raised spine, not a flat paddle-shaped card.
export function sweepOar(){const g=geom();g.setTint(1.29,1.11,.80);member(g,[-1.38,0,0],[.63,0,0],.043,.038,10);member(g,[.58,0,0],[.75,0,0],.049,.042,10);
  g.setTint(.58,.42,.30);member(g,[-.115,0,0],[.121,0,0],.054,.054,12);g.setTint(1.32,1.09,.77);
  const rows=[[-1.27,.035,.037],[-1.48,.093,.048],[-1.77,.161,.042],[-2.08,.145,.033],[-2.20,.103,.019],[-2.24,.043,.012]];
  const ring=([x,h,w])=>[[x,h,0],[x,0,w],[x,-h,0],[x,0,-w]];for(let i=1;i<rows.length;i++){const a=ring(rows[i-1]),b=ring(rows[i]);for(let j=0;j<4;j++){const k=(j+1)%4;g.addQuad(a[j],a[k],b[k],b[j],[0,a[j][1]+a[k][1],a[j][2]+a[k][2]]);}}
  g.addQuad(...ring(rows.at(-1)),[-1,0,0]);return batch(g);}
export function strokePose(time,speed,clear,side){const u=Math.max(0,Math.min(1,(clear-7.9)/6.1)),spread=u*u*(3-2*u),phase=time*2.62;
  return {yaw:side*spread*(1.37+.49*Math.sin(phase)*Math.sign(speed)),dip:.014+spread*(.15+.201*Math.cos(phase))};}
export function vessel(glaze){const h=geom(),iron=geom(),glass=geom();
  for(let i=0;i<N;i++){const a=-1+2*i/N,b=-1+2*(i+1)/N;
    for(const s of [-1,1]){
      for(const inner of [false,true])for(let j=0;j<HULL.strakes;j++){
        const k=j/HULL.strakes,n=(j+1)/HULL.strakes,A=hullPoint(a,k,s,inner),B=hullPoint(b,k,s,inner),C=hullPoint(b,n,s,inner),D=hullPoint(a,n,s,inner),uv=[[a*3+.23*j,k],[b*3+.23*j,k],[b*3+.23*j,n],[a*3+.23*j,n]];
        const c=(inner?.88:.93)+.084*Math.sin(j*3.51);h.setTint(c*1.08,c*.93,c*.79);h.addQuad(A,B,C,D,[0,0,s*(inner?-1:1)],uv);
        if(!inner&&j>=2)member(h,D,C,j===HULL.strakes-1?.055:.016,j===HULL.strakes-1?.055:.016,6);}
      const A=hullPoint(a,1,s),B=hullPoint(b,1,s);h.addQuad(A,B,hullPoint(b,1,s,true),hullPoint(a,1,s,true),[0,1,0]);}
    const slab=(k,inner,facing)=>h.addQuad(hullPoint(a,k,-1,inner),hullPoint(b,k,-1,inner),hullPoint(b,k,1,inner),hullPoint(a,k,1,inner),[0,facing,0],[[a*2,0],[b*2,0],[b*2,1],[a*2,1]]);
    h.setTint(.49,.42,.37);slab(0,false,-1);slab(0,true,1);
    // Close-fitting, lengthwise bilge boards; the dark caulking below the
    // millimetre seams is continuous timber, never a hole onto the water.
    h.setTint(.44,.38,.29);slab(.43,true,1);
    for(let j=0;j<5;j++){
      const deck=(t,v)=>{const p=hullPoint(t,.435,1,true);p[2]*=v;return p;},l=-1+j*.4,r=l+.4;
      const c=.88+.10*Math.sin(j*5);h.setTint(c*1.23,c*1.09,c*.83);h.addQuad(deck(a,l+.003),deck(b,l+.003),deck(b,r-.003),deck(a,r-.003),[0,1,0],[[a*2,j*.29],[b*2,j*.29],[b*2,j*.29+.21],[a*2,j*.29+.21]]);}}
  for(const s of [-1,1]){const A=hullPoint(s,0,-1),B=hullPoint(s,0,1),C=hullPoint(s,1,1),D=hullPoint(s,1,-1);
    h.addQuad(A,B,C,D,[s,0,0]);h.addQuad(...[-1,1].flatMap((k,i)=>[hullPoint(s,i,k,true),hullPoint(s,i,-k,true)]),[-s,0,0]);
    member(h,[s*4.58,-.06,0],[s*4.70,1.23,0],.102,.076);h.addLathe(s*4.70,1.17,0,[[.08,0],[.108,.045],[.086,.109],[.048,.17]],10);}
  for(const t of [-.74,-.53,-.27,.13,.42,.69])for(const s of [-1,1])h.addSweptTube([.42,.61,.82,1].map(k=>hullPoint(t,k,s,true)),.049,{sides:8});
  for(const t of [-.56,-.14,.56]){const [x,y,w]=hullPoint(t,.81,1,true);h.setTint(1.19,.99,.80);box(h,x,y,0,.39,.105,2*w,.022);for(const s of [-1,1]){iron.setTint(.33,.29,.24);iron.addLathe(x,y+.052,w*s*.83,[[.025,0],[.025,.005],[.019,.009]],8);}}
  for(const side of [-1,1]){const [X,Y,w]=OAR_PIN,Z=w*side;iron.setTint(.67,.56,.37);
    iron.addSweptTube([[X-.087,Y+.083,Z],[X-.088,Y-.026,Z],[X-.048,Y-.067,Z],[X+.048,Y-.067,Z],[X+.088,Y-.026,Z],[X+.087,Y+.083,Z]],.018,{sides:8});
    member(iron,[X,Y-.067,Z],[X,Y-.21,Z-side*.065],.026,.029,9);}
  // A gaff fixed to the forward thwart with a brace. A single caged light
  // hangs to port, leaving the view down the channel and the board gate open.
  const [x,y,w]=hullPoint(.56,.81,1,true);member(h,[x,y-.09,-w*.81],[x,2.35,-.69],.088,.06);member(h,[x-.57,.43,-w*.91],[x,1.58,-.71],.042);
  iron.addSweptTube([[x,2.21,-.69],[x,2.43,-.62],[x,2.46,-.43],[x,2.37,-.33]],.035,{sides:8});
  glaze(iron,glass,x,1.83,-.33,.76);return {hull:batch(h),iron:batch(iron),cabin:batch(glass),light:[x,1.83,-.33]};}
