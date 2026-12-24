import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { pointedArchY, samplePointedArch } from '../utils/archMath.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { addAlignedLancetTracery, CORR } from './buildCorridor.js';
import { buildLoggia } from './castle/loggia.js';
import { LOGGIA, LOGGIA_LAMP } from './castle/loggiaPlan.js';
import { NECROPOLIS } from './necropolisState.js';

/**
 * Spatial constants for the East Wing:
 * - «Виадук Шепчущих Ветров» (Open-air Nocturnal Gothic Viaduct Bridge, x in [16.40, 32.40])
 * - «Башня Затмений» (12-sided Grand Nocturnal Observatory & Astrolabe Rotunda, centered at (39.80, -12.20))
 */
export const OBS = {
  Z_MID: CORR.Z_MID, // -12.20
  W_THROAT_X0: 15.42,
  W_THROAT_X1: 16.40,
  W_GATE_HW: 1.46,
  GATE_SPRING: 3.32,
  GATE_RISE: 1.42, // apex = 4.74 m (matches buildCorridor.js East portal exactly!)

  VIA_X0: 16.40,
  VIA_X1: 32.40,
  VIA_HW: 1.75,
  VIA_BAYS: [16.40, 20.40, 24.40, 28.40, 32.40],

  E_THROAT_X0: 32.40,
  E_GATE_HW: 1.38,

  CX: 39.80,
  CZ: CORR.Z_MID,
  SIDES: 12,
  RV: 6.22,
  APOTHEM: 6.22 * Math.cos(Math.PI / 12), // 6.00805 m -> West flat wall at x = 33.79195
  FACET_HW: 6.22 * Math.sin(Math.PI / 12), // 1.60986 m
  WALL_T: 0.72,
  WALL_H: 9.0,
  DOME_R: 6.05,
  DOME_H: 6.0, // crown at y = 15.0 m
  ABYSS_Y: -32.0,
};

function quadBez3(p0, p1, p2, segs = 10) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
      u * u * p0[2] + 2 * u * t * p1[2] + t * t * p2[2],
    ]);
  }
  return pts;
}

/**
 * Helper: sculpted 3D wrought-iron & antique-brass flaming tripod brazier with glowing ember bed.
 * Pushes the flame & halo coordinates into `brazierSpots`.
 */
function addFlamingBrazier(b, x, baseY, z, brazierSpots, scale = 1.0, onPedestal = false) {
  const legH = onPedestal ? 0.36 * scale : 0.86 * scale;
  const bowlY = baseY + legH;
  const bowlR = 0.28 * scale;
  if (!onPedestal) {
    // 3 gracefully flared forged-iron tripod legs + lower stretcher ring
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.35;
      const cs = Math.cos(a), sn = Math.sin(a);
      const pts = quadBez3(
        [x + cs * 0.29 * scale, baseY + 0.01, z + sn * 0.29 * scale],
        [x + cs * 0.14 * scale, baseY + legH * 0.55, z + sn * 0.14 * scale],
        [x + cs * 0.24 * scale, bowlY + 0.04 * scale, z + sn * 0.24 * scale],
        8
      );
      b.iron.addSweptTube(pts, 0.024 * scale, { sides: 8, radiusEnd: 0.018 * scale, smooth: true });
      b.brass.addLathe(x + cs * 0.29 * scale, baseY, z + sn * 0.29 * scale, [
        [0.042 * scale, 0], [0.036 * scale, 0.035 * scale], [0.022 * scale, 0.06 * scale],
      ], 10, { smooth: true });
    }
    b.brass.addLathe(x, baseY + legH * 0.42, z, [
      [0.14 * scale, -0.015 * scale], [0.195 * scale, 0], [0.14 * scale, 0.015 * scale],
    ], 16, { smooth: true, capTop: false, capBottom: false });
  } else {
    // Short heavy turned stone-to-iron pedestal stem
    b.iron.addLathe(x, baseY, z, [
      [0.18 * scale, 0], [0.15 * scale, 0.08 * scale], [0.10 * scale, legH * 0.65], [0.18 * scale, legH],
    ], 12, { smooth: true });
    b.brass.addLathe(x, baseY + legH * 0.55, z, [
      [0.10 * scale, 0], [0.135 * scale, 0.02 * scale], [0.10 * scale, 0.04 * scale],
    ], 12, { smooth: true, capTop: false, capBottom: false });
  }
  // Ribbed dark-iron fire dish + decorative gilded bronze rim band
  b.iron.addLathe(x, bowlY - 0.04 * scale, z, [
    [0.08 * scale, 0], [bowlR * 0.72, 0.08 * scale], [bowlR, 0.19 * scale],
    [bowlR * 1.12, 0.24 * scale], [bowlR * 1.06, 0.27 * scale], [bowlR * 0.88, 0.25 * scale],
    [bowlR * 0.68, 0.14 * scale],
  ], 18, { smooth: true, capTop: false });
  b.brass.addLathe(x, bowlY + 0.19 * scale, z, [
    [bowlR * 1.02, -0.016 * scale], [bowlR * 1.16, 0], [bowlR * 1.02, 0.016 * scale],
  ], 18, { smooth: true, capTop: false, capBottom: false });
  // Glowing domed bed of charred coals & embers inside bowl
  b.ember.addLathe(x, bowlY + 0.16 * scale, z, [
    [bowlR * 0.84, 0], [bowlR * 0.68, 0.065 * scale], [bowlR * 0.34, 0.11 * scale], [0.02 * scale, 0.125 * scale],
  ], 14, { smooth: true, capBottom: false });
  brazierSpots.push({ x, y: bowlY + 0.24 * scale, z, scale, windBowl:true });
}

/**
 * Helper: suspended octagonal oxidized-bronze & brass astral sanctuary lantern.
 */
function addAstralLantern(b, x, topY, z, chainLen, lanternAnchors, scale = 1.0, glazed = false) {
  const lTop = topY - chainLen;
  const lBot = lTop - 0.38 * scale;
  const lR = 0.135 * scale;
  if (chainLen > 0.02) {
    b.iron.addStrut([x, topY, z], [x, lTop + 0.14 * scale, z], 0.012 * scale, 0.012 * scale, 6);
  }
  b.obsCopper.addLathe(x, lBot - 0.08 * scale, z, [
    [0.010 * scale, 0], [0.048 * scale, 0.05 * scale], [lR, 0.08 * scale], [lR * 0.90, 0.11 * scale],
  ], 8, { smooth: false });
  b.obsCopper.addLathe(x, lTop, z, [
    [lR * 1.28, 0], [lR * 0.72, 0.09 * scale], [0.024 * scale, 0.16 * scale],
  ], 8, { smooth: false });
  b.brass.addLathe(x, lTop - 0.005 * scale, z, [
    [lR * 1.22, -0.012 * scale], [lR * 1.32, 0], [lR * 1.22, 0.012 * scale],
  ], 12, { smooth: true, capTop: false, capBottom: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.brass.addStrut(
      [x + Math.cos(a) * lR * 0.92, lBot + 0.02 * scale, z + Math.sin(a) * lR * 0.92],
      [x + Math.cos(a) * lR * 1.08, lTop + 0.01 * scale, z + Math.sin(a) * lR * 1.08],
      0.008 * scale, 0.008 * scale, 5
    );
    if (glazed) {
      // The glass beds into the six bars, the turned tray and the cap. Only
      // the lamps exposed to the wind are glazed; the chapel cages stay open.
      const pane = (j,v) => {
        const angle = j*Math.PI/3, r = lR*(.91+.16*v);
        return [x+r*Math.cos(angle), lBot+(.027+.354*v)*scale, z+r*Math.sin(angle)];
      };
      const N = [Math.cos(a+Math.PI/6),0,Math.sin(a+Math.PI/6)];
      b.windGlass.addQuad(pane(i,0),pane(i+1,0),pane(i+1,1),pane(i,1),N,[[0,0],[1,0],[1,1],[0,1]]);
      for (const v of [.075,.91]) b.obsCopper.addStrut(pane(i,v),pane(i+1,v),.0045*scale,.0045*scale,5);
    }
  }
  b.wax.addLathe(x, lBot + 0.03 * scale, z, [
    [0.034 * scale, 0], [0.038 * scale, 0.12 * scale], [0.026 * scale, 0.16 * scale],
  ], 10, { smooth: true });
  const flameH=.13*scale;
  lanternAnchors.push([x,lBot+.19*scale,z,flameH]);
}

/**
 * Helper: build an E-W vaulted pointed-arch stone gatehouse tunnel spanning [x0, x1] at Z = OBS.Z_MID,
 * complete with exterior stone side walls, crenellated gatehouse deck & twin octagonal turrets.
 * `floorX1` lets the cobble floor run through an adjacent thick portal wall without duplicating jambs/vaults!
 */
function buildGatehouseThroat(b, x0, x1, hw, turretSide, lanternAnchors, { floorX0 = x0, floorX1 = x1, thresholdX0 = true, thresholdX1 = true } = {}) {
  const zc = OBS.Z_MID;
  const sp = OBS.GATE_SPRING, rise = OBS.GATE_RISE;
  const len = x1 - x0, xm = (x0 + x1) * 0.5;
  const uvS = 2.6, floorUv = 2.4;
  const wallT = 0.62;
  const archPts = samplePointedArch(hw, sp, rise, 14, 0.86);

  // Continuous world-space UV wet cobblestone floor (never overlaps adjacent floor slabs!)
  b.viaductCobble.addQuad(
    [floorX0, 0, zc - hw], [floorX1, 0, zc - hw], [floorX1, 0, zc + hw], [floorX0, 0, zc + hw],
    [0, 1, 0], [[floorX0 / floorUv, 0], [floorX1 / floorUv, 0], [floorX1 / floorUv, (hw * 2) / floorUv], [floorX0 / floorUv, (hw * 2) / floorUv]]
  );
  // Solid underside sub-deck slab strictly BELOW y = 0 (-0.10 .. -1.75) so zero z-fighting with cobble!
  b.obsStone.addBox((floorX0 + floorX1) * 0.5, -0.92, zc, (floorX1 - floorX0) + 0.04, 1.64, (hw + wallT) * 2, 0, 2.6, 0.02);
  for (const zs of [-1, 1]) {
    const wz = zc + zs * hw;
    b.obsStone.addQuad([x0, 0, wz], [x1, 0, wz], [x1, sp, wz], [x0, sp, wz], [0, 0, -zs], [[x0 / uvS, 0], [x1 / uvS, 0], [x1 / uvS, sp / uvS], [x0 / uvS, sp / uvS]]);
    b.dressed.addBox(xm, 0.10, wz - zs * 0.05, len, 0.20, 0.14, 0, 1.6, 0.015);
    b.dressed.addBox(xm, sp - 0.04, wz - zs * 0.05, len, 0.12, 0.14, 0, 1.6, 0.015);
    // Outward-facing solid exterior side wall down into the chasm!
    const ez = zc + zs * (hw + wallT);
    b.obsStone.addQuad([x0, OBS.ABYSS_Y, ez], [x1, OBS.ABYSS_Y, ez], [x1, sp + 1.85, ez], [x0, sp + 1.85, ez], [0, 0, zs], [[0, 0], [len / uvS, 0], [len / uvS, (sp + 34) / uvS], [0, (sp + 34) / uvS]]);
  }
  // Interior pointed barrel vault + exterior flat crenellated gatehouse deck cap
  for (let i = 0; i < archPts.length - 1; i++) {
    const [ua, ya] = archPts[i], [ub, yb] = archPts[i + 1];
    b.obsStone.addQuad(
      [x0, ya, zc + ua], [x1, ya, zc + ua], [x1, yb, zc + ub], [x0, yb, zc + ub],
      [0, -1, -(ua + ub) * 0.22], [[0, i * 0.25], [len / 2.2, i * 0.25], [len / 2.2, (i + 1) * 0.25], [0, (i + 1) * 0.25]]
    );
  }
  if (len >= 0.90) {
    b.dressed.addSweptTube(archPts.map(([u, y]) => [xm, y - 0.02, zc + u]), 0.085, { sides: 8, smooth: true });
  }
  b.obsStone.addBox(xm, sp + rise + 0.34, zc, len + 0.04, 0.62, (hw + wallT) * 2 + 0.18, 0, 2.2, 0.02);
  addAstralLantern(b, (floorX0 + floorX1) * 0.5, sp + rise - 0.04, zc, 0.85, lanternAnchors, 0.92);

  // Exterior arched portal facade on the bridge-facing side (`turretSide` = +1 at x1, -1 at x0)
  const fx = turretSide > 0 ? x1 : x0;
  const outX = turretSide;
  const topH = sp + 1.85;
  for (const zs of [-1, 1]) {
    const za = zs < 0 ? zc - hw - wallT : zc + hw;
    const zb = zs < 0 ? zc - hw : zc + hw + wallT;
    b.obsStone.addQuad([fx, OBS.ABYSS_Y, za], [fx, OBS.ABYSS_Y, zb], [fx, topH, zb], [fx, topH, za], [outX, 0, 0]);
    // Slender octagonal flanking gatehouse turret plunging down into the chasm & rising to a copper cone!
    const tz = zc + zs * (hw + wallT - 0.04);
    b.obsStone.addLathe(fx + outX * 0.12, OBS.ABYSS_Y, tz, [
      [0.82, 0], [0.68, 28], [0.56, 32], [0.52, 32 + topH - 0.4], [0.64, 32 + topH], [0.64, 32 + topH + 0.55],
    ], 8, { smooth: false });
    b.obsCopper.addLathe(fx + outX * 0.12, topH + 0.55, tz, [
      [0.60, 0], [0.32, 0.95], [0.06, 2.05], [0.02, 2.35],
    ], 8, { smooth: false });
    // Aligned portal jamb column
    b.dressed.addLathe(fx + outX * 0.06, 0, zc + zs * hw, [
      [0.20, 0], [0.20, 0.24], [0.145, 0.36], [0.145, sp - 0.16], [0.22, sp], [0.23, sp + 0.05],
    ], 14, { smooth: true });
    b.brass.addLathe(fx + outX * 0.06, 2.0, zc + zs * hw, [[0.135, 0], [0.175, 0.025], [0.135, 0.05]], 12, { smooth: true, capTop: false, capBottom: false });
  }
  for (let i = 0; i < archPts.length - 1; i++) {
    const [ua, ya] = archPts[i], [ub, yb] = archPts[i + 1];
    b.obsStone.addQuad([fx, ya, zc + ua], [fx, yb, zc + ub], [fx, topH, zc + ub], [fx, topH, zc + ua], [outX, 0, 0]);
  }
  b.dressed.addSweptTube(archPts.map(([u, y]) => [fx + outX * 0.08, y + 0.02, zc + u]), 0.13, { sides: 10, smooth: true });
  b.brass.addSweptTube(
    samplePointedArch(hw + 0.18, sp, rise + 0.16, 14, 0.86).map(([u, y]) => [fx + outX * 0.14, y, zc + u]),
    0.032, { sides: 8, smooth: true }
  );
  // Battlement merlons crowning the gatehouse bridge parapet
  for (let m = -2; m <= 2; m++) {
    b.obsStone.addBox(fx + outX * 0.04, topH + 0.42, zc + m * 0.72, 0.28, 0.44, 0.42, 0, 1.4, 0.015);
  }
  // Raised beveled stone threshold strip (only on boundaries without an adjacent existing threshold!)
  if (thresholdX0) b.dressed.addBox(floorX0, 0.014, zc, 0.28, 0.028, hw * 2 + 0.16, 0, 1.6, 0.008);
  if (thresholdX1) b.dressed.addBox(floorX1, 0.014, zc, 0.28, 0.028, hw * 2 + 0.16, 0, 1.6, 0.008);
}

/**
 * Helper: build the «Виадук Шепчущих Ветров» open-air moonlit Gothic stone bridge (x in [16.40, 32.40]).
 */
function buildViaductBridge(b, lanternAnchors, brazierSpots) {
  const { VIA_X0: x0, VIA_X1: x1, VIA_HW: hw, VIA_BAYS: bays, Z_MID: zc } = OBS;
  const len = x1 - x0;
  const uvS = 2.4;

  // 1. Continuous seamless wet moonlit basalt cobblestone bridge deck (y = 0) with world-space UVs
  b.viaductCobble.addQuad(
    [x0, 0, zc - hw], [x1, 0, zc - hw], [x1, 0, zc + hw], [x0, 0, zc + hw],
    [0, 1, 0], [[x0 / uvS, 0], [x1 / uvS, 0], [x1 / uvS, (hw * 2) / uvS], [x0 / uvS, (hw * 2) / uvS]]
  );
  // Subtle raised edge curbs + outer cornice girder beams strictly BELOW y = -0.10 (zero z-fighting with cobble deck!)
  for (const zs of [-1, 1]) {
    const curbZ = zc + zs * (hw - 0.08);
    // Leave the south curb out of the stair throat; a 4 cm strip across the
    // opening would read as a false obstacle at the top of the descent.
    const portalLeft = NECROPOLIS.STAIR_X0 - NECROPOLIS.PORTAL_WALL;
    const portalRight = NECROPOLIS.STAIR_X1 + NECROPOLIS.PORTAL_WALL;
    const segments = zs === -1 ? [[x0, portalLeft], [portalRight, x1]] : [[x0, LOGGIA.left], [LOGGIA.right,x1]];
    for (const [start, end] of segments) {
      const mid = (start + end) * .5, width = end - start;
      b.dressed.addBox(mid, 0.02, curbZ, width, 0.04, 0.16, 0, 1.8, 0.008);
      b.obsStone.addBox(mid, -0.92, zc + zs * (hw + 0.18), width, 1.64, 0.48, 0, 2.6, 0.02);
      b.dressed.addBox(mid, -0.14, zc + zs * (hw + 0.44), width, 0.18, 0.16, 0, 2.0, 0.02);
      b.dressed.addBox(mid, -1.72, zc + zs * (hw + 0.42), width, 0.14, 0.16, 0, 2.0, 0.02);
    }
  }
  // Solid structural sub-deck slab strictly beneath the cobblestone surface (y = -0.10 .. -1.75)
  b.obsStone.addBox((x0 + x1) * 0.5, -0.925, zc, len + 0.04, 1.65, hw * 2 + 0.04, 0, 2.8, 0.02);

  // 2. Monumental stepped Gothic stone bridge piers plunging down into the abyssal mist (y = -32 .. -0.10 — never touches y = 0!)
  for (let i = 0; i < bays.length; i++) {
    const bx = bays[i];
    b.obsStone.addBox(bx, -3.55, zc, 1.12, 6.90, (hw + 0.36) * 2, 0, 3.0, 0.03); // top = -0.10, bottom = -7.00
    b.obsStone.addBox(bx, -19.5, zc, 1.56, 25.0, (hw + 0.62) * 2, 0, 3.6, 0.04);
    b.dressed.addBox(bx, -7.0, zc, 1.66, 0.24, (hw + 0.72) * 2, 0, 2.2, 0.03);

    // Sculpted upper octagonal pier pedestals along North & South bridge parapets (x = 20.4, 24.4, 28.4)
    if (i >= 1 && i <= 3) {
      for (const zs of [-1, 1]) {
        const pz = zc + zs * (hw + 0.24);
        // Outer tall stone buttress column carrying the soaring open-sky flying arch!
        b.obsStone.addBox(bx, 2.55, pz + zs * 0.20, 0.56, 5.10, 0.56, 0, 2.0, 0.02);
        b.dressed.addBox(bx, 5.12, pz + zs * 0.20, 0.68, 0.16, 0.68, 0, 1.6, 0.02);
        // Sharp carved Gothic stone pinnacle spire crowned with a tarnished bronze needle!
        b.obsStone.addLathe(bx, 5.20, pz + zs * 0.20, [
          [0.32, 0], [0.24, 0.45], [0.06, 1.55], [0.015, 1.80],
        ], 4, { smooth: false });
        b.brass.addLathe(bx, 6.95, pz + zs * 0.20, [[0.04, 0], [0.015, 0.28]], 8, { smooth: true });

        // Lower inboard octagonal pedestal supporting a flaming wrought-iron brazier!
        const portalPier = zs === -1 && (i === 1 || i === 2);
        const brz = zc + zs * (hw + 0.04 - (portalPier ? 0.52 : 0));
        b.obsStone.addLathe(bx, 0, brz - zs * 0.04, [
          [0.30, 0], [0.28, 0.18], [0.21, 0.30], [0.20, 1.12], [0.28, 1.24], [0.29, 1.30],
        ], 8, { smooth: false });
        addFlamingBrazier(b, bx, 1.30, brz - zs * 0.04, brazierSpots, 0.88, true);
      }
      // Graceful soaring open-sky pointed transverse Gothic stone arch (apex y = 7.45 m!)
      const archSpanHW = hw + 0.38;
      const flyPts = samplePointedArch(archSpanHW, 4.95, 2.48, 14, 0.86).map(([u, y]) => [bx, y, zc + u]);
      b.dressed.addSweptTube(flyPts, 0.16, { sides: 10, smooth: true });
      b.obsStone.addSweptTube(
        samplePointedArch(archSpanHW + 0.06, 5.05, 2.66, 14, 0.86).map(([u, y]) => [bx, y, zc + u]),
        0.10, { sides: 8, smooth: true }
      );
      // Warm hanging astral wind-lantern suspended centrally beneath the flying arch apex!
      addAstralLantern(b, bx, 7.30, zc, 1.85, lanternAnchors, 1.05, true);
    }
  }

  // 3. Pierced 3D Gothic stone parapet balustrades & deep pointed under-bridge arches in each of the 4 bays!
  for (let i = 0; i < bays.length - 1; i++) {
    const xa = bays[i], xb = bays[i + 1];
    const xm = (xa + xb) * 0.5, bw = xb - xa;

    // Deep pointed Gothic under-arch supporting the viaduct bay over the chasm (springY = -5.6, apex = -1.78)
    const uArch = samplePointedArch(bw * 0.5 - 0.42, -5.6, 3.82, 12, 0.90);
    for (let k = 0; k < uArch.length - 1; k++) {
      const [ua, ya] = uArch[k], [ub, yb] = uArch[k + 1];
      b.obsStone.addQuad(
        [xm + ua, ya, zc - hw - 0.34], [xm + ua, ya, zc + hw + 0.34],
        [xm + ub, yb, zc + hw + 0.34], [xm + ub, yb, zc - hw - 0.34],
        [0, -1, 0]
      );
      for (const zs of [-1, 1]) {
        const ez = zc + zs * (hw + 0.34);
        b.obsStone.addQuad([xm + ua, ya, ez], [xm + ub, yb, ez], [xm + ub, -1.70, ez], [xm + ua, -1.70, ez], [0, 0, zs]);
      }
    }
    for (const zs of [-1, 1]) {
      b.dressed.addSweptTube(uArch.map(([u, y]) => [xm + u, y, zc + zs * (hw + 0.36)]), 0.12, { sides: 8, smooth: true });

      // North & South pierced Gothic stone parapet balustrade (y = 0 .. 1.16 m).
      // Bay 1 on the south side leaves a precise 2.60 m opening for the
      // Lower Necropolis stair; its two short parapet returns remain grounded.
      const pz = zc + zs * (hw + 0.18);
      const hasNecropolisOpening = i === 1 && zs === -1;
      const segments = hasNecropolisOpening
        ? [[xa, NECROPOLIS.STAIR_X0 - NECROPOLIS.PORTAL_WALL], [NECROPOLIS.STAIR_X1 + NECROPOLIS.PORTAL_WALL, xb]]
        : i===1 && zs===1 ? [[xa,LOGGIA.left],[LOGGIA.right,xb]] : [[xa, xb]];
      for (const [sa, sb] of segments) {
        const sw = sb - sa;
        const sm = (sa + sb) * 0.5;
        const sc0 = sa + 0.32, sc1 = sb - 0.32;
        const scw = Math.max(0.12, sc1 - sc0);
        b.obsStone.addBox(sm, 0.18, pz, sw, 0.36, 0.34, 0, 1.8, 0.015);
        b.dressed.addBox(sm, 1.11, pz, sw, 0.12, 0.42, 0, 1.8, 0.016);
        const count = sw<.8?1:6;
        for (let c = 0; c <= count; c++) {
          const cx = sc0 + (c / count) * scw;
          b.dressed.addLathe(cx, 0.36, pz, [
            [0.068, 0], [0.048, 0.08], [0.046, 0.56], [0.068, 0.69],
          ], 8, { smooth: true });
          if (c < count) {
            const nx = sc0 + ((c + 1) / count) * scw;
            const mx = (cx + nx) * 0.5;
            const mini = samplePointedArch((nx - cx) * 0.48, 0.78, 0.25, 6, 0.90).map(([u, y]) => [mx + u, y, pz]);
            b.dressed.addSweptTube(mini, 0.032, { sides: 6, smooth: true });
          }
        }
      }
    }
  }
}

/**
 * Helper: build a curved/angled dark-mahogany & antique-brass astronomer's star-chart reading table.
 */
function buildAstronomerTable(b, cx, cz, inX, inZ, candleSpots, colliders, { hasGlobe = false, width = 1.88 } = {}) {
  const tx = -inZ, tz = inX;
  const yaw = Math.atan2(inX, inZ);
  const h = 0.86, d = 0.78;
  // Molded tabletop with brass corner edge trim
  b.obsDarkWood.addBox(cx, h - 0.035, cz, width, 0.07, d, yaw, 1.6, 0.014);
  b.brass.addBox(cx, h - 0.075, cz, width - 0.04, 0.02, d - 0.04, yaw, 1.4, 0.004);
  for (const sx of [-1, 1]) {
    const lx = cx + tx * sx * (width * 0.5 - 0.14);
    const lz = cz + tz * sx * (width * 0.5 - 0.14);
    for (const sz of [-1, 1]) {
      const px = lx + inX * sz * (d * 0.5 - 0.11);
      const pz = lz + inZ * sz * (d * 0.5 - 0.11);
      b.obsDarkWood.addLathe(px, 0, pz, [
        [0.058, 0], [0.044, 0.08], [0.036, 0.40], [0.052, 0.52], [0.038, 0.72], [0.054, h - 0.07],
      ], 10, { smooth: true });
    }
    b.obsDarkWood.addBox(lx, 0.20, lz, 0.05, 0.05, d - 0.22, yaw, 1.2, 0.008);
  }
  b.obsDarkWood.addBox(cx, 0.20, cz, width - 0.28, 0.055, 0.055, yaw, 1.4, 0.008);

  // Unrolled illuminated parchment star chart (`obs_starchart.avif`, 2:1 aspect -> 0.96 x 0.48 m) + brass scroll weights!
  const sw = 0.96, sd = 0.48, sy = h + 0.005;
  const p0 = [cx - tx * sw * 0.5 - inX * sd * 0.5, sy, cz - tz * sw * 0.5 - inZ * sd * 0.5];
  const p1 = [cx + tx * sw * 0.5 - inX * sd * 0.5, sy, cz + tz * sw * 0.5 - inZ * sd * 0.5];
  const p2 = [cx + tx * sw * 0.5 + inX * sd * 0.5, sy, cz + tz * sw * 0.5 + inZ * sd * 0.5];
  const p3 = [cx - tx * sw * 0.5 + inX * sd * 0.5, sy, cz - tz * sw * 0.5 + inZ * sd * 0.5];
  b.obsStarchart.addQuad(p0, p1, p2, p3, [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  for (const sx of [-1, 1]) {
    const rx = cx + tx * sx * (sw * 0.5 + 0.005), rz = cz + tz * sx * (sw * 0.5 + 0.005);
    b.brass.addStrut(
      [rx - inX * (sd * 0.52), h + 0.018, rz - inZ * (sd * 0.52)],
      [rx + inX * (sd * 0.52), h + 0.018, rz + inZ * (sd * 0.52)],
      0.016, 0.016, 8
    );
  }

  // Stacked leather astronomy codices & turned saucered taper candles
  const bx = cx - tx * (width * 0.34), bz = cz - tz * (width * 0.34);
  b.leather.addBox(bx, h + 0.025, bz, 0.28, 0.05, 0.22, yaw + 0.14, 1.0, 0.006);
  b.velvet.addBox(bx + tx * 0.02, h + 0.072, bz + tz * 0.02, 0.25, 0.044, 0.19, yaw - 0.18, 1.0, 0.006);
  b.pages.addBox(bx + tx * 0.02, h + 0.072, bz + tz * 0.02, 0.23, 0.036, 0.18, yaw - 0.18, 1.0, 0.002);

  for (const [ou, od, ch, cr] of [[width * 0.36, -0.14, 0.22, 0.024], [width * 0.32, 0.08, 0.14, 0.020], [-width * 0.38, -0.18, 0.18, 0.022]]) {
    const px = cx + tx * ou + inX * od, pz = cz + tz * ou + inZ * od;
    b.brass.addLathe(px, h, pz, [[0.038, 0], [0.062, 0.016], [0.024, 0.04], [0.028, 0.055]], 12, { smooth: true });
    candleSpots.push({ x: px, y: h + 0.054, z: pz, h: ch, r: cr, halo: 0.26 });
  }

  // Optional ornate turned antique-brass & lapis celestial globe on a 4-legged horizon cradle!
  if (hasGlobe) {
    const gx = cx - tx * (width * 0.28) + inX * 0.16;
    const gz = cz - tz * (width * 0.28) + inZ * 0.16;
    const gy = h + 0.28;
    b.brass.addLathe(gx, h, gz, [[0.11, 0], [0.09, 0.03], [0.028, 0.08], [0.028, 0.12]], 14, { smooth: true });
    b.brass.addLathe(gx, gy, gz, [[0.155, -0.012], [0.185, 0], [0.155, 0.012]], 20, { smooth: true, capTop: false, capBottom: false });
    const merPts = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [gx + tx * Math.cos(a) * 0.168, gy + Math.sin(a) * 0.168, gz + tz * Math.cos(a) * 0.168];
    });
    b.brass.addSweptTube(merPts, 0.010, { sides: 6, closed: true, smooth: true });
    // Deep indigo celestial sphere inside the brass meridian ring
    const spProf = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 0.5 + (i / 10) * Math.PI;
      spProf.push([Math.max(0.004, Math.cos(a) * 0.145), Math.sin(a) * 0.145]);
    }
    b.obsDome.addLathe(gx, gy, gz, spProf, 18, { smooth: true });
  }
  colliders.push({ type: 'circle', x: cx, z: cz, r: Math.max(width * 0.42, 0.72) });
}

/**
 * Helper: tall recessed obsidian-mahogany & bronze observatory bookcase with leaning rolling brass ladder!
 */
function buildObservatoryBookcase(b, wx, wz, inX, inZ, colliders) {
  const tx = -inZ, tz = inX;
  const yaw = Math.atan2(inX, inZ);
  const w = 2.42, h = 4.30, d = 0.52;
  const cx = wx + inX * (d * 0.5), cz = wz + inZ * (d * 0.5);

  b.obsDarkWood.addBox(cx, 0.12, cz, w + 0.08, 0.24, d + 0.06, yaw, 1.6, 0.016);
  b.obsDarkWood.addBox(cx, h - 0.12, cz, w + 0.14, 0.24, d + 0.12, yaw, 1.6, 0.018);
  b.brass.addBox(cx + inX * (d * 0.5 + 0.04), h - 0.08, cz + inZ * (d * 0.5 + 0.04), w + 0.12, 0.035, 0.03, yaw, 1.4, 0.005);
  for (const sx of [-1, 0, 1]) {
    const px = cx + tx * sx * (w * 0.5 - 0.08);
    const pz = cz + tz * sx * (w * 0.5 - 0.08);
    b.obsDarkWood.addBox(px, h * 0.5, pz, 0.14, h - 0.24, d, yaw, 1.6, 0.014);
  }
  for (const sy of [0.85, 1.48, 2.10, 2.72, 3.34]) {
    b.obsDarkWood.addBox(cx + inX * 0.04, sy, cz + inZ * 0.04, w - 0.16, 0.055, d - 0.08, yaw, 1.6, 0.008);
  }
  // Recessed richly textured book rows sitting cleanly inside the wooden carcass
  const fx = wx + inX * (d - 0.10), fz = wz + inZ * (d - 0.10);
  const bw = w - 0.28, bh = h - 0.48;
  b.bookshelf.addQuad(
    [fx - tx * bw * 0.5, 0.24, fz - tz * bw * 0.5],
    [fx + tx * bw * 0.5, 0.24, fz + tz * bw * 0.5],
    [fx + tx * bw * 0.5, 0.24 + bh, fz + tz * bw * 0.5],
    [fx - tx * bw * 0.5, 0.24 + bh, fz - tz * bw * 0.5],
    [inX, 0, inZ], [[0, 0], [1.6, 0], [1.6, 2.4], [0, 2.4]]
  );
  // Horizontal rolling brass ladder rail (y = 3.62) + slender leaning brass library ladder (grounded flush on y = 0!)
  const rx = wx + inX * (d + 0.08), rz = wz + inZ * (d + 0.08);
  b.brass.addStrut([rx - tx * (w * 0.46), 3.62, rz - tz * (w * 0.46)], [rx + tx * (w * 0.46), 3.62, rz + tz * (w * 0.46)], 0.018, 0.018, 8);
  const lOff = 0.42;
  const lTopX = rx + tx * lOff, lTopZ = rz + tz * lOff;
  const lBotX = rx + tx * lOff + inX * 0.56, lBotZ = rz + tz * lOff + inZ * 0.56;
  for (const s of [-1, 1]) {
    b.brass.addStrut(
      [lBotX + tx * s * 0.20, 0.0, lBotZ + tz * s * 0.20],
      [lTopX + tx * s * 0.20, 3.66, lTopZ + tz * s * 0.20],
      0.018, 0.016, 8
    );
  }
  for (let r = 1; r <= 10; r++) {
    const t = r / 11;
    const ux = lBotX + (lTopX - lBotX) * t, uz = lBotZ + (lTopZ - lBotZ) * t, uy = t * 3.62;
    b.brass.addStrut([ux - tx * 0.20, uy, uz - tz * 0.20], [ux + tx * 0.20, uy, uz + tz * 0.20], 0.011, 0.011, 6);
  }
  colliders.push({ type: 'circle', x: cx + inX * 0.12, z: cz + inZ * 0.12, r: 0.78 });
}

/**
 * Helper: build the «Башня Затмений» 12-sided Observatory Rotunda, its open-slit celestial dome,
 * giant glowing Astral Clock Rose Window, rotating 5-ring Grand Armillary Sphere, and 5.4 m Equatorial Telescope!
 */
function buildObservatoryRotunda(scene, b, mats, colliders, candleSpots, lanternAnchors, brazierSpots) {
  const { CX: cx, CZ: cz, SIDES: N, RV, FACET_HW, WALL_T, WALL_H, DOME_R, DOME_H, ABYSS_Y } = OBS;
  const RextV = RV + WALL_T / Math.cos(Math.PI / N);
  const uvS = 2.6;
  const cornerIn = (k) => {
    const a = ((k % N) - 0.5) * (Math.PI * 2 / N);
    return [cx + Math.cos(a) * RV, cz + Math.sin(a) * RV];
  };
  const cornerOut = (k) => {
    const a = ((k % N) - 0.5) * (Math.PI * 2 / N);
    return [cx + Math.cos(a) * RextV, cz + Math.sin(a) * RextV];
  };

  // 1. Grand inlaid dark lapis-lazuli & antique-gold astrolabe floor medallion matching the EXACT 12-gon interior walls!
  // (Prevents any edge triangle from poking out into E_THROAT at x = 33.7919 and causing coplanar floor z-fighting!)
  const uvScaleR = 0.455 / RV;
  for (let k = 0; k < N; k++) {
    const [ax, az] = cornerIn(k);
    const [bx, bz] = cornerIn(k + 1);
    b.obsFloor.addTri(
      [cx, 0, cz], [bx, 0, bz], [ax, 0, az], [0, 1, 0],
      [[0.5, 0.5], [0.5 + (bx - cx) * uvScaleR, 0.5 + (bz - cz) * uvScaleR], [0.5 + (ax - cx) * uvScaleR, 0.5 + (az - cz) * uvScaleR]]
    );
  }
  // 2-stepped central circular obsidian & brass zodiac dais (matches getFloorHeight: r=2.45 -> 0.14, r=1.85 -> 0.28!)
  b.obsStone.addLathe(cx, 0, cz, [
    [2.45, 0], [2.45, 0.14], [1.85, 0.14], [1.85, 0.28], [1.45, 0.28],
  ], 32, { smooth: true, capTop: true, uvScaleU: 6.0, uvScaleV: 1.0 });
  for (const [nr, ny] of [[2.45, 0.132], [1.85, 0.272]]) {
    b.brass.addLathe(cx, ny, cz, [
      [nr - 0.08, -0.016], [nr + 0.022, -0.008], [nr + 0.022, 0.008], [nr - 0.08, 0.016],
    ], 32, { smooth: true, capTop: false, capBottom: false });
  }
  // Inset glowing astrolabe brass compass disc atop upper dais (y = 0.284)
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
    b.obsFloor.addTri(
      [cx, 0.284, cz],
      [cx + Math.cos(a1) * 1.80, 0.284, cz + Math.sin(a1) * 1.80],
      [cx + Math.cos(a0) * 1.80, 0.284, cz + Math.sin(a0) * 1.80],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.28 * Math.cos(a1), 0.5 + 0.28 * Math.sin(a1)], [0.5 + 0.28 * Math.cos(a0), 0.5 + 0.28 * Math.sin(a0)]]
    );
  }

  // 2. 12 Zodiac Facets (interior + solid outward-facing exterior cladding plunging to y = -32!)
  let clockHandHour = null, clockHandMin = null;
  for (let k = 0; k < N; k++) {
    const [ax, az] = cornerIn(k);
    const [bx, bz] = cornerIn(k + 1);
    const [eax, eaz] = cornerOut(k);
    const [ebx, ebz] = cornerOut(k + 1);
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
    const midAng = k * (Math.PI * 2 / N);
    const outX = Math.cos(midAng), outZ = Math.sin(midAng);
    const inX = -outX, inZ = -outZ;
    // Tangent along facet from A (right when facing out) to B (left): matches CCW direction (-outZ, outX)
    const tx = -outZ, tz = outX;
    const at = (u, y, d = 0) => [mx + tx * u + outX * d, y, mz + tz * u + outZ * d];

    // Base plinth, cornice stringcourse & upper dome-ring molding on every interior & exterior facet
    const yawIn = Math.atan2(inX, inZ);
    if (k !== 6) {
      b.dressed.addBox(mx + inX * 0.05, 0.10, mz + inZ * 0.05, FACET_HW * 2, 0.20, 0.16, yawIn, 1.8, 0.015);
      // Clean continuous projecting stone chair-rail molding at dado height (y = 1.02) on solid & windowed walls
      b.dressed.addBox(mx + inX * 0.04, 1.02, mz + inZ * 0.04, FACET_HW * 2, 0.09, 0.11, yawIn, 1.8, 0.014);
    }
    b.dressed.addBox(mx + inX * 0.06, WALL_H - 0.12, mz + inZ * 0.06, FACET_HW * 2, 0.26, 0.22, yawIn, 2.0, 0.02);
    b.brass.addBox(mx + inX * 0.14, WALL_H - 0.26, mz + inZ * 0.14, FACET_HW * 2 - 0.08, 0.045, 0.04, yawIn, 1.8, 0.006);
    // Exterior parapet & foundation skirt cornice
    const emx = (eax + ebx) * 0.5, emz = (eaz + ebz) * 0.5;
    const extW = Math.hypot(ebx - eax, ebz - eaz);
    b.dressed.addBox(emx + outX * 0.06, WALL_H + 0.18, emz + outZ * 0.06, extW, 0.26, 0.26, Math.atan2(outX, outZ), 2.0, 0.02);
    b.obsStone.addQuad([eax, ABYSS_Y, eaz], [ebx, ABYSS_Y, ebz], [ebx, 0.0, ebz], [eax, 0.0, eaz], [outX, 0, outZ], [[0, 0], [extW / uvS, 0], [extW / uvS, 12], [0, 12]]);
    // Exterior parapet wall above dome cornice (y = 9.0 .. 9.65) + solid wall-top coping & ring cap closing dome seat!
    b.obsStone.addQuad([eax, WALL_H, eaz], [ebx, WALL_H, ebz], [ebx, WALL_H + 0.65, ebz], [eax, WALL_H + 0.65, eaz], [outX, 0, outZ], [[0, 0], [extW / uvS, 0], [extW / uvS, 0.4], [0, 0.4]]);
    b.dressed.addBox(emx, WALL_H + 0.72, emz, extW + 0.08, 0.16, 0.42, Math.atan2(outX, outZ), 2.0, 0.02);
    // Solid annular stone ring closing the gap between inner drum (RV, y = WALL_H) and outer parapet (RextV, y = WALL_H + 0.65)
    b.obsStone.addQuad([ax, WALL_H, az], [eax, WALL_H + 0.65, eaz], [ebx, WALL_H + 0.65, ebz], [bx, WALL_H, bz], [0, 1, 0]);
    for (let mi = -1; mi <= 1; mi++) {
      const mp = [emx + tx * mi * 0.92, WALL_H + 1.04, emz + tz * mi * 0.92];
      b.obsStone.addBox(mp[0], mp[1], mp[2], 0.56, 0.48, 0.34, Math.atan2(outX, outZ), 1.4, 0.015);
    }

    // Engaged smooth interior corner pier shaft (y = 0 .. WALL_H) + stepped exterior buttress + pinnacle!
    b.obsStone.addLathe(ax + inX * 0.04, 0, az + inZ * 0.04, [
      [0.24, 0], [0.23, 0.28], [0.16, 0.42], [0.155, WALL_H - 0.34], [0.25, WALL_H - 0.16], [0.27, WALL_H - 0.02],
    ], 12, { smooth: true });
    for (const ry of [2.45, 4.90, 7.15]) {
      b.brass.addLathe(ax + inX * 0.04, ry, az + inZ * 0.04, [[0.145, 0], [0.185, 0.025], [0.145, 0.05]], 12, { smooth: true, capTop: false, capBottom: false });
    }
    // Exterior stepped tower buttress at corner k plunging into the abyss (skip right on top of the West portal throat)
    const ca = ((k % N) - 0.5) * (Math.PI * 2 / N);
    const cox = Math.cos(ca), coz = Math.sin(ca);
    const byaw = Math.atan2(cox, coz);
    b.obsStone.addBox(eax + cox * 0.36, -12.0, eaz + coz * 0.36, 0.68, 36.0, 0.72, byaw, 3.0, 0.03);
    b.obsStone.addBox(eax + cox * 0.24, 7.8, eaz + coz * 0.24, 0.54, 4.2, 0.50, byaw, 2.4, 0.02);
    b.dressed.addBox(eax + cox * 0.44, 5.75, eaz + coz * 0.44, 0.74, 0.18, 0.44, byaw, 1.6, 0.02);
    b.obsStone.addLathe(eax + cox * 0.22, 9.9, eaz + coz * 0.22, [
      [0.34, 0], [0.26, 0.55], [0.06, 2.15], [0.015, 2.45],
    ], 6, { smooth: false });
    b.brass.addLathe(eax + cox * 0.22, 12.3, eaz + coz * 0.22, [[0.038, 0], [0.012, 0.38]], 8, { smooth: true });

    const addInStrip = (u0, u1, y0, y1) => {
      if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
      b.obsStone.addQuad(at(u0, y0, 0), at(u1, y0, 0), at(u1, y1, 0), at(u0, y1, 0), [inX, 0, inZ],
        [[(u0 + FACET_HW) / uvS, y0 / uvS], [(u1 + FACET_HW) / uvS, y0 / uvS], [(u1 + FACET_HW) / uvS, y1 / uvS], [(u0 + FACET_HW) / uvS, y1 / uvS]]);
    };
    const addOutStrip = (u0, u1, y0, y1) => {
      if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
      const ehw = extW * 0.5;
      // Map ONLY the outer facet corner edges (±FACET_HW -> ±ehw); keep window/portal cutouts at exact unscaled u
      // so the exterior wall hugs the dressed-stone jambs with ZERO vertical daylight slits!
      const mapU = (u) => (Math.abs(u + FACET_HW) < 1e-4 ? -ehw : (Math.abs(u - FACET_HW) < 1e-4 ? ehw : u));
      const s0 = mapU(u0), s1 = mapU(u1);
      const eat = (u, y) => [emx + tx * u, y, emz + tz * u];
      b.obsStone.addQuad(eat(s1, y0), eat(s0, y0), eat(s0, y1), eat(s1, y1), [outX, 0, outZ],
        [[(s1 + ehw) / uvS, y0 / uvS], [(s0 + ehw) / uvS, y0 / uvS], [(s0 + ehw) / uvS, y1 / uvS], [(s1 + ehw) / uvS, y1 / uvS]]);
    };

    if (k === 0) {
      // --- EAST BAY (k = 0): GIANT GLOWING ASTRAL CLOCK ROSE WINDOW + MASTER CHART DESK! ---
      const ry = 5.15, rr = 1.38;
      // Leave crisp circular opening cut out of the East stone wall (16 radial spandrel wedges to outer square!)
      const sqHW = FACET_HW, sqY0 = 3.55, sqY1 = 6.75;
      addInStrip(-FACET_HW, FACET_HW, 0, sqY0);
      addInStrip(-FACET_HW, FACET_HW, sqY1, WALL_H);
      addOutStrip(-FACET_HW, FACET_HW, 0, sqY0);
      addOutStrip(-FACET_HW, FACET_HW, sqY1, WALL_H);
      const rSegs = 24;
      for (let i = 0; i < rSegs; i++) {
        const a0 = (i / rSegs) * Math.PI * 2, a1 = ((i + 1) / rSegs) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const toEdge = (cs, sn) => {
          const sx = Math.abs(cs) > 1e-4 ? sqHW / Math.abs(cs) : 1e9;
          const sy = Math.abs(sn) > 1e-4 ? 1.60 / Math.abs(sn) : 1e9;
          const sc = Math.min(sx, sy);
          return [cs * sc, ry + sn * sc];
        };
        const [iu0, iy0] = [c0 * rr, ry + s0 * rr], [iu1, iy1] = [c1 * rr, ry + s1 * rr];
        const [ou0, oy0] = toEdge(c0, s0), [ou1, oy1] = toEdge(c1, s1);
        b.obsStone.addQuad(at(iu0, iy0, 0), at(iu1, iy1, 0), at(ou1, oy1, 0), at(ou0, oy0, 0), [inX, 0, inZ]);
        // Match exterior octagonal cutout
        const ehw = extW * 0.5;
        const eo0 = (ou0 / FACET_HW) * ehw, eo1 = (ou1 / FACET_HW) * ehw;
        b.obsStone.addQuad(at(iu1, iy1, WALL_T), at(iu0, iy0, WALL_T), [emx + tx * eo0, oy0, emz + tz * eo0], [emx + tx * eo1, oy1, emz + tz * eo1], [outX, 0, outZ]);
        // Deep circular dressed-stone soffit reveal sleeve
        b.dressed.addQuad(at(iu0, iy0, 0), at(iu0, iy0, WALL_T), at(iu1, iy1, WALL_T), at(iu1, iy1, 0), [-c0 * tx, -s0, -c0 * tz]);
      }
      // Glowing circular Astral Clocktower stained-glass rose window (`obsClockRose`, alphaIndex = 2!)
      const gD = WALL_T * 0.52;
      const gR = rr * 1.03;
      b.obsClockRose.addQuad(
        at(-gR, ry - gR, gD), at(gR, ry - gR, gD), at(gR, ry + gR, gD), at(-gR, ry + gR, gD),
        [inX, 0, inZ], [[0, 0], [1, 0], [1, 1], [0, 1]]
      );
      // Concentric sculpted 3D stone, bronze & gilded-brass oculus molding rings framing the rose window
      const ringPts = (rad, dep) => Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return at(Math.cos(a) * rad, ry + Math.sin(a) * rad, dep);
      });
      b.dressed.addSweptTube(ringPts(rr + 0.06, -0.02), 0.13, { sides: 10, closed: true, smooth: true });
      b.obsCopper.addSweptTube(ringPts(rr - 0.02, gD - 0.05), 0.075, { sides: 8, closed: true, smooth: true });
      b.brass.addSweptTube(ringPts(rr + 0.16, -0.06), 0.036, { sides: 8, closed: true, smooth: true });
      b.dressed.addSweptTube(ringPts(rr + 0.06, WALL_T + 0.02), 0.14, { sides: 10, closed: true, smooth: true });
      // 12 radial brass hour-tick bosses inside the frame
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        const p = at(Math.cos(a) * (rr - 0.08), ry + Math.sin(a) * (rr - 0.08), gD - 0.08);
        b.brass.addBox(p[0], p[1], p[2], 0.065, 0.065, 0.04, yawIn, 1.0, 0.015);
      }
      // Slowly rotating 3D gilded-brass filigree Astral Clock hands mounted just in front of the glass!
      const [hcx, hcy, hcz] = at(0, ry, gD - 0.11);
      b.brass.addLathe(hcx, hcy - 0.08, hcz, [[0.09, 0], [0.12, 0.08], [0.09, 0.16]], 14, { smooth: true });
      const makeHand = (name, len, w, zOff) => {
        const node = new TransformNode(name, scene);
        node.position.set(hcx + inX * zOff, hcy, hcz + inZ * zOff);
        const hg = new GeoBuilder(`${name}_geo`, null);
        // Facet 0 faces -X (inX = -1, inZ = 0), so local Y = up, local Z = tangent; rotate around X!
        hg.addBox(0, len * 0.42, 0, 0.028, len * 0.88, w, 0, 1.0, 0.008);
        hg.addBox(0, len * 0.90, 0, 0.024, 0.18, w * 1.4, 0, 1.0, 0.012);
        hg.addBox(0, -len * 0.18, 0, 0.032, len * 0.28, w * 1.8, 0, 1.0, 0.014);
        const hm = hg.toMesh(scene, mats.brass);
        if (hm) hm.parent = node;
        return node;
      };
      clockHandHour = makeHand('obsClockHandHour', 0.88, 0.065, 0.03);
      clockHandMin = makeHand('obsClockHandMin', 1.24, 0.046, 0.07);

      // Clean solid dark-oak wainscot ledge below the rose window + Master Astrolabe Chart Desk!
      b.obsDarkWood.addBox(mx + inX * 0.03, 0.58, mz + inZ * 0.03, FACET_HW * 1.92, 0.80, 0.06, yawIn, 1.8, 0.01);
      buildAstronomerTable(b, mx + inX * 0.92, mz + inZ * 0.92, inX, inZ, candleSpots, colliders, { hasGlobe: false, width: 2.10 });
    } else if (k === 6) {
      // --- WEST BAY (k = 6): GRAND ENTRY PORTAL ARCHWAY FROM VIADUCT ---
      const phw = OBS.E_GATE_HW, psp = OBS.GATE_SPRING, prise = OBS.GATE_RISE;
      addInStrip(-FACET_HW, -phw, 0, WALL_H);
      addInStrip(phw, FACET_HW, 0, WALL_H);
      addOutStrip(-FACET_HW, -phw, 0, WALL_H);
      addOutStrip(phw, FACET_HW, 0, WALL_H);
      const pArch = samplePointedArch(phw, psp, prise, 14, 0.86);
      for (let i = 0; i < pArch.length - 1; i++) {
        const [ua, ya] = pArch[i], [ub, yb] = pArch[i + 1];
        b.obsStone.addQuad(at(ua, ya, 0), at(ub, yb, 0), at(ub, WALL_H, 0), at(ua, WALL_H, 0), [inX, 0, inZ]);
        b.obsStone.addQuad(at(ub, yb, WALL_T), at(ua, ya, WALL_T), at(ua, WALL_H, WALL_T), at(ub, WALL_H, WALL_T), [outX, 0, outZ]);
        b.dressed.addQuad(at(ua, ya, 0), at(ua, ya, WALL_T), at(ub, yb, WALL_T), at(ub, yb, 0), [0, -1, 0]);
      }
      for (const s of [-1, 1]) {
        b.dressed.addQuad(at(s * phw, 0, 0), at(s * phw, 0, WALL_T), at(s * phw, psp, WALL_T), at(s * phw, psp, 0), [-s * tx, 0, -s * tz]);
        const jp = at(s * phw, 0, -0.08);
        b.dressed.addLathe(jp[0], 0, jp[2], [
          [0.20, 0], [0.20, 0.24], [0.145, 0.36], [0.145, psp - 0.16], [0.22, psp], [0.23, psp + 0.05],
        ], 14, { smooth: true });
        b.brass.addLathe(jp[0], 2.1, jp[2], [[0.135, 0], [0.175, 0.025], [0.135, 0.05]], 12, { smooth: true, capTop: false, capBottom: false });
      }
      b.dressed.addSweptTube(pArch.map(([u, y]) => at(u, y + 0.02, -0.08)), 0.13, { sides: 10, smooth: true });
      b.brass.addSweptTube(
        samplePointedArch(phw + 0.19, psp, prise + 0.18, 14, 0.86).map(([u, y]) => at(u, y, -0.13)),
        0.034, { sides: 8, smooth: true }
      );
      // Sculpted 3D gilded-brass eclipse crest medallion centered above the interior West portal (y = 6.35)
      const eRing = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return at(Math.cos(a) * 0.62, 6.35 + Math.sin(a) * 0.62, -0.06);
      });
      b.brass.addSweptTube(eRing, 0.042, { sides: 8, closed: true, smooth: true });
      for (let r = 0; r < 12; r++) {
        const a = (r / 12) * Math.PI * 2;
        b.brass.addStrut(at(Math.cos(a) * 0.62, 6.35 + Math.sin(a) * 0.62, -0.06), at(Math.cos(a) * 0.96, 6.35 + Math.sin(a) * 0.96, -0.06), 0.024, 0.008, 6);
      }
    } else if (k % 2 === 1) {
      // --- 6 TALL GOTHIC ASTRONOMICAL LANCET WINDOWS (k = 1, 3, 5, 7, 9, 11) ---
      const whw = 0.88, yBot = 1.65, wsp = 5.85, wrise = 1.75;
      addInStrip(-FACET_HW, -whw, 0, WALL_H);
      addInStrip(whw, FACET_HW, 0, WALL_H);
      addInStrip(-whw, whw, 0, yBot);
      addOutStrip(-FACET_HW, -whw, 0, WALL_H);
      addOutStrip(whw, FACET_HW, 0, WALL_H);
      addOutStrip(-whw, whw, 0, yBot);
      const wArch = samplePointedArch(whw, wsp, wrise, 12, 0.88);
      for (let i = 0; i < wArch.length - 1; i++) {
        const [ua, ya] = wArch[i], [ub, yb] = wArch[i + 1];
        b.obsStone.addQuad(at(ua, ya, 0), at(ub, yb, 0), at(ub, WALL_H, 0), at(ua, WALL_H, 0), [inX, 0, inZ]);
        b.obsStone.addQuad(at(ub, yb, WALL_T), at(ua, ya, WALL_T), at(ua, WALL_H, WALL_T), at(ub, WALL_H, WALL_T), [outX, 0, outZ]);
        b.dressed.addQuad(at(ua, ya, 0), at(ua, ya, WALL_T), at(ub, yb, WALL_T), at(ub, yb, 0), [0, -1, 0]);
      }
      for (const s of [-1, 1]) {
        b.dressed.addQuad(at(s * whw, yBot, 0), at(s * whw, yBot, WALL_T), at(s * whw, wsp, WALL_T), at(s * whw, wsp, 0), [-s * tx, 0, -s * tz]);
      }
      // Molded interior & exterior overhanging stone sill slab
      const sill = at(0, yBot - 0.04, WALL_T * 0.5);
      b.dressed.addBox(sill[0], sill[1], sill[2], whw * 2 + 0.24, 0.14, WALL_T + 0.24, yawIn, 1.6, 0.016);
      // Aligned triple-lancet starry stained-glass tracery (zero floating cusps!)
      addAlignedLancetTracery(b, at, whw, yBot, wsp, wrise, WALL_T * 0.58, false);
      // Interior & exterior pointed hood-mould archivolts (clean masonry dado below sill!)
      b.dressed.addSweptTube(wArch.map(([u, y]) => at(u, y + 0.02, -0.04)), 0.075, { sides: 8, smooth: true });
      b.dressed.addSweptTube(wArch.map(([u, y]) => at(u, y + 0.02, WALL_T + 0.04)), 0.085, { sides: 8, smooth: true });
    } else {
      // --- 4 SOLID ALCOVE BAYS (k = 2, 10: Banners + Chart Tables; k = 4, 8: Tall Bookcases + Ladders) ---
      addInStrip(-FACET_HW, FACET_HW, 0, WALL_H);
      addOutStrip(-FACET_HW, FACET_HW, 0, WALL_H);
      if (k === 2 || k === 10) {
        // Embroidered plum-violet eclipse velvet banner (1.24 x 1.66 m -> exact 3:4 circular sun aspect!)
        const bw = 1.24, bh = 1.66, bTop = 3.88, bD = -0.14;
        b.brass.addStrut(at(-bw * 0.58, bTop + 0.03, bD), at(bw * 0.58, bTop + 0.03, bD), 0.020, 0.020, 8);
        for (const s of [-1, 1]) {
          const fp = at(s * bw * 0.62, bTop + 0.03, bD);
          b.brass.addBox(fp[0], fp[1], fp[2], 0.06, 0.06, 0.06, yawIn, 1.0, 0.02);
        }
        b.obsBanner.addQuad(
          at(-bw * 0.5, bTop - bh, bD), at(bw * 0.5, bTop - bh, bD),
          at(bw * 0.5, bTop, bD), at(-bw * 0.5, bTop, bD),
          [inX, 0, inZ], [[0, 0], [1, 0], [1, 1], [0, 1]]
        );
        // Sculpted astronomer's reading table below the banner (with celestial globe on k = 2!)
        buildAstronomerTable(b, mx + inX * 0.88, mz + inZ * 0.88, inX, inZ, candleSpots, colliders, { hasGlobe: k === 2, width: 1.88 });
      } else {
        // Tall recessed obsidian-mahogany observatory bookcase + rolling brass library ladder (k = 4, 8)
        buildObservatoryBookcase(b, mx, mz, inX, inZ, colliders);
      }
    }

    // 3. Upper Cantilevered Astronomer's Gallery Catwalk Ring (y = 4.88 m, leaving k = 0 & k = 6 open!)
    if (k !== 0 && k !== 6) {
      const galY = 4.88, galR0 = 4.98;
      const a0 = ((k % N) - 0.5) * (Math.PI * 2 / N);
      const a1 = (((k + 1) % N) - 0.5) * (Math.PI * 2 / N);
      const g0 = [cx + Math.cos(a0) * galR0, cz + Math.sin(a0) * galR0];
      const g1 = [cx + Math.cos(a1) * galR0, cz + Math.sin(a1) * galR0];
      // Floor & underside soffit of cantilevered gallery deck
      b.obsDarkWood.addQuad([g0[0], galY, g0[1]], [ax, galY, az], [bx, galY, bz], [g1[0], galY, g1[1]], [0, 1, 0]);
      b.obsDarkWood.addQuad([ax, galY - 0.14, az], [g0[0], galY - 0.14, g0[1]], [g1[0], galY - 0.14, g1[1]], [bx, galY - 0.14, bz], [0, -1, 0]);
      b.obsCopper.addQuad([g0[0], galY - 0.14, g0[1]], [g1[0], galY - 0.14, g1[1]], [g1[0], galY, g1[1]], [g0[0], galY, g0[1]], [inX, 0, inZ]);
      // Sculpted stone & oxidized-bronze console bracket corbel supporting the cantilevered gallery deck
      const addCorbel = (wx, wz, gx, gz) => {
        const brPts = quadBez3(
          [wx + (gx - wx) * 0.08, galY - 1.02, wz + (gz - wz) * 0.08],
          [(wx + gx) * 0.5, galY - 0.34, (wz + gz) * 0.5],
          [gx, galY - 0.09, gz],
          8
        );
        b.dressed.addSweptTube(brPts, 0.068, { sides: 8, radiusEnd: 0.046, smooth: true });
      };
      addCorbel(ax, az, g0[0], g0[1]);
      if (k === 5 || k === 11) addCorbel(bx, bz, g1[0], g1[1]);
      // Sturdy, clearly readable brass-and-stone Gothic gallery balustrade railing (never a thin invisible wire!)
      const railH = 0.98;
      const addRailSpan = (p0, p1, count, isEnd = false) => {
        b.brass.addStrut([p0[0], galY + railH, p0[1]], [p1[0], galY + railH, p1[1]], 0.036, 0.036, 8);
        b.dressed.addStrut([p0[0], galY + 0.09, p0[1]], [p1[0], galY + 0.09, p1[1]], 0.032, 0.032, 6);
        b.brass.addStrut([p0[0], galY + 0.52, p0[1]], [p1[0], galY + 0.52, p1[1]], 0.018, 0.018, 6);
        for (let bi = 0; bi <= count; bi++) {
          const t = bi / count;
          const ux = p0[0] + (p1[0] - p0[0]) * t, uz = p0[1] + (p1[1] - p0[1]) * t;
          const isPost = bi === 0 || bi === count;
          b.dressed.addStrut([ux, galY, uz], [ux, galY + railH + (isPost && !isEnd ? 0.08 : 0), uz], isPost ? 0.044 : 0.024, isPost ? 0.038 : 0.022, 8);
          if (isPost && !isEnd) {
            b.brass.addLathe(ux, galY + railH + 0.06, uz, [[0.025, 0], [0.056, 0.04], [0.02, 0.09]], 10, { smooth: true });
          }
        }
      };
      addRailSpan(g0, g1, 5, false);
      // Close open gallery deck thickness & return railings with full balusters adjacent to k = 0 (rose) and k = 6 (portal)
      if (k === 1 || k === 7) {
        addRailSpan(g0, [ax, az], 3, true);
        b.obsCopper.addQuad([ax, galY - 0.14, az], [g0[0], galY - 0.14, g0[1]], [g0[0], galY, g0[1]], [ax, galY, az], [-tx, 0, -tz]);
      }
      if (k === 11 || k === 5) {
        addRailSpan(g1, [bx, bz], 3, true);
        b.obsCopper.addQuad([g1[0], galY - 0.14, g1[1]], [bx, galY - 0.14, bz], [bx, galY, bz], [g1[0], galY, g1[1]], [tx, 0, tz]);
      }
      // Hang warm astral lantern beneath gallery soffit on every odd windowed bay!
      if (k % 2 === 1) {
        addAstralLantern(b, (g0[0] + g1[0]) * 0.5, galY - 0.14, (g0[1] + g1[1]) * 0.5, 0.58, lanternAnchors, 0.88);
      }
    }
  }

  // 4. SOARING WATERTIGHT DOUBLE-SHELL RIBBED CELESTIAL DOME (y = 9.0 .. 15.0 m) WITH OPEN NORTH VIEWING SLIT!
  // Inner fresco dome starts at RV + 0.04 (y = WALL_H - 0.08); outer copper shell starts at RextV + 0.02 (y = WALL_H + 0.12)
  // seated squarely inside the 12-sided stone parapet rim, with solid cheek walls & oculus sleeve so zero gaps exist!
  const latBands = 7;
  const oculusR = 1.05;
  const domePt = (a, t, rBase, yBase, hBase) => {
    const phi = t * (Math.PI * 0.43); // stops cleanly at zenith oculus ring
    const r = Math.max(oculusR * (rBase / RV), Math.cos(phi) * rBase);
    const y = yBase + Math.sin(phi) * hBase;
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  };
  const inPt = (a, t) => domePt(a, t, RV + 0.04, WALL_H - 0.08, DOME_H + 0.08);
  const outPt = (a, t) => domePt(a, t, RextV + 0.02, WALL_H + 0.12, DOME_H + 0.56);
  for (let k = 0; k < N; k++) {
    const a0 = ((k % N) - 0.5) * (Math.PI * 2 / N);
    const a1 = (((k + 1) % N) - 0.5) * (Math.PI * 2 / N);
    const am = (a0 + a1) * 0.5;
    const isSlit = k === 3; // North wedge (+Z) faces the luminous FULL MOON -> open observatory viewing slit!

    for (let j = 0; j < latBands; j++) {
      const t0 = j / latBands, t1 = (j + 1) / latBands;
      const p00 = inPt(a0, t0), p10 = inPt(a1, t0), p11 = inPt(a1, t1), p01 = inPt(a0, t1);
      const e00 = outPt(a0, t0), e10 = outPt(a1, t0), e11 = outPt(a1, t1), e01 = outPt(a0, t1);
      if (isSlit && j >= 1) {
        // Stitch watertight solid copper side-cheek walls along BOTH edges of the open North dome slit!
        b.obsCopper.addQuad(p00, e00, e01, p01, [-Math.sin(a0), 0.1, Math.cos(a0)], [[0, t0], [0.5, t0], [0.5, t1], [0, t1]]);
        b.obsCopper.addQuad(e10, p10, p11, e11, [Math.sin(a1), 0.1, -Math.cos(a1)], [[0, t0], [0.5, t0], [0.5, t1], [0, t1]]);
        if (j === 1) {
          // Solid copper lower sill cap closing the bottom thickness of the North slit opening
          b.obsCopper.addQuad(p00, p10, e10, e00, [0, 1, 0]);
        }
        continue;
      }
      const inN = [-Math.cos(am) * 0.7, -0.7, -Math.sin(am) * 0.7];
      // Inner gilded midnight-indigo celestial constellation fresco (`obsDome`)
      b.obsDome.addQuad(p00, p01, p11, p10, inN, [[k * 0.5, t0 * 1.6], [k * 0.5, t1 * 1.6], [(k + 1) * 0.5, t1 * 1.6], [(k + 1) * 0.5, t0 * 1.6]]);
      // Outer patinated riveted standing-seam copper dome shell (`obsCopper`)
      const outN = [Math.cos(am) * 0.7, 0.7, Math.sin(am) * 0.7];
      b.obsCopper.addQuad(e00, e10, e11, e01, outN, [[k * 0.75, t0 * 2.0], [(k + 1) * 0.75, t0 * 2.0], [(k + 1) * 0.75, t1 * 2.0], [k * 0.75, t1 * 2.0]]);
      // Close top thickness of the zenith oculus opening on every non-slit wedge (no hollow cavity peeking out!)
      if (j === latBands - 1) {
        b.obsCopper.addQuad(p01, e01, e11, p11, [-Math.cos(am) * 0.6, 0.8, -Math.sin(am) * 0.6]);
      }
    }
    // Bold curved interior meridian dome rib (copper + brass underside fillet) & exterior standing-seam rib!
    const ribPts = Array.from({ length: latBands + 1 }, (_, j) => domePt(a0, j / latBands, RV - 0.04, WALL_H - 0.04, DOME_H));
    b.obsCopper.addSweptTube(ribPts, 0.11, { sides: 8, radiusEnd: 0.075, smooth: true });
    b.brass.addSweptTube(
      Array.from({ length: latBands + 1 }, (_, j) => domePt(a0, j / latBands, RV - 0.14, WALL_H - 0.04, DOME_H)),
      0.032, { sides: 6, smooth: true }
    );
    const extRibPts = Array.from({ length: latBands + 1 }, (_, j) => domePt(a0, j / latBands, RextV + 0.08, WALL_H + 0.14, DOME_H + 0.58));
    b.obsCopper.addSweptTube(extRibPts, 0.12, { sides: 8, radiusEnd: 0.08, smooth: true });
  }
  // Thick curved open sliding dome shutter cheek ribs flanking the open North slit (k = 3 edges a = 75° & 105°)
  for (const sa of [2.5 * Math.PI * 2 / N, 3.5 * Math.PI * 2 / N]) {
    const shPts = Array.from({ length: 10 }, (_, j) => domePt(sa, 0.14 + (j / 9) * 0.86, RextV + 0.08, WALL_H + 0.14, DOME_H + 0.58));
    b.obsCopper.addSweptTube(shPts, 0.22, { sides: 8, radiusEnd: 0.16, smooth: true });
    b.brass.addSweptTube(
      Array.from({ length: 10 }, (_, j) => domePt(sa, 0.14 + (j / 9) * 0.86, RV - 0.06, WALL_H - 0.04, DOME_H)),
      0.055, { sides: 6, smooth: true }
    );
  }
  // Ornate brass circular compression oculus ring crowning the dome zenith (open to the live stars!)
  const ocTop = inPt(0, 1);
  const ocY = ocTop[1], ocRad = Math.hypot(ocTop[0] - cx, ocTop[2] - cz);
  b.brass.addSweptTube(
    Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [cx + Math.cos(a) * ocRad, ocY, cz + Math.sin(a) * ocRad];
    }),
    0.11, { sides: 10, closed: true, smooth: true }
  );
  // Exterior tall gilded-bronze cupola/armillary finial spire rising beside the crown (gives unmistakable skyline silhouette!)
  b.obsCopper.addSweptTube(
    Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [cx + Math.cos(a) * (ocRad + 0.18), ocY + 0.55, cz + Math.sin(a) * (ocRad + 0.18)];
    }),
    0.16, { sides: 8, closed: true, smooth: true }
  );
  b.brass.addStrut([cx, ocY + 0.55, cz - ocRad - 0.15], [cx, ocY + 4.45, cz - ocRad - 0.15], 0.065, 0.015, 8);
  b.brass.addSweptTube(
    Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return [cx + Math.cos(a) * 0.52, ocY + 3.15 + Math.sin(a) * 0.52, cz - ocRad - 0.15];
    }),
    0.032, { sides: 6, closed: true, smooth: true }
  );

  // Suspended grand upper bronze crown-ring chandelier beneath the dome oculus (y = 9.85 m, r = 1.68 m)
  const chY = 9.85, chR = 1.68;
  b.brass.addSweptTube(
    Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return [cx + Math.cos(a) * chR, chY, cz + Math.sin(a) * chR];
    }),
    0.055, { sides: 8, closed: true, smooth: true }
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.iron.addStrut([cx + Math.cos(a) * ocRad, ocY, cz + Math.sin(a) * ocRad], [cx + Math.cos(a) * chR, chY + 0.05, cz + Math.sin(a) * chR], 0.016, 0.014, 6);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addAstralLantern(b, cx + Math.cos(a) * chR, chY - 0.04, cz + Math.sin(a) * chR, 0.28, lanternAnchors, 0.90);
  }

  // Diagonal silver-violet volumetric starlight moonbeam streaming down from the open North slit onto the Armillary!
  const rayGb = new GeoBuilder('obsGodRayMesh', null);
  const rTop = [cx, 13.8, cz + 2.8], rBot = [cx, 0.4, cz - 0.3];
  for (const ang of [0, Math.PI * 0.5]) {
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const wt = 1.35, wb = 2.65;
    rayGb.addQuad(
      [rTop[0] - dx * wt, rTop[1], rTop[2] - dz * wt], [rTop[0] + dx * wt, rTop[1], rTop[2] + dz * wt],
      [rBot[0] + dx * wb, rBot[1], rBot[2] + dz * wb], [rBot[0] - dx * wb, rBot[1], rBot[2] - dz * wb],
      [-dz, 0.2, dx], [[0, 0], [1, 0], [1, 1], [0, 1]]
    );
  }
  const obsGodRayMesh = rayGb.toMesh(scene, mats.obsGodRay);
  if (obsGodRayMesh) obsGodRayMesh.alphaIndex = 5;

  // 5. HERO CENTERPIECE 1: THE GRAND ROTATING 5-RING CELESTIAL ARMILLARY SPHERE!
  const armY = 3.55;
  // Smooth 32-segment turned stone pedestal with flat stepped collar ledges; brass trim rings plunge 10 cm INTO solid stone!
  b.obsStone.addLathe(cx, 0.28, cz, [
    [1.18, 0], [1.14, 0.16], [0.92, 0.30], [0.90, 0.38], [0.64, 0.56], [0.46, 1.18],
    [0.68, 1.48], [0.76, 1.58], [0.76, 1.65], [0.58, 1.72],
  ], 32, { smooth: true });
  b.brass.addLathe(cx, 0.28, cz, [
    [0.78, 0.30], [0.95, 0.315], [0.95, 0.365], [0.78, 0.38],
  ], 32, { smooth: true, capTop: false, capBottom: false });
  b.brass.addLathe(cx, 0.28, cz, [
    [0.62, 1.57], [0.80, 1.59], [0.80, 1.645], [0.54, 1.665],
  ], 32, { smooth: true, capTop: false, capBottom: false });
  // 4 sculpted sweeping bronze meridian cradle arms holding the outer fixed horizontal zodiac horizon ring (r = 1.48)
  const horR = 1.48;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cs = Math.cos(a), sn = Math.sin(a);
    const armPts = quadBez3(
      [cx + cs * 0.56, 1.88, cz + sn * 0.56],
      [cx + cs * 1.48, 2.38, cz + sn * 1.48],
      [cx + cs * horR, armY, cz + sn * horR],
      10
    );
    b.brass.addSweptTube(armPts, 0.046, { sides: 8, radiusEnd: 0.036, smooth: true });
  }
  b.brass.addSweptTube(
    Array.from({ length: 36 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2;
      return [cx + Math.cos(a) * horR, armY, cz + Math.sin(a) * horR];
    }),
    0.056, { sides: 10, closed: true, smooth: true }
  );
  // 5 concentric independently rotating engraved antique-brass armillary rings!
  const armillaryRings = [];
  for (const [idx, [rad, tubeR, mat, initRot, speed]] of [
    [1.32, 0.036, mats.brass, [0.42, 0.0, 0.24], [0.09, 0.16, 0.03]],
    [1.14, 0.032, mats.obsCopper, [-0.55, 0.6, 0.45], [-0.12, 0.11, 0.08]],
    [0.96, 0.028, mats.brass, [0.78, 1.1, -0.35], [0.15, -0.19, 0.06]],
    [0.76, 0.024, mats.obsCopper, [-0.30, 0.2, 0.92], [-0.18, 0.22, -0.11]],
    [0.56, 0.020, mats.brass, [1.05, -0.5, 0.18], [0.24, 0.28, 0.14]],
  ].entries()) {
    const rg = new GeoBuilder(`obsArmRing_${idx}`, null);
    const pts = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [Math.cos(a) * rad, Math.sin(a) * rad, 0];
    });
    rg.addSweptTube(pts, tubeR, { sides: 8, closed: true, smooth: true });
    // Small decorative planet bead affixed to rings 1, 2, 4
    if (idx === 1 || idx === 2 || idx === 4) {
      const pr = 0.058 - idx * 0.006;
      const prof = Array.from({ length: 9 }, (_, j) => {
        const a = -Math.PI * 0.5 + (j / 8) * Math.PI;
        return [Math.max(0.003, Math.cos(a) * pr), Math.sin(a) * pr];
      });
      rg.addLathe(rad, 0, 0, prof, 12, { smooth: true });
    }
    const rm = rg.toMesh(scene, mat);
    if (rm) {
      rm.position.set(cx, armY, cz);
      rm.rotation.set(initRot[0], initRot[1], initRot[2]);
      armillaryRings.push({ mesh: rm, speed });
    }
  }
  // Luminous pulsing sealed solar-eclipse crystal core hovering at the center of the Armillary Sphere!
  const coreGb = new GeoBuilder('obsStarCore', null);
  coreGb.addLathe(0, -0.26, 0, [
    [0.01, 0], [0.16, 0.09], [0.24, 0.26], [0.16, 0.43], [0.01, 0.52],
  ], 14, { smooth: true });
  const starCore = coreGb.toMesh(scene, mats.arcaneStar);
  if (starCore) starCore.position.set(cx, armY, cz);
  colliders.push({ type: 'circle', x: cx, z: cz, r: 1.48 });

  // 6. HERO CENTERPIECE 2: MONUMENTAL 5.0 m EQUATORIAL REFRACTING OBSERVATORY TELESCOPE!
  // Positioned cleanly in the South bay of the rotunda floor (39.80, -15.95) and aimed North-and-UP (pitch 50.4°)
  // straight through the open North dome slit toward the full moon!
  const tx0 = cx, tz0 = cz - 3.75;
  const pivotY = 2.35;
  b.iron.addLathe(tx0, 0, tz0, [
    [0.52, 0], [0.48, 0.14], [0.34, 0.32], [0.32, 0.40], [0.24, 1.55], [0.34, 1.82], [0.32, 1.98],
  ], 24, { smooth: true });
  // Lower & upper azimuth/RA brass bearing collars seated strictly INSIDE the iron pier column (zero floating rings!)
  b.brass.addLathe(tx0, 0.32, tz0, [[0.24, 0], [0.37, 0.015], [0.37, 0.055], [0.24, 0.07]], 24, { smooth: true, capTop: false, capBottom: false });
  b.brass.addLathe(tx0, 1.86, tz0, [[0.22, 0], [0.36, 0.015], [0.36, 0.055], [0.22, 0.07]], 24, { smooth: true, capTop: false, capBottom: false });
  // Equatorial geared fork yoke supporting the huge refractor tube
  for (const sx of [-1, 1]) {
    b.iron.addSweptTube(quadBez3([tx0 + sx * 0.18, 1.94, tz0], [tx0 + sx * 0.36, 2.08, tz0], [tx0 + sx * 0.30, pivotY, tz0], 8), 0.054, { sides: 10, smooth: true });
  }
  // Solid horizontal brass declination trunnion axle joining both fork tips directly into the central cradle band!
  b.brass.addStrut([tx0 - 0.37, pivotY, tz0], [tx0 + 0.37, pivotY, tz0], 0.048, 0.048, 12);
  // Build the tilted optical tube pitched toward +Z (North) and +Y (Up)
  const pitch = 0.88; // ~50.4 deg elevation right into the open North slit!
  const dy = Math.sin(pitch), dz = Math.cos(pitch);
  const tPt = (s, ox = 0, oy = 0) => [tx0 + ox, pivotY + s * dy + oy * dz, tz0 + s * dz - oy * dy];
  // Main gleaming tapered mahogany optical tube (s = -1.25 .. +3.15)
  b.obsDarkWood.addSweptTube([tPt(-1.25), tPt(0.0), tPt(1.8), tPt(3.15)], 0.145, { sides: 20, radiusEnd: 0.245, smooth: true });
  // Helper: closed stepped brass collar hugging the tapered optical tube with beveled shoulders (never open-ended!)
  const tubeR = (s) => 0.145 + ((s + 1.25) / 4.40) * 0.10;
  const addTubeCollar = (s0, s1, extra = 0.026) => {
    const rm = (tubeR(s0) + tubeR(s1)) * 0.5;
    const ro = rm + extra, ri = Math.max(0.05, rm - 0.025);
    b.brass.addSweptTube([tPt(s0 - 0.015), tPt(s0)], ri, { sides: 20, radiusEnd: ro, smooth: true });
    b.brass.addSweptTube([tPt(s0), tPt(s1)], ro, { sides: 20, smooth: true });
    b.brass.addSweptTube([tPt(s1), tPt(s1 + 0.015)], ro, { sides: 20, radiusEnd: ri, smooth: true });
  };
  addTubeCollar(-0.20, 0.20, 0.036); // central cradle band
  addTubeCollar(-0.50, -0.40, 0.022); // rear finder-scope bracket ring
  addTubeCollar(0.50, 0.60, 0.022);   // front finder-scope bracket ring
  addTubeCollar(1.28, 1.42, 0.024);   // mid decorative reinforcement band
  // Oversized flared brass objective dew shield with closed rear shoulder
  b.brass.addSweptTube([tPt(3.00), tPt(3.06)], 0.22, { sides: 20, radiusEnd: 0.268, smooth: true });
  b.brass.addSweptTube([tPt(3.06), tPt(3.72)], 0.268, { sides: 20, radiusEnd: 0.282, smooth: true });
  // Flared brass eyepiece & brass focus drawtube at rear end (s = -1.68 .. -1.22)
  b.brass.addSweptTube([tPt(-1.68), tPt(-1.22)], 0.055, { sides: 14, radiusEnd: 0.148, smooth: true });
  b.brass.addStrut(tPt(-1.42, -0.14, 0), tPt(-1.42, 0.14, 0), 0.022, 0.022, 8);
  // Parallel slender brass finder scope mounted strictly via struts anchored INTO the main tube & bracket collars!
  const fx = 0.16, fy = 0.26;
  b.brass.addSweptTube([tPt(-0.85, fx, fy), tPt(0.95, fx, fy)], 0.042, { sides: 12, radiusEnd: 0.056, smooth: true });
  for (const fs of [-0.45, 0.55]) {
    // Bracket pillar runs directly from main-tube centerline (0, 0) into finder-scope centerline (fx, fy) -> 0 mm gap!
    b.brass.addStrut(tPt(fs, 0, 0), tPt(fs, fx, fy), 0.022, 0.018, 8);
    // Clamping collar ring around the finder scope itself
    b.brass.addSweptTube([tPt(fs - 0.03, fx, fy), tPt(fs + 0.03, fx, fy)], 0.062, { sides: 12, smooth: true });
  }
  // Glowing glass objective lens disc nestled inside the front dew shield
  const lRing = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return tPt(3.48, Math.cos(a) * 0.25, Math.sin(a) * 0.25);
  });
  const lCtr = tPt(3.48, 0, 0);
  for (let i = 0; i < 16; i++) {
    b.clocheGlass.addTri(lCtr, lRing[i], lRing[(i + 1) % 16], [0, dy, dz]);
  }
  colliders.push({ type: 'circle', x: tx0, z: tz0, r: 0.62 });

  // 7. 4 Flaming Iron & Brass Tripod Incense Braziers encircling the zodiac dais!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = cx + Math.cos(a) * 3.05, bz = cz + Math.sin(a) * 3.05;
    addFlamingBrazier(b, bx, 0.0, bz, brazierSpots, 1.02, false);
    colliders.push({ type: 'circle', x: bx, z: bz, r: 0.36 });
  }

  return {
    armillaryRings,
    starCore,
    clockHandHour,
    clockHandMin,
    obsGodRayMesh,
  };
}

/**
 * Build the complete East Wing: «Виадук Шепчущих Ветров» + «Башня Затмений».
 */
export function buildObservatory(scene, b, mats, colliders, candleSpots, lanternAnchors) {
  const brazierSpots = [];
  const obsWestX = +(OBS.CX - OBS.APOTHEM).toFixed(4); // 33.7919 (inner face of rotunda k = 6 portal)
  const obsExtWestX = +(OBS.CX - OBS.APOTHEM - OBS.WALL_T).toFixed(4); // 33.0719 (outer face of rotunda k = 6 wall!)

  // 1. East Corridor Gatehouse Throat (x = 15.42 .. 16.40; buildCorridor.js already places the threshold at x = 15.42)
  buildGatehouseThroat(b, OBS.W_THROAT_X0, OBS.W_THROAT_X1, OBS.W_GATE_HW, 1, lanternAnchors, { thresholdX0: false, thresholdX1: true });

  // 2. Open-Air Moonlit Gothic Viaduct Bridge (x = 16.40 .. 32.40)
  buildViaductBridge(b, lanternAnchors, brazierSpots);
  buildLoggia(b,colliders);
  const lamp=LOGGIA_LAMP;
  addAstralLantern(b,lamp.x,lamp.y+.38,lamp.z,.25,lanternAnchors,1,true);

  // 3. Observatory Entry Gatehouse Throat: walls/vault butt strictly against outer rotunda face (32.40 .. 33.0719)
  // so there is ZERO coplanar overlap with k = 6's dressed jamb reveal (33.0719 .. 33.7919); floor runs cleanly to 33.7919!
  buildGatehouseThroat(b, OBS.E_THROAT_X0, obsExtWestX, OBS.E_GATE_HW, -1, lanternAnchors, { floorX0: OBS.E_THROAT_X0, floorX1: obsWestX, thresholdX0: true, thresholdX1: true });

  // 4. Grand 12-Sided Nocturnal Observatory Rotunda & Open-Slit Celestial Dome
  const animated = buildObservatoryRotunda(scene, b, mats, colliders, candleSpots, lanternAnchors, brazierSpots);

  return { animated, brazierSpots };
}
