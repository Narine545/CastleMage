// Castle metalwork. A fire basket has a lined dish, iron petals and clinched
// rivets, not a gold stripe painted round a cone. The court keeps its stone
// bases; newels use a short socket and freestanding fires use a forged tripod.
const TAU=2*Math.PI;
export function fireBasket(b,fires,colliders,x,base,z,s=1,foot='tripod',tag='castle-brazier',plinthRadius=0) {
  const iron=b.fireIron||b.iron, bronze=b.cwPipeBronze||iron;
  const socket=foot!=='tripod', y=base+(socket?.16:.92)*s;
  const p=(a,r,h)=>[x+s*r*Math.cos(a),y+s*h,z+s*r*Math.sin(a)];
  const turn=(g,h,profile,n=16)=>g.addLathe(x,h,z,profile.map(([r,k])=>[r*s,k*s]),n,{smooth:true,uvScaleU:1.65,uvScaleV:.52});
  if(socket)turn(iron,base,[[.228,0],[.231,.043],[.146,.066],[.102,.111],[.113,.164]],12);
  else {
    for(let i=0;i<3;i++){
      const a=TAU*i/3+.24;
      iron.addSweptTube([p(a,.33,-.881),p(a,.315,-.79),p(a,.226,-.65),p(a,.114,-.30),p(a,.129,.018)],.028*s,{sides:6,smooth:true});
      iron.addLathe(...p(a,.332,-.92),[[.060*s,0],[.058*s,.023*s],[.029*s,.051*s]],8);
    }
    iron.addSweptTube(Array.from({length:15},(_,i)=>p(i*TAU/15+.24,.208,-.58)),.016*s,{sides:6,closed:true});
    turn(bronze,y-.033*s,[[.115,0],[.149,.021],[.151,.052],[.119,.072]],12);
  }
  turn(iron,y,[[.118,0],[.139,.055],[.237,.11],[.322,.199],[.353,.28],[.365,.302],
    [.367,.329],[.344,.345],[.324,.324],[.302,.272],[.20,.177],[.060,.124]],20);
  // Punched wind guard. Each sector rises into a curled leaf, with light and
  // space BETWEEN the leaves. The separate rolled lip does not cap the dish.
  for(let i=0;i<8;i++){
    const a=i*TAU/8+.12,tip=p(a+.045,.343,.429+(i%2)*.037),n=[Math.cos(a),.18,Math.sin(a)];
    for(const side of [-1,1]){
      const A=p(a,.369,.315),M=p(a,.374,.355),B=p(a+side*.16,.365,.317);
      bronze.addTri(A,B,M,n,[[.5,0],[side<0?0:1,0],[.5,.46]]);
      bronze.addTri(M,B,tip,n,[[.5,.46],[side<0?0:1,0],[.5,1]]);
      bronze.addTri(tip,B,M,n.map(q=>-q),[[.5,1],[side<0?0:1,0],[.5,.46]]);
    }
    const toe=p(a,.167,.064), knee=p(a,.331,.179), root=p(a,.362,.279);
    bronze.addSweptTube([toe,p(a,.242,.105),knee,root],s*.012,{sides:6,radiusEnd:s*.018,smooth:true});
    bronze.addStrut(p(a,.346,.268),p(a,.368,.268),.026*s,.017*s,8);
  }
  turn(b.ember,y,[[.296,.259],[.272,.275],[.106,.289],[.002,.285]],16);
  for(let i=0;i<14;i++){
    const a=i*2.40,r=.073*Math.sqrt(i),h=.265-.024*r;
    (b.necroWroughtIron||iron).addLathe(...p(a,r,h),[[.055*s,0],[.071*s,.018*s],[.043*s,.045*s],[.013*s,.054*s]],5,{rotY:a,scaleX:1.23,smooth:false});
  }
  fires.push({x,y:y+.306*s,z,scale:s,basket:true,draft:tag==='viaduct-brazier'?.86:tag==='necro-brazier'?.46:.20});
  colliders.push({type:'circle',x,z,r:Math.max(plinthRadius,.374*s),tag});
}

// Six matching consoles spring from the inner face of the three arch piers.
// Whole stones corbel out over the rail; neither a tall pedestal hidden in the
// railing nor a free-floating bowl. All six use the same section, handed in Z.
export function bridgeFire(b,fires,colliders,x,zc,side,halfWidth) {
  const wall=halfWidth+.16,centre=halfWidth-.32,at=(u,h,d)=>[x+u,h,zc+side*d];
  const prof=[[.02,.70,.16],[.09,.86,.20],[.20,1.03,.23],[.30,1.12,.25],[.32,1.18,.26],
    [.52,1.25,.28],[.68,1.29,.30],[.72,1.36,.32],[.72,1.405,.32]];
  // Six-sided bedstones: clip the two projecting corners like a half capital.
  const rim=([d,h,w])=>[[w,.04],[-w,.04],[-w,-d*.72],[-w*.62,-d],[w*.62,-d],[w,-d*.72]].map(([u,v])=>at(u,h,wall+v));
  for(let i=1;i<prof.length;i++){
    const lo=rim(prof[i-1]),hi=rim(prof[i]),g=i===4||i>=7?b.watchPanel:b.obsStone;
    for(let k=1;k<6;k++){
      const j=(k+1)%6,A=lo[k],B=lo[j],n=[(B[2]-A[2])*side,-.24,(A[0]-B[0])*side];
      g.addQuad(A,B,hi[j],hi[k],n);
    }
  }
  const cap=rim(prof.at(-1)),cen=at(0,1.405,centre);
  for(let k=0;k<6;k++)b.watchPanel.addTri(cen,cap[k],cap[(k+1)%6], [0,1,0],
    [cen,cap[k],cap[(k+1)%6]].map(([X,,Z])=>[(X-x)/.83,(Z-zc)/.83]));
  // Bound the full corbel at shoulder height as well as the bowl's rim.
  colliders.push({type:'box',minX:x-.32,maxX:x+.32,minZ:zc+Math.min(side*(wall-.72),side*wall),maxZ:zc+Math.max(side*(wall-.72),side*wall),tag:'viaduct-console'});
  fireBasket(b,fires,colliders,x,1.405,zc+side*centre,.89,'socket','viaduct-brazier');
}

// Five lights on a scrolled iron tripod: the necropolis pattern, also made in
// a shorter table size. All five candles sit in real drip pans.
export function candelabrum(iron,x,y,z,height=1.65,s=1,colliders=null) {
  const at=(a,r,h)=>[x+s*r*Math.cos(a),y+s*h,z+s*r*Math.sin(a)];
  const turn=(g,P,profile)=>g.addLathe(...P,profile.map(([r,h])=>[s*r,s*h]),8,{uvScaleV:.55});
  turn(iron,[x,y,z],[[.013,.12],[.046,.218],[.032,.265],[.020,.34],[.018,height*.44],[.04,height*.46],
    [.018,height*.49],[.017,height-.24],[.043,height-.195],[.017,height-.15],[.015,height-.035]]);
  for(let i=0;i<3;i++){
    const a=TAU*i/3+Math.PI/6;
    iron.addSweptTube([at(a,.032,.246),at(a,.115,.198),at(a,.145,.10),at(a,.215,.016)],.013*s,{sides:6,smooth:true});
    turn(iron,at(a,.215,0),[[.030,0],[.026,.014],[.014,.022]]);
  }
  iron.addSweptTube(Array.from({length:16},(_,i)=>at(TAU*i/16,.132,.14)),.008*s,{sides:5,closed:true});
  const candles=[];
  for(let i=0;i<5;i++){
    const a=i*Math.PI/2+Math.PI/4,arm=i!==4;
    if(arm)iron.addSweptTube([at(a,.024,height-.193),at(a,.089,height-.237),at(a,.199,height-.119),at(a,.21,height-.095)],.011*s,{sides:6,smooth:true});
    const q=at(a,arm?.21:0,height-(arm?.095:.035));
    turn(iron,q,[[.014,-.009],[.020,0],[.05,.017],[.058,.034],[.052,.039],[.034,.024]]);
    candles.push({x:q[0],y:q[1]+.024*s,z:q[2],h:(arm?.17:.22)*s,r:(arm?.021:.024)*s,halo:.23*s});
  }
  if(colliders)colliders.push({type:'circle',x,z,r:.263*s,tag:'iron-candelabrum'});
  return candles;
}
