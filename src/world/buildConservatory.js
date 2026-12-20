import { addConservatoryDecals } from './conservatoryDecals.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { pointedArchY, samplePointedArch } from '../utils/archMath.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { CORR, portalArchY } from './buildCorridor.js';
import { buildOpenGrimoire } from './buildFurniture.js';
import { CLOISTER, cloisterPortalArchY } from './cloisterState.js';

// Shared Conservatory dimensions (shifted -4.00 m South of original to sit South of the 30 m Grand Cross-Corridor!)
export const CONS = {
  NORTH_Z: -15.40,  // meets Grand Corridor South portal throat & viewing window reveals
  SOUTH_Z: -29.00,
  HALF_W: 7.40,
  CENTER_X: 0.0,
  CENTER_Z: -22.20,
  DWARF_H: 1.32,
  EAVE_Y: 5.80,
  ROOF_RISE: 3.30,  // barrel-ogee glass roof apex 9.10 (central cupola rises to 11.25!)
  CUPOLA_R: 2.75,
};

// Exact offset helper relative to legacy Pass-3 coordinates (NORTH_Z was -11.40 -> DZ = -4.00)
const DZ = CONS.NORTH_Z - (-11.40);

/**
 * Curved Victorian-Gothic barrel-ogee glasshouse roof height at world X in [-HALF_W, +HALF_W].
 */
export function consRoofY(x) {
  const u = Math.min(1, Math.abs(x) / CONS.HALF_W);
  return CONS.EAVE_Y + CONS.ROOF_RISE * Math.pow(Math.max(0, 1 - Math.pow(u, 1.65)), 0.72);
}

/**
 * Helper: double-sided upright multi-card crossed botanical foliage clump (3 crossed cards + slight outward tilt).
 * Bottom hem rests strictly at `baseY` (slightly buried in soil so stems never float!).
 */
function addFoliageClump(builder, cx, baseY, cz, width, height, rng, cards = 3) {
  const hw = width * 0.5;
  const baseRot = rng() * Math.PI * 2;
  for (let i = 0; i < cards; i++) {
    const a = baseRot + (i / cards) * Math.PI + (rng() - 0.5) * 0.22;
    const cs = Math.cos(a), sn = Math.sin(a);
    const tilt = (rng() - 0.5) * 0.08;
    const jx = (rng() - 0.5) * 0.05;
    const jz = (rng() - 0.5) * 0.05;
    const w = hw * (0.90 + rng() * 0.20);
    const h = height * (0.88 + rng() * 0.22);
    const p0 = [cx + jx - cs * w, baseY, cz + jz - sn * w];
    const p1 = [cx + jx + cs * w, baseY, cz + jz + sn * w];
    const p2 = [cx + jx + cs * w - sn * tilt, baseY + h, cz + jz + sn * w + cs * tilt];
    const p3 = [cx + jx - cs * w - sn * tilt, baseY + h, cz + jz - sn * w + cs * tilt];
    const n = [-sn, 0.28, cs];
    const shade = 0.86 + rng() * 0.24;
    builder.setTint(shade * (0.96 + rng() * 0.08), shade, shade * (0.96 + rng() * 0.08));
    builder.addQuad(p0, p1, p2, p3, n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  builder.resetTint();
}

/**
 * Helper: hanging cascading ivy vine garland anchored at `topY` (uv.y = 1) draping down to `topY - height` (uv.y = 0).
 * Normal points outward along `[sin(rotY), 0, cos(rotY)]` so outward-biased vertex sway never clips into stone!
 */
function addIvyCurtain(builder, cx, topY, cz, width, height, rotY, tiltOut = 0.08) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const hw = width * 0.5;
  const n = [sn, 0.08, cs];
  const p0 = [cx - cs * hw + sn * tiltOut, topY - height, cz + sn * hw + cs * tiltOut];
  const p1 = [cx + cs * hw + sn * tiltOut, topY - height, cz - sn * hw + cs * tiltOut];
  const p2 = [cx + cs * hw, topY, cz - sn * hw];
  const p3 = [cx - cs * hw, topY, cz + sn * hw];
  builder.addQuad(p0, p1, p2, p3, n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/**
 * Helper: clean continuous recessed wall plinth & coping trim (no hollow rectangular wireframe boxes on brick!).
 */

/**
 * Helper: sculpted 3D antique-brass & verdigris fountain waterspout nozzle (rosette escutcheon +
 * curved tapered pipe + flared lip + dark hollow throat bore so water jets never pour through solid stone!).
 */
function addFountainSpout(b, fx, fz, angle, rWall, yWall, rTip, yTip, scale = 1.0) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  // Molded verdigris rosette escutcheon collar seated flush into the bowl exterior wall
  const rx = fx + cs * (rWall + 0.01 * scale), rz = fz + sn * (rWall + 0.01 * scale);
  b.consVerdigris.addBox(rx, yWall, rz, 0.095 * scale, 0.095 * scale, 0.042 * scale, Math.atan2(cs, sn), 1.0, 0.018 * scale);
  // Gently curved tapered antique-brass spout tube projecting cleanly outward
  const rMid = (rWall + rTip) * 0.52;
  const yMid = (yWall + yTip) * 0.5 + 0.016 * scale;
  const pts = sampleQuadBezier3(
    [fx + cs * (rWall - 0.02), yWall - 0.004, fz + sn * (rWall - 0.02)],
    [fx + cs * rMid, yMid, fz + sn * rMid],
    [fx + cs * rTip, yTip, fz + sn * rTip],
    8
  );
  b.brass.addSweptTube(pts, 0.034 * scale, { sides: 10, radiusEnd: 0.024 * scale, smooth: true, capEnds: false });
  // Flared decorative brass collar ring around the open nozzle tip
  const lipPts = [
    [fx + cs * (rTip - 0.018 * scale), yTip + 0.003 * scale, fz + sn * (rTip - 0.018 * scale)],
    [fx + cs * (rTip + 0.006 * scale), yTip - 0.002 * scale, fz + sn * (rTip + 0.006 * scale)],
  ];
  b.brass.addSweptTube(lipPts, 0.031 * scale, { sides: 10, radiusEnd: 0.027 * scale, smooth: true, capEnds: false });
  // Tiny dark-iron recessed bore ring inside the lip so the spout reads visibly hollow
  const borePts = [
    [fx + cs * (rTip - 0.004 * scale), yTip, fz + sn * (rTip - 0.004 * scale)],
    [fx + cs * (rTip + 0.005 * scale), yTip - 0.001 * scale, fz + sn * (rTip + 0.005 * scale)],
  ];
  b.iron.addSweptTube(borePts, 0.018 * scale, { sides: 8, radiusEnd: 0.018 * scale, smooth: true, capEnds: true });
}

/**
 * Helper: suspended hexagonal verdigris-copper & brass open-caged conservatory lantern.
 */
function buildHangingLantern(b, x, topY, z, rodLen, lanternAnchors, scale = 1.0) {
  const lTop = topY - rodLen;
  const lBot = lTop - 0.36 * scale;
  const lR = 0.125 * scale;
  if (rodLen > 0.02) {
    b.consVerdigris.addStrut([x, topY, z], [x, lTop + 0.12 * scale, z], 0.011 * scale, 0.011 * scale, 6);
  }
  b.consVerdigris.addLathe(x, lBot - 0.055 * scale, z, [
    [0.012 * scale, 0], [0.05 * scale, 0.04 * scale], [lR, 0.055 * scale], [lR * 0.88, 0.08 * scale],
  ], 6, { smooth: false, capTop: true });
  b.consVerdigris.addLathe(x, lTop, z, [
    [lR * 1.24, 0], [lR * 0.72, 0.08 * scale], [0.024 * scale, 0.13 * scale],
  ], 6, { smooth: false, capTop: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.brass.addStrut(
      [x + Math.cos(a) * lR * 0.90, lBot + 0.01 * scale, z + Math.sin(a) * lR * 0.90],
      [x + Math.cos(a) * lR * 1.08, lTop + 0.01 * scale, z + Math.sin(a) * lR * 1.08],
      0.008 * scale, 0.008 * scale, 5
    );
  }
  b.wax.addLathe(x, lBot + 0.025 * scale, z, [
    [0.032 * scale, 0], [0.035 * scale, 0.10 * scale], [0.026 * scale, 0.14 * scale],
  ], 10, { smooth: true });
  lanternAnchors.push([x, lBot + 0.24 * scale, z]);
}

/**
 * Helper: smooth turned weathered terracotta clay pot with dark damp soil & optional plant clump.
 */
function buildTerracottaPot(b, x, y, z, r, h, rng, plantKind = 'fern') {
  const segs = 16;
  b.consTerracotta.addLathe(x, y, z, [
    [r * 0.64, 0], [r * 0.72, h * 0.18], [r * 0.96, h * 0.78],
    [r * 1.08, h * 0.84], [r * 1.08, h * 0.98], [r * 0.94, h], [r * 0.88, h * 0.88],
  ], segs, { smooth: true, capTop: false });
  const sr = r * 0.89;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    b.consSoil.addTri(
      [x, y + h * 0.89, z],
      [x + Math.cos(a1) * sr, y + h * 0.89, z + Math.sin(a1) * sr],
      [x + Math.cos(a0) * sr, y + h * 0.89, z + Math.sin(a0) * sr],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.45 * Math.cos(a1), 0.5 + 0.45 * Math.sin(a1)], [0.5 + 0.45 * Math.cos(a0), 0.5 + 0.45 * Math.sin(a0)]]
    );
  }
  if (plantKind === 'fern') {
    addFoliageClump(b.consFern, x, y + h * 0.82, z, r * 3.1, h * 1.55, rng, 3);
  } else if (plantKind === 'rose') {
    addFoliageClump(b.consNightrose, x, y + h * 0.82, z, r * 3.0, h * 1.45, rng, 3);
  }
}

/**
 * Helper: arched leaded-glass conservatory window bay with STRUCTURALLY ALIGNED triple Gothic lancet tracery!
 * Vertical mullions sit at EXACT u = ±len/6 and run straight from yBot up to the main arch, meeting the
 * exact spring cusps of all 3 sub-arches at y = springY (ZERO detached floating V-cusps!).
 */
function buildGlassBay(b, ax, az, bx, bz, yBot, yTop) {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  const rx = dx / len, rz = dz / len;
  const nx = -rz, nz = rx;
  const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
  const hw = len * 0.5;
  const at = (u, y, d = 0) => [mx + rx * u + nx * d, y, mz + rz * u + nz * d];

  const gd = -0.08;
  const uTiles = Math.max(1.5, len / 1.45);
  const vTiles = Math.max(1.5, (yTop - yBot) / 1.45);
  b.consGlass.addQuad(
    at(-hw, yBot, gd), at(hw, yBot, gd), at(hw, yTop, gd), at(-hw, yTop, gd),
    [nx, 0, nz], [[0, 0], [uTiles, 0], [uTiles, vTiles], [0, vTiles]]
  );

  // Outer verdigris-copper sash frame, mid transom, AND upper transom bar at EXACT springY!
  const springY = yTop - 1.55;
  const rise = yTop - springY - 0.08;
  const midY = yBot + (springY - yBot) * 0.52;
  b.consVerdigris.addStrut(at(-hw, midY, gd + 0.02), at(hw, midY, gd + 0.02), 0.040, 0.040, 8);
  b.consVerdigris.addStrut(at(-hw, springY, gd + 0.025), at(hw, springY, gd + 0.025), 0.036, 0.036, 8);
  b.consVerdigris.addStrut(at(-hw, yTop - 0.04, gd + 0.04), at(hw, yTop - 0.04, gd + 0.04), 0.065, 0.065, 8);
  b.consVerdigris.addStrut(at(-hw, yBot + 0.03, gd + 0.02), at(hw, yBot + 0.03, gd + 0.02), 0.040, 0.040, 8);

  const archHW = hw - 0.08;
  const archYAt = (u) => springY + rise * pointedArchY(Math.min(1, Math.abs(u) / archHW), 0.88);
  // Two vertical mullions at EXACT ±archHW/3 (meeting the 3 equal sub-arch spring cusps with zero gap!)
  const third = (archHW * 2) / 3;
  for (const mu of [-archHW + third, archHW - third]) {
    b.consVerdigris.addStrut(at(mu, yBot, gd + 0.025), at(mu, archYAt(mu) - 0.01, gd + 0.025), 0.036, 0.036, 8);
  }
  // Slender outer side jamb bars linking the outer sub-arch ends to the frame pilasters
  for (const s of [-1, 1]) {
    b.consVerdigris.addStrut(at(s * archHW, yBot, gd + 0.025), at(s * archHW, springY + 0.02, gd + 0.025), 0.028, 0.028, 6);
  }

  // Smooth sweeping pointed Gothic main arch hood
  const mainArch = samplePointedArch(archHW, springY, rise, 18, 0.88)
    .map(([u, y]) => at(u, y, gd + 0.045));
  b.consVerdigris.addSweptTube(mainArch, 0.055, { sides: 8, smooth: true });

  // 3 equal sub-lancet archlets whose feet land squarely on [-archHW, -archHW/3, +archHW/3, +archHW] at y = springY!
  const subHW = third * 0.5;
  const subRise = 0.62;
  for (const sc of [-archHW + subHW, 0, archHW - subHW]) {
    const subA = samplePointedArch(subHW, springY, subRise, 10, 0.90)
      .map(([u, y]) => at(sc + u, Math.min(y, archYAt(sc + u) - 0.02), gd + 0.025));
    b.iron.addSweptTube(subA, 0.024, { sides: 6, smooth: true });
  }
  // Smooth 24-segment tracery rose-oculus seated squarely between middle sub-arch apex & main arch apex!
  const ocuR = 0.38;
  const ocuY = springY + subRise + ocuR + 0.01;
  const ocuPts = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return at(Math.cos(a) * ocuR, ocuY + Math.sin(a) * ocuR, gd + 0.035);
  });
  b.consVerdigris.addSweptTube(ocuPts, 0.030, { sides: 8, closed: true, smooth: true });
}

/**
 * Helper: sculpted raised mossy-stone botanical planter bed with 3D framed carved relief panels,
 * rich damp soil top, and dense multi-species lush glowing foliage!
 */
function buildPlanterBed(b, cx, cz, w, d, rng, colliders) {
  const h = 0.60;
  const hw = w * 0.5, hd = d * 0.5;
  b.consStone.addBox(cx, h * 0.5, cz, w, h, d, 0, 1.8, 0.025);
  const rimW = 0.16;
  b.dressed.addBox(cx, h + 0.055, cz - hd + rimW * 0.5 - 0.02, w + 0.08, 0.11, rimW, 0, 1.4, 0.02);
  b.dressed.addBox(cx, h + 0.055, cz + hd - rimW * 0.5 + 0.02, w + 0.08, 0.11, rimW, 0, 1.4, 0.02);
  b.dressed.addBox(cx - hw + rimW * 0.5 - 0.02, h + 0.055, cz, rimW, 0.11, d - rimW * 2 + 0.08, 0, 1.4, 0.02);
  b.dressed.addBox(cx + hw - rimW * 0.5 + 0.02, h + 0.055, cz, rimW, 0.11, d - rimW * 2 + 0.08, 0, 1.4, 0.02);
  // Authentic 3D dressed-stone plinth, mid stringcourse band & 4 corner stone quoins (no pasted relief images!)
  b.dressed.addBox(cx, 0.07, cz, w + 0.08, 0.14, d + 0.08, 0, 1.6, 0.018);
  b.dressed.addBox(cx, 0.32, cz, w + 0.04, 0.065, d + 0.04, 0, 1.6, 0.012);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.dressed.addBox(cx + sx * (hw - 0.06), h * 0.5, cz + sz * (hd - 0.06), 0.16, h + 0.02, 0.16, 0, 1.2, 0.016);
    }
  }

  const sw = hw - rimW + 0.04, sd = hd - rimW + 0.04;
  b.consSoil.addQuad(
    [cx - sw, h + 0.045, cz - sd], [cx + sw, h + 0.045, cz - sd],
    [cx + sw, h + 0.045, cz + sd], [cx - sw, h + 0.045, cz + sd],
    [0, 1, 0], [[0, 0], [1.4, 0], [1.4, 1.8], [0, 1.8]]
  );
  const spots = [
    [-0.36, -0.58, 'fern', 1.25, 0.92],
    [0.34, -0.46, 'rose', 1.08, 0.78],
    [0.02, 0.04, 'fern', 1.48, 1.12],
    [-0.34, 0.56, 'rose', 1.12, 0.84],
    [0.36, 0.52, 'fern', 1.18, 0.86],
  ];
  for (const [ox, oz, kind, fw, fh] of spots) {
    const sx = cx + ox * (hw / 0.95);
    const sz = cz + oz * (hd / 1.22);
    if (kind === 'fern') addFoliageClump(b.consFern, sx, h + 0.00, sz, fw, fh, rng, 3);
    else addFoliageClump(b.consNightrose, sx, h + 0.00, sz, fw, fh, rng, 3);
  }
  colliders.push({ type: 'box', minX: cx - hw - 0.08, maxX: cx + hw + 0.08, minZ: cz - hd - 0.08, maxZ: cz + hd + 0.08 });
}

/**
 * Helper: sculpted clustered mossy-stone & verdigris-copper conservatory wall pilaster.
 */
function buildConservatoryPilaster(b, x, z) {
  b.consStone.addLathe(x, 0, z, [
    [0.34, 0], [0.34, 0.22], [0.28, 0.34], [0.26, CONS.DWARF_H],
    [0.32, CONS.DWARF_H + 0.14], [0.22, CONS.DWARF_H + 0.22],
  ], 12, { rotY: Math.PI / 12, smooth: true, capTop: true });
  b.consVerdigris.addLathe(x, CONS.DWARF_H + 0.16, z, [
    [0.20, 0], [0.16, 0.18], [0.145, CONS.EAVE_Y - CONS.DWARF_H - 0.38],
    [0.22, CONS.EAVE_Y - CONS.DWARF_H - 0.18], [0.26, CONS.EAVE_Y - CONS.DWARF_H],
  ], 16, { smooth: true, capTop: true });
  // Smooth continuous brass band ring (16 sides, tightly seated on the 0.145 stanchion shaft)
  b.brass.addLathe(x, 3.40, z, [[0.14, 0], [0.172, 0.028], [0.14, 0.056]], 16, { smooth: true, capTop: false, capBottom: false });
}

/**
 * Helper: notched 24-sided circular botanical lily pad with veined leaf texture + optional lotus blossom!
 */
function addLilyPad(b, cx, y, cz, r, rotY, hasLotus = false) {
  const segs = 24;
  const notch = 0.28; // classic natural V-cut notch angle (radians)
  const aStart = rotY + notch * 0.5;
  const aSpan = Math.PI * 2 - notch;
  const center = [cx, y, cz];
  for (let i = 0; i < segs; i++) {
    const a0 = aStart + (i / segs) * aSpan;
    const a1 = aStart + ((i + 1) / segs) * aSpan;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    // Very slight graceful upturned leaf margin (y + 0.008)
    b.consLilyPad.addTri(
      center,
      [cx + c1 * r, y + 0.008, cz + s1 * r],
      [cx + c0 * r, y + 0.008, cz + s0 * r],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.46 * c1, 0.5 + 0.46 * s1], [0.5 + 0.46 * c0, 0.5 + 0.46 * s0]]
    );
  }
  if (hasLotus) {
    const pr = r * 0.34;
    for (let ring = 0; ring < 2; ring++) {
      const cnt = ring === 0 ? 7 : 5;
      const tilt = ring === 0 ? 0.52 : 0.92;
      const len = pr * (ring === 0 ? 1.0 : 0.68);
      for (let i = 0; i < cnt; i++) {
        const a = rotY + (i / cnt) * Math.PI * 2 + ring * 0.45;
        const ca = Math.cos(a), sa = Math.sin(a);
        const tx = -sa, tz = ca;
        const pw = len * 0.38;
        const pBase = [cx + ca * 0.01, y + 0.012, cz + sa * 0.01];
        const pMidL = [cx + ca * len * 0.55 - tx * pw, y + 0.012 + len * 0.45 * tilt, cz + sa * len * 0.55 - tz * pw];
        const pMidR = [cx + ca * len * 0.55 + tx * pw, y + 0.012 + len * 0.45 * tilt, cz + sa * len * 0.55 + tz * pw];
        const pTip = [cx + ca * len, y + 0.012 + len * 0.72 * tilt, cz + sa * len];
        const n = [-ca * 0.3, 1, -sa * 0.3];
        b.consLotus.addQuad(pBase, pMidR, pTip, pMidL, n, [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
      }
    }
    b.brass.addLathe(cx, y + 0.010, cz, [[0.018, 0], [0.022, 0.022], [0.010, 0.032]], 10, { smooth: true });
  }
}

/**
 * Helper: sample a smooth 3D quadratic Bezier curve with `steps` segments.
 */
function sampleQuadBezier3(p0, p1, p2, steps = 6) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const it = 1 - t;
    pts.push([
      it * it * p0[0] + 2 * it * t * p1[0] + t * t * p2[0],
      it * it * p0[1] + 2 * it * t * p1[1] + t * t * p2[1],
      it * it * p0[2] + 2 * it * t * p1[2] + t * t * p2[2],
    ]);
  }
  return pts;
}

/**
 * Build the entire second unique castle wing: «Оранжерея Лунной Росы» (Moondew Conservatory & Cloister).
 * Connects seamlessly South of the 29.6 m Grand Cross-Corridor at NORTH_Z = -15.40.
 */
export function buildConservatory(scene, b, mats, colliders, candleSpots, lanternAnchors, rng) {
  const animated = {
    moonDrop: null,
    fountainWaters: [],
  };

  const { NORTH_Z, SOUTH_Z, HALF_W, CENTER_Z, DWARF_H, EAVE_Y } = CONS;
  const pHW = CORR.STHROAT_HW;
  const pSpring = CORR.PORTAL_SPRING;
  const pRise = CORR.PORTAL_RISE;

  // ---------------------------------------------------------------------------
  // 1. CONSERVATORY FLOORS (5 exact non-overlapping quads — ZERO Z-fighting!)
  // ---------------------------------------------------------------------------
  const mosX = 4.40, mosZ0 = -14.00 + DZ, mosZ1 = -22.40 + DZ;
  b.consMosaic.addQuad(
    [-mosX, 0, mosZ1], [mosX, 0, mosZ1], [mosX, 0, mosZ0], [-mosX, 0, mosZ0],
    [0, 1, 0], [[0, 0], [2.0, 0], [2.0, 4.0], [0, 4.0]]
  );
  const addCobble = (x0, x1, z0, z1) => {
    const u0 = x0 / 2.8, u1 = x1 / 2.8, v0 = z0 / 1.4, v1 = z1 / 1.4;
    b.consCobble.addQuad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  };
  addCobble(-HALF_W, HALF_W, mosZ0, NORTH_Z);
  addCobble(-HALF_W, HALF_W, SOUTH_Z, mosZ1);
  addCobble(-HALF_W, -mosX, mosZ1, mosZ0);
  addCobble(mosX, HALF_W, mosZ1, mosZ0);
  b.dressed.addBox(0, 0.012, mosZ0, mosX * 2 + 0.22, 0.024, 0.22, 0, 2.0, 0.008);
  b.dressed.addBox(0, 0.012, mosZ1, mosX * 2 + 0.22, 0.024, 0.22, 0, 2.0, 0.008);
  b.dressed.addBox(-mosX, 0.012, CENTER_Z, 0.22, 0.024, mosZ0 - mosZ1 - 0.22, 0, 2.0, 0.008);
  b.dressed.addBox(mosX, 0.012, CENTER_Z, 0.22, 0.024, mosZ0 - mosZ1 - 0.22, 0, 2.0, 0.008);
  b.dressed.addBox(0, 0.014, NORTH_Z, pHW * 2 + 0.16, 0.028, 0.42, 0, 1.8, 0.008);

  // ---------------------------------------------------------------------------
  // 2. NORTH CASTLE KEEP FACADE WALL (z = -15.40, facing -Z into Conservatory)
  // Leaves EXACT openings for the central portal & the 2 interior arched corridor viewing windows!
  // ---------------------------------------------------------------------------
  const addNorthStrip = (xa, xb, yaBot, useRoof = true, yaTop = 0) => {
    const sub = Math.max(1, Math.ceil((xb - xa) / 0.85));
    for (let i = 0; i < sub; i++) {
      const x0 = xa + (i / sub) * (xb - xa), x1 = xa + ((i + 1) / sub) * (xb - xa);
      const t0 = useRoof ? consRoofY(x0) : yaTop;
      const t1 = useRoof ? consRoofY(x1) : yaTop;
      b.consStone.addQuad(
        [x1, yaBot, NORTH_Z], [x0, yaBot, NORTH_Z], [x0, t0, NORTH_Z], [x1, t1, NORTH_Z],
        [0, 0, -1], [[x1 / 3.0, yaBot / 1.5], [x0 / 3.0, yaBot / 1.5], [x0 / 3.0, t0 / 1.5], [x1 / 3.0, t1 / 1.5]]
      );
    }
  };
  for (const s of [-1, 1]) {
    const outerX = s < 0 ? -HALF_W : pHW;
    const innerX = s < 0 ? -pHW : HALF_W;
    const wxc = s * Math.abs(CORR.VIEW_WIN_XS[1]); // ±4.30
    const whw = CORR.VIEW_WIN_HW;                // 1.18 -> [±3.12, ±5.48]
    const wx0 = wxc - whw, wx1 = wxc + whw;
    const wyB = CORR.VIEW_WIN_YBOT, wyS = CORR.VIEW_WIN_SPRING, wyR = CORR.VIEW_WIN_RISE;

    // Solid piers left & right of viewing window + apron below window sill
    addNorthStrip(outerX, wx0, 0, true);
    addNorthStrip(wx1, innerX, 0, true);
    addNorthStrip(wx0, wx1, 0, false, wyB);

    // Spandrel above pointed viewing window up to curved glasshouse roof
    const wArch = samplePointedArch(whw, wyS, wyR, 14, 0.88);
    for (let i = 0; i < wArch.length - 1; i++) {
      const xa = wxc + wArch[i][0], ya = wArch[i][1];
      const xb = wxc + wArch[i + 1][0], yb = wArch[i + 1][1];
      b.consStone.addQuad(
        [xb, yb, NORTH_Z], [xa, ya, NORTH_Z], [xa, consRoofY(xa), NORTH_Z], [xb, consRoofY(xb), NORTH_Z],
        [0, 0, -1], [[xb / 3.0, yb / 1.5], [xa / 3.0, ya / 1.5], [xa / 3.0, consRoofY(xa) / 1.5], [xb / 3.0, consRoofY(xb) / 1.5]]
      );
    }
    // Aligned Conservatory-side colonnettes & molded verdigris-trimmed archivolt framing the viewing window!
    for (const ws of [-1, 1]) {
      const jx = wxc + ws * (whw + 0.06);
      b.dressed.addLathe(jx, wyB, NORTH_Z - 0.06, [
        [0.10, 0], [0.10, 0.12], [0.068, 0.18], [0.068, wyS - wyB - 0.10], [0.11, wyS - wyB], [0.115, wyS - wyB + 0.04],
      ], 12, { smooth: true, capTop: true });
    }
    b.dressed.addSweptTube(
      samplePointedArch(whw + 0.06, wyS + 0.02, wyR + 0.08, 16, 0.88).map(([u, y]) => [wxc + u, y, NORTH_Z - 0.06]),
      0.075, { sides: 10, smooth: true }
    );
    b.consVerdigris.addSweptTube(
      samplePointedArch(whw + 0.16, wyS, wyR + 0.16, 16, 0.88).map(([u, y]) => [wxc + u, y, NORTH_Z - 0.10]),
      0.032, { sides: 8, smooth: true }
    );

    // Lower stone plinth & beveled coping sill under each viewing window (clean mossy ashlar masonry!)
    const xm = (outerX + innerX) * 0.5, lw = innerX - outerX;
    b.dressed.addBox(xm, 0.10, NORTH_Z - 0.05, lw, 0.20, 0.14, 0, 2.0, 0.02);
    b.dressed.addBox(xm, DWARF_H + 0.06, NORTH_Z - 0.06, lw, 0.14, 0.18, 0, 2.0, 0.02);
  }
  // Spandrel directly above the Conservatory North portal archway (x in [-pHW, +pHW])
  const vSteps = 16;
  for (let i = 0; i < vSteps; i++) {
    const xa = -pHW + (i / vSteps) * (pHW * 2);
    const xb = -pHW + ((i + 1) / vSteps) * (pHW * 2);
    b.consStone.addQuad(
      [xb, portalArchY(xb, pHW), NORTH_Z], [xa, portalArchY(xa, pHW), NORTH_Z],
      [xa, consRoofY(xa), NORTH_Z], [xb, consRoofY(xb), NORTH_Z],
      [0, 0, -1], [[xb / 3.0, portalArchY(xb, pHW) / 1.5], [xa / 3.0, portalArchY(xa, pHW) / 1.5], [xa / 3.0, consRoofY(xa) / 1.5], [xb / 3.0, consRoofY(xb) / 1.5]]
    );
  }
  // STRUCTURALLY ALIGNED double-order North portal columns, impost blocks & archivolts!
  // Inner shaft at ±1.48 supports inner stone archivolt at ±1.48; outer shaft at ±1.74 supports verdigris hood at ±1.74!
  for (const s of [-1, 1]) {
    const ix = s * 1.48;
    b.consStone.addLathe(ix, 0, NORTH_Z - 0.08, [
      [0.24, 0], [0.24, 0.24], [0.18, 0.36], [0.165, pSpring - 0.18], [0.23, pSpring], [0.24, pSpring + 0.04],
    ], 16, { smooth: true, capTop: true });
    b.dressed.addBox(ix, pSpring + 0.07, NORTH_Z - 0.08, 0.48, 0.12, 0.34, 0, 1.4, 0.015);
    b.brass.addLathe(ix, 2.15, NORTH_Z - 0.08, [[0.155, 0], [0.195, 0.028], [0.155, 0.056]], 16, { smooth: true, capTop: false, capBottom: false });
    // Stepped outer slender verdigris-trimmed colonnette shaft supporting the outer hood-mould (zero overhang!)
    const ox = s * 1.74;
    b.consStone.addLathe(ox, 0, NORTH_Z - 0.12, [
      [0.14, 0], [0.14, 0.22], [0.10, 0.32], [0.095, pSpring - 0.14], [0.145, pSpring], [0.155, pSpring + 0.04],
    ], 14, { smooth: true, capTop: true });
    b.consVerdigris.addBox(ox, pSpring + 0.06, NORTH_Z - 0.12, 0.26, 0.10, 0.24, 0, 1.2, 0.012);
    b.brass.addLathe(ox, 2.15, NORTH_Z - 0.12, [[0.09, 0], [0.12, 0.022], [0.09, 0.044]], 14, { smooth: true, capTop: false, capBottom: false });
  }
  b.dressed.addSweptTube(
    samplePointedArch(1.48, pSpring + 0.08, pRise + 0.04, 18, 0.78).map(([x, y]) => [x, y, NORTH_Z - 0.08]),
    0.135, { sides: 10, smooth: true }
  );
  b.consVerdigris.addSweptTube(
    samplePointedArch(1.74, pSpring + 0.06, pRise + 0.18, 18, 0.78).map(([x, y]) => [x, y, NORTH_Z - 0.12]),
    0.058, { sides: 8, smooth: true }
  );
  // Glowing high rose-lunette oculus above portal (backed by dark solid corridor vault masonry)
  const roseY = 6.72, roseR = 1.18, roseZ = NORTH_Z - 0.09;
  b.glassRose.addQuad(
    [roseR, roseY - roseR, roseZ], [-roseR, roseY - roseR, roseZ],
    [-roseR, roseY + roseR, roseZ], [roseR, roseY + roseR, roseZ],
    [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  const roseRing = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [Math.cos(a) * roseR, roseY + Math.sin(a) * roseR, roseZ - 0.02];
  });
  b.consVerdigris.addSweptTube(roseRing, 0.075, { sides: 8, closed: true, smooth: true });
  b.dressed.addSweptTube(roseRing.map(([x, y, z]) => [x * 1.11, roseY + (y - roseY) * 1.11, z + 0.02]), 0.09, { sides: 8, closed: true, smooth: true });

  // Physically anchored North-wall ivy (ZERO floating mid-wall curtains!):
  // 1) Outer bay trailing drapes pinned flush against stone directly beneath mounted iron espalier bars (y = 5.98)
  for (const s of [-1, 1]) {
    b.consVerdigris.addStrut([s * 5.55, 5.98, NORTH_Z - 0.05], [s * 7.26, 5.98, NORTH_Z - 0.05], 0.022, 0.022, 6);
    addIvyCurtain(b.consIvy, s * 6.40, 5.97, NORTH_Z - 0.05, 1.68, 1.95, Math.PI, 0.08);
    // 2) Real 3D twisted woody climbing vine stem rooted in the floor, spiraling up the outer portal colonnette
    //    (x = ±1.74) and gripping flush along the outer verdigris hood-mould arch!
    const vinePts = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const vy = 0.04 + t * (pSpring - 0.02);
      const ang = t * Math.PI * 3.5 + (s > 0 ? 0.5 : 2.1);
      const vr = 0.115;
      vinePts.push([s * 1.74 + Math.cos(ang) * vr, vy, NORTH_Z - 0.12 - Math.abs(Math.sin(ang)) * vr - 0.01]);
    }
    const hoodPts = samplePointedArch(1.78, pSpring + 0.06, pRise + 0.22, 16, 0.78);
    const halfHood = s < 0 ? hoodPts.slice(0, 7) : hoodPts.slice(-7).reverse();
    for (let k = 0; k < halfHood.length; k++) {
      const [hx, hy] = halfHood[k];
      vinePts.push([hx, hy + Math.sin(k * 1.7) * 0.035, NORTH_Z - 0.14]);
    }
    b.consBark.addSweptTube(vinePts, 0.028, { sides: 6, radiusEnd: 0.011, smooth: true });
    // 3) Slim wall-hugging ivy tendril hanging directly from a mounted iron bar between portal impost & pilaster
    b.consVerdigris.addStrut([s * 1.74, pSpring + 0.08, NORTH_Z - 0.06], [s * 2.40, pSpring + 0.08, NORTH_Z - 0.06], 0.018, 0.018, 6);
    addIvyCurtain(b.consIvy, s * 2.06, pSpring + 0.07, NORTH_Z - 0.06, 0.62, 1.55, Math.PI, 0.06);
  }

  // ---------------------------------------------------------------------------
  // 3. PERIMETER DWARF WALLS, PILASTERS & ARCHED GLASS CURTAIN WALLS (W, E, S)
  // ---------------------------------------------------------------------------
  const zStations = [NORTH_Z, -15.93 + DZ, -20.47 + DZ, SOUTH_Z];
  const xStations = [-HALF_W, -2.47, 2.47, HALF_W];
  for (const zs of zStations) {
    buildConservatoryPilaster(b, -HALF_W, zs);
    buildConservatoryPilaster(b, HALF_W, zs);
  }
  for (const xs of [-2.47, 2.47]) {
    buildConservatoryPilaster(b, xs, SOUTH_Z);
    buildConservatoryPilaster(b, xs, NORTH_Z);
  }

  const portalBand=.24;
  function portalWallFace(x, a, d, ya, yd, ta, td, builder) {
    const pt=(u,y)=>[x,y,CLOISTER.CZ+u];
    builder.addQuad(pt(a,ya),pt(d,yd),pt(d,td),pt(a,ta),[1,0,0],
      [[a/1.25,ya/1.52],[d/1.25,yd/1.52],[d/1.25,td/1.52],[a/1.25,ta/1.52]]);
  }
  for (const s of [-1, 1]) {
    const wx = s * HALF_W;
    const ewx = wx + s * 0.28;
    if (s === -1) {
      // West wall: leave a clean open pointed-arch portal for the Open-Air Cloister (z in [pLo, pHi])
      const pLo = CLOISTER.CZ - CLOISTER.THROAT_HW;
      const pHi = CLOISTER.CZ + CLOISTER.THROAT_HW;
      for (const [za, zb] of [[NORTH_Z, pHi], [pLo, SOUTH_Z]]) {
        const right=za===NORTH_Z;
        const xa=za-CLOISTER.CZ, xb=zb-CLOISTER.CZ;
        const narrow=right?xb:xa, outer=narrow+(right?portalBand:-portalBand);
        portalWallFace(wx,right?outer:xb,right?xa:outer,0,0,DWARF_H,DWARF_H,b.consStone);
        portalWallFace(wx,Math.min(narrow,outer),Math.max(narrow,outer),0,0,DWARF_H,DWARF_H,b.cloisterPortal);
        const eza = za === NORTH_Z ? NORTH_Z + 0.28 : za;
        const ezb = zb === SOUTH_Z ? SOUTH_Z - 0.28 : zb;
        b.consStone.addQuad(
          [ewx, -32.0, ezb], [ewx, -32.0, eza], [ewx, DWARF_H, eza], [ewx, DWARF_H, ezb],
          [-1, 0, 0], [[0, 0], [((eza - ezb) / 14.16) * 4.6, 0], [((eza - ezb) / 14.16) * 4.6, 11.0], [0, 11.0]]
        );
        // Stop both projecting courses on the green masonry. Their end
        // faces must not share a plane with the portal's throat lining.
        const end=CLOISTER.CZ+outer+(right ? .035 : -.035);
        const far=right?za:zb;
        const length=Math.abs(far-end), mid=(far+end)*.5;
        b.dressed.addBox(wx + 0.06, DWARF_H + 0.07, mid, 0.28, 0.14, length, 0, 2.0, 0.02);
        b.dressed.addBox(wx + 0.04, 0.09, mid, 0.16, 0.18, length, 0, 2.0, 0.015);
      }
      // Grounded exterior stone skirt strictly beneath the open Cloister doorway threshold
      b.consStone.addQuad(
        [ewx, -32.0, pLo], [ewx, -32.0, pHi], [ewx, 0.0, pHi], [ewx, 0.0, pLo],
        [-1, 0, 0], [[0, 0], [1.0, 0], [1.0, 10.6], [0, 10.6]]
      );
    } else {
      b.consStone.addQuad(
        [wx, 0, NORTH_Z], [wx, 0, SOUTH_Z], [wx, DWARF_H, SOUTH_Z], [wx, DWARF_H, NORTH_Z],
        [-s, 0, 0], [[0, 0], [4.5, 0], [4.5, 0.9], [0, 0.9]]
      );
      // Outward-facing solid exterior dwarf wall & deep foundation skirt (visible when looking back from the East Viaduct!)
      b.consStone.addQuad(
        [ewx, -32.0, SOUTH_Z - 0.28], [ewx, -32.0, NORTH_Z + 0.28], [ewx, DWARF_H, NORTH_Z + 0.28], [ewx, DWARF_H, SOUTH_Z - 0.28],
        [s, 0, 0], [[0, 0], [4.6, 0], [4.6, 11.0], [0, 11.0]]
      );
      b.dressed.addBox(wx - s * 0.06, DWARF_H + 0.07, CENTER_Z, 0.28, 0.14, NORTH_Z - SOUTH_Z, 0, 2.0, 0.02);
      b.dressed.addBox(wx - s * 0.04, 0.09, CENTER_Z, 0.16, 0.18, NORTH_Z - SOUTH_Z, 0, 2.0, 0.015);
    }
    b.consVerdigris.addBox(wx - s * 0.04, EAVE_Y + 0.02, CENTER_Z, 0.24, 0.22, NORTH_Z - SOUTH_Z, 0, 1.8, 0.02);
    for (let i = 0; i < 3; i++) {
      const zA = zStations[i], zB = zStations[i + 1];
      if (s === -1 && i === 1) {
        // Middle West bay opens into the Open-Air Cloister: flanking stone cheeks + subdivided arched spandrel
        const hw = CLOISTER.THROAT_HW;
        const pLo = CLOISTER.CZ - hw, pHi = CLOISTER.CZ + hw;
        for (const [za, zb] of [[zA, pHi], [pLo, zB]]) {
          const sl = Math.abs(za - zb);
          const right=zb===pHi, near=(right?zb:za)-CLOISTER.CZ;
          const far=(right?za:zb)-CLOISTER.CZ, edge=near+(right?portalBand:-portalBand);
          portalWallFace(wx,Math.min(edge,far),Math.max(edge,far),DWARF_H,DWARF_H,EAVE_Y,EAVE_Y,b.consStone);
          portalWallFace(wx,Math.min(near,edge),Math.max(near,edge),DWARF_H,DWARF_H,CLOISTER.THROAT_SPRING,CLOISTER.THROAT_SPRING,b.cloisterPortal);
          b.consStone.addQuad([ewx, DWARF_H, zb], [ewx, DWARF_H, za], [ewx, EAVE_Y, za], [ewx, EAVE_Y, zb],
            [-1, 0, 0], [[0, 0], [sl / 2.4, 0], [sl / 2.4, (EAVE_Y - DWARF_H) / 2.4], [0, (EAVE_Y - DWARF_H) / 2.4]]);
        }
        const segs = 20;
        for (let k = 0; k < segs; k++) {
          const ua = -hw + (k / segs) * (hw * 2);
          const ub = -hw + ((k + 1) / segs) * (hw * 2);
          const za = CLOISTER.CZ + ua, zb = CLOISTER.CZ + ub;
          const ya = cloisterPortalArchY(ua), yb = cloisterPortalArchY(ub);
          const oa=ua*(hw+portalBand)/hw, ob=ub*(hw+portalBand)/hw;
          const lift=u=>portalBand*(1-Math.abs(u)/hw);
          const oaY=ya+lift(ua), obY=yb+lift(ub);
          // Flush voussoirs replace the wall face in this band. Unlike a
          // second arch laid over the first, the surfaces meet edge to edge.
          b.cloisterPortal.addQuad([wx,ya,za],[wx,yb,zb],[wx,obY,CLOISTER.CZ+ob],[wx,oaY,CLOISTER.CZ+oa],[1,0,0],
            [[k*.24,0],[(k+1)*.24,0],[(k+1)*.24,.36],[k*.24,.36]],k%3===0?[.88,.92,.90]:null);
          portalWallFace(wx,oa,ob,oaY,obY,EAVE_Y,EAVE_Y,b.consStone);
          b.consStone.addQuad([ewx, yb, zb], [ewx, ya, za], [ewx, EAVE_Y, za], [ewx, EAVE_Y, zb],
            [-1, 0, 0], [[ub / 2.4, yb / 2.4], [ua / 2.4, ya / 2.4], [ua / 2.4, EAVE_Y / 2.4], [ub / 2.4, EAVE_Y / 2.4]]);
        }
        continue;
      }
      if (s < 0) buildGlassBay(b, wx, zA, wx, zB, DWARF_H + 0.14, EAVE_Y - 0.08);
      else buildGlassBay(b, wx, zB, wx, zA, DWARF_H + 0.14, EAVE_Y - 0.08);
      const zm = (zA + zB) * 0.5;
      if (i !== 1) {
        // Pinned flush directly beneath the real verdigris eave beam (EAVE_Y = 5.80)
        addIvyCurtain(b.consIvy, wx - s * 0.07, EAVE_Y - 0.02, zm, 3.0, 1.55, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0.08);
      }
    }
  }
  b.consStone.addQuad(
    [-HALF_W, 0, SOUTH_Z], [HALF_W, 0, SOUTH_Z], [HALF_W, DWARF_H, SOUTH_Z], [-HALF_W, DWARF_H, SOUTH_Z],
    [0, 0, 1], [[0, 0], [4.9, 0], [4.9, 0.9], [0, 0.9]]
  );
  // Outward-facing solid exterior South dwarf wall & foundation skirt (visible obliquely from East Viaduct!)
  b.consStone.addQuad(
    [HALF_W + 0.28, -32.0, SOUTH_Z - 0.28], [-HALF_W - 0.28, -32.0, SOUTH_Z - 0.28],
    [-HALF_W - 0.28, DWARF_H, SOUTH_Z - 0.28], [HALF_W + 0.28, DWARF_H, SOUTH_Z - 0.28],
    [0, 0, -1], [[0, 0], [5.0, 0], [5.0, 11.0], [0, 11.0]]
  );
  b.dressed.addBox(0, DWARF_H + 0.07, SOUTH_Z + 0.06, HALF_W * 2, 0.14, 0.28, 0, 2.0, 0.02);
  b.dressed.addBox(0, 0.09, SOUTH_Z + 0.04, HALF_W * 2, 0.18, 0.16, 0, 2.0, 0.015);
  b.consVerdigris.addBox(0, EAVE_Y + 0.02, SOUTH_Z + 0.04, HALF_W * 2, 0.22, 0.24, 0, 1.8, 0.02);
  for (let i = 0; i < 3; i++) {
    const xA = xStations[i], xB = xStations[i + 1];
    buildGlassBay(b, xA, SOUTH_Z, xB, SOUTH_Z, DWARF_H + 0.14, EAVE_Y - 0.08);
  }
  // Curved South glass gable above EAVE_Y with radiating sunburst mullions
  const rSegs = 20;
  for (let i = 0; i < rSegs; i++) {
    const xa = -HALF_W + (i / rSegs) * (HALF_W * 2);
    const xb = -HALF_W + ((i + 1) / rSegs) * (HALF_W * 2);
    const ya = consRoofY(xa), yb = consRoofY(xb);
    const ua = (xa + HALF_W) / 1.45, ub = (xb + HALF_W) / 1.45;
    const va = (ya - EAVE_Y) / 1.45, vb = (yb - EAVE_Y) / 1.45;
    if (ya - EAVE_Y > 1e-3 && yb - EAVE_Y > 1e-3) {
      b.consGlass.addQuad(
        [xa, EAVE_Y, SOUTH_Z - 0.08], [xb, EAVE_Y, SOUTH_Z - 0.08],
        [xb, yb, SOUTH_Z - 0.08], [xa, ya, SOUTH_Z - 0.08],
        [0, 0, 1], [[ua, 0], [ub, 0], [ub, vb], [ua, va]]
      );
    } else if (yb - EAVE_Y > 1e-3) {
      b.consGlass.addTri([xa, EAVE_Y, SOUTH_Z - 0.08], [xb, EAVE_Y, SOUTH_Z - 0.08], [xb, yb, SOUTH_Z - 0.08], [0, 0, 1], [[ua, 0], [ub, 0], [ub, vb]]);
    } else if (ya - EAVE_Y > 1e-3) {
      b.consGlass.addTri([xa, EAVE_Y, SOUTH_Z - 0.08], [xb, EAVE_Y, SOUTH_Z - 0.08], [xa, ya, SOUTH_Z - 0.08], [0, 0, 1], [[ua, 0], [ub, 0], [ua, va]]);
    }
  }
  for (let k = -3; k <= 3; k++) {
    const ang = k * 0.36;
    const tx = Math.sin(ang) * 5.8;
    const ty = consRoofY(tx);
    b.consVerdigris.addStrut([0, EAVE_Y, SOUTH_Z - 0.02], [tx, ty - 0.04, SOUTH_Z - 0.02], 0.032, 0.032, 6);
  }

  // ---------------------------------------------------------------------------
  // 4. SOARING VAULTED GLASS ROOF, VERDIGRIS TRUSSES & CENTRAL OCTAGONAL CUPOLA
  // ---------------------------------------------------------------------------
  const zSegs = 12;
  for (let ix = 0; ix < rSegs; ix++) {
    const xa = -HALF_W + (ix / rSegs) * (HALF_W * 2);
    const xb = -HALF_W + ((ix + 1) / rSegs) * (HALF_W * 2);
    const ya = consRoofY(xa), yb = consRoofY(xb);
    const xm = (xa + xb) * 0.5;
    for (let iz = 0; iz < zSegs; iz++) {
      const za = NORTH_Z + (iz / zSegs) * (SOUTH_Z - NORTH_Z);
      const zb = NORTH_Z + ((iz + 1) / zSegs) * (SOUTH_Z - NORTH_Z);
      const zm = (za + zb) * 0.5;
      if (Math.hypot(xm, zm - CENTER_Z) < CONS.CUPOLA_R * 0.90) continue;
      b.consGlass.addQuad(
        [xa, ya, za], [xb, yb, za], [xb, yb, zb], [xa, ya, zb],
        [-xm * 0.14, -1, 0],
        [[ix * 0.58, iz * 0.85], [(ix + 1) * 0.58, iz * 0.85], [(ix + 1) * 0.58, (iz + 1) * 0.85], [ix * 0.58, (iz + 1) * 0.85]]
      );
    }
  }
  for (const zs of zStations) {
    const pts = [];
    for (let i = 0; i <= rSegs; i++) {
      const x = -HALF_W + (i / rSegs) * (HALF_W * 2);
      pts.push([x, consRoofY(x) - 0.04, zs]);
    }
    b.consVerdigris.addSweptTube(pts, 0.095, { sides: 8, smooth: true });
    const innerPts = pts.map(([x, y, z]) => [x * 0.985, y - 0.28, z]);
    b.iron.addSweptTube(innerPts, 0.036, { sides: 6, smooth: true });
    for (let i = 1; i < rSegs; i += 2) {
      b.iron.addStrut(pts[i], innerPts[i], 0.018, 0.018, 5);
    }
  }
  for (const frac of [-0.72, -0.44, -0.18, 0.18, 0.44, 0.72]) {
    const px = frac * HALF_W;
    const py = consRoofY(px) - 0.03;
    if (Math.abs(px) < CONS.CUPOLA_R * 0.88) {
      b.consVerdigris.addStrut([px, py, NORTH_Z], [px, py, CENTER_Z + CONS.CUPOLA_R], 0.042, 0.042, 6);
      b.consVerdigris.addStrut([px, py, CENTER_Z - CONS.CUPOLA_R], [px, py, SOUTH_Z], 0.042, 0.042, 6);
    } else {
      b.consVerdigris.addStrut([px, py, NORTH_Z], [px, py, SOUTH_Z], 0.048, 0.048, 8);
    }
  }

  const cupR = CONS.CUPOLA_R, cupBase = 8.42, cupEave = 9.85, cupApex = 11.25;
  const cupPts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return [Math.cos(a) * cupR, Math.sin(a) * cupR];
  });
  b.consVerdigris.addSweptTube(cupPts.map(([x, z]) => [x, cupBase, CENTER_Z + z]), 0.11, { sides: 8, closed: true });
  b.consVerdigris.addSweptTube(cupPts.map(([x, z]) => [x, cupEave, CENTER_Z + z]), 0.095, { sides: 8, closed: true });
  for (let i = 0; i < 8; i++) {
    const [x0, z0] = cupPts[i], [x1, z1] = cupPts[(i + 1) % 8];
    const p0B = [x0, cupBase, CENTER_Z + z0], p1B = [x1, cupBase, CENTER_Z + z1];
    const p0T = [x0, cupEave, CENTER_Z + z0], p1T = [x1, cupEave, CENTER_Z + z1];
    const apex = [0, cupApex, CENTER_Z];
    const nIn = [-(x0 + x1) * 0.25, -0.35, -(z0 + z1) * 0.25];
    b.consGlass.addQuad(p0B, p1B, p1T, p0T, nIn, [[0, 0], [1.4, 0], [1.4, 1.0], [0, 1.0]]);
    b.consGlass.addTri(p0T, p1T, apex, [nIn[0], -0.8, nIn[2]], [[0, 0], [1.4, 0], [0.7, 1.4]]);
    b.consVerdigris.addStrut(p0B, p0T, 0.068, 0.068, 8);
    b.consVerdigris.addStrut(p0T, apex, 0.062, 0.042, 8);
  }
  b.brass.addLathe(0, cupApex - 0.18, CENTER_Z, [[0.04, 0], [0.16, 0.18], [0.06, 0.36], [0.015, 0.85]], 14, { smooth: true });

  // ---------------------------------------------------------------------------
  // 5. FOUR INNER CLOISTER COLONNADE COLUMNS, ARCHED BRACES & HANGING LANTERNS
  // ---------------------------------------------------------------------------
  const colCoords = [[-4.05, -14.25 + DZ], [4.05, -14.25 + DZ], [-4.05, -22.15 + DZ], [4.05, -22.15 + DZ]];
  for (const [cx2, cz2] of colCoords) {
    b.consStone.addLathe(cx2, 0, cz2, [
      [0.34, 0], [0.34, 0.14], [0.28, 0.24], [0.24, 0.62], [0.29, 0.72], [0.22, 0.78],
    ], 12, { rotY: Math.PI / 12, smooth: true, capTop: true });
    const colTop = 5.35;
    b.consVerdigris.addLathe(cx2, 0.74, cz2, [
      [0.19, 0], [0.14, 0.20], [0.125, colTop - 0.98], [0.22, colTop - 0.78], [0.26, colTop - 0.68],
    ], 16, { smooth: true, capTop: true });
    b.brass.addLathe(cx2, 2.95, cz2, [[0.12, 0], [0.16, 0.03], [0.12, 0.06]], 16, { smooth: true, capTop: false, capBottom: false });
    const roofH = consRoofY(cx2) - 0.04;
    b.consVerdigris.addStrut([cx2, colTop, cz2], [cx2, roofH, cz2], 0.075, 0.065, 8);
    // Smooth arched knee-braces pointing strictly inward along the overhead cloister tie-beams (zero floating stubs!)
    const braceX = cx2 > 0 ? -1.35 : 1.35;
    const braceZ = cz2 > CENTER_Z ? -1.35 : 1.35;
    for (const [bx, bz] of [[braceX, 0], [0, braceZ]]) {
      const brace = sampleQuadBezier3(
        [cx2, colTop - 0.62, cz2],
        [cx2 + bx * 0.42, colTop - 0.10, cz2 + bz * 0.42],
        [cx2 + bx, colTop + 0.02, cz2 + bz],
        8
      );
      b.iron.addSweptTube(brace, 0.028, { sides: 6, smooth: true });
    }
    const ix = cx2 < 0 ? 1 : -1;
    const iz = cz2 > CENTER_Z ? -1 : 1;
    const lx = cx2 + ix * 0.56, lz = cz2 + iz * 0.56;
    b.iron.addSweptTube([
      [cx2, 4.18, cz2], [cx2 + ix * 0.32, 4.34, cz2 + iz * 0.32], [lx, 4.24, lz],
    ], 0.022, { sides: 6, smooth: true });
    buildHangingLantern(b, lx, 4.24, lz, 0.36, lanternAnchors, 0.96);
    colliders.push({ type: 'circle', x: cx2, z: cz2, r: 0.34 });
  }
  const tieY = 5.38;
  b.consVerdigris.addStrut([-4.05, tieY, -14.25 + DZ], [4.05, tieY, -14.25 + DZ], 0.068, 0.068, 8);
  b.consVerdigris.addStrut([-4.05, tieY, -22.15 + DZ], [4.05, tieY, -22.15 + DZ], 0.068, 0.068, 8);
  b.consVerdigris.addStrut([-4.05, tieY, -14.25 + DZ], [-4.05, tieY, -22.15 + DZ], 0.068, 0.068, 8);
  b.consVerdigris.addStrut([4.05, tieY, -14.25 + DZ], [4.05, tieY, -22.15 + DZ], 0.068, 0.068, 8);
  addIvyCurtain(b.consIvy, -4.05, tieY + 0.01, CENTER_Z, 3.6, 1.45, Math.PI / 2, 0.07);
  addIvyCurtain(b.consIvy, 4.05, tieY + 0.01, CENTER_Z, 3.6, 1.45, -Math.PI / 2, 0.07);
  addIvyCurtain(b.consIvy, 0, tieY + 0.01, -14.25 + DZ, 3.2, 1.25, Math.PI, 0.07);
  addIvyCurtain(b.consIvy, 0, tieY + 0.01, -22.15 + DZ, 3.2, 1.25, 0, 0.07);

  // Hanging central botanical verdigris chandelier ring above the Moondew Fountain!
  const chY = 5.95, chR = 1.48;
  b.consVerdigris.addStrut([0, cupApex - 0.08, CENTER_Z], [0, chY + 1.45, CENTER_Z], 0.022, 0.022, 8);
  const chRingPts = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [Math.cos(a) * chR, chY, CENTER_Z + Math.sin(a) * chR];
  });
  b.consVerdigris.addSweptTube(chRingPts, 0.055, { sides: 8, closed: true, smooth: true });
  b.brass.addSweptTube(chRingPts.map(([x, y, z]) => [x, y + 0.04, z]), 0.018, { sides: 6, closed: true, smooth: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rx = Math.cos(a) * chR, rz = CENTER_Z + Math.sin(a) * chR;
    b.iron.addStrut([0, chY + 1.45, CENTER_Z], [rx, chY + 0.02, rz], 0.012, 0.012, 5);
    b.brass.addLathe(rx, chY + 0.02, rz, [[0.03, 0], [0.09, 0.03], [0.08, 0.05]], 12, { smooth: true });
    candleSpots.push({ x: rx, y: chY + 0.07, z: rz, h: 0.24, r: 0.030, halo: 0.30 });
    addIvyCurtain(b.consIvy, rx, chY, rz, 1.35, 0.78, -a + Math.PI / 2, 0.05);
  }

  // ---------------------------------------------------------------------------
  // 6. HERO CENTERPIECE: TIERED MOONDEW LOTUS FOUNTAIN (0, -22.2, Lore #6!)
  // Rich dark-veined sage marble (`consMarble`), 24-sided smooth lathe, framed Gothic blind-arcade reliefs,
  // dedicated animated `fountainWater` shader, scrolling `waterJet` streams, notched veined lily pads & lotuses!
  // ---------------------------------------------------------------------------
  const fx = 0, fz = CENTER_Z;
  b.consMarble.addLathe(fx, 0, fz, [
    [2.02, 0], [2.00, 0.14], [1.84, 0.24], [1.80, 0.64], [1.94, 0.74],
    [1.92, 0.80], [1.74, 0.80], [1.70, 0.60],
  ], 24, { smooth: true, uvScaleU: 4.0, uvScaleV: 1.5 });
  // Darkened mossy interior basin floor beneath translucent water
  b.consMarble.addLathe(fx, 0, fz, [[1.71, 0.56], [1.71, 0.60]], 24, { smooth: true, capTop: true, capBottom: false });
  // Closed-return dual verdigris-copper lip rims (24 sides smooth!)
  b.consVerdigris.addLathe(fx, 0, fz, [
    [1.91, 0.71], [1.96, 0.74], [1.96, 0.79], [1.92, 0.815], [1.85, 0.815], [1.85, 0.795],
  ], 24, { smooth: true, capTop: false, capBottom: false });
  b.consVerdigris.addLathe(fx, 0, fz, [
    [1.79, 0.795], [1.79, 0.815], [1.73, 0.815], [1.71, 0.78], [1.73, 0.76],
  ], 24, { smooth: true, capTop: false, capBottom: false });
  // 12 sculpted verdigris vertical colonnettes + 2 projecting molded horizontal torus belly-rings + brass boss medallions
  // around the continuous smooth 24-sided veined marble drum (replaces pasted rectangular relief stickers!)
  for (const ry of [0.29, 0.58]) {
    b.consVerdigris.addLathe(fx, ry, fz, [
      [1.79, -0.024], [1.845, -0.012], [1.855, 0.0], [1.845, 0.012], [1.79, 0.024],
    ], 24, { smooth: true, capTop: false, capBottom: false });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = fx + Math.cos(a) * 1.825, cz = fz + Math.sin(a) * 1.825;
    b.consVerdigris.addLathe(cx, 0.22, cz, [
      [0.058, 0], [0.042, 0.08], [0.038, 0.36], [0.060, 0.44],
    ], 12, { smooth: true, capTop: true });
    b.brass.addLathe(cx, 0.42, cz, [[0.036, 0], [0.054, 0.018], [0.036, 0.036]], 12, { smooth: true, capTop: false, capBottom: false });
    // Sculpted round antique-brass rosette boss centered inside each smooth marble panel between colonnettes
    const am = ((i + 0.5) / 12) * Math.PI * 2;
    const cs = Math.cos(am), sn = Math.sin(am);
    b.brass.addBox(fx + cs * 1.815, 0.435, fz + sn * 1.815, 0.085, 0.085, 0.028, Math.atan2(cs, sn), 1.0, 0.022);
  }
  // Smooth 24-sided tiered dark-veined marble fountain pedestal + middle lotus bowl + upper verdigris chalice
  b.consMarble.addLathe(fx, 0.52, fz, [
    [0.54, 0], [0.46, 0.14], [0.30, 0.28], [0.24, 0.82], [0.44, 0.96],
    [0.88, 1.08], [0.94, 1.16], [0.88, 1.22], [0.76, 1.22], [0.72, 1.10],
  ], 24, { smooth: true, uvScaleU: 3.0, uvScaleV: 1.5 });
  b.consVerdigris.addLathe(fx, 0.52, fz, [
    [0.90, 1.12], [0.96, 1.16], [0.95, 1.22], [0.89, 1.235], [0.83, 1.235], [0.83, 1.215],
  ], 24, { smooth: true, capTop: false, capBottom: false });
  b.consVerdigris.addLathe(fx, 1.62, fz, [
    [0.24, 0], [0.15, 0.14], [0.12, 0.56], [0.26, 0.72], [0.44, 0.84], [0.42, 0.90], [0.34, 0.90], [0.30, 0.80],
  ], 20, { smooth: true });

  // Dedicated animated `fountainWater` discs (32 sides, alphaIndex = 1 -> strictly BEFORE candle flames alphaIndex = 6!)
  const addWaterDisc = (name, r, y, segs, waterMat) => {
    const wg = new GeoBuilder(name, null);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      wg.addTri(
        [0, 0, 0],
        [Math.cos(a1) * r, 0, Math.sin(a1) * r],
        [Math.cos(a0) * r, 0, Math.sin(a0) * r],
        [0, 1, 0],
        [[0.5, 0.5], [0.5 + 0.5 * Math.cos(a1), 0.5 + 0.5 * Math.sin(a1)], [0.5 + 0.5 * Math.cos(a0), 0.5 + 0.5 * Math.sin(a0)]]
      );
    }
    const wm = wg.toMesh(scene, waterMat);
    wm.position.set(fx, y, fz);
    wm.alphaIndex = 1;
    animated.fountainWaters.push(wm);
  };
  addWaterDisc('fountainWaterMain', 1.71, 0.70, 32, mats.fountainWaterMain);
  addWaterDisc('fountainWaterMid', 0.74, 1.67, 28, mats.fountainWaterMid);
  addWaterDisc('fountainWaterTop', 0.32, 2.47, 24, mats.fountainWaterTop);

  // 12 sculpted 3D bronze/verdigris waterspout nozzles + smooth scrolling parabolic water-jet streams
  // starting strictly INSIDE each open nozzle throat (water never pours through solid bowl walls!)
  const addWaterArc = (a, r0, y0, r1, y1, peak, rad) => {
    const cs = Math.cos(a), sn = Math.sin(a);
    const pts = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const r = r0 + (r1 - r0) * t;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * peak + t * t * y1;
      pts.push([fx + cs * r, y, fz + sn * r]);
    }
    b.waterJet.addSweptTube(pts, rad, { sides: 8, radiusEnd: rad * 0.62, smooth: true, capEnds: false, uvScaleV: 1.0 });
  };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addFountainSpout(b, fx, fz, a, 0.38, 2.435, 0.515, 2.445, 0.78);
    addWaterArc(a, 0.50, 2.442, 0.62, 1.66, 2.49, 0.013);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addFountainSpout(b, fx, fz, a, 0.87, 1.645, 1.055, 1.658, 1.05);
    addWaterArc(a, 1.035, 1.655, 1.34, 0.69, 1.74, 0.016);
  }

  // Smooth floating brass-cup votive candles & notched veined botanical lily pads placed on mathematically
  // non-overlapping mid-jet angle slots (>= 0.24 m clear open water between every candle, pad, and jet splash!)
  const slotStep = Math.PI / 4;
  const halfSlot = Math.PI / 8; // exact halfway between consecutive mid-bowl jets (k * PI/4)
  for (let i = 0; i < 4; i++) {
    const a = i * 2 * slotStep + halfSlot; // slots 0, 2, 4, 6
    const vx = fx + Math.cos(a) * 1.00, vz = fz + Math.sin(a) * 1.00;
    b.brass.addLathe(vx, 0.69, vz, [[0.03, 0], [0.072, 0.018], [0.064, 0.034]], 16, { smooth: true });
    candleSpots.push({ x: vx, y: 0.722, z: vz, h: 0.085, r: 0.022, halo: 0.24 });
  }
  for (const [ang, rr, lr, rot, lotus] of [
    [1 * slotStep + halfSlot, 1.04, 0.20, 0.6, true],
    [3 * slotStep + halfSlot, 1.04, 0.21, 2.1, false],
    [5 * slotStep + halfSlot, 1.04, 0.19, 3.8, true],
    [7 * slotStep + halfSlot, 1.04, 0.20, 1.2, false],
    [0 * slotStep + halfSlot, 1.46, 0.14, 4.9, true],
    [4 * slotStep + halfSlot, 1.46, 0.14, 0.3, false],
  ]) {
    addLilyPad(b, fx + Math.cos(ang) * rr, 0.703, fz + Math.sin(ang) * rr, lr, rot, lotus);
  }

  // Faceted translucent refracting Moon-Droplet crystal + delicate orbiting brass astrolabe filigree ring!
  const mdPivot = new TransformNode('moonDropPivot', scene);
  mdPivot.position.set(fx, 2.94, fz);
  const mdGb = new GeoBuilder('moonDropCrystal', null);
  mdGb.addLathe(0, -0.24, 0, [
    [0.008, 0], [0.11, 0.09], [0.165, 0.19], [0.145, 0.30], [0.075, 0.42], [0.008, 0.50],
  ], 16, { smooth: false, capTop: true });
  const mdMesh = mdGb.toMesh(scene, mats.consMoonDrop);
  if (mdMesh) { mdMesh.parent = mdPivot; mdMesh.alphaIndex = 3; }
  const mdRingGb = new GeoBuilder('moonDropRing', null);
  const mdrPts = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [Math.cos(a) * 0.27, Math.sin(a) * 0.27 * 0.42, Math.sin(a) * 0.27 * 0.91];
  });
  mdRingGb.addSweptTube(mdrPts, 0.008, { sides: 6, closed: true, smooth: true });
  const mdRingMesh = mdRingGb.toMesh(scene, mats.brass);
  if (mdRingMesh) mdRingMesh.parent = mdPivot;
  animated.moonDrop = { node: mdPivot, baseY: 2.94, mesh: mdMesh };
  colliders.push({ type: 'circle', x: fx, z: fz, r: 2.02 });

  // ---------------------------------------------------------------------------
  // 7. FOUR CORNER RAISED BOTANICAL PLANTER BEDS + TWIN ENTRANCE BRAZIERS
  // ---------------------------------------------------------------------------
  buildPlanterBed(b, -6.42, -13.65 + DZ, 1.56, 2.45, rng, colliders);
  buildPlanterBed(b, 6.42, -13.65 + DZ, 1.56, 2.45, rng, colliders);
  buildPlanterBed(b, -6.42, -22.75 + DZ, 1.56, 2.45, rng, colliders);
  buildPlanterBed(b, 6.42, -22.75 + DZ, 1.56, 2.45, rng, colliders);

  for (const sx of [-2.22, 2.22]) {
    const bz = -12.38 + DZ;
    b.consStone.addLathe(sx, 0, bz, [
      [0.34, 0], [0.34, 0.14], [0.26, 0.24], [0.22, 1.02], [0.30, 1.14], [0.26, 1.20],
    ], 12, { rotY: Math.PI / 12, smooth: true, capTop: true });
    b.consVerdigris.addLathe(sx, 1.18, bz, [[0.20, 0], [0.10, 0.10], [0.06, 0.54], [0.14, 0.62]], 12, { smooth: true });
    buildHangingLantern(b, sx, 2.22, bz, 0.0, lanternAnchors, 1.08);
    colliders.push({ type: 'circle', x: sx, z: bz, r: 0.36 });
  }

  buildTerracottaPot(b, -3.55, 0, -12.15 + DZ, 0.32, 0.50, rng, 'fern');
  buildTerracottaPot(b, 3.55, 0, -12.15 + DZ, 0.32, 0.50, rng, 'rose');
  buildTerracottaPot(b, -3.65, 0, -24.15 + DZ, 0.36, 0.54, rng, 'rose');
  buildTerracottaPot(b, 3.65, 0, -24.15 + DZ, 0.36, 0.54, rng, 'fern');
  colliders.push({ type: 'circle', x: -3.55, z: -12.15 + DZ, r: 0.36 });
  colliders.push({ type: 'circle', x: 3.55, z: -12.15 + DZ, r: 0.36 });
  colliders.push({ type: 'circle', x: -3.65, z: -24.15 + DZ, r: 0.40 });
  colliders.push({ type: 'circle', x: 3.65, z: -24.15 + DZ, r: 0.40 });

  // ---------------------------------------------------------------------------
  // 8. ANCIENT GNARLED WEEPING MOON-TREE SHRINE (0, -27.15, Lore #7!)
  // Smoothly tapered roots, trunk & 8 curved weeping boughs (radiusEnd -> 0.020 — zero blunt chopped logs!)
  // ---------------------------------------------------------------------------
  const tx = 0, tz = -23.15 + DZ, tr = 1.44;
  b.consStone.addLathe(tx, 0, tz, [
    [tr + 0.08, 0], [tr + 0.06, 0.14], [tr - 0.04, 0.24], [tr - 0.06, 0.48],
    [tr + 0.06, 0.56], [tr + 0.02, 0.62], [tr - 0.18, 0.62], [tr - 0.20, 0.44],
  ], 20, { smooth: true });
  const tsr = tr - 0.19;
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
    b.consSoil.addTri(
      [tx, 0.52, tz],
      [tx + Math.cos(a1) * tsr, 0.52, tz + Math.sin(a1) * tsr],
      [tx + Math.cos(a0) * tsr, 0.52, tz + Math.sin(a0) * tsr],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.8 * Math.cos(a1), 0.5 + 0.8 * Math.sin(a1)], [0.5 + 0.8 * Math.cos(a0), 0.5 + 0.8 * Math.sin(a0)]]
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const fx2 = tx + Math.cos(a) * 0.86, fz2 = tz + Math.sin(a) * 0.86;
    if (i % 2 === 0) addFoliageClump(b.consFern, fx2, 0.48, fz2, 1.15, 0.86, rng, 3);
    else addFoliageClump(b.consNightrose, fx2, 0.48, fz2, 1.05, 0.78, rng, 3);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const rPts = sampleQuadBezier3(
      [tx + Math.cos(a) * 0.92, 0.44, tz + Math.sin(a) * 0.92],
      [tx + Math.cos(a) * 0.42, 0.86, tz + Math.sin(a) * 0.42],
      [tx + Math.cos(a) * 0.14, 1.60, tz + Math.sin(a) * 0.14],
      6
    );
    b.consBark.addSweptTube(rPts, 0.10, { sides: 8, radiusEnd: 0.16, smooth: true });
  }
  b.consBark.addSweptTube([
    [tx, 0.42, tz], [tx - 0.10, 1.10, tz + 0.06], [tx + 0.05, 1.85, tz + 0.04],
    [tx + 0.09, 2.55, tz + 0.02], [tx - 0.04, 3.25, tz + 0.08], [tx + 0.04, 4.05, tz + 0.02],
  ], 0.34, { sides: 12, radiusEnd: 0.14, smooth: true });

  const boughs = [
    { a: 0.25, reach: 2.45, y0: 3.15, peak: 4.55, endY: 3.65, lantern: true },
    { a: 0.95, reach: 2.55, y0: 3.40, peak: 4.92, endY: 3.85, lantern: false },
    { a: 1.65, reach: 2.45, y0: 3.55, peak: 5.05, endY: 3.95, lantern: false },
    { a: 2.35, reach: 2.38, y0: 3.25, peak: 4.70, endY: 3.72, lantern: true },
    { a: 2.95, reach: 2.20, y0: 3.48, peak: 4.88, endY: 3.82, lantern: false },
    { a: -0.42, reach: 1.48, y0: 3.45, peak: 4.78, endY: 3.95, lantern: false },
    { a: -1.55, reach: 1.32, y0: 3.62, peak: 4.95, endY: 4.08, lantern: false },
    { a: -2.55, reach: 1.48, y0: 3.45, peak: 4.78, endY: 3.95, lantern: false },
  ];
  for (const bg of boughs) {
    const cs = Math.cos(bg.a), sn = Math.sin(bg.a);
    const ex = tx + cs * bg.reach;
    const ez = Math.max(SOUTH_Z + 0.52, tz + sn * bg.reach);
    const mx = tx + cs * bg.reach * 0.55;
    const mz = Math.max(SOUTH_Z + 0.68, tz + sn * bg.reach * 0.55);
    const bPts = sampleQuadBezier3([tx, bg.y0, tz], [mx, bg.peak, mz], [ex, bg.endY, ez], 7);
    b.consBark.addSweptTube(bPts, 0.135, { sides: 8, radiusEnd: 0.020, smooth: true });
    const midPt = bPts[3];
    addIvyCurtain(b.consIvy, midPt[0], midPt[1] - 0.02, midPt[2], 2.05, 1.95, bg.a, 0.08);
    addIvyCurtain(b.consIvy, midPt[0], midPt[1] - 0.02, midPt[2], 1.85, 1.75, bg.a + Math.PI * 0.5, 0.08);
    addIvyCurtain(b.consIvy, ex, bg.endY + 0.18, ez, 1.95, 2.05, bg.a + 0.4, 0.10);
    if (bg.lantern) {
      buildHangingLantern(b, midPt[0], midPt[1] - 0.04, midPt[2], 0.72, lanternAnchors, 0.88);
    }
  }
  colliders.push({ type: 'circle', x: tx, z: tz, r: tr + 0.10 });

  // ---------------------------------------------------------------------------
  // 9. EAST HERBALIST'S POTTING BENCH & TERRARIUM ALCOVE (x = +6.25, z = -22.2, Lore #8!)
  // Sculpted terracotta saucer + domed dark soil mound inside crystal-clear blown glass cloche!
  // ---------------------------------------------------------------------------
  const hx = 6.25, hz = CENTER_Z, hwB = 1.05, hdB = 2.65, bh = 0.84;
  b.wood.addBox(hx, bh - 0.035, hz, hwB, 0.07, hdB, 0, 1.25, 0.014);
  b.wood.addBox(hx, 0.24, hz, hwB - 0.16, 0.045, hdB - 0.18, 0, 1.25, 0.01);
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-1.18, 1.18]) {
      b.wood.addLathe(hx + sx, 0, hz + sz, [[0.048, 0], [0.036, 0.24], [0.052, 0.52], [0.042, bh - 0.06]], 12, { smooth: true });
    }
  }
  b.wood.addBox(hx + hwB * 0.5 - 0.04, bh + 0.08, hz, 0.07, 0.16, hdB, 0, 1.2, 0.01);
  buildOpenGrimoire(b, hx - 0.12, bh + 0.02, hz - 0.08, -Math.PI / 2, 0.0, 0.72);

  // Crystal-clear blown-glass Wardian cloche bell-jar with terracotta planter dish & rich domed soil mound!
  const clx = hx - 0.06, clz = hz + 0.82;
  b.brass.addLathe(clx, bh, clz, [[0.245, 0], [0.255, 0.026], [0.228, 0.042], [0.205, 0.038]], 24, { smooth: true, capTop: true });
  // Low mossy terracotta saucer seated inside the brass base
  b.consTerracotta.addLathe(clx, bh + 0.034, clz, [
    [0.165, 0], [0.194, 0.024], [0.198, 0.044], [0.180, 0.046], [0.172, 0.024],
  ], 22, { smooth: true, capTop: false });
  // Gently domed dark damp mossy soil mound so the fern visibly roots into real earth (never bare brass!)
  b.consSoil.addLathe(clx, bh + 0.054, clz, [
    [0.178, 0.0], [0.155, 0.022], [0.115, 0.038], [0.062, 0.048], [0.008, 0.052],
  ], 20, { smooth: true, capBottom: false, uvScaleU: 1.5, uvScaleV: 0.4 });
  // Smooth curved hand-blown glass dome (dedicated `clocheGlass` shader — crisp Fresnel & pinpoint glints!)
  b.clocheGlass.addLathe(clx, bh + 0.040, clz, [
    [0.212, 0], [0.212, 0.25], [0.198, 0.34], [0.158, 0.415], [0.095, 0.468], [0.022, 0.492],
  ], 24, { smooth: true, capTop: false, capBottom: false });
  b.brass.addLathe(clx, bh + 0.488, clz, [[0.022, 0], [0.036, 0.022], [0.014, 0.056], [0.006, 0.068]], 14, { smooth: true });
  addFoliageClump(b.consFern, clx, bh + 0.088, clz, 0.31, 0.28, rng, 3);

  // Smooth brass watering can with curved spout
  const wcx = hx + 0.04, wcz = hz - 0.86;
  b.brass.addLathe(wcx, bh, wcz, [[0.11, 0], [0.12, 0.04], [0.095, 0.22], [0.065, 0.24]], 16, { smooth: true });
  b.brass.addSweptTube(
    sampleQuadBezier3([wcx - 0.09, bh + 0.07, wcz], [wcx - 0.23, bh + 0.16, wcz - 0.05], [wcx - 0.32, bh + 0.25, wcz - 0.09], 8),
    0.017, { sides: 8, radiusEnd: 0.010, smooth: true }
  );
  b.brass.addLathe(wcx - 0.33, bh + 0.24, wcz - 0.09, [[0.014, 0], [0.042, 0.025]], 12, { smooth: true });
  b.brass.addSweptTube(
    sampleQuadBezier3([wcx + 0.08, bh + 0.06, wcz], [wcx + 0.22, bh + 0.18, wcz], [wcx + 0.05, bh + 0.28, wcz], 8),
    0.012, { sides: 6, smooth: true }
  );

  buildTerracottaPot(b, hx + 0.24, bh, hz + 0.42, 0.11, 0.16, rng, 'rose');
  buildTerracottaPot(b, hx + 0.26, bh, hz - 0.46, 0.09, 0.14, rng, 'fern');
  buildTerracottaPot(b, hx - 0.18, 0.26, hz + 0.65, 0.18, 0.26, rng, 'none');
  buildTerracottaPot(b, hx + 0.14, 0.26, hz + 0.22, 0.16, 0.24, rng, 'none');
  buildTerracottaPot(b, hx - 0.08, 0.26, hz - 0.62, 0.20, 0.28, rng, 'none');

  // Smooth glowing botanical elixir phials with tapered cork stoppers!
  b.potionGreen.addLathe(hx + 0.20, bh, hz + 1.08, [[0.05, 0], [0.062, 0.055], [0.054, 0.095], [0.022, 0.135], [0.027, 0.16]], 16, { smooth: true });
  b.wood.addLathe(hx + 0.20, bh + 0.155, hz + 1.08, [[0.018, 0], [0.023, 0.028]], 12, { smooth: true });
  b.potionViolet.addLathe(hx + 0.04, bh, hz + 1.14, [[0.042, 0], [0.054, 0.048], [0.046, 0.084], [0.020, 0.115], [0.024, 0.14]], 16, { smooth: true });
  b.wood.addLathe(hx + 0.04, bh + 0.135, hz + 1.14, [[0.016, 0], [0.021, 0.026]], 12, { smooth: true });

  // All 3 bench candles seated properly inside smooth turned brass drip saucers!
  for (const [cx3, cz3, ch3, cr3] of [
    [hx - 0.22, hz + 0.46, 0.20, 0.026],
    [hx - 0.24, hz - 0.56, 0.15, 0.024],
    [hx + 0.22, hz - 1.12, 0.24, 0.028],
  ]) {
    b.brass.addLathe(cx3, bh, cz3, [[0.036, 0], [0.052, 0.012], [0.048, 0.020], [0.034, 0.016]], 16, { smooth: true });
    candleSpots.push({ x: cx3, y: bh + 0.018, z: cz3, h: ch3, r: cr3, halo: 0.25 });
  }
  colliders.push({ type: 'box', minX: hx - hwB * 0.5 - 0.08, maxX: hx + hwB * 0.5 + 0.08, minZ: hz - hdB * 0.5 - 0.08, maxZ: hz + hdB * 0.5 + 0.08 });

  addConservatoryDecals(b.consGardeningDecals, hx, hz, bh, DZ);

  // ---------------------------------------------------------------------------
  // 10. WEST CLOISTER ARCHWAY FLANKING AMPHORA URNS (bench & trellis cleared for portal)
  // ---------------------------------------------------------------------------
  const gz = CENTER_Z;
  buildTerracottaPot(b, -6.35, 0, gz - 1.98, 0.34, 0.68, rng, 'rose');
  buildTerracottaPot(b, -6.35, 0, gz + 1.98, 0.34, 0.68, rng, 'rose');
  colliders.push({ type: 'circle', x: -6.35, z: gz - 1.98, r: 0.38 });
  colliders.push({ type: 'circle', x: -6.35, z: gz + 1.98, r: 0.38 });

  // ---------------------------------------------------------------------------
  // 11. TEAL-SILVER VOLUMETRIC MOONLIGHT SHAFTS STREAMING THROUGH THE CUPOLA
  // ---------------------------------------------------------------------------
  const rayGb = new GeoBuilder('consGodRays', null);
  for (const [rx, rz, tx2, tz2, wTop, wBot] of [
    [-0.8, CENTER_Z + 0.8, -0.2, CENTER_Z - 0.4, 1.65, 2.85],
    [0.9, CENTER_Z + 0.6, 0.3, CENTER_Z - 0.3, 1.55, 2.65],
    [0.0, CENTER_Z - 0.9, 0.0, tz + 0.4, 1.45, 2.45],
    [0.2, CENTER_Z + 0.2, -0.1, CENTER_Z, 1.90, 3.15],
  ]) {
    const dx = tx2 - rx, dz = tz2 - rz;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len, pz = dx / len;
    const yTop = 9.4, yBot = 0.6;
    rayGb.addQuad(
      [rx - px * wTop, yTop, rz - pz * wTop], [rx + px * wTop, yTop, rz + pz * wTop],
      [tx2 + px * wBot, yBot, tz2 + pz * wBot], [tx2 - px * wBot, yBot, tz2 - pz * wBot],
      [dx / len, 0.15, dz / len], [[0, 1], [1, 1], [1, 0], [0, 0]]
    );
  }
  const godRayMesh = rayGb.toMesh(scene, mats.consGodRay);
  if (godRayMesh) godRayMesh.alphaIndex = 5;
  animated.godRayMesh = godRayMesh;

  return { animated, godRayMesh };
}
