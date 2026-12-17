import { Mesh, MeshBuilder, TransformNode } from '@babylonjs/core';
import { GeoBuilder } from '../utils/geoBuilder.js';

/**
 * Helper: sculpted distant silhouetted Gothic castle spire / turret with conical roof & optional lit amber window!
 */
function addCastleTower(gb, cx, cz, baseY, r, bodyH, spireH, litWindows = []) {
  gb.setTint(0.85, 0.90, 1.0);
  // Octagonal keep shaft with battlement parapet flare
  gb.addLathe(cx, baseY, cz, [
    [r * 1.18, 0],
    [r, bodyH * 0.18],
    [r * 0.92, bodyH - 1.2],
    [r * 1.16, bodyH - 0.8],
    [r * 1.16, bodyH],
  ], 8, { smooth: false });
  // Tall needle-sharp Gothic conical slate spire
  gb.addLathe(cx, baseY + bodyH, cz, [
    [r * 1.08, 0],
    [r * 0.62, spireH * 0.35],
    [r * 0.22, spireH * 0.75],
    [0.06, spireH],
  ], 8, { smooth: false });
  gb.resetTint();

  // Tiny warm glowing amber lancet window pinpricks (alpha = 0.0 flags emissive in silhouetteShader!)
  for (const [wy, angle] of litWindows) {
    const wx = cx + Math.cos(angle) * (r * 1.02);
    const wz = cz + Math.sin(angle) * (r * 1.02);
    const base = gb.vertexCount;
    const tx = -Math.sin(angle) * 0.34, tz = Math.cos(angle) * 0.34;
    const pts = [
      [wx - tx, wy - 0.75, wz - tz],
      [wx + tx, wy - 0.75, wz + tz],
      [wx + tx, wy + 0.75, wz + tz],
      [wx - tx, wy + 0.75, wz - tz],
    ];
    for (const p of pts) {
      gb.positions.push(p[0], p[1], p[2]);
      gb.normals.push(Math.cos(angle), 0, Math.sin(angle));
      gb.uvs.push(0, 0);
      gb.colors.push(1, 0.7, 0.2, 0.0); // a = 0 -> glowing window
    }
    gb.pushTri(base, base + 1, base + 2, [Math.cos(angle), 0, Math.sin(angle)]);
    gb.pushTri(base, base + 2, base + 3, [Math.cos(angle), 0, Math.sin(angle)]);
  }
}

/**
 * Build the celestial starry sky dome, distant silhouetted Gothic castle spires with glowing windows
 * (providing true 3D parallax through the arched windows!), jagged mountain crags, and circling ravens!
 */
export function buildExterior(scene, mats) {
  // 1. Infinite celestial night sky dome
  const skyDome = MeshBuilder.CreateSphere('skyDome', { diameter: 420, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene);
  skyDome.infiniteDistance = true;
  skyDome.material = mats.sky;
  skyDome.isPickable = false;

  // 2. Silhouetted Gothic castle wings & distant mountain crags
  const sil = new GeoBuilder('exteriorSilhouettes', null);

  // Adjacent castle spires outside the EAST & NORTH-EAST windows (real parallax as player walks!)
  // Keep central North line-of-sight (x ~ 0..6, z ~ 40) open AND keep the East Viaduct & Observatory corridor
  // (x in [14, 48], z in [-21, -3]) wide open over the abyssal moonlit chasm!
  addCastleTower(sil, 34, 18, -26, 3.8, 30, 19, [[9.5, Math.PI * 1.1]]); // The lone glowing amber window referenced in telescope lore!
  addCastleTower(sil, 48, 22, -26, 2.8, 26, 15, []);
  addCastleTower(sil, 64, -22, -28, 4.4, 34, 24, [[12.0, Math.PI * 0.92]]);
  addCastleTower(sil, 58, 34, -28, 5.2, 38, 26, [[15.0, Math.PI * 1.2]]);
  // Distant curtain wall & peaked gable roof far beyond the Observatory chasm
  sil.setTint(0.8, 0.85, 0.95);
  sil.addBox(64, -6, 6, 4.5, 22, 28, 0.08, 4.0, 0);
  // Distant North-West bell-tower flanking the moonlit vista
  addCastleTower(sil, -22, 46, -26, 4.6, 38, 28, [[14.5, -Math.PI * 0.38], [6.5, -Math.PI * 0.38]]);
  addCastleTower(sil, -15, 50, -26, 2.6, 28, 16, []);
  // Far North-East needle spire
  addCastleTower(sil, 22, 56, -28, 4.2, 40, 29, [[18.0, -Math.PI * 0.65]]);
  // Distant Southern, South-West & West castle turrets visible through the Conservatory glasshouse & Viaduct
  addCastleTower(sil, -34, -46, -24, 4.0, 32, 22, [[11.0, 0.72]]);
  addCastleTower(sil, 26, -54, -26, 4.4, 34, 24, [[13.5, 2.25], [6.5, 2.25]]);
  addCastleTower(sil, -42, -16, -24, 3.6, 28, 19, [[10.0, 0.12]]);
  addCastleTower(sil, 52, -42, -26, 3.4, 28, 18, [[11.5, 2.1]]);
  sil.resetTint();

  // Two concentric rings of jagged mountain crags & dark pine ridge
  const addRidge = (radius, baseH, amp, segs, tint) => {
    sil.setTint(...tint);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const hFn = (a) => baseH + amp * (0.55 * Math.sin(a * 5.0 + 0.4) + 0.30 * Math.cos(a * 11.0 - 1.1) + 0.22 * Math.sin(a * 19.0 + 2.3) + 0.14 * Math.abs(Math.sin(a * 7.0)));
      const h0 = hFn(a0), h1 = hFn(a1);
      const p0 = [Math.cos(a0) * radius, -36, Math.sin(a0) * radius];
      const p1 = [Math.cos(a1) * radius, -36, Math.sin(a1) * radius];
      const p2 = [Math.cos(a1) * radius, h1, Math.sin(a1) * radius];
      const p3 = [Math.cos(a0) * radius, h0, Math.sin(a0) * radius];
      const inN = [-Math.cos((a0 + a1) * 0.5), 0.25, -Math.sin((a0 + a1) * 0.5)];
      sil.addQuad(p0, p1, p2, p3, inN);
    }
    sil.resetTint();
  };
  addRidge(125, 11.0, 12.5, 96, [0.95, 1.0, 1.12]);
  addRidge(72, 2.5, 5.5, 84, [0.68, 0.74, 0.88]);

  const silMesh = sil.toMesh(scene, mats.silhouette);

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

  return { skyDome, silMesh, ravens };
}
