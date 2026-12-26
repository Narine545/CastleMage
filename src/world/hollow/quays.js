import {geom,box,batch,member} from './workshop.js';
import {LAMPS,lampFoot,TIDE_STONES,shoreHeight} from '../hollowShoreState.js';
import {QUAYS,FINGERS,DECK} from './ferryPlan.js';
import {offset,TAU} from './survey.js';
import {vessel} from './vessel.js';
const C=Math.cos,S=Math.sin;
// Six individually leaded panes. A vented onion cowl, rain lip, pierced
// crown and carrying bow connect the wick chamber to its hook.
function lantern(m,g,X,Y,Z,size=1){const P=(u,v,w)=>[X+u*size,Y+v*size,Z+w*size],point=(a,r,h)=>P(C(a)*r,h,S(a)*r),shell=(profile,n=12)=>m.addLathe(X,Y,Z,profile.map(([r,h])=>[r*size,h*size]),n,{smooth:false,capBottom:true});
  const str=(a,b,r)=>member(m,a,b,r*size,r*size,7);m.setTint(.71,.63,.44);
  shell([[.023,-.48],[.062,-.43],[.056,-.37],[.118,-.335],[.17,-.303],[.216,-.299],[.229,-.27],[.219,-.233],[.174,-.214]],12);
  shell([[.257,.226],[.279,.244],[.284,.275],[.232,.294],[.216,.345],[.167,.374],[.125,.438],[.089,.451]],12);
  m.setTint(.49,.43,.34);shell([[.066,.435],[.068,.508],[.095,.52],[.091,.545],[.044,.566],[.02,.612]],10);
  for(let i=0;i<6;i++){const a=TAU*i/6,b=TAU*(i+1)/6,mid=(a+b)/2,A=point(a,.178,-.225),B=point(b,.178,-.225),D=point(a,.233,.235),E=point(b,.233,.235);
    g.addQuad(A,B,E,D,[C(mid),0,S(mid)],[[0,0],[1,0],[1,1],[0,1]]);str(A,D,.018);const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f),shoulder=mix(D,E,.5);str(mix(A,D,.65),shoulder,.009);str(shoulder,mix(B,E,.65),.009);
    str(point(a,.216,-.298),point(mid,.056,-.384),.012);str(point(a,.086,.444),point(a,.087,.518),.009);}
  m.addSweptTube(Array.from({length:17},(_,i)=>P(.105*C(i*Math.PI/16),.54+.17*S(i*Math.PI/16),0)),.013*size,{sides:7});}
export const wickPoint=i=>[LAMPS[i][0]-.64,lampFoot(i)+2.24,LAMPS[i][1]];
function standards(stone,m,g){for(const [i,[x,z]]of LAMPS.entries()){
  const floor=lampFoot(i),[X,Y,Z]=wickPoint(i);stone.setTint(.76,.77,.70);
  stone.addLathe(x,floor-.37,z,[[.364,0],[.355,.46],[.314,.55],[.239,.57],[.211,.69]],8,{smooth:false});m.setTint(.47,.44,.37);
  m.addLathe(x,floor+.29,z,[[.182,0],[.187,.08],[.131,.16],[.108,.20],[.09,.39],[.072,.46],[.053,1.74],[.092,1.78],[.083,1.88],[.056,1.93],[.058,2.65],[.09,2.71],[.075,2.78],[.028,2.88],[.004,2.98]],12);
  m.addSweptTube([[x,floor+2.39,z],[x-.20,floor+2.56,z],[x-.38,floor+2.87,z],[x-.52,floor+3.03,z],[X-.08,floor+3.035,z],[X-.13,floor+2.987,z],[X-.09,floor+2.923,z],[X,floor+2.94,z],[X+.017,floor+3,z]],.036,{sides:9});
  m.addSweptTube([[x,floor+2.77,z],[x-.17,floor+2.85,z],[x-.32,floor+2.83,z],[x-.37,floor+2.74,z],[x-.32,floor+2.70,z],[x-.266,floor+2.736,z]],.021,{sides:8});lantern(m,g,X,Y,Z);}}
function wharf(i,w,m,rope){const {f,end}=FINGERS[i],{l}=QUAYS[i],point=(a,v,h)=>{const [x,z]=offset(f,v,end*a);return [x,h,z];},rot=Math.atan2(f.dx,f.dz),block=(b,a,v,h,W,H,L,bevel)=>{const [x,,z]=point(a,v,h);box(b,x,h,z,W,H,L,bevel,rot);};
  const last=4.89+l+2.22;
  for(const [A,B,V,W] of [[-.82,4.89,1.28,2.96],[4.89,5.94,-1.47,2.96],[5.94,last,-1.47,1.47]]){
    const n=Math.ceil((B-A)/.26);for(let j=0;j<n;j++){const a=A+(B-A)*(j+.5)/n,k=.89+.1*S(j*3.4+i*2);w.setTint(k*1.20,k*1.05,k*.90);block(w,a,(V+W)*.5,DECK-.062,W-V,.124,(B-A)/n-.003,.008);}
    w.setTint(.66,.59,.51);for(const v of [V+.15,W-.15])block(w,(B+A)/2,v,DECK-.224,.208,.218,B-A+.015,.017);}
  // Square-driven piles are socketed below the surveyed bed. Caps sit under
  // the deck boards; paired cross-braces meet the neighbouring pile heads.
  for(const [V,rows] of [[1.46,[-.55,2.47,5.17]],[2.82,[-.55,2.47,5.17]],[-1.29,[5.17,7.12,last-.36]],[1.26,[7.12,last-.36]]]){
    for(const [j,a]of rows.entries()){const [x,,z]=point(a,V,0),y=shoreHeight(x,z)-.62,top=DECK-.143;
      w.setTint(.72,.62,.52);block(w,a,V,(y+top)*.5,.213,Math.max(.23,top-y),.23,.014);
      if(j&&rows[j]-rows[j-1]>.6)member(w,point(rows[j-1],V,DECK-.39),point(a,V,DECK-1.28),.071,.071,6);}}
  // Two bolted timber bitts, a through crosspiece and a figure-eight of
  // hemp. The remaining line hangs down *the pier*, not across a moving hull.
  for(const a of [1.15,1.89]){const [x,,z]=point(a,2.65,0);w.setTint(.91,.74,.54);block(w,a,2.65,DECK+.16,.19,1.23,.20,.019);m.setTint(.53,.47,.34);for(const h of [.11,.66])block(m,a,2.65,DECK+h,.205,.059,.219,.004);
    m.addLathe(x,DECK+.783,z,[[.099,0],[.098,.022],[.068,.033]],8,{smooth:false});}
  w.setTint(.96,.75,.51);block(w,1.52,2.65,DECK+.54,.125,.134,1.29,.019);rope.setTint(1.09,.90,.62);
  const loop=Array.from({length:90},(_,i)=>{const t=i*TAU/30;return point(1.52+.515*C(t),2.65+.166*S(t)*Math.tanh(5*C(t)),DECK+.34+i*.0012);});rope.addSweptTube(loop,.026,{sides:8,capA:true,capB:true});
  const coil=Array.from({length:105},(_,i)=>{const a=i*TAU/24,r=.116+.00163*i;return point(2.51+C(a)*r,2.51+S(a)*r,DECK+.026+i*.00019);});rope.addSweptTube([loop.at(-1),point(2.06,2.79,DECK+.21),point(2.25,2.75,DECK+.028),...coil],.024,{sides:7});
  for(const a of [5.17,last-.4])for(const v of a===5.17?[-1.31,2.79]:[-1.31,1.31]){w.setTint(.87,.72,.59);block(w,a,v,DECK+.11,.19,.76,.19,.018);m.setTint(.41,.36,.29);block(m,a,v,DECK+.34,.198,.08,.199,.003);}}
export function portWorks(){const s=geom(),w=geom(),m=geom(),r=geom(),g=geom();for(let i=0;i<2;i++)wharf(i,w,m,r);
  standards(s,m,g);for(const [x,z,h]of TIDE_STONES){const y=shoreHeight(x,z);s.setTint(.59,.55,.53);s.addLathe(x,y-.56,z,[[.64,0],[.67,.67],[.53,.79],[.47,1.04],[.31,h+.41],[.13,h+.66]],6,{smooth:false});m.setTint(.63,.50,.35);for(let j=0;j<3;j++)m.addLathe(x,y+h*.64+j*.095,z,[[.42-j*.009,0],[.43-j*.009,.022],[.42-j*.009,.041]],6,{smooth:false});}
  return {stone:batch(s),wood:batch(w),metal:batch(m),hemp:batch(r),glass:batch(g),boat:vessel(lantern)};}
