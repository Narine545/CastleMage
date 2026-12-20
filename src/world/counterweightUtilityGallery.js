import { roundedPipePath, pipeSeatAtX } from './utilityPipeGeometry.js';
// Non-overlapping cells are derived from this union. The two open ends weld
// to the original valve bay: one east of the hatch, one behind the bend.
export const UTILITY = Object.freeze({
  rooms: [
    [5.78,23.20,-50.40,-46.40], // pressure main
    [10.80,23.20,-54.04,-50.40], // cistern and pump hall
    [19.48,23.20,-61.00,-54.04], // descending pipework; walking level stays flat
    [-1.46,19.48,-61.00,-57.40], // return gallery
    [-1.46,1.46,-57.40,-50.40], // reconnects to the valve bay
  ],
  basin: [11.20,15.57,-53.74,-51.10],
  pump: [16.0,17.55,-53.435,-52.265],
});

// The pump outlet rises before crossing the aisle and descends only at
// the perimeter. Low sections track the east and south masonry faces.
export const RETURN_PIPE = [
  [17.28,.80,-52.85],[17.71,.80,-52.85],[17.95,1.02,-53.03],
  [17.95,2.28,-53.38],[18.19,2.49,-53.73],[22.52,2.49,-53.73],
  [22.80,2.35,-53.95],[22.91,2.10,-54.17],[22.91,1.06,-54.51],
  [22.91,.96,-54.85],[22.91,.96,-60.34],[22.86,.96,-60.53],[22.68,.98,-60.70],
  [-1.12,1.03,-60.70],[-1.12,1.35,-50.28],
  [-1.08,1.54,-48.75],[-.97,1.72,-48.42],
];

export const inRect=(x,z,[a,b,c,d])=>x>=a && x<=b && z>=c && z<=d;

export function utilityCells() {
  const r=UTILITY.rooms;
  const xs=[...new Set([...r.flatMap(p=>p.slice(0,2)),UTILITY.basin[0],UTILITY.basin[1]])].sort((a,b)=>a-b);
  const zs=[...new Set([...r.flatMap(p=>p.slice(2)),-47.46,UTILITY.basin[2],UTILITY.basin[3]])].sort((a,b)=>a-b);
  const cells=[];
  const is=(i,j)=>i>=0&&j>=0&&i<xs.length-1&&j<zs.length-1&&r.some(q=>inRect((xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2,q));
  for(let i=0;i<xs.length-1;i++) for(let j=0;j<zs.length-1;j++) {
    if(!is(i,j)) continue;
    const a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1];
    const x=(a+b)/2,z=(c+d)/2;
    let west=!is(i-1,j),north=!is(i,j+1);
    if(a===5.78 && z>=-50.40 && z<=-47.46) west=false;
    if(d===-50.40 && a>=-1.46 && b<=1.46) north=false;
    cells.push({rect:[a,b,c,d],west,east:!is(i+1,j),south:!is(i,j-1),north,
      basin:inRect(x,z,UTILITY.basin)});
  }
  return cells;
}

export function buildUtilityGallery(b,X,floor,addLight,lanterns) {
  const {cwServiceMasonry:masonry,cwCisternStone:cistern,cwTreads:stone,cwPipeBronze:bronze,cwPipeIron:iron,cwRibs:trim,cwSumpWater:water}=b;
  const box=(g,x,y,z,w,h,d,uv=1.55,bevel=0)=>g.addBox(X+x,floor+y,z,w,h,d,0,uv,bevel);
  const P=(x,y,z)=>[X+x,floor+y,z];
  const sheet=(g,a,d,c,e,y)=>g.addQuad(P(a,y,c),P(d,y,c),P(d,y,e),P(a,y,e),[0,1,0],[[0,0],[1,0],[1,1],[0,1]]);
  const roof=3.12;
  const edges=new Map();
  const edge=(axis,at,sign,a,d)=>{
    const key=`${axis}:${at}:${sign}`;
    if(!edges.has(key)) edges.set(key,{axis,at,sign,runs:[]});
    edges.get(key).runs.push([a,d]);
  };
  for(const cell of utilityCells()) {
    const [a,d,c,e]=cell.rect;
    const depth=cell.basin?1.46:0;
    (depth?cistern:stone).addQuad(P(a,-depth,c),P(d,-depth,c),P(d,-depth,e),P(a,-depth,e),[0,1,0]);
    masonry.addQuad(P(a,roof,c),P(d,roof,c),P(d,roof,e),P(a,roof,e),[0,-1,0]);
    if(cell.west) edge('x',a,-1,c,e);
    if(cell.east) edge('x',d,1,c,e);
    if(cell.south) edge('z',c,-1,a,d);
    if(cell.north) edge('z',e,1,a,d);
  }
  for (const {axis,at,sign,runs} of edges.values()) {
    const merged=[];
    for (const run of runs.sort((a,b)=>a[0]-b[0])) {
      const last=merged.at(-1);
      if(last&&Math.abs(last[1]-run[0])<1e-8) last[1]=run[1];
      else merged.push([...run]);
    }
    for(const [a,d] of merged) {
      const center=(a+d)/2;
      if(axis==='x') box(masonry,at+sign*.18,roof/2,center,.36,roof+.16,d-a);
      else box(masonry,center,roof/2,at+sign*.18,d-a,roof+.16,.36);
    }
  }
  function pit(rect,depth,lip) {
    const [a,d,c,e]=rect;
    for(const x of [a-.10,d+.10]) box(cistern,x,-depth/2-.025,(c+e)/2,.20,depth-.05,e-c);
    for(const z of [c-.10,e+.10]) box(cistern,(a+d)/2,-depth/2-.025,z,d-a,depth-.05,.20);
    const g=trim;
    for(const x of [a,d]) box(g,x,lip/2,(c+e)/2,.16,lip,e-c+.16,.82,.009);
    for(const z of [c,e]) box(g,(a+d)/2,lip/2,z,d-a-.16,lip,.16,.82,.009);
  }
  pit(UTILITY.basin,1.46,.28);
  sheet(water,...UTILITY.basin,-.79);
  const pipe=(g,pts,r,capEnds=true)=>g.addSweptTube(roundedPipePath(pts).map(p=>P(...p)),r,{sides:14,smooth:true,capEnds});
  const band=(a,d,r)=>bronze.addStrut(P(...a),P(...d),r,r,14,.55);
  function ceilingHanger(x,y,z) {
    iron.addStrut(P(x,y,z),P(x,3.116,z),.026,.026,8);
    box(iron,x,3.09,z,.25,.068,.19,.70,.008);
    for(const dx of [-.084,.084]) iron.addLathe(X+x+dx,floor+3.04,z,[[.027,0],[.027,.044]],6);
  }

  // Supply and discharge share the two older bronze mains. The upper main
  // feeds the open cistern; the lower takes water from the pump manifold.
  pipe(bronze,[[5.53,2.27,-50.04],[11.72,2.27,-50.04],[12.05,2.27,-50.10],[12.23,2.23,-50.33],[12.23,1.98,-51.22],[12.23,.55,-51.52],[12.23,.36,-51.78]],.148,false);
  // A curved stream makes the high feed's destination readable even from
  // the gallery. It uses the same animated water shader as the fountain.
  const stream=Array.from({length:9},(_,i)=>{
    const t=i/8;
    return P(12.23,.38-.52*t-.67*t*t,-51.76-.51*t);
  });
  b.cwSumpJet.addSweptTube(stream,.050,{sides:8,smooth:true,capEnds:false,radiusEnd:.033});
  for(const xx of [6.42,8.81,10.39]) {
    band([xx-.055,2.27,-50.04],[xx+.055,2.27,-50.04],.195);
    ceilingHanger(xx,2.42,-50.04);
  }
  // Cistern feed appears below both removable inspection grilles rather
  // than terminating inside either shaft.
  pipe(iron,[[2.51,-.85,-49.08],[4.11,-.85,-49.08],[7.99,-.91,-49.08],[10.86,-1.02,-49.08],
    [11.22,-1.07,-49.37],[11.78,-1.11,-51.28],[12.01,-1.12,-51.74]],.139);
  // Branch terminates inside one bronze tee body around the iron collector.
  band([3.67,-.85,-49.08],[4.07,-.85,-49.08],.169);
  for(const x of [3.68,4.06]) band([x-.032,-.85,-49.08],[x+.032,-.85,-49.08],.184);
  band([3.87,-.72,-49.08],[3.87,-.61,-49.08],.104);
  // Pump plinth and cast barrel beside the cistern, with separate suction
  // and outlet connections. The outlet turns into the return gallery.
  box(trim,16.75,.19,-52.85,1.55,.38,1.17,1.1,.035);
  for(const x of [16.38,17.12]) {
    box(iron,x,.52,-52.85,.16,.28,.76,.79,.015);
    band([x-.067,.80,-52.85],[x+.067,.80,-52.85],.43);
  }
  band([16.12,.80,-52.85],[17.38,.80,-52.85],.34);
  // Handwheel, spindle and bolted pump cover, visible from the service aisle.
  iron.addStrut(P(16.77,.84,-52.70),P(16.77,.84,-52.20),.049,.049,10);
  const wh=(i,r)=>P(16.77+r*Math.cos(i),.84+r*Math.sin(i),-52.24);
  bronze.addSweptTube(Array.from({length:25},(_,i)=>wh(i*Math.PI/12,.35)),.024,{sides:8,smooth:true});
  for(let i=0;i<5;i++) iron.addStrut(wh(i*Math.PI*.4,.045),wh(i*Math.PI*.4,.345),.016,.016,7);
  pipe(bronze,[[15.04,-1.10,-52.85],[15.59,-1.10,-52.85],[15.83,-.91,-52.85],[15.99,.62,-52.85],[16.21,.80,-52.85]],.135);
  pipe(bronze,[[5.53,1.72,-49.89],[15.65,1.72,-49.89],[16.61,1.72,-49.89],[16.89,1.63,-50.12],[16.89,1.27,-52.59],[16.89,1.05,-52.85]],.099);
  for(const x of [8.04,10.76,13.24,15.68]) {
    band([x-.045,1.72,-49.89],[x+.045,1.72,-49.89],.136);
    ceilingHanger(x,1.83,-49.89);
  }
  pipe(bronze,RETURN_PIPE,.116);
  ceilingHanger(19.68,2.59,-53.73);
  ceilingHanger(21.51,2.59,-53.73);
  for(const z of [-55.40,-57.30,-59.15]) {
    band([22.91,.96,z-.045],[22.91,.96,z+.045],.153);
    iron.addStrut(P(22.91,.96,z),P(23.20,.96,z),.025,.025,6);
    box(iron,23.18,.96,z,.06,.17,.17,.62,.012);
  }
  band([-.97,1.72,-48.50],[-.97,1.72,-48.31],.145);
  for(const x of [1,4.8,8.6,12.4,16.2,20]) {
    const [a,d]=pipeSeatAtX(RETURN_PIPE.slice(12,14),x,.085);
    band(a,d,.154);
    const y=(a[1]+d[1])/2,z=(a[2]+d[2])/2;
    iron.addStrut(P(x,y,z),P(x,y,-61),.026,.026,6);
    box(iron,x,y,-60.981,.18,.17,.055,.62,.008);
  }
  for(const x of [7.3,10.0,18.8,21.4]) box(trim,x,roof-.1,-48.40,.22,.20,4,1.37,.01);
  for(const x of [3,8,13,18]) box(trim,x,roof-.1,-59.20,.22,.20,3.60,1.37,.01);
  for(const [x,z] of [[6.48,-47.80],[12.61,-46.64],[18.92,-46.64],[14.85,-51.74],[17.89,-52.64],[22.93,-56.24],[18.0,-60.68],[12.0,-60.68],[6.0,-60.68],[.96,-55.90]]) {
    iron.addStrut(P(x,2.68,z),P(x,3.115,z),.023,.023,7);
    iron.addLathe(X+x,floor+2.64,z,[[.14,0],[.14,.018],[.043,.13]],8);
    iron.addLathe(X+x,floor+2.27,z,[[.054,0],[.129,.049],[.14,.077]],8);
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3, dx=.113*Math.cos(a), dz=.113*Math.sin(a);
      iron.addStrut(P(x+dx,2.33,z+dz),P(x+dx,2.65,z+dz),.013,.013,6);
    }
    lanterns.push(P(x,2.37,z));
    addLight(x,floor+2.30,z,8.1,1,.74,.48,4.7,.021);
  }
  addLight(13.55,floor+1.10,-52.25,6.4,.56,.72,.64,1.21,.009);

}
