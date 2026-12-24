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
