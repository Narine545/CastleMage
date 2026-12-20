import { CW } from './counterweightState.js';

// Local chamber coordinates. A right-angle return keeps the service area
// distinct from the long stair tunnel, and prevents a view into the void.
export const SERVICE = Object.freeze({
  throat: .93, half: 1.46, south: -50.40, turn: -47.46, east: 5.78,
  hatch: [2.74,4.10,-49.67,-48.46],
});

export function serviceWalkable(x,z,r=.28) {
  const S=SERVICE;
  // The turn is the union of two passages, not two individually inset boxes.
  return z>=S.south+r && x>=-S.half+r && x<=S.east-r &&
    ((x<=S.half-r && z<=CW.END-.96-r) || z<=S.turn-r ||
      (x<=S.half && z<=S.turn-Math.sqrt(Math.max(0,r*r-(S.half-x)**2))) ||
      (z<=CW.END+r && Math.abs(x)<=S.throat-r));
}

export function buildCounterweightService(b,box,floor,addLight,addLamp) {
  const S=SERVICE, X=CW.X, roof=floor+3.12;
  const {cwServiceMasonry:wall,cwRibs:trim,cwTreads:stone,cwIron:iron,cwBronze:bronze,cwGrate:grate}=b;
  const slab=(mat,x0,x1,z0,z1,top,depth,uv=1.5)=>
    mat.addBox(X+(x0+x1)/2,top-depth/2,(z0+z1)/2,x1-x0,depth,z1-z0,0,uv,0);
  const [gx0,gx1,gz0,gz1]=S.hatch;
  slab(stone,-S.half,S.half,S.south,CW.END-.96,floor,.28);
  for(const rect of [[S.half,gx0,S.south,S.turn],[gx1,S.east,S.south,S.turn],
    [gx0,gx1,S.south,gz0],[gx0,gx1,gz1,S.turn]]) slab(stone,...rect,floor,.28);
  // 1.2 m deep inspection pit. Alpha-cut bars reveal the lined shaft below;
  // a fitted iron rim is real geometry, while the hatch stays walkable.
  slab(wall,gx0,gx1,gz0,gz1,floor-1.20,.25);
  for(const x of [gx0-.105,gx1+.105]) box(wall,x,floor-.63,(gz0+gz1)/2,.21,1.20,gz1-gz0,1.15);
  for(const z of [gz0-.105,gz1+.105]) box(wall,(gx0+gx1)/2,floor-.63,z,gx1-gx0,1.20,.21,1.15);
  for(const x of [gx0,gx1]) box(iron,x,floor+.025,(gz0+gz1)/2,.105,.07,gz1-gz0+.105,.72);
  for(const z of [gz0,gz1]) box(iron,(gx0+gx1)/2,floor+.025,z,gx1-gx0-.105,.07,.105,.72);
  grate.addQuad([X+gx0,floor+.017,gz0],[X+gx1,floor+.017,gz0],
    [X+gx1,floor+.017,gz1],[X+gx0,floor+.017,gz1],[0,1,0],[[0,0],[1,0],[1,1],[0,1]]);
  // Opposite corners of the wall loop. Their outside mass is buried.
  const y=(roof+floor)/2,h=roof-floor+.16;
  const solid=(x,y,z,w,h,d,uv)=>wall.addBox(X+x,y,z,w,h,d,0,uv,0);
  solid(-S.half-.18,y,(S.south+CW.END-.96)/2,.36,h,CW.END-.96-S.south,1.65);
  solid(S.half+.18,y,(S.turn+CW.END-.96)/2,.36,h,CW.END-.96-S.turn,1.65);
  solid((-S.half+S.east)/2,y,S.south-.18,S.east+S.half,h,.36,1.65);
  solid((S.half+S.east)/2,y,S.turn+.18,S.east-S.half,h,.36,1.65);
  // End-wall air vent: actual opening through the facing, with a dark
  // blind pocket behind it and another cutout inside the dressed frame.
  const vz=-48.62, vw=.69, vy=floor+1.09, vh=.66;
  for(const [a,d] of [[S.south,vz-vw/2],[vz+vw/2,S.turn]])
    solid(S.east+.18,y,(a+d)/2,.36,h,d-a,1.65);
  for(const [a,d] of [[floor-.08,vy-vh/2],[vy+vh/2,roof+.08]])
    solid(S.east+.18,(a+d)/2,vz,.36,d-a,vw,1.65);
  solid(S.east+.39,vy,vz,.08,vh,vw,1.15);
  for(const dz of [-vw/2,vw/2]) box(iron,S.east-.024,vy,vz+dz,.054,vh+.095,.075,.56);
  for(const dy of [-vh/2,vh/2]) box(iron,S.east-.024,vy+dy,vz,.054,.074,vw-.075,.56);
  const vx=X+S.east-.033;
  grate.addQuad([vx,vy-vh/2,vz-vw/2],[vx,vy-vh/2,vz+vw/2],
    [vx,vy+vh/2,vz+vw/2],[vx,vy+vh/2,vz-vw/2],[-1,0,0],[[0,0],[1,0],[1,1],[0,1]]);
  slab(wall,-S.half,S.half,S.south,CW.END-.96,roof+.28,.28);
  slab(wall,S.half,S.east,S.south,S.turn,roof+.28,.28);
  for(const z of [-45.54,-47.20,-49.14]) {
    for(const s of [-1,1]) box(trim,s*(S.half-.065),y,z,.13,h,.20,1.18);
    box(trim,0,roof-.095,z,2*S.half,.19,.20,1.18);
  }
  for(const x of [2.20,5.12]) box(trim,x,roof-.10,(S.south+S.turn)/2,.20,.20,S.turn-S.south,1.12);
  const P=(x,y,z)=>[X+x,floor+y,z];
  // Twin bronze mains on the west wall, turning along the rear wall.
  for(const [py,r,shift] of [[2.27,.148,0],[1.72,.099,.15]]) {
    const x=-1.12+shift,z=-50.04+shift;
    bronze.addSweptTube([P(x,py,-45.11),P(x,py,z+.27),P(x+.045,py,z+.116),
      P(x+.132,py,z+.034),P(x+.27,py,z),P(5.53,py,z)],r,{sides:12,smooth:true});
    for(const zz of [-45.24,-46.56,-48.30]) {
      bronze.addStrut(P(x,py,zz-.047),P(x,py,zz+.047),r+.045,r+.045,12,.66);
      iron.addStrut(P(x,py,zz),P(-1.455,py,zz),.030,.030,6,.5);
    }
    for(const xx of [.20,2.12,4.64,5.49]) bronze.addStrut(P(xx-.048,py,z),P(xx+.048,py,z),r+.046,r+.046,12,.67);
  }
  function valve(x,z,y,sign) {
    const front=z+sign*.25;
    bronze.addStrut(P(x,y,z),P(x,y,front),.142,.072,12,.70);
    iron.addStrut(P(x,y,front),P(x,y,front+sign*.083),.041,.041,10,.43);
    const wheel=(a,r)=>P(x+Math.cos(a)*r,y+Math.sin(a)*r,front+sign*.09);
    bronze.addSweptTube(Array.from({length:25},(_,i)=>wheel(i*Math.PI/12,.224)),.026,{sides:8,smooth:true});
    for(let i=0;i<4;i++) bronze.addStrut(wheel(i*Math.PI/2+.45,.033),wheel(i*Math.PI/2+.45,.221),.018,.022,7,.56);
  }
  valve(1.31,-50.04,2.27,1);
  valve(4.50,-49.89,1.72,1);
  // A smaller downpipe visibly feeds the inspection channel beside the grate.
  bronze.addSweptTube([P(4.39,1.73,-49.89),P(4.39,.40,-49.89),P(4.36,-.30,-49.44),
    P(4.22,-.42,-49.39),P(3.87,-.42,-49.39)],.071,{sides:10,smooth:true});
  addLamp(1,S.half,floor+2.39,-46.56);
  addLamp(1,S.east,floor+2.43,-48.10);
  addLight(3.42,floor-.58,-49.07,2.15,.42,.69,.71,.49,.008);
}
