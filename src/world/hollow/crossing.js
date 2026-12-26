import { Batch } from '../forest/forestBatch.js';
import {GATE,shoreHeight as soil} from '../hollowShoreState.js';
import {geom,box,batch} from './workshop.js';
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
