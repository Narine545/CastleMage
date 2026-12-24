// Offline placement gate. The envelope is solid (a ring for a mountain belt),
// so a room *inside* a crag fails even when none of its walls cut the rock skin.
export const SETBACK = 2; // metres outside the surveyed shell, also above/below closed rooms
const range = (values, c) => [Math.min(...values) - c, Math.max(...values) - c];
const nearest = (a, b) => Math.max(0, a, -b);
// Signed, conservative separation in plan. Take the AABB of ONE polygon;
// combining disconnected components could fill in the empty castle courtyard.
export function planGap({x, z, inner, outer}, outline) {
  const [a,b] = range(outline.map(p=>p[0]), x), [c,d] = range(outline.map(p=>p[1]), z);
  const near = Math.hypot(nearest(a,b), nearest(c,d));
  const far = Math.hypot(Math.max(-a,b), Math.max(-c,d));
  return Math.max(near - outer, inner > 0 ? inner - far : -Infinity);
}
export function roomGaps(scenery, locations) {
  return locations.filter(r => r.kind !== 'scenery' &&
      (r.top ?? Infinity) + SETBACK >= scenery.floor[0] && r.floor[0] - SETBACK <= scenery.top)
    .map(r=>({room:r.id, gap:Math.min(...r.outline.map(p=>planGap(scenery.radial, p)))}))
    .sort((a,b)=>a.gap-b.gap);
}

export function verifyShell(record, batch) {
  const {x,z,inner,outer} = record.radial;
  for (let i=0;i<batch.n*3;i+=3) {
    const [px,y,pz] = batch.pos.subarray(i,i+3);
    if (!(Math.hypot(px-x,pz-z) <= outer && y >= record.floor[0] && y <= record.top))
      throw Error(`${record.id}: vertex outside surveyed volume at ${[px,y,pz]}`);
  }
  if (!inner) return; // The outer cylinder is convex; the hole is not.
  for (let i=0;i<batch.m;i+=3) {
    const tri = Array.from(batch.idx.subarray(i,i+3), j => [batch.pos[j*3],batch.pos[j*3+2]]);
    if (planGap({x,z,inner:0,outer:inner},tri) < 0) throw Error(`${record.id}: face enters the surveyed inner radius`);
  }
}

// Conservative XZ distance to each projected triangle's box, not merely its
// vertices. Includes the slopes, not just the outline of the distant skyline.
export function mountainGap({radial}, mesh) {
  let gap=Infinity;
  for(let i=0;i<mesh.m;i+=3){
    const plan=Array.from(mesh.idx.subarray(i,i+3),k=>[mesh.pos[3*k],mesh.pos[3*k+2]]);
    gap=Math.min(gap,planGap(radial,plan));
  }
  return gap;
}

// The buried shoulder is hollow. Testing it as a solid bounding cylinder
// would condemn every room under its roof. Test each actual face's AABB in
// height and plan instead; keep the irregular plan of the lake, not its box.
function boxHitsPolygon(x0,x1,z0,z1,poly) {
  // A boundary edge in the box, or the whole box inside the polygon.
  let inside=false;
  for(let i=0;i<poly.length;i++){
    const [x,z]=poly[i],[a,b]=poly[(i+1)%poly.length];
    let t0=0,t1=1;
    for(const [v,d,lo,hi] of [[x,a-x,x0,x1],[z,b-z,z0,z1]]){
      if(Math.abs(d)<1e-9){if(v<lo||v>hi){t1=-1;break;}}
      else {const s=(lo-v)/d,t=(hi-v)/d;t0=Math.max(t0,Math.min(s,t));t1=Math.min(t1,Math.max(s,t));}
    }
    if(t0<=t1)return true;
    if((z>z0)!==(b>z0) && x0<x+(a-x)*(z0-z)/(b-z))inside=!inside;
  }
  return inside;
}
export function verifyBuriedCover(mesh, locations) {
  const rooms=locations.filter(r=>r.kind!=='scenery').flatMap(r=>r.outline.map(poly=>({
    r,poly,x:range(poly.map(p=>p[0]),0),z:range(poly.map(p=>p[1]),0)})));
  for(let i=0;i<mesh.indices.length;i+=3){
    const q=mesh.indices.slice(i,i+3).map(k=>mesh.positions.slice(3*k,3*k+3));
    const [[x0,x1],[y0,y1],[z0,z1]]=[0,1,2].map(k=>range(q.map(p=>p[k]),0));
    for(const {r,poly,x,z} of rooms){
      if(y1<r.floor[0]-.05||y0>(r.top??Infinity)+.05||x1<x[0]-.05||x0>x[1]+.05||z1<z[0]-.05||z0>z[1]+.05)continue;
      if(boxHitsPolygon(x0-.05,x1+.05,z0-.05,z1+.05,poly))throw Error(`Buried rock at face ${i/3} enters ${r.id}`);
    }
  }
}
