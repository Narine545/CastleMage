// Four cutouts share one world material and static batch.
// Floor decals and the index are offset by only 3 mm from their support.
export function addCounterweightDecals(g, X, HW, brakeX, floorY, brakeZ) {
  const quad = (corners, normal, [u0, v0, u1, v1]) => g.addQuad(
    ...corners, normal, [[u0,v0],[u1,v0],[u1,v1],[u0,v1]],
  );
  const flat = (x,z,w,d,angle,uv) => {
    const c=Math.cos(angle),s=Math.sin(angle);
    const p=(a,b)=>[X+x+c*a-s*b,floorY+.003,z+s*a+c*b];
    const [u0,v0,u1,v1]=uv;
    g.addQuad(p(-w/2,-d/2),p(-w/2,d/2),p(w/2,d/2),p(w/2,-d/2),
      [0,1,0], [[u0,v1],[u0,v0],[u1,v0],[u1,v1]]);
  };
  // Foot sweep on the operator's side, outside the stone brake plinth.
  flat(brakeX+1.02,brakeZ+.27,.67,.93,-1.23,[.007,.991,.495,.43]);
  // A localized scatter under the west tool rack, clear of the brake trace.
  flat(-HW+.42,-41.17,.58,.79,.10,[.502,.991,.996,.43]);
  // Discarded tally slip in the back corner, tucked out of the walking line.
  flat(-HW+.46,-43.66,.74,.285,-.52,[530/1024,197/512,1004/1024,12/512]);
  // Front face of the fixed second step of the brake pedestal.
  const cx=X+brakeX, z=brakeZ+.273;
  quad([[cx-.21,floorY+.298,z],[cx+.21,floorY+.298,z],
    [cx+.21,floorY+.51,z],[cx-.21,floorY+.51,z]], [0,0,1], [.007,.012,.495,.404]);
}
