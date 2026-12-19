import { createRng } from '../utils/rng.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';

/**
 * Helper: sculpted distant silhouetted Gothic castle spire / turret with conical roof & optional lit amber window!
 */
function addCastleTower(gb, roofs, cx, cz, baseY, r, bodyH, spireH, litWindows = []) {
  gb.setTint(0.85, 0.90, 1.0);
  // Octagonal keep shaft with battlement parapet flare
  const bodyProf = [
    [r * 1.18, 0],
    [r, bodyH * 0.18],
    [r * .94, bodyH-8.1], [r*.99,bodyH-8.02], [r*.99,bodyH-7.70], [r*.937,bodyH-7.61],
    [r * .92, bodyH-2.1], [r*1.04,bodyH-1.62], [r*1.04,bodyH-1.46],
    [r * 1.16, bodyH - 0.8],
    [r * 1.16, bodyH],
  ];
  gb.addLathe(cx, baseY, cz, bodyProf, 8, { smooth: false, uvScaleU: 8, uvScaleV: 3.4 });
  // Tall needle-sharp Gothic conical slate spire
  roofs.addLathe(cx, baseY + bodyH, cz, [
    [r * 1.16, -.035], [r * 1.19, 0], [r*1.19,.13],
    [r * 0.62, spireH * 0.35],
    [r * 0.22, spireH * 0.75],
    [0.06, spireH],
  ], 8, { smooth: false, uvScaleU: 8, uvScaleV: 2.8, capBottom:false });
  roofs.addLathe(cx,baseY+bodyH+spireH,cz,[[.06,0],[r*.07,.25],[r*.065,.52],[.018,1.27]],8,
    {smooth:false,uvScaleV:.9,capBottom:false});
  // Corbels break the cornice silhouette without masking the slate eaves.
  for(let j=0;j<8;j++) {
    const a=(j+.5)*Math.PI/4, d=r*.927;
    gb.addBox(cx+Math.cos(a)*d,baseY+bodyH-1.51,cz+Math.sin(a)*d,
      r*.29,.94,r*.22,-a,1.4,.04);
  }
  gb.resetTint();

  // Exact interpolated outer shaft radius at local height y (strictly inside the stone drum, below the conical roof!)
  const radiusAtLocalY = (ly) => {
    for (let i = 0; i < bodyProf.length - 1; i++) {
      const [r0, y0] = bodyProf[i], [r1, y1] = bodyProf[i + 1];
      if (ly >= y0 && ly <= y1) {
        const t = (y1 > y0) ? (ly - y0) / (y1 - y0) : 0;
        return r0 + (r1 - r0) * t;
      }
    }
    return r * 0.92;
  };
  const step = (Math.PI * 2) / 8;
  const apothemCos = Math.cos(step * 0.5);

  // Tiny warm glowing amber lancet window pinpricks seated FLUSH on a flat octagonal drum face (never floating!)
  for (const [rawWy, rawAngle] of litWindows) {
    const wy = Math.min(rawWy, baseY + bodyH - 2.6); // strictly below battlement flare & conical roof!
    const ly = wy - baseY;
    if (ly < 2.0) continue;
    // Snap outward normal to the exact center of the nearest flat octagonal tower facet
    const facetAng = (Math.round(rawAngle / step - 0.5) + 0.5) * step;
    const faceR = radiusAtLocalY(ly) * apothemCos + 0.08;
    const nx = Math.cos(facetAng), nz = Math.sin(facetAng);
    const wx = cx + nx * faceR;
    const wz = cz + nz * faceR;
    const hw = Math.min(0.32, r * 0.11);
    const tx = -nz * hw, tz = nx * hw;
    const pts = [
      [wx - tx, wy - 0.68, wz - tz],
      [wx + tx, wy - 0.68, wz + tz],
      [wx + tx, wy + 0.68, wz + tz],
      [wx - tx, wy + 0.68, wz - tz],
    ];
    pts.push([wx,wy+1.16,wz]);
    const frame=pts.map(([x,y,z])=>[x+nx*.058,y,z+nz*.058]);
    gb.addSweptTube([frame[0],frame[1],frame[2],frame[4],frame[3]],.093,
      {sides:5,closed:true,uvScaleV:1.2});
    gb.addStrut([wx+nx*.058,wy-.66,wz+nz*.058],[wx+nx*.058,wy+.91,wz+nz*.058],.043,.043,5);
    const base=gb.vertexCount;
    for (const p of pts) {
      gb.positions.push(p[0], p[1], p[2]);
      gb.normals.push(nx, 0, nz);
      gb.uvs.push(0, 0);
      gb.colors.push(1, 0.72, 0.24, 0.0); // a = 0 -> glowing window
    }
    gb.pushTri(base, base + 1, base + 2, [nx, 0, nz]);
    gb.pushTri(base, base + 2, base + 3, [nx, 0, nz]);
    gb.pushTri(base+3,base+2,base+4,[nx,0,nz]);
  }
}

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
 * Build the celestial starry sky dome, distant silhouetted Gothic castle spires with glowing windows
 * (providing true 3D parallax through the arched windows!), jagged mountain crags, and circling ravens!
 */
export function buildExterior(scene, mats) {
  // 1. Infinite celestial night sky dome
  const skyDome = CreateSphere('skyDome', { diameter: 420, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene);
  skyDome.infiniteDistance = true;
  skyDome.material = mats.sky;
  skyDome.isPickable = false;
  const stars=buildStarField(scene,mats.stars);

  // 2. Silhouetted Gothic castle wings & distant mountain crags
  const sil = new GeoBuilder('exteriorSilhouettes', null);
  const towers=new GeoBuilder('skyline-masonry',null), roofs=new GeoBuilder('skyline-slate',null);

  // Adjacent castle spires outside the EAST & NORTH-EAST windows (real parallax as player walks!)
  // Keep central North line-of-sight (x ~ 0..6, z ~ 40) open AND keep the East Viaduct & Observatory corridor
  // (x in [14, 48], z in [-21, -3]) wide open over the abyssal moonlit chasm!
  // All tower drums start deep in the abyss (baseY = -48) and rise past their glowing window height below the cone eaves!
  addCastleTower(towers,roofs, 34, 18, -48, 3.8, 61, 18, [[8.8, Math.PI * 1.18]]); // The lone glowing amber window referenced in telescope lore!
  addCastleTower(towers,roofs, 48, 22, -48, 2.9, 55, 16, []);
  addCastleTower(towers,roofs, 64, -22, -48, 4.4, 64, 22, [[11.5, Math.PI * 0.92]]);
  addCastleTower(towers,roofs, 58, 34, -48, 5.2, 68, 25, [[14.8, Math.PI * 1.25]]);
  // Distant curtain wall & peaked gable roof far beyond the Observatory chasm
  towers.setTint(0.8, 0.85, 0.95);
  towers.addBox(64, -18, 6, 4.5, 48, 28, 0.08, 4.0, 0);
  // Distant North-West bell-tower flanking the moonlit vista
  addCastleTower(towers,roofs, -22, 46, -48, 4.6, 66, 26, [[13.5, -Math.PI * 0.38], [6.5, -Math.PI * 0.38]]);
  addCastleTower(towers,roofs, -15, 50, -48, 2.6, 56, 16, []);
  // Far North-East needle spire
  addCastleTower(towers,roofs, 22, 56, -48, 4.2, 68, 26, [[15.5, -Math.PI * 0.56]]);
  // Distant Southern, South-West & West castle turrets (relocated far West of the Great Hall at x=-24..-56!)
  addCastleTower(towers,roofs, -34, -48, -48, 4.0, 62, 22, [[10.0, 0.72]]);
  // Keep the southern skyline tower behind the new crypt, not inside it.
  addCastleTower(towers,roofs, 18, -79, -48, 4.4, 64, 24, [[12.0, 2.05], [6.0, 2.05]]);
  addCastleTower(towers,roofs, -84, -18, -48, 4.2, 66, 22, [[10.5, 0.12]]);
  addCastleTower(towers,roofs, -74, 22, -48, 3.8, 62, 20, [[9.0, -0.45]]);
  addCastleTower(towers,roofs, 52, -42, -48, 3.4, 60, 18, [[8.5, 2.1]]);
  sil.resetTint();

  // Sloped massifs with continuous normals, not a ring of flat panels.
  // The two profiles use different phases so their summits do not track.
  const addRidge = (radius, baseH, amp, phase, tint) => {
    sil.setTint(...tint);
    const count=192, rings=[[-55,-80],[-37,-25],[-18,-10],[-7,-3],[0,0]];
    const crest=a=>baseH+amp*(.54*Math.sin(a*5+phase)+.29*Math.cos(a*9-1.7*phase)
      +.20*Math.sin(a*17+2.3*phase)+.085*Math.cos(a*37-1.1*phase));
    const point=(a,j)=>{
      const [offset,drop]=rings[j];
      const spur=Math.sin(a*11+phase)*3.8+Math.sin(a*23-phase)*1.5;
      const rr=radius+offset+spur*(j===0?.3:1);
      const y=crest(a)+drop+(j===0?0:Math.sin(a*19+j*.86)*1.35*(4-j)/3);
      return [Math.cos(a)*rr,y,Math.sin(a)*rr];
    };
    const first=sil.vertexCount, repeat=Math.round(2*Math.PI*radius/23);
    for(let j=0;j<rings.length;j++) for(let i=0;i<=count;i++) {
      const a=i/count*2*Math.PI, h=2*Math.PI/count;
      const p=point(a,j), l=point(a-h,j), r=point(a+h,j);
      const low=point(a,Math.max(0,j-1)), high=point(a,Math.min(rings.length-1,j+1));
      const u=r.map((v,k)=>v-l[k]), v=high.map((v,k)=>v-low[k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      sil.addVertex(...p,...n,i/count*repeat,(p[1]+rings[j][0]*.46)/20);
    }
    for(let j=0;j<rings.length-1;j++) for(let i=0;i<count;i++) {
      const a=first+j*(count+1)+i, b=a+count+1, t=(i+.5)/count*2*Math.PI;
      const inward=[-Math.cos(t),.2,-Math.sin(t)];
      sil.pushTri(a,a+1,b+1,inward);sil.pushTri(a,b+1,b,inward);
    }
    sil.resetTint();
  };
  addRidge(173,9.0,14.5,1.19,[.91,.95,1.0]);
  addRidge(108,1.4,8.1,2.66,[.80,.88,1.0]);

  const silMesh = sil.toMesh(scene, mats.silhouette);
  const towerMeshes=[towers.toMesh(scene,mats.skylineStone),roofs.toMesh(scene,mats.skylineSlate)];

  // 3. Distant flocks of nocturnal ravens silently circling the North-East spire & East Viaduct chasm!
  const ravens = [];
  for (const [fIdx, fx, fy, fz, count] of [[0, 14, 15.5, 36, 6], [1, 25, 9.5, 2.5, 5]]) {
    const flockPivot = new TransformNode(`ravenFlock_${fIdx}`, scene);
    flockPivot.position.set(fx, fy, fz);
    for (let i = 0; i < count; i++) {
      const rNode = new TransformNode(`raven_${fIdx}_${i}`, scene);
      rNode.parent = flockPivot;
      const rg = new GeoBuilder(`ravenWing_${fIdx}_${i}`, null);
      rg.setTint(0.08, 0.10, 0.16);
      rg.addTri([0, 0, 0.28], [0, 0, -0.28], [0.85, 0.18, -0.05], [0, 1, 0]);
      rg.addTri([0, 0, -0.28], [0, 0, 0.28], [-0.85, 0.18, -0.05], [0, 1, 0]);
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
