// Outside faces at the three roof junctions. No double-sided hack: the reveal
// at the rose, verge under the slate and cheeks of the chimney have thickness.
const UP=[0,1,0];
export function porchApron(b,half,abut,toEave,eaveY) {
  const high=eaveY+.66, run=abut-toEave;
  const point=(x,z)=>[x,eaveY+(z-toEave)/run*(high-eaveY),z];
  b.chancelSlate.addQuad(point(-half,toEave),point(half,toEave),point(half,abut),point(-half,abut),UP,
    [[-half/1.7,0],[half/1.7,0],[half/1.7,.62],[-half/1.7,.62]]);
  for(const s of [-1,1]){
    const x=s*half;
    b.corrStone.addTri([x,eaveY,toEave],[x,eaveY,abut],point(x,abut),[s,0,0]);
  }
  for(let x=-half+.4;x<half;x+=.78){
    const A=point(x,toEave+.05),B=point(x,abut-.025);
    b.obsCopper.addStrut(A,B,.018,.018,6,.56);
  }
  // Folded lead upstand lets rain run away from the tall keep wall.
  b.obsCopper.addBox(0,high+.058,abut-.016,2*half,.15,.050,0,1.32,.01);
}

export function roseGable(b,cons,roof,base,n) {
  const {NORTH_Z:z,HALF_W:w}=cons,front=z+.21,r=1.18,cy=6.72;
  const pts=Array.from({length:33},(_,i)=>[-r*Math.cos(i*Math.PI/32),r*Math.sin(i*Math.PI/32)]);
  const glazing=Array.from({length:n+1},(_,i)=>[-w+2*w*i/n,roof(-w+2*w*i/n)]);
  // Sample BOTH existing polylines, including every glazing seam and every
  // stone of the rose. Interpolate along chords; never leave a curved sliver.
  const interpolate=(arr,x)=>{
    const j=arr.findIndex(q=>q[0]>=x);if(j<=0)return arr[j<0?arr.length-1:0][1];
    const [a,h]=arr[j-1],[c,k]=arr[j];return h+(x-a)/(c-a)*(k-h);
  };
  const xs=[...new Set([...glazing,...pts].map(q=>Math.round(q[0]*1e8)/1e8))].sort((a,c)=>a-c);
  for(let i=1;i<xs.length;i++){
    const x=xs[i-1],u=xs[i],ya=interpolate(glazing,x),yb=interpolate(glazing,u);
    const inside=(x+u)*.5>-r&&(x+u)*.5<r, a=interpolate(pts,x),c=interpolate(pts,u);
    for(const [depth,sign,mat] of [[z,-1,b.consStone],[front,1,b.corrStone]]) {
      const skin=(h,k,H,K)=>mat.addQuad([x,h,depth],[u,k,depth],[u,K,depth],[x,H,depth],[0,0,sign],[[x/2.5,h/1.5],[u/2.5,k/1.5],[u/2.5,K/1.5],[x/2.5,H/1.5]]);
      if(inside){skin(base,base,cy-a,cy-c);skin(cy+a,cy+c,ya,yb);}
      else skin(base,base,ya,yb);
    }
    b.dressed.addQuad([x,ya,z],[u,yb,z],[u,yb,front],[x,ya,front],UP);
    if(inside)for(const s of [-1,1]){
      const A=cy+s*a,B=cy+s*c;
      b.dressed.addQuad([x,A,z],[u,B,z],[u,B,front],[x,A,front],[-(x+u)/2,-s*(a+c)/2,0]);
    }
  }
  for(const side of [-1,1])b.corrStone.addQuad([w*side,base,z],[w*side,base,front],[w*side,roof(w),front],[w*side,roof(w),z],[side,0,0]);
  // One actual round leaded light, with a drip mould on each side. The
  // aperture stays sealed even in the transparent parts of the glass shader.
  const ring=(R,Z)=>Array.from({length:64},(_,i)=>[R*Math.cos(i*Math.PI/32),cy+R*Math.sin(i*Math.PI/32),Z]);
  const mid=(front+z)*.5,glass=ring(r,mid),uv=p=>[.5+.469*p[0]/r,.5+.469*(p[1]-cy)/r];
  for(let i=0;i<64;i++){
    const p=glass[i],q=glass[(i+1)%64];b.glassRose.addTri([0,cy,mid],p,q,[0,0,-1],[[.5,.5],uv(p),uv(q)]);
  }
  for(const [Z,m] of [[front,b.dressed],[z,b.consVerdigris]])m.addSweptTube(ring(r+.042,Z),.077,{sides:8,closed:true,smooth:true});
  b.consVerdigris.addSweptTube(ring(r-.014,mid),.030,{sides:6,closed:true,smooth:true});
}

export function chimneyShoulder(b,xc,zWall,side,G) {
  const wall=G.WALL_T,stack=1.85+.78-1.35/2,w=2.60;
  const P=(u,h,d)=>[xc+u,h,zWall+side*d];
  // The hood is on the room side and the tall stack is outboard. Bond the
  // two with a full masonry saddle, from the foundation to its lead flashing.
  const outer=G.WALL_T+.35, pitch=(G.APEX_Y+.58-G.EAVE_Y-.38)/(G.HW+outer);
  const h=d=>G.EAVE_Y+.38+(outer-wall)*pitch-(d-wall)*.25;
  for(const s of [-1,1])b.ghStone.addQuad(P(s*w,G.ABYSS_Y,wall),P(s*w,G.ABYSS_Y,stack),P(s*w,h(stack),stack),P(s*w,h(wall),wall),[s,0,0],[[0,-12],[(stack-wall)/2.6,-12],[(stack-wall)/2.6,4.1],[0,4.3]]);
  b.ghRoofSlate.addQuad(P(-w,h(wall),wall),P(w,h(wall),wall),P(w,h(stack),stack),P(-w,h(stack),stack),UP);
  b.necroWroughtIron.addBox(xc,h(stack)+.06,zWall+side*(stack-.012),w*2+.055,.16,.065,0,.79,.012);
  // Lintels and a real blind back to the recess below the weather roof.
  b.ghStone.addQuad(P(-1.92,3.23,wall),P(1.92,3.23,wall),P(1.92,h(wall),wall),P(-1.92,h(wall),wall),[0,0,side]);
}

export function hallEaves(b,G,side) {
  const x0=G.X1-G.WALL_T-.2,x1=G.X0+G.WALL_T+.2,wz=G.Z_MID+side*(G.HW+G.WALL_T),edge=wz+side*.35;
  const lip=G.EAVE_Y+.38,bed=G.EAVE_Y+.24, slope=(G.APEX_Y+.58-lip)/(G.HW+G.WALL_T+.35);
  const quad=(g,x0,x1,y,z,h,Z,n)=>g.addQuad([x0,y,z],[x1,y,z],[x1,h,Z],[x0,h,Z],n,[[x0/2.4,y],[x1/2.4,y],[x1/2.4,y+.19],[x0/2.4,y+.19]]);
  const xc=(G.X1+G.X0)/2,w=2.60;
  for(const [a,c,hasShoulder] of [[x0,xc-w,false],[xc-w,xc+w,true],[xc+w,x1,false]]){
    const Z=hasShoulder?wz:edge,H=lip+Math.abs(Z-edge)*slope;
    b.ghRoofSlate.addQuad([a,H,Z],[c,H,Z],[c,G.APEX_Y+.58,G.Z_MID],[a,G.APEX_Y+.58,G.Z_MID],UP,
      [[a/2.8,Math.abs(Z-edge)/2.4],[c/2.8,Math.abs(Z-edge)/2.4],[c/2.8,4.4],[a/2.8,4.4]]);
    if(!hasShoulder){
      quad(b.dressed,a,c,lip,edge,bed,edge,[0,0,side]);quad(b.ghStone,a,c,bed,edge,bed,wz,[0,-1,0]);
    }
  }
  for(const [x,sign] of [[x0,-1],[x1,1]]){
    const innerZ=G.Z_MID+side*G.HW,ridge=G.APEX_Y+.58;
    const P=(h,z)=>[x,h,z],innerH=lip+1.25*slope;
    b.ghStone.addQuad(P(bed,edge),P(lip,edge),P(innerH,innerZ),P(bed,innerZ),[sign,0,0]);
    b.ghStone.addQuad(P(bed,innerZ),P(innerH,innerZ),P(ridge,G.Z_MID),P(G.APEX_Y+.18,G.Z_MID),[sign,0,0]);
    const inset=x-sign*.21;
    b.ghStone.addQuad([inset,bed,innerZ],P(bed,innerZ),P(G.APEX_Y+.18,G.Z_MID),[inset,G.APEX_Y+.18,G.Z_MID],[0,-1,0]);
  }
}

// The roof clears the extrados of the ribs, not merely their centreline. The
// former straight pitch sliced the middle third of each curved rib in half.
export function galleryCover(b,C,vault) {
  const w=C.X_MAX+.58,eave=C.SPRING_Y+.04,mid=C.Z_MID,wing=C.Z_S-.60,centre=C.STHROAT_Z1+.21;
  for(const [x,u,south] of [[-w,-7.4,wing],[-7.4,7.4,centre],[7.4,w,wing]]){
    const profile=[[south,eave]];
    for(let j=-8;j<=8;j++){
      const z=mid+C.HALF_D*j/8;
      profile.push([z+.13*j/8,vault(z)+.31]);
    }
    profile.push([C.Z_N+.60,eave]);
    const dist=(a,c)=>Math.hypot(c[0]-a[0],c[1]-a[1]);
    for(let j=1,v=0;j<profile.length;j++){
      const A=profile[j-1],B=profile[j],[z,y]=A,[Z,Y]=B,d=dist(A,B);
      b.obsCopper.addQuad([x,y,z],[u,y,z],[u,Y,Z],[x,Y,Z],[0,Z-z,y-Y],[[x/2.8,v],[u/2.8,v],[u/2.8,v+d/1.6],[x/2.8,v+d/1.6]]);
      const side=x===-w?-1:u===w?1:0;
      if(side){const X=side*(w-.02);
        const a=[X,eave,z],c=[X,eave,Z],d=[X,Y,Z],f=[X,y,z];
        b.corrStone.addTri(a,c,d,[side,0,0]);b.corrStone.addTri(a,d,f,[side,0,0]);
      }
      v+=d/1.6;
    }
  }
}

// Four stones lap around a real recessed flue. A dark bed is below the lip:
// seeing down a chimney must not mean seeing through the walls of the house.
export function fluePot(b,x,y,z,w,d) {
  const h=.18,t=.12;
  for(const s of [-1,1]){
    b.dressed.addBox(x+s*(w-t)/2,y+h/2,z,t,h,d,0,1.5,.014);
    b.dressed.addBox(x,y+h/2,z+s*(d-t)/2,w-2*t,h,t,0,1.5,.014);
  }
  b.soot.addBox(x,y+.008,z,w-2*t,.016,d-2*t,0,.48);
}

export function naveFlue(b,keepX,eave,ridge){
  const x=-4.68,w=1.18,d=1.78,at=X=>eave+(1-Math.abs(X)/keepX)*(ridge-eave);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]],rim=(pad,dy)=>corners.map(([sx,sz])=>{
    const X=x+sx*(w/2+pad);return [X,at(X)+dy,sz*(d/2+pad)];
  });
  const lower=rim(.15,.016),upper=rim(0,.19),head=upper.map(([X,,Z])=>[X,13.02,Z]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,dir=[corners[i][0]+corners[j][0],0,corners[i][1]+corners[j][1]];
    b.obsCopper.addQuad(lower[i],lower[j],upper[j],upper[i],UP);
    b.corrStone.addQuad(upper[i],upper[j],head[j],head[i],dir);
  }
  b.dressed.addBox(x,13.06,0,w+.15,.09,d+.15,0,1.7,.016);
  for(const z of [-.42,.42]){
    b.corrStone.addBox(x,13.32,z,.87,.45,.68,0,1.25,.01);
    fluePot(b,x,13.54,z,.97,.78);
  }
}
