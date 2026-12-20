// One cutout atlas for traces of tending plants, each lying on its support.
const atlas = {
  leaf: [.008,.508,.492,.992],
  seeds: [.508,.508,.992,.992],
  ring: [.008,.008,.492,.492],
  soil: [.508,.008,.992,.492],
};

export function addConservatoryDecals(g, benchX, benchZ, benchY, offsetZ) {
  const stamp = (sprite,x,y,z,w,d,angle) => {
    const c=Math.cos(angle),s=Math.sin(angle);
    const p=(a,b)=>[x+c*a-s*b,y+.003,z+s*a+c*b];
    const [u0,v0,u1,v1]=atlas[sprite];
    g.addQuad(p(-w/2,-d/2),p(w/2,-d/2),p(w/2,d/2),p(-w/2,d/2),
      [0,1,0], [[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);
  };
  // Seed packet beside the watering can, on the accessible edge of the bench.
  stamp('seeds',benchX-.24,benchY,benchZ-1.09,.32,.31,.25);
  // A former saucer placement and a spill on the floor in front of the bench.
  stamp('ring',benchX-.93,0,benchZ+.54,.57,.55,-.30);
  stamp('soil',benchX-.86,0,benchZ+.96,.65,.47,-.45);
  // Fallen wet leaves outside two planters, not in the middle of the mosaic.
  stamp('leaf',-5.26,0,-13.21+offsetZ,.42,.39,-.88);
  stamp('leaf',5.19,0,-22.43+offsetZ,.30,.28,1.07);
}
