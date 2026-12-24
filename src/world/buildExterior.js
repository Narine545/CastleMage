import { WARDS } from './exteriorState.js';
import { buildWard } from './castle/upperWard.js';
import { buildMountains } from './castle/mountains.js';
import { createRng } from '../utils/rng.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';

// An equal-area star catalogue on the celestial hemisphere. Each point is
// a tangent disc with a bounded angular radius, not a dot in longitude UVs.
export function starCatalogue(count=2150) {
  const rng=createRng(0x8bd427);
  return Array.from({length:count},(_,i)=> {
    const y=(i+.15+rng()*.7)/count;
    const t=i*2.399963229728653 + (rng()-.5)*.060;
    const q=Math.sqrt(1-y*y);
    return {dir:[q*Math.cos(t),y,q*Math.sin(t)], radius:.00066+.00128*rng()**5, warmth:rng(), flux:.17+.77*rng()**2};
  });
}
function buildStarField(scene,mat) {
  const g=new GeoBuilder('star-catalogue',null);
  for(const {dir:[x,y,z],radius,warmth,flux} of starCatalogue()) {
    const r=Math.hypot(x,z);
    const ax=z/r,az=-x/r, bx=y*az,by=z*ax-x*az,bz=-y*ax;
    const p=(a,b)=>[202*(x+radius*(ax*a+bx*b)),202*(y+radius*by*b),202*(z+radius*(az*a+bz*b))];
    g.addQuad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),[-x,-y,-z],[[0,0],[1,0],[1,1],[0,1]],
      [flux*(.70+.30*warmth),flux*(.82+.11*warmth),flux*(1-.22*warmth),1]);
  }
  const mesh=g.toMesh(scene,mat);
  mesh.infiniteDistance=true;
  mesh.alphaIndex=-100;
  return mesh;
}

/**
 * Build the star field, cloud relief, walled wards and crags beyond the walkable viaduct.
 */
export function buildExterior(scene, mats) {
  // 1. Infinite celestial night sky dome
  const skyDome = CreateSphere('skyDome', { diameter: 420, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene);
  skyDome.infiniteDistance = true;
  skyDome.material = mats.sky;
  skyDome.isPickable = false;
  const stars=buildStarField(scene,mats.stars);

  const silMesh = buildMountains().toMesh('mountain-folds', scene, mats.mountain);
  const towerMeshes = WARDS.map(site => buildWard(site).toMesh(site.id, scene, mats.upperWard));

  // 3. Distant flocks of nocturnal ravens silently circling the North-East spire & East Viaduct chasm!
  const ravens = [];
  for (const [fIdx, fx, fy, fz, count] of [[0, 9, 20.5, 40, 5], [1, 36, 13.5, 16.5, 4]]) {
    const flockPivot = new TransformNode(`ravenFlock_${fIdx}`, scene);
    flockPivot.position.set(fx, fy, fz);
    for (let i = 0; i < count; i++) {
      const rNode = new TransformNode(`raven_${fIdx}_${i}`, scene);
      rNode.parent = flockPivot;
      const rg = new GeoBuilder(`ravenWing_${fIdx}_${i}`, null);
      rg.setTint(0.08, 0.10, 0.16);
      // Deep wedge tail, bent wrists and separated outer primaries. Flex in the
      // vertex shader depends on distance from the shoulder; the body does not flap.
      rg.addStrut([0,.015,-.26],[0,.045,.21],.048,.077,7);
      rg.addStrut([0,.047,.18],[0,.062,.32],.076,.03,7);
      rg.addStrut([0,.063,.30],[0,.041,.419],.032,.004,6);
      rg.addQuad([-.045,.018,-.16],[.045,.018,-.16],[.085,.032,-.40],[0,.022,-.47],[0,1,0]);
      rg.addTri([0,.022,-.47],[-.085,.032,-.40],[-.045,.018,-.16],[0,1,0]);
      for(const side of [-1,1]){
        const p=(x,y,z)=>[side*x,y,z],nodes=[p(.05,.047,.15),p(.38,.130,.26),p(.67,.106,.13),p(.82,.04,-.01),p(.48,.022,-.12),p(.058,.010,-.15)];
        for(let k=1;k<nodes.length-1;k++)rg.addTri(nodes[0],nodes[k],nodes[k+1],[0,1,0]);
        for(let k=0;k<5;k++)rg.addTri(p(.46+k*.063,.054,.017+k*.011),p(.86-k*.045,.008,-.049-k*.057),p(.43+k*.061,.046,-.081+k*.020),[0,1,0]);
      }
      const rm = rg.toMesh(scene, mats.silhouette);
      if (rm) rm.parent = rNode;
      ravens.push({
        node: rNode,
        radius: (fIdx === 0 ? 7 : 5.5) + (i % 3) * 3.4,
        height: (i - (count - 1) * 0.5) * 1.35,
        angle: i * (Math.PI * 2 / count),
        speed: (fIdx === 0 ? 0.18 : -0.21) + (i % 2) * 0.05,
        flapPhase: i * 1.7 + fIdx * 2.1,
      });
    }
  }

  return { skyDome, stars, silMesh, towerMeshes, ravens };
}
