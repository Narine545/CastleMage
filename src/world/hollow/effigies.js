// Both faces are free-standing solids. A negative pocket, not a black decal,
// makes the mouth readable in profile and casts the upper lip over the teeth.
import { egg, rod, smin, smax, polygonise, emitSculpt, curve } from '../forest/sculpt.js';
import { MOUTH as M, SUN as S, EYE, ROOT, shoreHeight, smooth, clamp } from '../hollowShoreState.js';
const TAU=2*Math.PI;
function scream(x,y,z){
  const a=Math.abs(x+.014*Math.sin(4*y)),jaw=.87+.13*smooth(-.83,.37,y);
  // A battered egg of tufa: the broad cranium survives where the cheek and
  // jaw have been dragged down into narrow parallel folds.
  let d=egg(x/jaw,y,z,0,.045,-.062,.972,1.13,.735);
  d=smin(d,egg(x,y,z,0,-.66,.146,.51,.477,.475),.16);
  d=smin(d,rod(a,y,z,.70,.075,.385,.434,-.36,.516,.165,.111),.107);
  d=smin(d,rod(a,y,z,.203,-.017,.655,.348,-.54,.561,.076,.043),.046);
  d=smin(d,rod(a,y,z,.34,-.39,.525,.30,-.89,.42,.072,.044),.056);
  const by=.322+.188*(1-smooth(.09,.69,a));
  d=smin(d,egg(a,y,z,.377,by,.503,.363,.145,.184),.092);
  const lid=.257+.235*(.42-a)+.017*Math.sin(9*a);
  d=smax(d,-egg(a,y-lid,z,.396,0,.623,.281,.090,.19),.029);
  d=smin(d,egg(a,y-lid,z,.43,-.083,.529,.245,.05,.086),.038);
  // Pinch the glabella and bridge; the wings have actual hollow nostrils.
  d=smin(d,rod(a,y,z,.113,.487,.55,.074,.276,.64,.053,.058),.035);
  d=smin(d,rod(x,y,z,.009,.36,.605,-.014,.007,.79,.091,.142),.075);
  d=smin(d,egg(a,y,z,.145,-.006,.684,.121,.083,.131),.043);
  d=smax(d,-egg(a,y,z,.140,-.054,.765,.059,.045,.091),.014);
  // Straighter flanks and thinner edges than a toroidal 'O'. The back of
  // this pocket is stone too: silhouettes remain correct from underneath.
  const my=y+.541,mw=.270+.063*clamp(my*2,-1,1),mz=.542+.033*Math.cos(my*4)-.042*Math.abs(x);
  const q=(Math.abs(x/mw)**2.8+Math.abs(my/.456)**2.8)**(1/2.8);
  d=smin(d,Math.hypot((q-1)*mw,(z-mz)*.96)-.041,.059);
  d=smax(d,-(Math.hypot(q*1.045,(z-.697)/.585)-1)*.38,.019);
  if((my<-.29||my>.28) && a<.225){const tooth=Math.round((x+.006)/.061)*.061-.006;
    const top=my>0,ty=(top?-.136:-.955)+(top?-.48:.64)*tooth*tooth+.009*Math.cos(tooth*81);
    d=smin(d,egg(x,y,z,tooth,ty,.476-.19*a,.034,.064,.053),.012);}
  // Broad flakes break the spherical silhouette without noise in the eyes.
  return d+.016*Math.sin(12*x+3*y)*Math.sin(15*y-5*z)*Math.sin(10*z+2*x);
}
function sunFace(x,y,z){
  const a=Math.abs(x), mouth=-.36+.22*x*x;
  let d=egg(x,y,z,0,0,-.07,1,.98,.26);
  d=smin(d,egg(a,y,z,.47,-.09,.112,.32,.26,.116),.082);
  d=smin(d,egg(a,y,z,.40,.296-a*.095,.14,.34,.16,.14),.066);
  d=smax(d,-egg(a,y,z,.38,.197,.244,.275,.16,.192),.024);
  d=smin(d,egg(a,y,z,.38,.174,.119,.22,.094,.093),.017);
  d=smin(d,rod(x,y,z,.012,.27,.14,-.015,-.08,.284,.074,.111),.052);
  d=smin(d,egg(a,y,z,.146,-.079,.22,.11,.076,.085),.035);
  d=smax(d,-egg(a,y,z,.128,-.122,.284,.045,.032,.055),.012);
  d=smin(d,egg(x,y-mouth,z,0,-.011,.153,.40,.105,.135),.051);
  return smax(d,-egg(x,y-mouth,z,0,.015,.266,.358,.046,.134),.017);
}
// Local +Z is the weathered face. Rotate normals by the same rigid frame.
function frame(cx,cy,cz,yaw,pitch,roll,scale){
  const C=Math.cos,S=Math.sin;
  const turn=([x,y,z])=>{const u=C(roll)*x-S(roll)*y,v=S(roll)*x+C(roll)*y,h=C(pitch)*v+S(pitch)*z,w=-S(pitch)*v+C(pitch)*z;
    return [C(yaw)*u+S(yaw)*w,h,C(yaw)*w-S(yaw)*u];};
  return {turn,place:p=>turn(p).map((v,i)=>v*scale+[cx,cy,cz][i])};
}
export function effigies(b){
  const main=frame(M.x,M.y,M.z,M.yaw,-.025,.055,10.8),gold=frame(S.x,shoreHeight(S.x,S.z)+1.42,S.z,S.yaw,.52,-.33,2.52);
  function carve(field,step,frame,skin){const mesh=polygonise(field,[-1.1,-1.2,-.89],[1.1,1.26,1.04],step);
    emitSculpt(b,mesh,field,frame.place,frame.turn,skin,{near:.03,far:.145});}
  carve(scream,.0295,main,([x,y,z])=>{
    const a=Math.abs(x),my=y+.541,inside=1-smooth(.86,1.05,(Math.abs(x/.278)**2.8+Math.abs(my/.456)**2.8)**(1/2.8));
    const throat=inside*(1-smooth(.42,.548,z)),eye=(1-smooth(.75,1.20,Math.hypot((a-.385)/.265,(y-.25)/.155)))*(1-smooth(.475,.625,z));
    const patina=1-.90*throat-.77*eye, salt=.05*Math.sin(18*x+7*y)*Math.sin(13*y-9*z);
    return {tint:[(.85+salt)*patina,(.79+salt)*patina,(.67+salt)*patina],uv:[x*3.3+z*.8,y*3.3]};
  });
  // Fine pendulous concretions, not a support column for the floating stone.
  for(let i=0;i<9;i++){const x=(i-4)*.079+.017*Math.sin(i*1.9),base=-1.025+.66*x*x,z=.19+.16*Math.cos(i*.75);
    b.set({tint:[.47,.43,.39]});b.tube([[x,base+.10,z],[x+.004,base-.02,z+.007],[x-.003,base-.09-.15*(.5+.5*Math.sin(i*9)),z+.011]].map(main.place),[.074,.041,.008],{sides:5,capEnd:true});}
  carve(sunFace,.037,gold,([x,y,z])=>{
    const iris=Math.hypot((Math.abs(x+.037)-.379)/.063,(y-.177)/.069),pupil=z>.182?(1-smooth(.47,1,iris)):0;
    const lip=(1-smooth(.017,.058,Math.abs(y+.344-.22*x*x)))*(1-smooth(.27,.38,Math.abs(x)))*smooth(.06,.16,z);
    const k=1-.83*pupil-.62*lip;
    return {tint:[.89*k,.534*k,.184*k],uv:[x+z*.3,y]};
  });
  // Flame-shaped rays are ridged on BOTH sides and sweep around a hammered rim.
  for(let i=0;i<19;i++){
    const a=i*TAU/19, long=i%2===0?1.54:1.34;
    b.set({tint:i%3?[.75,.42,.13]:[.89,.58,.21]});
    const rings=[];for(const [t,r,w,curve,d] of [[0,.90,.129,0,.078],[.3,1.074,.117,-.044,.102],[.62,long-.20,.069,.034,.079],[1,long,.009,.053,.018]]){
      const q=a+curve+.023*Math.sin(i+t),p=(angle,h)=>gold.place([r*Math.cos(q+angle),r*Math.sin(q+angle),h]);
      rings.push([p(-w,0),p(0,d),p(w,0),p(0,-d)]);}
    for(let j=1;j<rings.length;j++)for(let k=0;k<4;k++){const u=(k+1)%4, A=rings[j-1],B=rings[j];
      b.quad(A[k],A[u],B[u],B[k],gold.turn([-.4*Math.sin(a)*(k<2?1:-1),.4*Math.cos(a)*(k<2?1:-1),k<2?1:-1]),[[0,0],[1,0],[1,1],[0,1]]);}
    const end=rings.at(-1);b.quad(...end,gold.turn([Math.cos(a),Math.sin(a),0]),[[0,0],[1,0],[1,1],[0,1]]);
  }
  const rim=Array.from({length:65},(_,i)=>gold.place([.952*Math.cos(TAU*i/64),.951*Math.sin(TAU*i/64),.04]));
  b.tube(rim,rim.map(()=>.124),{sides:8});
}

// A fossil eye, coiled like a shell. Its hollow is a sight line, not a doorway
// to another level. The striae continue over the crown onto the unworn back.
export function tideEye(b){
  const y=shoreHeight(EYE.x,EYE.z),half=Math.PI,turn=t=>-.28+t*(half+.56);
  // A flattened shell section, not a round pipe. The feldspar rim thins out
  // on the broken shoulder and broadens into two different eroded feet.
  function stone(t,r,d){
    const a=turn(t),si=Math.sin(a),co=Math.cos(a),eroded=.28*Math.sin(7.1*a+.5)+.16*Math.cos(13*a);
    const wide=1.24+.47*co*co+.24*Math.sin(3*a)+eroded-.58*Math.exp(-(((t-.71)/.051)**2));
    const depth=1.32+.55*co*co-.19*Math.sin(4.5*a);
    return [EYE.x+4.27*co+.49*Math.sin(2*a)+co*r*wide,
      y-.60+7.3*si+.64*Math.sin(2*a)+si*r*wide,
      EYE.z+.41*Math.sin(a*2.9)+depth*d-.17*r+.10*Math.cos(5*a+r)];
  }
  const profile=[[-.77,-.72],[-1,-.39],[-.97,.48],[-.70,.80],[-.60,.90],[-.49,.84],[.39,.82],[.47,.94],[.63,.95],[.84,.73],[1.0,.25],[.93,-.31],[.63,-.72],[.30,-.84]];
  const N=52;
  for(let i=0;i<N;i++)for(let j=0;j<profile.length;j++){
    const t=i/N,s=(i+1)/N,[r,d]=profile[j],[R,D]=profile[(j+1)%profile.length];
    const A=stone(t,r,d),B=stone(s,r,d),C=stone(s,R,D),E=stone(t,R,D),mid=stone((t+s)*.5,0,0);
    const k=.93+.062*Math.cos(j*2)+.065*Math.sin(2.6*t+j*.36);
    b.tint=[.47*k,.346*k,.53*k];
    b.quad(A,B,C,E,A.map((v,n)=>(v+C[n])*.5-mid[n]),[[t*4,j*.33],[s*4,j*.33],[s*4,(j+1)*.33],[t*4,(j+1)*.33]]);
  }
  // Both ends of the section are below the beach. Carve alternating nautili
  // and long tapering leaves into the broad face; each follows the fold in 3D.
  for(const side of [-1,1]){
    for(const [t0,span,bias] of [[.087,.038,.06],[.19,.050,-.02],[.324,.047,-.09],[.46,.063,.008],[.615,.057,.05],[.804,.055,-.02],[.925,.036,.05]]){
      const p=[],n=[];for(let j=0;j<=37;j++){
        const f=j/37,a=f*TAU*1.49-.33,R=.075+.925*f;
        p.push(stone(t0+Math.cos(a)*R*span,bias+.44*Math.sin(a)*R,side*(side>0?.862:.84)));n.push(.018+.09*f);}
      b.set({tint:[.575,.44,.60]});b.tube(p,n,{sides:7,capStart:true,capEnd:true});
      const stem=[];for(let j=0;j<=16;j++){const f=j/16;stem.push(stone(t0+span*(.25+f*1.28),-.56+.46*f+.085*Math.sin(f*6),side*(side>0?.872:.84)));}
      b.tube(stem,stem.map((_,i)=>.026+.057*Math.sin(Math.PI*i/16)),{sides:6,capStart:true,capEnd:true});
    }
  }
}

// Black roots folded round the pearly cleft. There are no walls or buildings.
export function rootFrame(b){
  const y=shoreHeight(ROOT.x,ROOT.z);
  for(const s of [-1,1])for(let j=0;j<4;j++){
    const jz=(j-1.5)*.32;
    const toe=s*(2.45+.29*j),bed=shoreHeight(ROOT.x+toe,ROOT.z+jz+.43);
    const pts=[[toe,bed-y-.55,jz+.43],[s*(1.93+.16*j),1.05,jz],[s*(1.87+.18*j),2.69,jz+.15],[s*(1.41+.08*j),4.43,jz-.14],[s*(.43+.13*j),5.66,jz+.05],[s*(-.29+.14*j),6.18+.23*j,jz-.27]];
    const p=curve(pts,4).map(([x,h,z])=>[x+ROOT.x,h+y,z+ROOT.z]);
    b.set({tint:j%2?[.14,.089,.132]:[.245,.145,.180]});b.tube(p,p.map((_,i)=>.018+.43*(1-i/(p.length-1))**.61),{sides:9,capStart:true,capEnd:true});
    if(j===0||j===3){
      const roots=Array.from({length:6},(_,i)=>{const t=i/5,x=ROOT.x+s*(2.27+t*1.79),z=ROOT.z+jz+t*(j===0?-.89:1.26)+.22*Math.sin(t*4);
        return [x,shoreHeight(x,z)+.38*(1-t)**2-.08*t,z];});
      b.tube(roots,[.24,.18,.13,.085,.043,.009],{sides:7,capStart:true,capEnd:true});
    }
  }
}
