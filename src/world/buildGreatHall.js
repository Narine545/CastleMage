import { pointedArchY, samplePointedArch } from '../utils/archMath.js';

/**
 * Exact architectural constants for the monumental West Wing:
 *   - Ascending Vaulted Stair Gallery («Западный Подъём», x = -15.42 -> -20.22, y = 0 -> +2.16)
 *   - Upper Gatehouse Landing («Верхние Сени», x = -20.22 -> -23.42, y = +2.16)
 *   - Colossal Royal Portal (x = -23.42 -> -24.32, y = +2.16, oak double doors swung 112 deg open)
 *   - Great Hall of Ash & Oaths («Великий Зал Пепла и Клятв», 31.20 x 18.00 x 16.80 m)
 *       * Elevated Overlook Terrace («Галерея Герольдов», y = +2.16, monolithic newel piers)
 *       * Grand Central Descending Staircase (12 risers, y = +2.16 -> 0.00, sealed top riser)
 *       * 8 full-height octagonal arcade pillars + full-height engaged wall responds on all 4 walls
 *       * 4 interior dark-oak hammerbeam roof trusses (gable end walls unobstructed!)
 *       * 2 deep recessed splayed-cheek hooded stone hearths (North & South center bay)
 *       * 2 long dark-oak banquet tables, 10 royal heraldic tapestries (1.36:1), weapon racks & barrels
 *       * 5-riser Throne Dais (y = 0 -> +0.90) & sculpted Gothic High Throne
 *   - Deep Hermetically Enclosed Crypt Descent («Сошествие в Усыпальницу», y = 0 -> -3.24 -> -7.20 m)
 *     leading into a separate walkable 13.6 x 14.0 m vaulted underground chamber («Нижняя Усыпальница Кастелянов»)
 *     with 4 Norman columns, Grand Tomb of the First Castellan, 4 wall sarcophagi & sealed deep catacomb gate!
 */
export const GREAT = {
  Z_MID: -12.20,
  WALL_T: 0.90,
  ABYSS_Y: -32.0,
  // 1. Ascending stair gallery
  STAIR_X0: -15.42,
  STAIR_X1: -20.22,
  STAIR_HW: 1.46,
  STAIR_SPRING: 3.32,
  STAIR_RISE: 1.42,
  LAND_Y: 2.16,
  // 2. Upper landing & royal portal
  LAND_X0: -20.22,
  LAND_X1: -23.42,
  LAND_HW: 2.80,
  LAND_SPRING: 2.16 + 4.40,
  LAND_RISE: 2.10,
  PORTAL_HW: 1.90,
  PORTAL_SPRING: 2.16 + 4.00,
  PORTAL_RISE: 1.85,
  // 3. Great Hall shell (31.20 m long x 18.00 m wide x 16.80 m tall)
  X0: -24.32,
  X1: -55.52,
  Z_S: -21.20,
  Z_N: -3.20,
  HW: 9.00,
  AISLE_OFFSET: 5.40,
  BAYS: [-24.32, -30.56, -36.80, -43.04, -49.28, -55.52],
  EAVE_Y: 10.60,
  APEX_Y: 16.80,
  TERRACE_X: -27.52,
  DSC_X1: -32.32,
  DSC_HW: 2.20,
  DAIS_X0: -48.60,
  DAIS_X1: -50.60,
  DAIS_HW: 4.60,
  DAIS_Y: 0.90,
  // 4. Unified carpet half-widths (zero step-change anywhere on a continuous floor run!)
  CARPET_UPPER_HW: 0.72,
  CARPET_HALL_HW: 1.06,
  // 5. Deep Crypt descent & separate lower vaulted chamber (y = 0 -> -3.24 -> -7.20 m)
  CRYPT_XC: -46.16,
  CRYPT_HW: 1.85,
  CRYPT_Z0: -3.20,
  CRYPT_Z_MID0: 4.00,
  CRYPT_Z_MID1: 7.60,
  CRYPT_MID_HW: 2.60,
  CRYPT_MID_Y: -3.24,
  CRYPT_Z_BOT0: 16.40,
  CRYPT_Z_HALL0: 20.00,
  CRYPT_Z_HALL1: 34.00,
  CRYPT_Z_ALCOVE: 38.50,
  CRYPT_VEST_HW: 2.40,
  CRYPT_HALL_HW: 6.80,
  CRYPT_NAVE_HW: 3.20,
  CRYPT_Y: -7.20,
};

function hallRoofY(z) {
  const t = Math.min(1, Math.abs(z - GREAT.Z_MID) / GREAT.HW);
  return GREAT.APEX_Y - (GREAT.APEX_Y - GREAT.EAVE_Y) * t;
}

/**
 * Exact analytic inward normal for a pointed-arch segment from (ua, ya) to (ub, yb) with ua < ub.
 * Never flips on steep lower haunches (unlike a naive [0, -1, 0] hint!).
 */
function archInNormal(ua, ya, ub, yb, uN) {
  const du = ub - ua;
  const dy = yb - ya;
  const nx = dy * uN[0];
  const ny = -du;
  const nz = dy * uN[2];
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Helper: build a double-sided stone wall panel (interior + exterior + optional jambs) pierced by a pointed-arch
 * opening, with optional amber-ruby stained glass, mullions, and dressed-stone archivolt trim.
 * `at(u, y, d)`: u along `uN`, d = 0 interior face, d = wallT exterior face.
 */
function addPiercedArchWall(b, at, inN, outN, uN, opts) {
  const {
    uMin, uMax, yBot, yTopFn,
    openU = 0, openHW, openYBot, openSpring, openRise,
    wallT = GREAT.WALL_T,
    stoneMat = 'ghStone',
    extStoneMat = 'ghStone',
    extYBot = GREAT.ABYSS_Y,
    withGlass = false,
    withTrim = true,
    withExtTrim = false,
    withJambs = true,
    withExterior = true,
    // Doors need an open passage below their threshold; raised windows need an apron.
    // Allow a caller to override the automatic distinction for special architecture.
    withExteriorApron = null,
    extOffset = 0,
    extOffsetL = null,
    extOffsetR = null,
    extTopPad = 0.24,
    extTopFnOverride = null,
    uvS = 3.1,
    centerOffset = 0.88,
  } = opts;
  const oL = openU - openHW;
  const oR = openU + openHW;
  const archPts = samplePointedArch(openHW, openSpring, openRise, 14, centerOffset);

  const emitBand = (ua, ub, ya, ybFn, d, n, matKey) => {
    if (ub - ua < 0.004) return;
    // Subdivide finely whenever the upper boundary is curved so flanking cheeks never
    // leave crescent chord gaps beneath pointed barrel vaults!
    const isCurved = typeof ybFn === 'function';
    const sub = isCurved
      ? Math.max(10, Math.round((ub - ua) / 0.32))
      : Math.max(1, Math.round((ub - ua) / 1.6));
    for (let i = 0; i < sub; i++) {
      const a = ua + (i / sub) * (ub - ua);
      const c = ua + ((i + 1) / sub) * (ub - ua);
      const t0 = typeof ybFn === 'function' ? ybFn(a) : ybFn;
      const t1 = typeof ybFn === 'function' ? ybFn(c) : ybFn;
      if (t0 <= ya + 0.004 && t1 <= ya + 0.004) continue;
      b[matKey].addQuad(
        at(a, ya, d), at(c, ya, d), at(c, t1, d), at(a, t0, d),
        n, [[a / uvS, ya / uvS], [c / uvS, ya / uvS], [c / uvS, t1 / uvS], [a / uvS, t0 / uvS]],
      );
    }
  };

  // Interior flanking cheeks + below-sill apron
  emitBand(uMin, oL, yBot, yTopFn, 0, inN, stoneMat);
  emitBand(oR, uMax, yBot, yTopFn, 0, inN, stoneMat);
  if (openYBot > yBot + 0.01) emitBand(oL, oR, yBot, openYBot, 0, inN, stoneMat);

  // Exterior flanking cheeks + below-sill apron
  const extTopFn = extTopFnOverride || (typeof yTopFn === 'function' ? (u) => yTopFn(u) + extTopPad : yTopFn + extTopPad);
  if (withExterior) {
    const eU0 = uMin - (extOffsetL !== null ? extOffsetL : extOffset);
    const eU1 = uMax + (extOffsetR !== null ? extOffsetR : extOffset);
    emitBand(eU0, oL, extYBot, extTopFn, wallT, outN, extStoneMat);
    emitBand(oR, eU1, extYBot, extTopFn, wallT, outN, extStoneMat);
    // Never fill a floor-level doorway with a full-height exterior apron.
    // Stair flights continue through this plane; the old unconditional quad
    // became a phantom wall visible from only one side because of culling.
    const needsExteriorApron = withExteriorApron ?? (openYBot > yBot + 0.01);
    if (needsExteriorApron) {
      emitBand(oL, oR, extYBot, openYBot, wallT, outN, extStoneMat);
    }
  }

  // Spandrels above pointed arch + exact-normal dressed stone arched soffit
  for (let i = 0; i < archPts.length - 1; i++) {
    const [da, ya] = archPts[i];
    const [db, yb] = archPts[i + 1];
    const ua = openU + da;
    const ub = openU + db;
    const ta = typeof yTopFn === 'function' ? yTopFn(ua) : yTopFn;
    const tb = typeof yTopFn === 'function' ? yTopFn(ub) : yTopFn;
    b[stoneMat].addQuad(
      at(ua, ya, 0), at(ub, yb, 0), at(ub, tb, 0), at(ua, ta, 0),
      inN, [[ua / uvS, ya / uvS], [ub / uvS, yb / uvS], [ub / uvS, tb / uvS], [ua / uvS, ta / uvS]],
    );
    if (withExterior) {
      const eta = typeof extTopFn === 'function' ? extTopFn(ua) : extTopFn;
      const etb = typeof extTopFn === 'function' ? extTopFn(ub) : extTopFn;
      b[extStoneMat].addQuad(
        at(ua, ya, wallT), at(ub, yb, wallT), at(ub, etb, wallT), at(ua, eta, wallT),
        outN, [[ua / uvS, ya / uvS], [ub / uvS, yb / uvS], [ub / uvS, etb / uvS], [ua / uvS, eta / uvS]],
      );
    }
    if (withJambs && wallT > 0.01) {
      const sofN = archInNormal(ua, ya, ub, yb, uN);
      b.dressed.addQuad(
        at(ua, ya, 0), at(ua, ya, wallT), at(ub, yb, wallT), at(ub, yb, 0),
        sofN, [[0, i * 0.25], [wallT / 1.8, i * 0.25], [wallT / 1.8, (i + 1) * 0.25], [0, (i + 1) * 0.25]],
      );
    }
  }

  // Side jamb reveals
  if (withJambs && wallT > 0.01 && openSpring > openYBot + 0.01) {
    const jh = openSpring - openYBot;
    const jL = [uN[0], uN[1], uN[2]];
    const jR = [-uN[0], -uN[1], -uN[2]];
    b.dressed.addQuad(at(oL, openYBot, 0), at(oL, openYBot, wallT), at(oL, openSpring, wallT), at(oL, openSpring, 0), jL, [[0, 0], [wallT / 1.8, 0], [wallT / 1.8, jh / 1.8], [0, jh / 1.8]]);
    b.dressed.addQuad(at(oR, openYBot, 0), at(oR, openYBot, wallT), at(oR, openSpring, wallT), at(oR, openSpring, 0), jR, [[0, 0], [wallT / 1.8, 0], [wallT / 1.8, jh / 1.8], [0, jh / 1.8]]);
  }
  // Stone sill ledge when it's a window
  if (openYBot > yBot + 0.15) {
    b.dressed.addQuad(at(oL, openYBot, -0.06), at(oR, openYBot, -0.06), at(oR, openYBot, wallT + 0.08), at(oL, openYBot, wallT + 0.08), [0, 1, 0]);
    b.dressed.addQuad(at(oL, openYBot - 0.16, -0.06), at(oR, openYBot - 0.16, -0.06), at(oR, openYBot, -0.06), at(oL, openYBot, -0.06), inN);
    if (withExterior) {
      b.dressed.addQuad(at(oL, openYBot - 0.16, wallT + 0.08), at(oR, openYBot - 0.16, wallT + 0.08), at(oR, openYBot, wallT + 0.08), at(oL, openYBot, wallT + 0.08), outN);
    }
  }

  // Molded dressed-stone interior archivolt + jamb shafts (scale radius slightly on narrow lancets to avoid apex miter pinch!)
  if (withTrim) {
    const tr = openHW < 1.05 ? 0.088 : 0.11;
    b.dressed.addSweptTube(
      samplePointedArch(openHW + 0.09, openSpring + 0.02, openRise + 0.08, 16, centerOffset).map(([u, y]) => at(openU + u, y, -0.07)),
      tr, { sides: 8, smooth: openHW >= 1.05 },
    );
    for (const s of [-1, 1]) {
      const ju = openU + s * (openHW + 0.09);
      b.dressed.addStrut(at(ju, openYBot, -0.07), at(ju, openSpring + 0.02, -0.07), tr, tr, 8);
    }
  }
  if (withExtTrim && withExterior) {
    const trE = openHW < 1.05 ? 0.095 : 0.12;
    b.dressed.addSweptTube(
      samplePointedArch(openHW + 0.10, openSpring + 0.02, openRise + 0.08, 14, centerOffset).map(([u, y]) => at(openU + u, y, wallT + 0.08)),
      trE, { sides: 8, smooth: openHW >= 1.05 },
    );
    // Exterior jamb shafts landing on the same impost line as the archivolt (Pass 16:
    // portals seen from outside — e.g. the Royal Portal from the Cloister slot — must
    // read as finished openings, not raw holes ending at a corbel block)
    for (const s of [-1, 1]) {
      const ju = openU + s * (openHW + 0.10);
      b.dressed.addStrut(at(ju, openYBot, wallT + 0.08), at(ju, openSpring + 0.02, wallT + 0.08), trE, trE, 8);
    }
  }

  // Amber-ruby diamond-quarry stained glass + stone Gothic mullions & transoms
  if (withGlass) {
    const gd = wallT * 0.52;
    const totalH = (openSpring + openRise) - openYBot;
    const archY = (u) => openSpring + openRise * pointedArchY(Math.min(1, Math.abs(u) / openHW), centerOffset);
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const da = -openHW + (i / segs) * openHW * 2;
      const db = -openHW + ((i + 1) / segs) * openHW * 2;
      const ya = archY(da);
      const yb = archY(db);
      const u0 = (da + openHW) / (openHW * 2);
      const u1 = (db + openHW) / (openHW * 2);
      const tileU = Math.max(1, openHW / 1.15);
      const tileV = Math.max(1, totalH / 2.25);
      b.ghGlass.addQuad(
        at(openU + da, openYBot, gd), at(openU + db, openYBot, gd),
        at(openU + db, yb, gd), at(openU + da, ya, gd),
        inN, [[u0 * tileU, 0], [u1 * tileU, 0], [u1 * tileU, ((yb - openYBot) / totalH) * tileV], [u0 * tileU, ((ya - openYBot) / totalH) * tileV]],
      );
    }
    const mCount = openHW > 1.45 ? 3 : 2;
    for (let m = 1; m <= mCount; m++) {
      const mu = -openHW + (m / (mCount + 1)) * openHW * 2;
      b.dressed.addStrut(at(openU + mu, openYBot, gd), at(openU + mu, archY(mu) - 0.02, gd), 0.048, 0.048, 6);
    }
    const tCount = totalH > 5.0 ? 2 : 1;
    for (let t = 1; t <= tCount; t++) {
      const ty = openYBot + (t / (tCount + 1)) * (openSpring - openYBot);
      b.iron.addStrut(at(oL + 0.02, ty, gd - 0.03), at(oR - 0.02, ty, gd - 0.03), 0.026, 0.026, 6);
    }
  }
}

/**
 * Helper: build a watertight stone staircase with `risers` steps descending from (pHi, yHi) to (pLo, yLo)
 * along axis `axis` ('X' or 'Z'). Emits:
 *   - 1 sealed top riser + dressed nosing at the upper landing edge (ZERO open slot!)
 *   - `risers - 1` solid masonry riser blocks + beveled overhanging dressed tread slabs (ZERO y=yLo coplanar overlap!)
 *   - Optional continuous crimson damask runner (`carpetHW > 0`) with brass stair rods (ZERO z-fighting!)
 */
function addStoneStairFlight(b, opts) {
  const {
    axis, pHi, pLo, center, halfW, yHi, yLo, risers,
    stoneMat = 'ghStone', carpetHW = 0, uvOffset = 0,
  } = opts;
  const dir = Math.sign(pLo - pHi); // -1 going West, +1 going North
  const totalLen = Math.abs(pLo - pHi);
  const stepH = (yHi - yLo) / risers;
  const treads = risers - 1;
  const treadW = totalLen / treads;
  const nosing = 0.024;
  const treadT = 0.048;
  const baseDrop = yLo - 0.08;
  const uvS = 2.0;

  const pt = (s, y, u) => (axis === 'X' ? [s, y, center + u] : [center + u, y, s]);
  const faceN = axis === 'X' ? [dir, 0, 0] : [0, 0, dir];

  // 1. Sealed vertical top riser closing the gap between upper landing (yHi) and first step (yHi - stepH)!
  const yFirst = yHi - stepH;
  b[stoneMat].addQuad(
    pt(pHi, yFirst - 0.01, -halfW), pt(pHi, yFirst - 0.01, halfW),
    pt(pHi, yHi, halfW), pt(pHi, yHi, -halfW),
    faceN, [[0, 0], [(halfW * 2) / uvS, 0], [(halfW * 2) / uvS, stepH / uvS], [0, stepH / uvS]],
  );
  // Subtle dressed nosing lip at upper landing edge
  if (axis === 'X') {
    b.dressed.addBox(pHi + dir * (nosing * 0.5), yHi - treadT * 0.5 - 0.002, center, nosing + 0.04, treadT, halfW * 2, 0, 1.8, 0.006);
  } else {
    b.dressed.addBox(center, yHi - treadT * 0.5 - 0.002, pHi + dir * (nosing * 0.5), halfW * 2, treadT, nosing + 0.04, 0, 1.8, 0.006);
  }
  if (carpetHW > 0) {
    const cr = pHi + dir * (nosing + 0.015);
    b.ghCarpet.addQuad(
      pt(cr, yFirst + 0.012, -carpetHW), pt(cr, yFirst + 0.012, carpetHW),
      pt(cr, yHi + 0.012, carpetHW), pt(cr, yHi + 0.012, -carpetHW),
      faceN, [[0, uvOffset], [1, uvOffset], [1, uvOffset + 0.14], [0, uvOffset + 0.14]],
    );
    b.ghCarpet.addQuad(
      pt(pHi, yHi + 0.012, -carpetHW), pt(cr, yHi + 0.012, -carpetHW),
      pt(cr, yHi + 0.012, carpetHW), pt(pHi, yHi + 0.012, carpetHW),
      [0, 1, 0], [[0, uvOffset], [0, uvOffset + 0.04], [1, uvOffset + 0.04], [1, uvOffset]],
    );
    b.brass.addStrut(pt(cr + dir * 0.008, yFirst + 0.022, -carpetHW - 0.045), pt(cr + dir * 0.008, yFirst + 0.022, carpetHW + 0.045), 0.013, 0.013, 6);
  }

  // 2. Intermediate solid treads (strictly above yLo -> zero overlap with lower landing!)
  for (let i = 0; i < treads; i++) {
    const sA = pHi + dir * i * treadW;
    const sB = sA + dir * treadW;
    const sMid = (sA + sB) * 0.5;
    const topY = yHi - (i + 1) * stepH;
    const bodyTop = topY - treadT;
    const bodyH = bodyTop - baseDrop;
    if (bodyH > 0.01) {
      if (axis === 'X') {
        b[stoneMat].addBox(sMid, baseDrop + bodyH * 0.5, center, treadW + 0.004, bodyH, halfW * 2, 0, 1.8, 0);
      } else {
        b[stoneMat].addBox(center, baseDrop + bodyH * 0.5, sMid, halfW * 2, bodyH, treadW + 0.004, 0, 1.8, 0);
      }
    }
    const noseMid = sMid + dir * (nosing * 0.5);
    if (axis === 'X') {
      b.dressed.addBox(noseMid, topY - treadT * 0.5, center, treadW + nosing, treadT, halfW * 2 - 0.004, 0, 1.8, 0.008);
    } else {
      b.dressed.addBox(center, topY - treadT * 0.5, noseMid, halfW * 2 - 0.004, treadT, treadW + nosing, 0, 1.8, 0.008);
    }
    if (carpetHW > 0) {
      const sEdge = sB + dir * (nosing + 0.015);
      const sStart = sA + dir * (nosing + 0.015);
      const v0 = uvOffset + (i + 1) * 0.34;
      const v1 = v0 + 0.34;
      b.ghCarpet.addQuad(
        pt(sStart, topY + 0.012, -carpetHW), pt(sEdge, topY + 0.012, -carpetHW),
        pt(sEdge, topY + 0.012, carpetHW), pt(sStart, topY + 0.012, carpetHW),
        [0, 1, 0], [[0, v0], [0, v1], [1, v1], [1, v0]],
      );
      b.ghCarpet.addQuad(
        pt(sEdge, topY - stepH + 0.012, -carpetHW), pt(sEdge, topY - stepH + 0.012, carpetHW),
        pt(sEdge, topY + 0.012, carpetHW), pt(sEdge, topY + 0.012, -carpetHW),
        faceN, [[0, v1], [1, v1], [1, v1 + 0.14], [0, v1 + 0.14]],
      );
      b.brass.addStrut(pt(sEdge + dir * 0.008, topY - stepH + 0.022, -carpetHW - 0.045), pt(sEdge + dir * 0.008, topY - stepH + 0.022, carpetHW + 0.045), 0.013, 0.013, 6);
    }
  }
}

/**
 * Helper: sculpted 3D pointed Gothic heater shield facing `faceN` (e.g. [0, 0, 1] or [0, 0, -1]).
 * Features curved contoured Gothic silhouette, beveled iron rim, recessed dark-crimson velvet field,
 * raised brass cross-ribs, and a properly oriented faceted hemispherical brass umbo boss!
 */
function addGothicHeaterShield(b, cx, cy, cz, inZ, scale = 1.0) {
  // Normalized symmetric half-contour (u = 0..1, v = -1..+1): flat gently-arched top -> curved taper -> sharp point
  const contour = [
    [0.00, 0.56], [0.22, 0.54], [0.42, 0.50], [0.46, 0.34],
    [0.44, 0.12], [0.37, -0.10], [0.26, -0.32], [0.13, -0.50], [0.00, -0.64],
  ].map(([u, v]) => [u * scale, v * scale]);

  const zBack = cz;
  const zField = cz + inZ * 0.045 * scale;
  const zRim = cz + inZ * 0.078 * scale;
  const bulge = (u) => Math.max(0, 1 - (u / (0.48 * scale)) ** 2) * 0.055 * scale * inZ;
  const ctrField = [cx, cy + 0.04 * scale, zField + 0.058 * scale * inZ];
  const nFwd = [0, 0, inZ];

  for (const s of [-1, 1]) {
    for (let i = 0; i < contour.length - 1; i++) {
      const [u0, v0] = contour[i];
      const [u1, v1] = contour[i + 1];
      const iu0 = u0 * 0.84, iv0 = 0.04 * scale + (v0 - 0.04 * scale) * 0.86;
      const iu1 = u1 * 0.84, iv1 = 0.04 * scale + (v1 - 0.04 * scale) * 0.86;
      const pO0 = [cx + s * u0, cy + v0, zRim + bulge(u0)];
      const pO1 = [cx + s * u1, cy + v1, zRim + bulge(u1)];
      const pI0 = [cx + s * iu0, cy + iv0, zField + bulge(iu0)];
      const pI1 = [cx + s * iu1, cy + iv1, zField + bulge(iu1)];
      const pB0 = [cx + s * u0, cy + v0, zBack];
      const pB1 = [cx + s * u1, cy + v1, zBack];
      // Recessed crimson velvet field fan
      b.velvet.addTri(ctrField, pI0, pI1, nFwd);
      // Raised beveled iron rim & solid dark side edge
      b.iron.addQuad(pI0, pO0, pO1, pI1, nFwd);
      b.iron.addQuad(pO0, pB0, pB1, pO1, [s * 0.8, -0.3, 0]);
    }
  }
  // Raised brass vertical & horizontal cross bands following shield front
  b.brass.addBox(cx, cy - 0.02 * scale, zRim + 0.048 * scale * inZ, 0.055 * scale, 1.06 * scale, 0.024 * scale, 0, 1.0, 0.008);
  b.brass.addBox(cx, cy + 0.14 * scale, zRim + 0.036 * scale * inZ, 0.78 * scale, 0.055 * scale, 0.024 * scale, 0, 1.0, 0.008);

  // True hemispherical faceted brass umbo boss oriented strictly along inZ!
  const bcy = cy + 0.14 * scale;
  const bcz = zRim + 0.052 * scale * inZ;
  const rings = [[0.145 * scale, 0.0], [0.115 * scale, 0.045 * scale], [0.062 * scale, 0.082 * scale], [0.008 * scale, 0.105 * scale]];
  const segs = 12;
  for (let r = 0; r < rings.length - 1; r++) {
    const [r0, d0] = rings[r], [r1, d1] = rings[r + 1];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const q0 = [cx + Math.cos(a0) * r0, bcy + Math.sin(a0) * r0, bcz + d0 * inZ];
      const q1 = [cx + Math.cos(a1) * r0, bcy + Math.sin(a1) * r0, bcz + d0 * inZ];
      const q2 = [cx + Math.cos(a1) * r1, bcy + Math.sin(a1) * r1, bcz + d1 * inZ];
      const q3 = [cx + Math.cos(a0) * r1, bcy + Math.sin(a0) * r1, bcz + d1 * inZ];
      b.brass.addQuad(q0, q1, q2, q3, [Math.cos((a0 + a1) * 0.5) * 0.6, Math.sin((a0 + a1) * 0.5) * 0.6, inZ]);
    }
  }
}

/**
 * Helper: sculpted double-edged medieval greatsword built from a 3D tapered diamond-section blade,
 * arched brass crossguard, leather-wrapped grip, and faceted wheel pommel.
 * Oriented from `pHilt` -> `pTip`, flat face normal `flatN`.
 */
function addSculptedGreatsword(b, pHilt, pTip, flatN, scale = 1.0) {
  const dx = pTip[0] - pHilt[0], dy = pTip[1] - pHilt[1], dz = pTip[2] - pHilt[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const ax = [dx / len, dy / len, dz / len];
  const fnL = Math.hypot(...flatN) || 1;
  const fn = [flatN[0] / fnL, flatN[1] / fnL, flatN[2] / fnL];
  // Sideways edge vector perpendicular to blade axis & flat normal
  const sd = [
    fn[1] * ax[2] - fn[2] * ax[1],
    fn[2] * ax[0] - fn[0] * ax[2],
    fn[0] * ax[1] - fn[1] * ax[0],
  ];
  const at = (t, s, f) => [
    pHilt[0] + ax[0] * t + sd[0] * s + fn[0] * f,
    pHilt[1] + ax[1] * t + sd[1] * s + fn[1] * f,
    pHilt[2] + ax[2] * t + sd[2] * s + fn[2] * f,
  ];
  const gripLen = 0.28 * scale;
  const guardT = gripLen;
  const bladeT0 = guardT + 0.04 * scale;
  const bladeT1 = len - 0.22 * scale;
  // Tapered diamond-section double-edged iron blade (flat front/back ridges + sharp beveled edges!)
  const prof = [
    [bladeT0, 0.068 * scale, 0.018 * scale],
    [bladeT0 + (bladeT1 - bladeT0) * 0.55, 0.052 * scale, 0.014 * scale],
    [bladeT1, 0.036 * scale, 0.010 * scale],
    [len, 0.002, 0.002],
  ];
  for (let i = 0; i < prof.length - 1; i++) {
    const [t0, w0, f0] = prof[i];
    const [t1, w1, f1] = prof[i + 1];
    for (const s of [-1, 1]) {
      for (const ff of [-1, 1]) {
        b.iron.addQuad(
          at(t0, 0, ff * f0), at(t0, s * w0, 0),
          at(t1, s * w1, 0), at(t1, 0, ff * f1),
          [sd[0] * s * 0.4 + fn[0] * ff, sd[1] * s * 0.4 + fn[1] * ff, sd[2] * s * 0.4 + fn[2] * ff],
        );
      }
    }
  }
  // Curved arched brass crossguard (quillions curving slightly toward blade tip)
  b.brass.addSweptTube([
    at(guardT + 0.06 * scale, -0.24 * scale, 0),
    at(guardT + 0.01 * scale, -0.10 * scale, 0),
    at(guardT, 0, 0),
    at(guardT + 0.01 * scale, 0.10 * scale, 0),
    at(guardT + 0.06 * scale, 0.24 * scale, 0),
  ], 0.022 * scale, { sides: 6 });
  // Leather-wrapped waisted grip
  b.leather.addStrut(at(0.02 * scale, 0, 0), at(guardT, 0, 0), 0.024 * scale, 0.020 * scale, 8);
  // Faceted brass wheel pommel
  b.brass.addStrut(at(-0.07 * scale, 0, 0), at(0.02 * scale, 0, 0), 0.044 * scale, 0.044 * scale, 8);
}

/**
 * Helper: sculpted standing wrought-iron tripod fire brazier with glowing ember bowl.
 */
function addStandingBrazier(b, brazierSpots, x, baseY, z, scale = 1.0, colliders = null) {
  const h = 1.18 * scale;
  const rBase = 0.34 * scale;
  const rBowl = 0.38 * scale;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    b.iron.addStrut(
      [x + Math.cos(a) * rBase, baseY, z + Math.sin(a) * rBase],
      [x + Math.cos(a) * (rBowl * 0.68), baseY + h * 0.86, z + Math.sin(a) * (rBowl * 0.68)],
      0.028 * scale, 0.022 * scale, 6,
    );
  }
  const ringPts = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [x + Math.cos(a) * rBase * 0.72, baseY + h * 0.36, z + Math.sin(a) * rBase * 0.72];
  });
  b.iron.addSweptTube(ringPts, 0.018 * scale, { sides: 6, closed: true });
  b.iron.addLathe(x, baseY + h * 0.78, z, [
    [0.06 * scale, 0], [rBowl * 0.72, 0.08 * scale], [rBowl, 0.24 * scale],
    [rBowl * 1.08, 0.30 * scale], [rBowl * 0.94, 0.32 * scale], [rBowl * 0.78, 0.22 * scale],
  ], 12, { smooth: false });
  b.ember.addLathe(x, baseY + h * 0.96, z, [
    [rBowl * 0.82, 0], [rBowl * 0.68, 0.08 * scale], [rBowl * 0.30, 0.12 * scale], [0.02, 0.14 * scale],
  ], 10, { smooth: true });
  brazierSpots.push({ x, y: baseY + h * 1.04, z, scale });
  if (colliders) colliders.push({ type: 'circle', x, z, r: rBase + 0.06 });
}

/**
 * Helper: open-caged hexagonal Gothic forged-iron & brass hanging vault lantern.
 * Pass `lit = false` for dark, extinguished lanterns (e.g. in the Deep Crypt).
 */
function addVaultLantern(b, lanternAnchors, x, ceilY, z, drop, scale = 1.0, lit = true) {
  const s = scale;
  const lTop = ceilY - drop + 0.16 * s;
  const lBot = lTop - 0.42 * s;
  const lR = 0.155 * s;

  // Ceiling forged rosette boss + suspension rod with decorative forged chain knops
  b.iron.addLathe(x, ceilY - 0.03, z, [
    [0.085 * s, 0], [0.065 * s, 0.04], [0.025 * s, 0.07],
  ], 8, { smooth: false, capTop: true });
  const rodBot = lTop + 0.20 * s;
  if (ceilY - rodBot > 0.04) {
    b.iron.addStrut([x, ceilY + 0.03, z], [x, rodBot, z], 0.011 * s, 0.011 * s, 6);
    for (let ky = rodBot + 0.18 * s; ky < ceilY - 0.12 * s; ky += 0.26 * s) {
      b.iron.addLathe(x, ky - 0.018 * s, z, [
        [0.011 * s, 0], [0.022 * s, 0.018 * s], [0.011 * s, 0.036 * s],
      ], 6, { smooth: false, capTop: true });
    }
  }
  // Stepped pyramidal iron hood/canopy with vented chimney cap & hanging ring loop
  b.iron.addLathe(x, lTop, z, [
    [lR * 1.28, 0], [lR * 1.18, 0.025 * s], [lR * 0.72, 0.11 * s],
    [lR * 0.34, 0.14 * s], [lR * 0.34, 0.175 * s], [0.018 * s, 0.21 * s],
  ], 6, { smooth: false, capTop: true });
  // Brass crown collar around hood eaves & finial ring
  b.brass.addLathe(x, lTop - 0.014 * s, z, [
    [lR * 1.14, 0], [lR * 1.28, 0.014 * s], [lR * 1.14, 0.028 * s],
  ], 6, { smooth: false, capTop: false, capBottom: false });
  // Molded stepped bottom base pan + tapered brass drop finial
  b.iron.addLathe(x, lBot - 0.10 * s, z, [
    [0.010 * s, 0], [0.034 * s, 0.045 * s], [lR * 0.62, 0.068 * s],
    [lR * 0.96, 0.095 * s], [lR * 0.86, 0.125 * s],
  ], 6, { smooth: false, capTop: true });
  b.brass.addLathe(x, lBot - 0.018 * s, z, [
    [lR * 0.86, 0], [lR * 0.98, 0.012 * s], [lR * 0.86, 0.024 * s],
  ], 6, { smooth: false, capTop: false, capBottom: false });

  // Open 6-sided wrought-iron & brass cage: 6 slender tapered corner struts + perimeter rails
  const cornersBot = [];
  const cornersMid = [];
  const cornersTop = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cs = Math.cos(a), sn = Math.sin(a);
    const pB = [x + cs * lR * 0.84, lBot + 0.015 * s, z + sn * lR * 0.84];
    const pM = [x + cs * lR * 0.96, (lBot + lTop) * 0.5, z + sn * lR * 0.96];
    const pT = [x + cs * lR * 1.08, lTop + 0.005 * s, z + sn * lR * 1.08];
    cornersBot.push(pB); cornersMid.push(pM); cornersTop.push(pT);
    b.iron.addStrut(pB, pT, 0.0095 * s, 0.0095 * s, 5);
  }
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    b.brass.addStrut(cornersTop[i], cornersTop[j], 0.0065 * s, 0.0065 * s, 4);
    b.brass.addStrut(cornersMid[i], cornersMid[j], 0.0055 * s, 0.0055 * s, 4);
    b.iron.addStrut(cornersBot[i], cornersBot[j], 0.007 * s, 0.007 * s, 4);
  }

  // Interior socket cup: lit pillar candle + glow anchor when lit; empty dark iron pan when unlit
  b.iron.addLathe(x, lBot + 0.025 * s, z, [
    [0.056 * s, 0], [0.062 * s, 0.02 * s], [0.044 * s, 0.032 * s],
  ], 8, { smooth: false, capTop: true });
  if (lit) {
    b.wax.addLathe(x, lBot + 0.04 * s, z, [
      [0.034 * s, 0], [0.036 * s, 0.12 * s], [0.026 * s, 0.16 * s],
    ], 8, { smooth: true, capTop: true });
    lanternAnchors?.push([x, lBot + 0.25 * s, z]);
  }
}

/**
 * Helper: royal heraldic tapestry (`gh_banner.png`, exact 1.362:1 landscape ratio!) on a forged spear rod.
 */
function addRoyalTapestry(b, cx, yTop, cz, faceAxis, width = 2.60) {
  const height = width / 1.362;
  const hw = width * 0.5;
  const yBot = yTop - height;
  if (faceAxis === '+X' || faceAxis === '-X') {
    const sx = faceAxis === '+X' ? 1 : -1;
    b.iron.addStrut([cx, yTop + 0.05, cz - hw - 0.20], [cx, yTop + 0.05, cz + hw + 0.20], 0.026, 0.026, 8);
    for (const s of [-1, 1]) {
      b.brass.addStrut([cx, yTop + 0.05, cz + s * (hw + 0.18)], [cx, yTop + 0.05, cz + s * (hw + 0.34)], 0.048, 0.008, 6);
      b.iron.addStrut([cx - sx * 0.18, yTop + 0.05, cz + s * (hw * 0.72)], [cx, yTop + 0.05, cz + s * (hw * 0.72)], 0.02, 0.02, 6);
    }
    const segY = 5;
    for (let i = 0; i < segY; i++) {
      const v0 = i / segY, v1 = (i + 1) / segY;
      const ya = yBot + v0 * height, yb = yBot + v1 * height;
      const zL = cz - hw * sx, zR = cz + hw * sx;
      b.ghBanner.addQuad([cx, ya, zL], [cx, ya, zR], [cx, yb, zR], [cx, yb, zL], [sx, 0, 0], [[0, v0], [1, v0], [1, v1], [0, v1]]);
    }
  } else {
    const sz = faceAxis === '+Z' ? 1 : -1;
    b.iron.addStrut([cx - hw - 0.20, yTop + 0.05, cz], [cx + hw + 0.20, yTop + 0.05, cz], 0.026, 0.026, 8);
    for (const s of [-1, 1]) {
      b.brass.addStrut([cx + s * (hw + 0.18), yTop + 0.05, cz], [cx + s * (hw + 0.34), yTop + 0.05, cz], 0.048, 0.008, 6);
      b.iron.addStrut([cx + s * (hw * 0.72), yTop + 0.05, cz - sz * 0.18], [cx + s * (hw * 0.72), yTop + 0.05, cz], 0.02, 0.02, 6);
    }
    const segY = 5;
    for (let i = 0; i < segY; i++) {
      const v0 = i / segY, v1 = (i + 1) / segY;
      const ya = yBot + v0 * height, yb = yBot + v1 * height;
      const xL = cx - hw * sz, xR = cx + hw * sz;
      b.ghBanner.addQuad([xL, ya, cz], [xR, ya, cz], [xR, yb, cz], [xL, yb, cz], [0, 0, sz], [[0, v0], [1, v0], [1, v1], [0, v1]]);
    }
  }
}

/**
 * Helper: full-height engaged octagonal stone respond pilaster supporting transverse/longitudinal arches.
 */
function addWallRespond(b, x, yBot, yCap, yTop, z, r = 0.42) {
  b.dressed.addLathe(x, yBot - 0.04, z, [
    [r * 1.32, 0], [r * 1.32, 0.36], [r * 1.12, 0.54], [r, 0.72],
    [r, yCap - yBot - 0.22], [r * 1.28, yCap - yBot + 0.04], [r * 1.36, yCap - yBot + 0.18],
    [r * 0.92, yCap - yBot + 0.30], [r * 0.88, yTop - yBot], [r * 1.08, yTop - yBot + 0.14],
  ], 8, { smooth: false });
}

/**
 * Helper: deep recessed medieval hooded stone fireplace with splayed soot cheeks, cast-iron fireback,
 * wrought-iron fire-basket grate, visibly stacked oak logs, 7-cluster roaring fire, firewood & tools,
 * completely sealed full-width bay wall behind the hood (ZERO sky gaps!), and sculpted heraldic crest!
 */
function addGreatHearth(b, brazierSpots, colliders, xc, zWall, sideSign) {
  const inZ = -sideSign;
  const outZ = sideSign;
  const bayHW = 3.12;
  const uvS = 3.1;
  const hw = 2.68;
  const openHW = 1.92;
  const backHW = 1.38;
  const openH = 2.68;
  const depth = 1.85;
  const zBack = zWall + outZ * depth;
  const zFront = zWall + inZ * 0.58;

  // 1. FULL-WIDTH solid interior bay wall behind the tapering chimney hood (ZERO triangular sky leaks!)
  b.ghStone.addQuad([xc - bayHW, 0, zWall], [xc - openHW, 0, zWall], [xc - openHW, GREAT.EAVE_Y + 0.2, zWall], [xc - bayHW, GREAT.EAVE_Y + 0.2, zWall], [0, 0, inZ], [[0, 0], [(bayHW - openHW) / uvS, 0], [(bayHW - openHW) / uvS, (GREAT.EAVE_Y + 0.2) / uvS], [0, (GREAT.EAVE_Y + 0.2) / uvS]]);
  b.ghStone.addQuad([xc + openHW, 0, zWall], [xc + bayHW, 0, zWall], [xc + bayHW, GREAT.EAVE_Y + 0.2, zWall], [xc + openHW, GREAT.EAVE_Y + 0.2, zWall], [0, 0, inZ], [[0, 0], [(bayHW - openHW) / uvS, 0], [(bayHW - openHW) / uvS, (GREAT.EAVE_Y + 0.2) / uvS], [0, (GREAT.EAVE_Y + 0.2) / uvS]]);
  b.ghStone.addQuad([xc - openHW, openH, zWall], [xc + openHW, openH, zWall], [xc + openHW, GREAT.EAVE_Y + 0.2, zWall], [xc - openHW, GREAT.EAVE_Y + 0.2, zWall], [0, 0, inZ], [[0, openH / uvS], [(openHW * 2) / uvS, openH / uvS], [(openHW * 2) / uvS, (GREAT.EAVE_Y + 0.2) / uvS], [0, (GREAT.EAVE_Y + 0.2) / uvS]]);

  // 2. Exterior bay wall (pierced cleanly around chimney breast) + massive exterior chimney stack to -32!
  const zExtWall = zWall + outZ * GREAT.WALL_T;
  b.ghStone.addQuad([xc - bayHW, GREAT.ABYSS_Y, zExtWall], [xc - openHW, GREAT.ABYSS_Y, zExtWall], [xc - openHW, GREAT.EAVE_Y + 0.24, zExtWall], [xc - bayHW, GREAT.EAVE_Y + 0.24, zExtWall], [0, 0, outZ]);
  b.ghStone.addQuad([xc + openHW, GREAT.ABYSS_Y, zExtWall], [xc + bayHW, GREAT.ABYSS_Y, zExtWall], [xc + bayHW, GREAT.EAVE_Y + 0.24, zExtWall], [xc + openHW, GREAT.EAVE_Y + 0.24, zExtWall], [0, 0, outZ]);
  b.ghStone.addBox(xc, (15.6 + GREAT.ABYSS_Y) * 0.5, zBack + outZ * 0.78, 5.4, 15.6 - GREAT.ABYSS_Y, 1.35, 0, 2.8, 0.04);
  for (const s of [-1.15, 0, 1.15]) {
    b.ghStone.addBox(xc + s, 16.25, zBack + outZ * 0.78, 0.82, 1.45, 0.92, 0, 1.8, 0.02);
    b.dressed.addBox(xc + s, 17.02, zBack + outZ * 0.78, 0.98, 0.18, 1.08, 0, 1.8, 0.02);
  }

  // 3. Raised hearthstone apron slab (dark stone firebox floor + molded dressed outer curb)
  b.dressed.addBox(xc, 0.06, zWall + inZ * 0.72, hw * 2 + 0.52, 0.16, 1.56, 0, 2.0, 0.02);
  b.soot.addQuad(
    [xc - backHW, 0.142, zBack], [xc + backHW, 0.142, zBack],
    [xc + openHW, 0.142, zWall + inZ * 0.12], [xc - openHW, 0.142, zWall + inZ * 0.12],
    [0, 1, 0], [[0, 0], [1.6, 0], [2.0, 1.1], [0, 1.1]],
  );
  // 4. Deep recessed dark-soot firebox back wall, splayed heat-reflecting angled cheeks & closed flue throat!
  b.soot.addQuad(
    [xc - backHW, 0.14, zBack], [xc + backHW, 0.14, zBack],
    [xc + backHW, openH + 0.55, zBack], [xc - backHW, openH + 0.55, zBack],
    [0, 0, inZ], [[0, 0], [(backHW * 2) / 1.9, 0], [(backHW * 2) / 1.9, (openH + 0.4) / 1.9], [0, (openH + 0.4) / 1.9]],
  );
  b.soot.addQuad(
    [xc - openHW, openH + 0.55, zBack], [xc + openHW, openH + 0.55, zBack],
    [xc + openHW, openH + 0.55, zFront], [xc - openHW, openH + 0.55, zFront],
    [0, -1, 0],
  );
  // Embossed cast-iron heraldic fireback slab resting against deep back wall
  b.iron.addBox(xc, 1.05, zBack + inZ * 0.06, 1.85, 1.65, 0.08, 0, 1.6, 0.02);
  b.iron.addSweptTube(
    samplePointedArch(0.88, 1.82, 0.42, 10, 0.7).map(([u, y]) => [xc + u, y, zBack + inZ * 0.08]),
    0.045, { sides: 6 },
  );

  for (const s of [-1, 1]) {
    // Splayed angled dark-soot side cheek from front opening (openHW) tapering inward to zBack (backHW)
    const chDx = s * (openHW - backHW);
    const chDz = (zWall - zBack);
    const cnX = -s * Math.abs(chDz);
    const cnZ = inZ * Math.abs(chDx);
    b.soot.addQuad(
      [xc + s * backHW, 0.14, zBack], [xc + s * (openHW - 0.02), 0.14, zWall],
      [xc + s * (openHW - 0.02), openH + 0.55, zWall], [xc + s * backHW, openH + 0.55, zBack],
      [cnX, 0, cnZ], [[0, 0], [depth / 1.9, 0], [depth / 1.9, (openH + 0.4) / 1.9], [0, (openH + 0.4) / 1.9]],
    );
    // Solid exterior side returns wrapping the deep recess (strictly outside splayed soot cheek!)
    b.ghStone.addBox(xc + s * (openHW + 0.58), (openH + 1.0) * 0.5, (zBack + zWall) * 0.5, 1.12, openH + 1.2, depth + 0.12, 0, 2.2, 0.02);
    // Massive dressed-stone jamb piers (flush in front of wall, zero overlap with splayed soot cheek!)
    b.dressed.addBox(xc + s * (openHW + 0.42), openH * 0.5 + 0.06, (zWall + zFront) * 0.5, 0.84, openH + 0.16, Math.abs(zFront - zWall), 0, 1.8, 0.025);
    // Molded stepped stone corbels supporting the heavy lintel
    b.dressed.addBox(xc + s * (openHW + 0.42), openH + 0.12, zFront + inZ * 0.18, 0.78, 0.36, 0.48, 0, 1.6, 0.02);
    b.dressed.addBox(xc + s * (openHW + 0.42), openH - 0.16, zFront + inZ * 0.10, 0.68, 0.28, 0.28, 0, 1.4, 0.015);
  }

  // Heavy carved stone lintel, segmental drop-arch soffit & stepped mantel shelf
  b.dressed.addBox(xc, openH + 0.38, (zWall + zFront) * 0.5 + inZ * 0.12, hw * 2 + 0.28, 0.54, 1.02, 0, 2.2, 0.028);
  b.dressed.addBox(xc, openH + 0.38, zFront + inZ * 0.36, 0.46, 0.62, 0.18, 0, 1.4, 0.022); // carved central keystone
  b.dressed.addBox(xc, openH + 0.74, (zWall + zFront) * 0.5 + inZ * 0.18, hw * 2 + 0.62, 0.20, 1.24, 0, 2.2, 0.022);
  b.dressed.addSweptTube(
    samplePointedArch(openHW + 0.02, openH - 0.55, 0.68, 12, 0.35).map(([u, y]) => [xc + u, y, zFront + inZ * 0.04]),
    0.095, { sides: 6 },
  );

  // 5. Soaring tapering stone chimney hood cleanly rising into roof slope (y = 3.50 -> 10.95)
  const y0 = openH + 0.84, y1 = GREAT.EAVE_Y + 0.35;
  const z0 = zFront + inZ * 0.22, z1 = zWall + inZ * 0.52;
  const w0 = hw - 0.02, w1 = 1.62;
  b.ghStone.addQuad([xc - w0, y0, z0], [xc + w0, y0, z0], [xc + w1, y1, z1], [xc - w1, y1, z1], [0, 0.16, inZ], [[0, 0], [(w0 * 2) / uvS, 0], [(w0 + w1) / uvS, (y1 - y0) / uvS], [0, (y1 - y0) / uvS]]);
  b.ghStone.addQuad([xc - w0, y0, zWall], [xc - w0, y0, z0], [xc - w1, y1, z1], [xc - w1, y1, zWall], [-1, 0, 0], [[0, 0], [0.45, 0], [0.35, (y1 - y0) / uvS], [0, (y1 - y0) / uvS]]);
  b.ghStone.addQuad([xc + w0, y0, z0], [xc + w0, y0, zWall], [xc + w1, y1, zWall], [xc + w1, y1, z1], [1, 0, 0], [[0, 0], [0.45, 0], [0.35, (y1 - y0) / uvS], [0, (y1 - y0) / uvS]]);
  // Dressed stone corner quoins framing the tapering hood edges
  for (const s of [-1, 1]) {
    b.dressed.addStrut([xc + s * w0, y0, z0], [xc + s * w1, y1, z1], 0.11, 0.09, 6);
  }
  b.dressed.addStrut([xc - w1 - 0.05, y1 - 0.12, z1], [xc + w1 + 0.05, y1 - 0.12, z1], 0.12, 0.12, 6);

  // 6. Sculpted 3D Gothic Heraldic Crest (pointed heater shield + 2 crossed tapered diamond-blade greatswords!)
  const sy = 5.45;
  const sz = z0 + (z1 - z0) * ((sy - y0) / (y1 - y0)) + inZ * 0.14;
  addSculptedGreatsword(b, [xc - 1.25, sy - 1.18, sz - inZ * 0.02], [xc + 1.25, sy + 1.18, sz - inZ * 0.02], [0, 0, inZ], 1.25);
  addSculptedGreatsword(b, [xc + 1.25, sy - 1.18, sz + inZ * 0.02], [xc - 1.25, sy + 1.18, sz + inZ * 0.02], [0, 0, inZ], 1.25);
  addGothicHeaterShield(b, xc, sy, sz + inZ * 0.05, inZ, 1.38);

  // 7. Deep-seated forged wrought-iron fire-basket grate, flat glowing coal bed, 7 stacked logs & roaring fire!
  const zFire = zWall + outZ * 0.96;
  // Low flat bed of dark ash & glowing ember coals deep inside the grate (NOT a volcano dome!)
  b.ember.addBox(xc, 0.21, zFire, 2.25, 0.10, 0.88, 0, 1.8, 0.028);
  // Forged wrought-iron fire-basket grate (horizontal rails + curved front vertical ribs)
  for (const hy of [0.22, 0.36, 0.50]) {
    b.iron.addStrut([xc - 1.18, hy, zFire + inZ * 0.48], [xc + 1.18, hy, zFire + inZ * 0.48], 0.018, 0.018, 6);
  }
  for (let i = -4; i <= 4; i++) {
    const gx = xc + i * 0.27;
    b.iron.addStrut([gx, 0.14, zFire + inZ * 0.44], [gx, 0.54, zFire + inZ * 0.52], 0.016, 0.014, 6);
    b.iron.addStrut([gx, 0.18, zFire - inZ * 0.42], [gx, 0.18, zFire + inZ * 0.44], 0.015, 0.015, 6);
  }
  // Heavy ornate wrought-iron end andirons
  for (const s of [-1.24, 1.24]) {
    b.iron.addStrut([xc + s, 0.14, zFire - inZ * 0.45], [xc + s, 0.14, zFire + inZ * 0.58], 0.036, 0.036, 6);
    b.iron.addStrut([xc + s, 0.14, zFire + inZ * 0.58], [xc + s, 0.96, zFire + inZ * 0.58], 0.042, 0.028, 8);
    b.iron.addLathe(xc + s, 0.94, zFire + inZ * 0.58, [[0.03, 0], [0.095, 0.08], [0.065, 0.15], [0.015, 0.24]], 8, { smooth: true });
    b.iron.addStrut([xc + s - 0.18, 0.14, zFire + inZ * 0.58], [xc + s + 0.18, 0.14, zFire + inZ * 0.58], 0.028, 0.028, 6);
  }
  // 7 visibly stacked thick charred oak logs resting cleanly ON the iron grate (y = 0.28..0.62)
  const logs = [
    [-0.58, 0.31, 0.05, 0.10, 1.28, 0.095],
    [0.52, 0.31, -0.04, -0.12, 1.26, 0.098],
    [0.0, 0.32, 0.12, 0.04, 1.48, 0.105],
    [-0.24, 0.46, -0.06, 0.26, 1.18, 0.088],
    [0.30, 0.47, 0.04, -0.22, 1.16, 0.086],
    [0.02, 0.58, -0.02, 0.14, 1.04, 0.080],
    [-0.08, 0.42, 0.20, -0.35, 0.96, 0.075],
  ];
  for (const [dx, ly, dz, ang, len, r] of logs) {
    b.wood.addStrut(
      [xc + dx - Math.cos(ang) * len * 0.5, ly - 0.02, zFire + dz - Math.sin(ang) * len * 0.5],
      [xc + dx + Math.cos(ang) * len * 0.5, ly + 0.04, zFire + dz + Math.sin(ang) * len * 0.5],
      r, r * 0.88, 7,
    );
  }
  // Wide continuous 7-cluster roaring curtain of hearth flames spanning the entire log stack!
  for (const [dx, dz, fy, sc] of [
    [-0.92, 0.04, 0.34, 1.42], [-0.56, -0.06, 0.38, 1.85], [-0.22, 0.06, 0.44, 2.25],
    [0.06, -0.02, 0.46, 2.38], [0.34, 0.05, 0.42, 2.15], [0.64, -0.05, 0.36, 1.78], [0.94, 0.02, 0.32, 1.38],
  ]) {
    brazierSpots.push({ x: xc + dx, y: fy, z: zFire + dz, scale: sc });
  }

  // 8. Side apron props: iron fire-tool stand (left) & neatly stacked split firewood cradle (right)
  const toolX = xc - openHW - 0.24;
  const toolZ = zFront + inZ * 0.42;
  b.iron.addLathe(toolX, 0.14, toolZ, [[0.14, 0], [0.12, 0.04], [0.022, 0.10], [0.018, 0.92], [0.06, 0.98]], 8, { smooth: true });
  b.iron.addStrut([toolX - 0.08, 0.16, toolZ], [toolX - 0.04, 0.88, toolZ], 0.012, 0.010, 6);
  b.iron.addStrut([toolX + 0.08, 0.16, toolZ], [toolX + 0.04, 0.88, toolZ], 0.012, 0.010, 6);
  const woodX = xc + openHW + 0.26;
  const woodZ = zFront + inZ * 0.42;
  b.iron.addBox(woodX, 0.18, woodZ, 0.62, 0.04, 0.42, 0, 1.0, 0.008);
  for (const s of [-0.28, 0.28]) b.iron.addStrut([woodX + s, 0.16, woodZ], [woodX + s * 1.12, 0.56, woodZ], 0.018, 0.018, 6);
  for (const [lx, ly] of [[-0.14, 0.26], [0, 0.26], [0.14, 0.26], [-0.07, 0.38], [0.07, 0.38], [0, 0.49]]) {
    b.wood.addStrut([woodX + lx, ly, woodZ - 0.22], [woodX + lx, ly, woodZ + 0.22], 0.062, 0.056, 6);
  }

  const minZ = Math.min(zWall + outZ * 0.5, zWall + inZ * 1.28);
  const maxZ = Math.max(zWall + outZ * 0.5, zWall + inZ * 1.28);
  colliders.push({ type: 'box', minX: xc - hw - 0.1, maxX: xc + hw + 0.1, minZ, maxZ });
}

/**
 * Helper: build a 12.4 m monumental dark-oak banquet table with benches, runner, tableware & candelabra.
 */
function addBanquetTable(b, candleSpots, colliders, xMin, xMax, zc, rng) {
  const len = xMax - xMin;
  const xc = (xMin + xMax) * 0.5;
  const tw = 1.48;
  const topY = 0.82;
  b.wood.addBox(xc, topY - 0.045, zc, len, 0.09, tw, 0, 2.2, 0.018);
  b.ghCarpet.addQuad(
    [xMin - 0.02, topY + 0.008, zc - 0.28], [xMax + 0.02, topY + 0.008, zc - 0.28],
    [xMax + 0.02, topY + 0.008, zc + 0.28], [xMin - 0.02, topY + 0.008, zc + 0.28],
    [0, 1, 0], [[0, 0], [0, len / 1.1], [1, len / 1.1], [1, 0]],
  );
  for (let i = 0; i < 5; i++) {
    const tx = xMin + 0.95 + (i / 4) * (len - 1.90);
    b.wood.addBox(tx, 0.04, zc, 0.18, 0.12, tw - 0.18, 0, 1.4, 0.012);
    b.wood.addBox(tx, topY * 0.5 - 0.02, zc - 0.42, 0.14, topY - 0.08, 0.14, 0, 1.4, 0.01);
    b.wood.addBox(tx, topY * 0.5 - 0.02, zc + 0.42, 0.14, topY - 0.08, 0.14, 0, 1.4, 0.01);
    b.iron.addBox(tx, 0.26, zc, 0.18, 0.06, 0.98, 0, 1.0, 0.008);
  }
  b.wood.addBox(xc, 0.26, zc, len - 1.4, 0.12, 0.12, 0, 2.0, 0.01);
  for (const s of [-1, 1]) {
    const bz = zc + s * 1.02;
    b.wood.addBox(xc, 0.44, bz, len - 0.4, 0.065, 0.36, 0, 2.0, 0.012);
    for (let i = 0; i < 5; i++) {
      const tx = xMin + 1.15 + (i / 4) * (len - 2.30);
      b.wood.addBox(tx, 0.20, bz, 0.10, 0.44, 0.32, 0, 1.2, 0.01);
    }
  }
  for (let i = 0; i < 4; i++) {
    const cx = xMin + 1.65 + (i / 3) * (len - 3.30);
    b.iron.addLathe(cx, topY + 0.008, zc, [
      [0.14, 0], [0.12, 0.04], [0.032, 0.10], [0.024, 0.52], [0.065, 0.58], [0.04, 0.60],
    ], 10, { smooth: true });
    candleSpots.push({ x: cx, y: topY + 0.60, z: zc, h: 0.24, r: 0.022, halo: 0.26 });
    for (const s of [-1, 1]) {
      b.iron.addSweptTube([
        [cx, topY + 0.38, zc], [cx + s * 0.10, topY + 0.34, zc], [cx + s * 0.20, topY + 0.46, zc],
      ], 0.014, { sides: 6 });
      b.brass.addLathe(cx + s * 0.20, topY + 0.46, zc, [[0.048, 0], [0.056, 0.025], [0.032, 0.04]], 8, { smooth: true });
      candleSpots.push({ x: cx + s * 0.20, y: topY + 0.50, z: zc, h: 0.19, r: 0.020, halo: 0.22 });
    }
  }
  const seats = 9;
  for (let i = 0; i < seats; i++) {
    const px = xMin + 0.85 + (i / (seats - 1)) * (len - 1.70);
    for (const s of [-1, 1]) {
      const pz = zc + s * 0.48;
      b.iron.addLathe(px, topY + 0.002, pz, [[0.14, 0], [0.16, 0.022], [0.11, 0.014], [0.01, 0.012]], 10, { smooth: true });
      const gx = px + (rng() - 0.5) * 0.10 + 0.18;
      const gz = pz - s * 0.12;
      b.brass.addLathe(gx, topY + 0.002, gz, [
        [0.042, 0], [0.015, 0.04], [0.015, 0.09], [0.048, 0.15], [0.054, 0.19], [0.040, 0.185],
      ], 8, { smooth: true });
    }
    if (i % 3 === 1) {
      b.pewter.addLathe(px + 0.28, topY + 0.008, zc + (i % 2 ? 0.18 : -0.18), [
        [0.075, 0], [0.095, 0.10], [0.068, 0.24], [0.082, 0.28], [0.062, 0.30],
      ], 9, { smooth: true });
    }
  }
  colliders.push({ type: 'box', minX: xMin - 0.08, maxX: xMax + 0.08, minZ: zc - 1.24, maxZ: zc + 1.24 });
}

/**
 * Helper: wooden weapon & shield rack with sculpted Gothic pointed heater shields & halberds.
 */
function addWeaponRack(b, colliders, cx, zWall, inZ) {
  const cz = zWall + inZ * 0.38;
  for (const s of [-0.68, 0.68]) {
    b.wood.addBox(cx + s, 0.06, cz, 0.12, 0.16, 0.52, 0, 1.2, 0.01);
    b.wood.addStrut([cx + s, 0.08, cz - inZ * 0.10], [cx + s, 1.72, cz - inZ * 0.10], 0.052, 0.044, 6);
  }
  b.wood.addBox(cx, 0.52, cz, 1.48, 0.08, 0.10, 0, 1.2, 0.008);
  b.wood.addBox(cx, 1.38, cz - inZ * 0.06, 1.48, 0.08, 0.10, 0, 1.2, 0.008);
  for (let i = 0; i < 4; i++) {
    const sx = cx - 0.45 + i * 0.30;
    b.wood.addStrut([sx, 0.10, cz + inZ * 0.08], [sx, 2.38, cz - inZ * 0.06], 0.022, 0.018, 6);
    b.iron.addLathe(sx, 2.34, cz - inZ * 0.06, [[0.032, 0], [0.058, 0.16], [0.008, 0.38]], 4, { smooth: false });
  }
  for (const s of [-0.36, 0.36]) {
    addGothicHeaterShield(b, cx + s, 0.96, cz + inZ * 0.12, inZ, 0.56);
  }
  const minZ = Math.min(zWall, cz + inZ * 0.30);
  const maxZ = Math.max(zWall, cz + inZ * 0.30);
  colliders.push({ type: 'box', minX: cx - 0.80, maxX: cx + 0.80, minZ, maxZ });
}

/**
 * Helper: oak wine-barrel stack on flagstones.
 */
function addBarrelStack(b, colliders, cx, cz) {
  for (const dz of [-0.52, 0.52]) {
    b.wood.addLathe(cx, -0.02, cz + dz, [
      [0.34, 0], [0.42, 0.24], [0.44, 0.52], [0.42, 0.80], [0.34, 1.04],
    ], 12, { smooth: true });
    for (const hy of [0.16, 0.42, 0.64, 0.88]) {
      const r = hy < 0.2 || hy > 0.8 ? 0.38 : 0.438;
      b.iron.addLathe(cx, hy, cz + dz, [[r - 0.01, 0], [r + 0.012, 0.02], [r - 0.01, 0.04]], 12, { smooth: true, capTop: false, capBottom: false });
    }
  }
  b.wood.addLathe(cx, 1.00, cz, [
    [0.30, 0], [0.36, 0.22], [0.38, 0.46], [0.36, 0.70], [0.30, 0.90],
  ], 12, { smooth: true });
  colliders.push({ type: 'box', minX: cx - 0.48, maxX: cx + 0.48, minZ: cz - 0.98, maxZ: cz + 0.98 });
}

/**
 * Helper: sculpted standing 3-branch wrought-iron floor candelabrum.
 */
function addFloorCandelabrum(b, candleSpots, x, baseY, z, h = 1.65) {
  b.iron.addLathe(x, baseY, z, [
    [0.24, 0], [0.20, 0.06], [0.055, 0.16], [0.032, h - 0.12], [0.075, h], [0.045, h + 0.03],
  ], 10, { smooth: true });
  candleSpots.push({ x, y: baseY + h + 0.03, z, h: 0.28, r: 0.026, halo: 0.30 });
  for (const s of [-1, 1]) {
    b.iron.addSweptTube([
      [x, baseY + h - 0.28, z], [x, baseY + h - 0.32, z + s * 0.14], [x, baseY + h - 0.12, z + s * 0.26],
    ], 0.018, { sides: 6 });
    b.brass.addLathe(x, baseY + h - 0.12, z + s * 0.26, [[0.055, 0], [0.065, 0.03], [0.038, 0.05]], 8, { smooth: true });
    candleSpots.push({ x, y: baseY + h - 0.07, z: z + s * 0.26, h: 0.24, r: 0.024, halo: 0.26 });
  }
}

/**
 * Helper: build the deep hermetically enclosed Crypt stairwell & separate lower vaulted chamber
 * («Нижняя Усыпальница Кастелянов», y = 0 -> -3.24 -> -7.20 m).
 * Every single tympanum, vault, and alcove is 100% sealed with exact inward normals -> ZERO sky leaks!
 */
function buildDeepCrypt(b, colliders, candleSpots, lanternAnchors, brazierSpots) {
  const G = GREAT;
  const cxc = G.CRYPT_XC;
  const hw = G.CRYPT_HW; // 1.85
  const uvS = 2.6;
  const springOff = 3.60;
  const rise = 1.50;
  const fArch = samplePointedArch(hw, 0, rise, 14, 0.84);
  const fArchY = (u) => springOff + rise * pointedArchY(Math.min(1, Math.abs(u) / hw), 0.84);

  const emitBarrelVaultZ = (matKey, archPts, xCtr, z0, yBase0, z1, yBase1) => {
    const len = Math.abs(z1 - z0);
    for (let i = 0; i < archPts.length - 1; i++) {
      const [ua, ya] = archPts[i];
      const [ub, yb] = archPts[i + 1];
      const vN = archInNormal(ua, ya, ub, yb, [1, 0, 0]);
      b[matKey].addQuad(
        [xCtr + ua, yBase0 + ya, z0], [xCtr + ub, yBase0 + yb, z0],
        [xCtr + ub, yBase1 + yb, z1], [xCtr + ua, yBase1 + ya, z1],
        vN, [[i * 0.22, 0], [(i + 1) * 0.22, 0], [(i + 1) * 0.22, len / uvS], [i * 0.22, len / uvS]],
      );
    }
  };

  // --- A. FLIGHT 1 (z = -3.20 -> +4.00, 18 risers, y = 0.00 -> -3.24) ---
  addStoneStairFlight(b, {
    axis: 'Z', pHi: G.CRYPT_Z0, pLo: G.CRYPT_Z_MID0, center: cxc, halfW: hw,
    yHi: 0.0, yLo: G.CRYPT_MID_Y, risers: 18, stoneMat: 'ghCryptStone',
  });
  for (const xs of [-1, 1]) {
    const wx = cxc + xs * hw;
    b.ghCryptStone.addQuad(
      [wx, G.CRYPT_MID_Y - 0.15, G.CRYPT_Z_MID0], [wx, -0.15, G.CRYPT_Z0],
      [wx, springOff, G.CRYPT_Z0], [wx, G.CRYPT_MID_Y + springOff, G.CRYPT_Z_MID0],
      [-xs, 0, 0], [[0, 0], [7.2 / uvS, 0], [7.2 / uvS, 1.5], [0, 1.5]],
    );
    b.dressed.addStrut([wx - xs * 0.10, 0.94, G.CRYPT_Z0], [wx - xs * 0.10, G.CRYPT_MID_Y + 0.94, G.CRYPT_Z_MID0], 0.055, 0.055, 6);
  }
  emitBarrelVaultZ('ghCryptStone', fArch, cxc, G.CRYPT_Z0, springOff, G.CRYPT_Z_MID0, G.CRYPT_MID_Y + springOff);
  for (const f of [0.33, 0.67]) {
    const rz = G.CRYPT_Z0 + f * (G.CRYPT_Z_MID0 - G.CRYPT_Z0);
    const ry = f * G.CRYPT_MID_Y;
    b.dressed.addSweptTube(fArch.map(([u, y]) => [cxc + u, ry + springOff + y, rz]), 0.10, { sides: 6 });
  }
  addVaultLantern(b, lanternAnchors, cxc, G.CRYPT_MID_Y * 0.5 + springOff + rise - 0.04, 0.40, 1.35, 0.96, false);

  // --- B. MID-LANDING (z = +4.00 -> +7.60, hw = 2.60, y = -3.24) ---
  const my = G.CRYPT_MID_Y;
  const mhw = G.CRYPT_MID_HW;
  const mArch = samplePointedArch(mhw, 0, rise, 14, 0.84);
  const mTopFn = (u) => my + springOff + rise * pointedArchY(Math.min(1, Math.abs(u) / mhw), 0.84) + 0.30;
  b.ghCryptStone.addQuad([cxc - mhw, my, G.CRYPT_Z_MID0], [cxc + mhw, my, G.CRYPT_Z_MID0], [cxc + mhw, my, G.CRYPT_Z_MID1], [cxc - mhw, my, G.CRYPT_Z_MID1], [0, 1, 0], [[0, 0], [2.2, 0], [2.2, 1.5], [0, 1.5]]);
  // Hermetic South & North tympanum walls framing Flight 1 & Flight 2 arch openings!
  addPiercedArchWall(b, (u, y) => [cxc + u, y, G.CRYPT_Z_MID0], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
    uMin: -mhw, uMax: mhw, yBot: my, yTopFn: mTopFn,
    openHW: hw, openYBot: my, openSpring: my + springOff, openRise: rise,
    stoneMat: 'ghCryptStone', withJambs: false, withExterior: false, withTrim: true, uvS, centerOffset: 0.84,
  });
  addPiercedArchWall(b, (u, y) => [cxc + u, y, G.CRYPT_Z_MID1], [0, 0, -1], [0, 0, 1], [1, 0, 0], {
    uMin: -mhw, uMax: mhw, yBot: my, yTopFn: mTopFn,
    openHW: hw, openYBot: my, openSpring: my + springOff, openRise: rise,
    stoneMat: 'ghCryptStone', withJambs: false, withExterior: false, withTrim: true, uvS, centerOffset: 0.84,
  });
  for (const xs of [-1, 1]) {
    const wx = cxc + xs * mhw;
    b.ghCryptStone.addQuad([wx, my, G.CRYPT_Z_MID0], [wx, my, G.CRYPT_Z_MID1], [wx, my + springOff, G.CRYPT_Z_MID1], [wx, my + springOff, G.CRYPT_Z_MID0], [-xs, 0, 0], [[0, 0], [1.4, 0], [1.4, 1.4], [0, 1.4]]);
    // Framed blind stone reliquary arch + flickering wall sconce on East & West mid-landing walls
    b.dressed.addSweptTube(samplePointedArch(0.75, my + 1.85, 0.88, 10, 0.85).map(([u, y]) => [wx - xs * 0.08, y, 5.80 + u]), 0.075, { sides: 6 });
    addStandingBrazier(b, brazierSpots, wx - xs * 0.56, my, 5.80, 0.86, colliders);
  }
  emitBarrelVaultZ('ghCryptStone', mArch, cxc, G.CRYPT_Z_MID0, my + springOff, G.CRYPT_Z_MID1, my + springOff);

  // --- C. FLIGHT 2 (z = +7.60 -> +16.40, 22 risers, y = -3.24 -> -7.20) ---
  const cy = G.CRYPT_Y; // -7.20
  addStoneStairFlight(b, {
    axis: 'Z', pHi: G.CRYPT_Z_MID1, pLo: G.CRYPT_Z_BOT0, center: cxc, halfW: hw,
    yHi: my, yLo: cy, risers: 22, stoneMat: 'ghCryptStone',
  });
  for (const xs of [-1, 1]) {
    const wx = cxc + xs * hw;
    b.ghCryptStone.addQuad(
      [wx, cy - 0.15, G.CRYPT_Z_BOT0], [wx, my - 0.15, G.CRYPT_Z_MID1],
      [wx, my + springOff, G.CRYPT_Z_MID1], [wx, cy + springOff, G.CRYPT_Z_BOT0],
      [-xs, 0, 0], [[0, 0], [8.8 / uvS, 0], [8.8 / uvS, 1.5], [0, 1.5]],
    );
    b.dressed.addStrut([wx - xs * 0.10, my + 0.94, G.CRYPT_Z_MID1], [wx - xs * 0.10, cy + 0.94, G.CRYPT_Z_BOT0], 0.055, 0.055, 6);
  }
  emitBarrelVaultZ('ghCryptStone', fArch, cxc, G.CRYPT_Z_MID1, my + springOff, G.CRYPT_Z_BOT0, cy + springOff);
  for (const f of [0.25, 0.50, 0.75]) {
    const rz = G.CRYPT_Z_MID1 + f * (G.CRYPT_Z_BOT0 - G.CRYPT_Z_MID1);
    const ry = my + f * (cy - my);
    b.dressed.addSweptTube(fArch.map(([u, y]) => [cxc + u, ry + springOff + y, rz]), 0.10, { sides: 6 });
    if (f !== 0.50) addVaultLantern(b, lanternAnchors, cxc, ry + springOff + rise - 0.04, rz, 1.35, 0.96, false);
  }

  // --- D. LOWER VESTIBULE (z = +16.40 -> +20.00, hw = 2.40, y = -7.20) ---
  const vhw = G.CRYPT_VEST_HW;
  const vArch = samplePointedArch(vhw, 0, rise, 14, 0.84);
  const vTopFn = (u) => cy + springOff + rise * pointedArchY(Math.min(1, Math.abs(u) / vhw), 0.84) + 0.30;
  b.ghCryptStone.addQuad([cxc - vhw, cy, G.CRYPT_Z_BOT0], [cxc + vhw, cy, G.CRYPT_Z_BOT0], [cxc + vhw, cy, G.CRYPT_Z_HALL0], [cxc - vhw, cy, G.CRYPT_Z_HALL0], [0, 1, 0], [[0, 0], [2.0, 0], [2.0, 1.5], [0, 1.5]]);
  addPiercedArchWall(b, (u, y) => [cxc + u, y, G.CRYPT_Z_BOT0], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
    uMin: -vhw, uMax: vhw, yBot: cy, yTopFn: vTopFn,
    openHW: hw, openYBot: cy, openSpring: cy + springOff, openRise: rise,
    stoneMat: 'ghCryptStone', withJambs: false, withExterior: false, withTrim: true, uvS, centerOffset: 0.84,
  });
  for (const xs of [-1, 1]) {
    const wx = cxc + xs * vhw;
    b.ghCryptStone.addQuad([wx, cy, G.CRYPT_Z_BOT0], [wx, cy, G.CRYPT_Z_HALL0], [wx, cy + springOff, G.CRYPT_Z_HALL0], [wx, cy + springOff, G.CRYPT_Z_BOT0], [-xs, 0, 0]);
  }
  emitBarrelVaultZ('ghCryptStone', vArch, cxc, G.CRYPT_Z_BOT0, cy + springOff, G.CRYPT_Z_HALL0, cy + springOff);
  addVaultLantern(b, lanternAnchors, cxc, cy + springOff + rise - 0.04, 18.20, 1.40, 1.05, false);

  // --- E. SEPARATE WALKABLE LOWER CRYPT CHAMBER («Нижняя Усыпальница Кастелянов») ---
  // x in [-52.96, -39.36] (13.6 m), z in [+20.00, +34.00] (14.0 m), y = -7.20
  const hhw = G.CRYPT_HALL_HW; // 6.80
  const nhw = G.CRYPT_NAVE_HW; // 3.20
  const zH0 = G.CRYPT_Z_HALL0, zH1 = G.CRYPT_Z_HALL1;
  const hLen = zH1 - zH0; // 14.0
  const cSpring = cy + 3.80; // -3.40
  const cRise = 2.20;        // apex = -1.20 (fully underground!)
  const aisleCeilY = cSpring; // -3.40 — flush & continuous with vault springing line (zero step sliver!)
  const hArch = samplePointedArch(nhw, 0, cRise, 16, 0.84);
  const hallCeilFn = (u) => {
    const au = Math.abs(u);
    if (au <= nhw) return cSpring + cRise * pointedArchY(au / nhw, 0.84) + 0.25;
    return aisleCeilY + 0.25;
  };

  // Floor at y = -7.20
  b.ghCryptStone.addQuad([cxc - hhw, cy, zH0], [cxc + hhw, cy, zH0], [cxc + hhw, cy, zH1], [cxc - hhw, cy, zH1], [0, 1, 0], [[0, 0], [5.4, 0], [5.4, 5.6], [0, 5.6]]);
  // Central pointed barrel vault over nave (|u| <= 3.20) + flat side-aisle ceilings (|u| in [3.20, 6.80]) + closing spandrel vertical strips
  emitBarrelVaultZ('ghCryptStone', hArch, cxc, zH0, cSpring, zH1, cSpring);
  for (const xs of [-1, 1]) {
    const xA = cxc + xs * nhw;
    const xB = cxc + xs * hhw;
    const lo = Math.min(xA, xB), hi = Math.max(xA, xB);
    b.ghCryptStone.addQuad([lo, aisleCeilY, zH0], [hi, aisleCeilY, zH0], [hi, aisleCeilY, zH1], [lo, aisleCeilY, zH1], [0, -1, 0], [[0, 0], [1.6, 0], [1.6, 5.6], [0, 5.6]]);
    // Outer East & West walls
    b.ghCryptStone.addQuad([xB, cy, zH0], [xB, cy, zH1], [xB, aisleCeilY, zH1], [xB, aisleCeilY, zH0], [-xs, 0, 0], [[0, 0], [hLen / uvS, 0], [hLen / uvS, 1.6], [0, 1.6]]);
  }
  // Hermetic South wall (z = 20.00, pierced strictly by vestibule arch vhw = 2.40, spring = -3.60, rise = 1.50, apex = -2.10 < -1.20!)
  addPiercedArchWall(b, (u, y) => [cxc + u, y, zH0], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
    uMin: -hhw, uMax: hhw, yBot: cy, yTopFn: hallCeilFn,
    openHW: vhw, openYBot: cy, openSpring: cy + springOff, openRise: rise,
    stoneMat: 'ghCryptStone', withJambs: false, withExterior: false, withTrim: true, uvS, centerOffset: 0.84,
  });
  // Dressed stone archway threshold slab & flanked jamb piers anchoring the Crypt entrance gates
  b.dressed.addBox(cxc, cy + 0.015, zH0 + 0.04, vhw * 2.04, 0.04, 0.42, 0, 2.0, 0.010);
  // Swung-open hinged wrought-iron & oak-paneled Gothic gate leaves bolted to the jamb piers
  for (const xs of [-1, 1]) {
    const jambX = cxc + xs * (vhw + 0.06);
    b.dressed.addBox(jambX, cy + 1.80, zH0 + 0.14, 0.24, 3.62, 0.34, 0, 1.8, 0.018);
    b.dressed.addBox(jambX, cy + 0.14, zH0 + 0.14, 0.30, 0.28, 0.42, 0, 1.4, 0.014);
    b.dressed.addBox(jambX, cy + 3.52, zH0 + 0.14, 0.30, 0.24, 0.42, 0, 1.4, 0.014);

    const gx = cxc + xs * (vhw - 0.16);
    const z0 = zH0 + 0.16;
    const leafW = 1.28;
    const z1 = z0 + leafW;
    const zMid = (z0 + z1) * 0.5;
    const y0 = cy + 0.05;
    const yDado = cy + 0.96;
    const yTop = cy + 3.38;
    const hTot = yTop - y0;

    // 3 heavy forged hinge pintles & wrap-around iron straps bolted directly into the stone jamb
    for (const hy of [cy + 0.42, cy + 1.78, cy + 3.06]) {
      b.iron.addStrut([jambX - xs * 0.04, hy, z0], [gx - xs * 0.02, hy, z0], 0.032, 0.032, 6);
      b.iron.addBox(gx, hy, z0 + 0.24, 0.095, 0.085, 0.52, 0, 1.0, 0.008);
      for (const rz of [z0 + 0.14, z0 + 0.30, z0 + 0.44]) {
        b.brass.addStrut([gx - 0.052, hy, rz], [gx + 0.052, hy, rz], 0.012, 0.012, 6);
      }
    }
    // Outer forged perimeter frame (hinge stile, meeting stile, horizontal rails)
    b.iron.addBox(gx, y0 + hTot * 0.5, z0, 0.08, hTot, 0.08, 0, 1.2, 0.008);
    b.iron.addBox(gx, y0 + hTot * 0.5, z1, 0.08, hTot, 0.08, 0, 1.2, 0.008);
    for (const ry of [y0, yDado, cy + 1.78, cy + 2.58, yTop]) {
      b.iron.addBox(gx, ry, zMid, 0.075, 0.07, leafW + 0.04, 0, 1.2, 0.008);
    }
    // Solid recessed dark-oak lower dado panel (cy + 0.08..0.94) with iron battens & rivets
    b.ghTimber.addBox(gx, (y0 + yDado) * 0.5, zMid, 0.042, yDado - y0 - 0.06, leafW - 0.08, 0, 1.2, 0.006);
    for (const frac of [0.33, 0.67]) {
      const bz = z0 + frac * leafW;
      b.iron.addBox(gx, (y0 + yDado) * 0.5, bz, 0.062, yDado - y0 - 0.04, 0.045, 0, 0.8, 0.004);
      for (const ry of [y0 + 0.16, yDado - 0.16]) {
        b.brass.addStrut([gx - 0.036, ry, bz], [gx + 0.036, ry, bz], 0.010, 0.010, 6);
      }
    }
    // Open upper wrought-iron vertical bars (clearly see-through between bars!) + spear finials
    const barCount = 5;
    const barZs = [];
    for (let k = 1; k <= barCount; k++) {
      const bz = z0 + (k / (barCount + 1)) * leafW;
      barZs.push(bz);
      b.iron.addStrut([gx, yDado, bz], [gx, yTop + 0.14, bz], 0.020, 0.020, 6);
      b.iron.addLathe(gx, yTop + 0.08, bz, [[0.020, 0], [0.032, 0.04], [0.006, 0.12]], 4, { smooth: false });
      b.brass.addLathe(gx, cy + 1.75, bz, [[0.032, 0], [0.032, 0.06]], 6, { capTop: true });
    }
    // Decorative X-bracing in the top frieze (2.58..3.36) and middle band
    const allZs = [z0 + 0.04, ...barZs, z1 - 0.04];
    for (let i = 0; i < allZs.length - 1; i++) {
      b.iron.addStrut([gx, cy + 2.60, allZs[i]], [gx, yTop - 0.02, allZs[i + 1]], 0.011, 0.011, 4);
      b.iron.addStrut([gx, yTop - 0.02, allZs[i]], [gx, cy + 2.60, allZs[i + 1]], 0.011, 0.011, 4);
    }
    // Forged lockplate & hanging brass ring pull near the meeting stile on both faces
    const ringZ = z1 - 0.22;
    const ringY = cy + 1.38;
    b.iron.addBox(gx, ringY + 0.06, ringZ, 0.08, 0.24, 0.12, 0, 0.8, 0.006);
    for (const side of [-1, 1]) {
      const rx = gx + side * 0.055;
      b.brass.addStrut([gx, ringY + 0.09, ringZ], [rx + side * 0.015, ringY + 0.09, ringZ], 0.020, 0.020, 6);
      const ringPts = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return [rx + side * 0.012, ringY + 0.02 + Math.sin(a) * 0.068, ringZ + Math.cos(a) * 0.068];
      });
      b.brass.addSweptTube(ringPts, 0.012, { sides: 5, closed: true });
    }
    colliders.push({ type: 'box', minX: gx - 0.09, maxX: gx + 0.09, minZ: z0 - 0.06, maxZ: z1 + 0.06, tag: 'crypt-entrance-gate' });
  }
  // Hermetic North wall (z = 34.00, pierced by sealed Catacomb Gate hw = 1.90, spring = -3.60, rise = 1.40, apex = -2.20 < -1.20!)
  const ghw = 1.90, gSpring = cy + 3.60, gRise = 1.40;
  addPiercedArchWall(b, (u, y) => [cxc + u, y, zH1], [0, 0, -1], [0, 0, 1], [1, 0, 0], {
    uMin: -hhw, uMax: hhw, yBot: cy, yTopFn: hallCeilFn,
    openHW: ghw, openYBot: cy, openSpring: gSpring, openRise: gRise,
    stoneMat: 'ghCryptStone', withJambs: false, withExterior: false, withTrim: true, uvS, centerOffset: 0.84,
  });
  // 100% hermetically vaulted 4.5 m dark catacomb alcove behind the North gate (exact matching arch ceiling -> ZERO sky!)
  const gArch = samplePointedArch(ghw, 0, gRise, 14, 0.84);
  const gTopFn = (u) => gSpring + gRise * pointedArchY(Math.min(1, Math.abs(u) / ghw), 0.84);
  b.ghCryptStone.addQuad([cxc - ghw, cy, zH1], [cxc + ghw, cy, zH1], [cxc + ghw, cy, G.CRYPT_Z_ALCOVE], [cxc - ghw, cy, G.CRYPT_Z_ALCOVE], [0, 1, 0]);
  for (const xs of [-1, 1]) {
    b.ghCryptStone.addQuad([cxc + xs * ghw, cy, zH1], [cxc + xs * ghw, cy, G.CRYPT_Z_ALCOVE], [cxc + xs * ghw, gSpring, G.CRYPT_Z_ALCOVE], [cxc + xs * ghw, gSpring, zH1], [-xs, 0, 0]);
  }
  emitBarrelVaultZ('ghCryptStone', gArch, cxc, zH1, gSpring, G.CRYPT_Z_ALCOVE, gSpring);
  // Solid arched far end wall sealing the alcove at z = 38.50!
  for (let i = 0; i < gArch.length - 1; i++) {
    const [ua, ya] = gArch[i], [ub, yb] = gArch[i + 1];
    b.ghCryptStone.addQuad([cxc + ua, cy, G.CRYPT_Z_ALCOVE], [cxc + ub, cy, G.CRYPT_Z_ALCOVE], [cxc + ub, gSpring + yb, G.CRYPT_Z_ALCOVE], [cxc + ua, gSpring + ya, G.CRYPT_Z_ALCOVE], [0, 0, -1]);
  }
  // Lowered & padlocked wrought-iron Catacomb Portcullis at z = 34.00
  for (let i = -5; i <= 5; i++) {
    const u = (i / 5.5) * ghw;
    b.iron.addStrut([cxc + u, cy, zH1 + 0.08], [cxc + u, gTopFn(u) - 0.04, zH1 + 0.08], 0.028, 0.028, 6);
  }
  for (const hy of [cy + 0.62, cy + 1.54, cy + 2.46, cy + 3.32]) {
    b.iron.addBox(cxc, hy, zH1 + 0.08, ghw * 2 - 0.06, 0.06, 0.05, 0, 1.2, 0.006);
  }
  b.iron.addBox(cxc, cy + 1.52, zH1 + 0.04, 0.62, 0.28, 0.03, 0, 1.0, 0.008);
  b.brass.addBox(cxc, cy + 1.52, zH1 + 0.025, 0.52, 0.20, 0.02, 0, 1.0, 0.006);
  b.iron.addBox(cxc, cy + 1.18, zH1 + 0.03, 0.12, 0.16, 0.07, 0, 1.0, 0.012);
  addStandingBrazier(b, brazierSpots, cxc, cy, 36.20, 0.88);

  // 4 squat heavy Romanesque columns + transverse vault ribs + engaged wall responds!
  for (const pz of [23.60, 30.40]) {
    b.dressed.addSweptTube(hArch.map(([u, y]) => [cxc + u, cSpring + y, pz]), 0.19, { sides: 6 });
    for (const xs of [-1, 1]) {
      const px = cxc + xs * nhw;
      b.dressed.addLathe(px, cy - 0.02, pz, [
        [0.68, 0], [0.68, 0.32], [0.54, 0.52], [0.52, 3.25], [0.72, 3.68], [0.76, 3.92],
      ], 10, { smooth: false });
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.62 });
      // Engaged wall pilaster on outer East/West wall + transverse aisle beam
      const wx = cxc + xs * hhw;
      addWallRespond(b, wx, cy, aisleCeilY - 0.25, aisleCeilY, pz, 0.36);
      b.dressed.addBox((px + wx) * 0.5, aisleCeilY - 0.16, pz, Math.abs(wx - px), 0.34, 0.34, 0, 1.8, 0.015);
    }
  }
  for (const xs of [-1, 1]) {
    const px = cxc + xs * nhw;
    b.dressed.addBox(px, cSpring - 0.08, (zH0 + zH1) * 0.5, 0.36, 0.36, hLen, 0, 2.0, 0.015);
    addWallRespond(b, px, cy, cSpring - 0.2, cSpring, zH0, 0.34);
    addWallRespond(b, px, cy, cSpring - 0.2, cSpring, zH1, 0.34);
  }
  // 2 unlit dark forged-iron hanging lanterns down the central Crypt nave
  addVaultLantern(b, lanternAnchors, cxc, cSpring + cRise - 0.04, 23.60, 1.45, 1.10, false);
  addVaultLantern(b, lanternAnchors, cxc, cSpring + cRise - 0.04, 30.40, 1.45, 1.10, false);

  // Central Grand Tomb of the First Castellan (z = 27.00, 2-step plinth + sarcophagus + sculpted greatsword + 4 braziers!)
  const tz = 27.00;
  b.dressed.addBox(cxc, cy + 0.08, tz, 4.30, 0.20, 5.50, 0, 2.0, 0.02); // step 1 (-7.02)
  b.dressed.addBox(cxc, cy + 0.26, tz, 3.50, 0.20, 4.70, 0, 2.0, 0.02); // step 2 (-6.84)
  b.ghCryptStone.addBox(cxc, cy + 0.78, tz, 1.56, 0.88, 3.05, 0, 1.8, 0.03); // sarcophagus chest
  b.dressed.addBox(cxc, cy + 1.30, tz, 1.78, 0.24, 3.26, 0, 1.8, 0.035); // chamfered lid
  b.dressed.addBox(cxc, cy + 1.45, tz, 1.24, 0.14, 2.86, 0, 1.8, 0.03); // raised coped lid ridge
  // Sculpted forged iron greatsword resting flat along the sarcophagus lid!
  addSculptedGreatsword(b, [cxc, cy + 1.55, tz - 1.12], [cxc, cy + 1.55, tz + 1.15], [0, 1, 0], 1.15);
  colliders.push({ type: 'box', minX: cxc - 0.96, maxX: cxc + 0.96, minZ: tz - 1.72, maxZ: tz + 1.72 });
  for (const xs of [-1, 1]) {
    for (const zs of [-1, 1]) {
      addStandingBrazier(b, brazierSpots, cxc + xs * 1.42, cy + 0.36, tz + zs * 1.98, 1.05, colliders);
    }
  }

  // 4 smaller wall-tomb sarcophagi recessed along the East & West Crypt aisles (kept bare — no candles)
  for (const xs of [-1, 1]) {
    const sx = cxc + xs * (hhw - 0.88);
    for (const sz of [24.80, 29.20]) {
      b.dressed.addBox(sx, cy + 0.12, sz, 1.38, 0.28, 2.32, 0, 1.6, 0.02);
      b.ghCryptStone.addBox(sx, cy + 0.56, sz, 1.02, 0.64, 1.98, 0, 1.6, 0.025);
      b.dressed.addBox(sx, cy + 0.94, sz, 1.14, 0.16, 2.12, 0, 1.6, 0.025);
      colliders.push({ type: 'box', minX: sx - 0.72, maxX: sx + 0.72, minZ: sz - 1.20, maxZ: sz + 1.20 });
    }
  }

  // --- F. MASSIVE SOLID EXTERIOR CLIFFSIDE BASTION ENCLOSURE (y = -32 -> +2.8 / +0.2) ---
  // Wraps Flight 1, Mid-Landing, Flight 2, Vestibule, Crypt Chamber & Alcove completely from outside!
  const bMinX = cxc - hhw - 1.15, bMaxX = cxc + hhw + 1.15;
  const bZMid = 16.0, bZMax = G.CRYPT_Z_ALCOVE + 1.25;
  const emitBastionBox = (x0, x1, z0, z1, topY, { capZ1 = true, capZ1MinY = G.ABYSS_Y } = {}) => {
    b.ghStone.addQuad([x0, G.ABYSS_Y, z0], [x0, G.ABYSS_Y, z1], [x0, topY, z1], [x0, topY, z0], [-1, 0, 0]);
    b.ghStone.addQuad([x1, G.ABYSS_Y, z1], [x1, G.ABYSS_Y, z0], [x1, topY, z0], [x1, topY, z1], [1, 0, 0]);
    if (capZ1 && capZ1MinY < topY) {
      b.ghStone.addQuad([x0, capZ1MinY, z1], [x1, capZ1MinY, z1], [x1, topY, z1], [x0, topY, z1], [0, 0, 1]);
    }
    b.ghRoofSlate.addQuad([x0, topY, z0], [x1, topY, z0], [x1, topY, z1], [x0, topY, z1], [0, 1, 0], [[0, 0], [4, 0], [4, 4], [0, 4]]);
    b.dressed.addBox((x0 + x1) * 0.5, topY + 0.14, z1, x1 - x0 + 0.2, 0.28, 0.36, 0, 2.0, 0.02);
  };
  // Upper sloped stair-tower bastion hugging Great Hall North wall (clears Flight 1 apex +5.10!)
  // Keep y = -32..0.20 open where the walkable crypt route enters the lower bastion
  // (no phantom wall inside the passage), while sealing the exterior +Z step face
  // y = 0.20..5.45 above the lower bastion's slate roof.
  emitBastionBox(cxc - mhw - 1.05, cxc + mhw + 1.05, G.CRYPT_Z0 + G.WALL_T, bZMid, 5.45, { capZ1MinY: 0.20 });
  // Lower fortified terrace bastion burying the entire y=-7.20 Crypt chamber deep under solid stone (topY = +0.20)
  emitBastionBox(bMinX, bMaxX, bZMid, bZMax, 0.20);
  // Close South-facing shoulders of lower bastion where it steps wider than stair tower
  b.ghStone.addQuad([bMinX, G.ABYSS_Y, bZMid], [cxc - mhw - 1.05, G.ABYSS_Y, bZMid], [cxc - mhw - 1.05, 0.20, bZMid], [bMinX, 0.20, bZMid], [0, 0, -1]);
  b.ghStone.addQuad([cxc + mhw + 1.05, G.ABYSS_Y, bZMid], [bMaxX, G.ABYSS_Y, bZMid], [bMaxX, 0.20, bZMid], [cxc + mhw + 1.05, 0.20, bZMid], [0, 0, -1]);
}

/**
 * Build the entire West Wing: Ascending Stairs, Upper Landing, Overlook Terrace,
 * Grand Central Staircase, Great Hall of Ash & Oaths, High Throne, and Deep Enclosed Crypt.
 */
export function buildGreatHall(b, colliders, candleSpots, lanternAnchors, rng) {
  const G = GREAT;
  const zc = G.Z_MID;
  const uvS = 3.1;
  const brazierSpots = [];

  // =========================================================================
  // 1. ASCENDING VAULTED STAIR GALLERY («Западный Подъём», x = -15.42 -> -20.22)
  // =========================================================================
  const stLen = G.STAIR_X0 - G.STAIR_X1; // 4.80
  const stYAt = (x) => G.LAND_Y * Math.min(1, Math.max(0, (G.STAIR_X0 - x) / stLen));
  addStoneStairFlight(b, {
    axis: 'X', pHi: G.STAIR_X1, pLo: G.STAIR_X0, center: zc, halfW: G.STAIR_HW,
    yHi: G.LAND_Y, yLo: 0.0, risers: 12, stoneMat: 'ghStone', carpetHW: G.CARPET_UPPER_HW,
  });

  const stArch = samplePointedArch(G.STAIR_HW, 0, G.STAIR_RISE, 14, 0.86);
  const stExtT = 0.62;
  for (const zs of [-1, 1]) {
    const wz = zc + zs * G.STAIR_HW;
    const ewz = zc + zs * (G.STAIR_HW + stExtT);
    b.ghStone.addQuad(
      [G.STAIR_X1, G.LAND_Y - 0.25, wz], [G.STAIR_X0, -0.10, wz],
      [G.STAIR_X0, G.STAIR_SPRING, wz], [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING, wz],
      [0, 0, -zs], [[0, 0], [stLen / uvS, 0], [stLen / uvS, 1.4], [0, 1.4]],
    );
    b.dressed.addStrut([G.STAIR_X0, 0.96, wz - zs * 0.10], [G.STAIR_X1, G.LAND_Y + 0.96, wz - zs * 0.10], 0.055, 0.055, 6);
    b.ghStone.addQuad(
      [G.STAIR_X1, G.ABYSS_Y, ewz], [G.STAIR_X0, G.ABYSS_Y, ewz],
      [G.STAIR_X0, G.STAIR_SPRING + 0.2, ewz], [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + 0.2, ewz],
      [0, 0, zs],
    );
    b.ghRoofSlate.addQuad(
      [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + 0.2, ewz], [G.STAIR_X0, G.STAIR_SPRING + 0.2, ewz],
      [G.STAIR_X0, G.STAIR_SPRING + G.STAIR_RISE + 0.55, zc], [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + G.STAIR_RISE + 0.55, zc],
      [0, 0.72, zs * 0.68], [[0, 0], [2.4, 0], [2.4, 1.4], [0, 1.4]],
    );
  }
  for (let i = 0; i < stArch.length - 1; i++) {
    const [ua, ya] = stArch[i], [ub, yb] = stArch[i + 1];
    const vN = archInNormal(ua, ya, ub, yb, [0, 0, 1]);
    b.ghStone.addQuad(
      [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + ya, zc + ua],
      [G.STAIR_X0, G.STAIR_SPRING + ya, zc + ua],
      [G.STAIR_X0, G.STAIR_SPRING + yb, zc + ub],
      [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + yb, zc + ub],
      vN,
    );
  }
  for (const frac of [0.22, 0.50, 0.78]) {
    const rx = G.STAIR_X0 - frac * stLen;
    const ry = stYAt(rx) + G.STAIR_SPRING;
    b.dressed.addSweptTube(stArch.map(([u, y]) => [rx, ry + y, zc + u]), 0.095, { sides: 8, smooth: true });
    if (frac !== 0.50) addVaultLantern(b, lanternAnchors, rx, ry + G.STAIR_RISE - 0.04, zc, 1.25, 0.96);
  }

  // =========================================================================
  // 2. UPPER GATEHOUSE LANDING («Верхние Сени», x = -20.22 -> -23.42, y = 2.16)
  // =========================================================================
  const ly = G.LAND_Y;
  const lLen = G.LAND_X0 - G.LAND_X1; // 3.20
  const lMid = (G.LAND_X0 + G.LAND_X1) * 0.5;
  b.ghFloor.addQuad(
    [G.LAND_X1, ly, zc - G.LAND_HW], [G.LAND_X0, ly, zc - G.LAND_HW],
    [G.LAND_X0, ly, zc + G.LAND_HW], [G.LAND_X1, ly, zc + G.LAND_HW],
    [0, 1, 0], [[0, 0], [lLen / 3.0, 0], [lLen / 3.0, (G.LAND_HW * 2) / 1.5], [0, (G.LAND_HW * 2) / 1.5]],
  );
  // Continuous exact-width upper runner (CARPET_UPPER_HW = 0.72, matching stairs 1:1!) ending cleanly at brass portal bar
  b.ghCarpet.addQuad(
    [G.LAND_X1 + 0.04, ly + 0.012, zc - G.CARPET_UPPER_HW], [G.LAND_X0, ly + 0.012, zc - G.CARPET_UPPER_HW],
    [G.LAND_X0, ly + 0.012, zc + G.CARPET_UPPER_HW], [G.LAND_X1 + 0.04, ly + 0.012, zc + G.CARPET_UPPER_HW],
    [0, 1, 0], [[0, 0], [0, 2.4], [1, 2.4], [1, 0]],
  );
  b.brass.addStrut([G.LAND_X1 + 0.04, ly + 0.020, zc - G.CARPET_UPPER_HW - 0.05], [G.LAND_X1 + 0.04, ly + 0.020, zc + G.CARPET_UPPER_HW + 0.05], 0.016, 0.016, 6);

  const landArch = samplePointedArch(G.LAND_HW, G.LAND_SPRING, G.LAND_RISE, 14, 0.86);
  const landTopFn = (u) => G.LAND_SPRING + G.LAND_RISE * pointedArchY(Math.min(1, Math.abs(u) / G.LAND_HW), 0.86) + 0.32;
  const landExtHW = G.LAND_HW + 0.62;
  const landEaveY = G.LAND_SPRING + 0.24;
  const landRidgeY = G.LAND_SPRING + G.LAND_RISE + 0.65;
  const landGableFn = (u) => landEaveY + (landRidgeY - landEaveY) * Math.max(0, 1 - Math.abs(u) / landExtHW);
  addPiercedArchWall(b, (u, y, d) => [G.LAND_X0 + d, y, zc + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
    uMin: -G.LAND_HW, uMax: G.LAND_HW, yBot: ly, yTopFn: landTopFn,
    openHW: G.STAIR_HW, openYBot: ly, openSpring: ly + G.STAIR_SPRING, openRise: G.STAIR_RISE,
    wallT: 0.62, extOffset: 0.62, extTopFnOverride: landGableFn,
    // Exterior trim (Pass 16): this doorway is visible from the Cloister slot
    // south-east of the bastion and previously read as a raw hole. Interior jamb
    // shafts stay off (Pass 17: they shimmered against the wall at glancing angles).
    withTrim: true, withJambs: false, withExtTrim: true, centerOffset: 0.86,
  });
  for (const zs of [-1, 1]) {
    const wz = zc + zs * G.LAND_HW;
    addPiercedArchWall(b, (u, y, d) => [lMid + u, y, wz + zs * d], [0, 0, -zs], [0, 0, zs], [1, 0, 0], {
      uMin: -lLen * 0.5, uMax: lLen * 0.5, yBot: ly, yTopFn: G.LAND_SPRING,
      openHW: 0.82, openYBot: ly + 1.18, openSpring: ly + 3.05, openRise: 1.05,
      wallT: 0.62, extOffsetL: 0.04, extOffsetR: 0.62, withGlass: true, withTrim: true, withExtTrim: true,
    });
    b.ghRoofSlate.addQuad(
      [G.LAND_X1 - 0.04, landEaveY, wz + zs * 0.62], [G.LAND_X0 + 0.68, landEaveY, wz + zs * 0.62],
      [G.LAND_X0 + 0.68, landRidgeY, zc], [G.LAND_X1 - 0.04, landRidgeY, zc],
      [0, 0.72, zs * 0.68], [[0, 0], [2.2, 0], [2.2, 2.0], [0, 2.0]],
    );
  }
  for (let i = 0; i < landArch.length - 1; i++) {
    const [ua, ya] = landArch[i], [ub, yb] = landArch[i + 1];
    const vN = archInNormal(ua, ya, ub, yb, [0, 0, 1]);
    b.ghStone.addQuad([G.LAND_X1, ya, zc + ua], [G.LAND_X0, ya, zc + ua], [G.LAND_X0, yb, zc + ub], [G.LAND_X1, yb, zc + ub], vN);
  }
  addVaultLantern(b, lanternAnchors, lMid, G.LAND_SPRING + G.LAND_RISE - 0.04, zc, 1.55, 1.15);
  addStandingBrazier(b, brazierSpots, G.LAND_X1 + 0.58, ly, zc - 2.25, 1.05, colliders);
  addStandingBrazier(b, brazierSpots, G.LAND_X1 + 0.58, ly, zc + 2.25, 1.05, colliders);

  // Bare dressed-stone Royal Portal threshold (clean visual break between upper 1.44 m & grand hall 2.12 m runners!)
  b.dressed.addQuad(
    [G.X0, ly, zc - G.PORTAL_HW], [G.LAND_X1, ly, zc - G.PORTAL_HW],
    [G.LAND_X1, ly, zc + G.PORTAL_HW], [G.X0, ly, zc + G.PORTAL_HW],
    [0, 1, 0], [[0, 0], [0.5, 0], [0.5, 2.1], [0, 2.1]],
  );
  // Two colossal iron-studded oak double doors swung 112 deg wide open into the Great Hall (-X)
  for (const zs of [-1, 1]) {
    const hx = G.X0 - 0.10;
    const hz = zc + zs * (G.PORTAL_HW - 0.04);
    const doorW = G.PORTAL_HW - 0.08;
    const doorH = G.PORTAL_SPRING - ly - 0.08;
    const dx = -0.36;
    const dz = zs * 0.933;
    const yaw = Math.atan2(-dz, dx);
    const cx = hx + dx * (doorW * 0.5);
    const cz = hz + dz * (doorW * 0.5);
    b.ghTimber.addBox(cx, ly + doorH * 0.5, cz, doorW, doorH, 0.14, yaw, 1.6, 0.02);
    for (const fy of [0.18, 0.50, 0.82]) {
      b.iron.addBox(cx, ly + doorH * fy, cz, doorW * 0.92, 0.09, 0.18, yaw, 1.0, 0.008);
    }
    colliders.push({
      type: 'box',
      minX: Math.min(hx, hx + dx * doorW) - 0.10,
      maxX: Math.max(hx, hx + dx * doorW) + 0.10,
      minZ: Math.min(hz, hz + dz * doorW) - 0.10,
      maxZ: Math.max(hz, hz + dz * doorW) + 0.10,
    });
  }

  // =========================================================================
  // 3. GREAT HALL SHELL (x = -24.32 -> -55.52, z = -21.20 -> -3.20)
  // =========================================================================
  const hallLen = G.X0 - G.X1; // 31.20
  const hallW = G.Z_N - G.Z_S; // 18.00
  const hallMidX = (G.X0 + G.X1) * 0.5;
  const chHW = G.CARPET_HALL_HW; // exact unified 1.06 m across terrace, stairs, floor & dais!

  // Main flagstone floor at y = 0.0 (west of terrace x = -27.52)
  b.ghFloor.addQuad(
    [G.X1, 0, G.Z_S], [G.TERRACE_X, 0, G.Z_S], [G.TERRACE_X, 0, G.Z_N], [G.X1, 0, G.Z_N],
    [0, 1, 0], [[0, 0], [(G.TERRACE_X - G.X1) / 4.2, 0], [(G.TERRACE_X - G.X1) / 4.2, hallW / 2.1], [0, hallW / 2.1]],
  );
  // Central royal crimson-gold runner from foot of descending stairs (-32.32) to Throne Dais (-48.60)
  b.ghCarpet.addQuad(
    [G.DAIS_X0 + 0.039, 0.012, zc - chHW], [G.DSC_X1 - 0.039, 0.012, zc - chHW],
    [G.DSC_X1 - 0.039, 0.012, zc + chHW], [G.DAIS_X0 + 0.039, 0.012, zc + chHW],
    [0, 1, 0], [[0, 0], [0, (G.DSC_X1 - G.DAIS_X0) / 1.8], [1, (G.DSC_X1 - G.DAIS_X0) / 1.8], [1, 0]],
  );

  // East wall of Great Hall (x = -24.32, pierced by Royal Portal!)
  addPiercedArchWall(b, (u, y, d) => [G.X0 + d, y, zc + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
    uMin: -G.HW, uMax: G.HW, yBot: ly, yTopFn: (u) => hallRoofY(zc + u),
    openHW: G.PORTAL_HW, openYBot: ly, openSpring: G.PORTAL_SPRING, openRise: G.PORTAL_RISE,
    // Pass 16: exterior archivolt + jamb shafts so the Royal Portal is finished from
    // the Cloister bastion slot as well as from inside the hall
    wallT: G.WALL_T, extOffset: G.WALL_T, withTrim: true, withExtTrim: true,
  });

  // West wall of Great Hall (x = -55.52) split cleanly behind the ±5.40 arcade respond pilasters!
  // Side-aisle lancets centered at ±7.35 (1.07 m clear of ±5.40 respond!), central lancet starts at y=7.75 (above throne!)
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: -9.0, uMax: -5.4, yBot: 0, yTopFn: (u) => hallRoofY(zc + u),
    openU: -7.35, openHW: 0.88, openYBot: 3.00, openSpring: 7.40, openRise: 1.90,
    wallT: G.WALL_T, extOffsetL: G.WALL_T, extOffsetR: 0, withGlass: true, withTrim: true, withExtTrim: true,
  });
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: -5.4, uMax: 5.4, yBot: 0, yTopFn: (u) => hallRoofY(zc + u),
    openU: 0.0, openHW: 1.60, openYBot: 7.75, openSpring: 11.20, openRise: 2.65,
    wallT: G.WALL_T, extOffset: 0, withGlass: true, withTrim: true, withExtTrim: true,
  });
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: 5.4, uMax: 9.0, yBot: 0, yTopFn: (u) => hallRoofY(zc + u),
    openU: 7.35, openHW: 0.88, openYBot: 3.00, openSpring: 7.40, openRise: 1.90,
    wallT: G.WALL_T, extOffsetL: 0, extOffsetR: G.WALL_T, withGlass: true, withTrim: true, withExtTrim: true,
  });

  // North (z = -3.20) & South (z = -21.20) outer walls across 5 bays of 6.24 m
  for (const zs of [-1, 1]) {
    const wz = zs < 0 ? G.Z_S : G.Z_N;
    const inZ = -zs;
    for (let bi = 0; bi < 5; bi++) {
      const xA = G.BAYS[bi + 1];
      const xB = G.BAYS[bi];
      const bx = (xA + xB) * 0.5;
      const bhw = (xB - xA) * 0.5; // 3.12
      if (bi === 2) {
        addGreatHearth(b, brazierSpots, colliders, bx, wz, zs);
      } else if (bi === 3 && zs > 0) {
        // NW Bay 3: open pointed archway descending into deep «Сошествие в Усыпальницу»!
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz + d], [0, 0, -1], [0, 0, 1], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: G.CRYPT_HW, openYBot: 0, openSpring: 3.60, openRise: 1.50,
          wallT: G.WALL_T, withTrim: true, withJambs: false, centerOffset: 0.84,
        });
      } else if (bi === 3 && zs < 0) {
        // SW Bay 3: monumental sealed iron-studded oak double doors («Оружейный двор»)
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz - d], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: 1.65, openYBot: 0, openSpring: 3.55, openRise: 1.45,
          wallT: G.WALL_T, withTrim: true, withExtTrim: true, withExteriorApron: true,
        });
        const dz = wz - G.WALL_T * 0.52;
        b.ghTimber.addBox(bx, 2.48, dz, 3.30, 4.98, 0.22, 0, 1.8, 0.02);
        b.iron.addBox(bx, 2.48, dz + 0.13, 0.10, 4.96, 0.08, 0, 1.0, 0.01);
        for (const hy of [0.85, 2.10, 3.25]) b.iron.addBox(bx, hy, dz + 0.13, 3.16, 0.09, 0.08, 0, 1.0, 0.008);
        for (const s of [-0.42, 0.42]) b.brass.addBox(bx + s, 1.42, dz + 0.17, 0.16, 0.16, 0.06, 0, 1.0, 0.022);
      } else {
        const yBot = bi === 0 ? ly : 0;
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz + zs * d], [0, 0, inZ], [0, 0, zs], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: 1.25, openYBot: yBot + 3.05, openSpring: 7.65, openRise: 1.95,
          wallT: G.WALL_T, extOffsetL: bi === 4 ? G.WALL_T : 0, extOffsetR: bi === 0 ? G.WALL_T : 0,
          withGlass: true, withTrim: true, withExtTrim: true,
        });
      }
      // Wall-mounted iron torch sconce seated on the engaged wall respond pilaster!
      if (bi > 0 && bi < 5) {
        const px = G.BAYS[bi];
        b.iron.addStrut([px, 2.95, wz + inZ * 0.34], [px, 3.32, wz + inZ * 0.70], 0.03, 0.025, 6);
        b.iron.addLathe(px, 3.28, wz + inZ * 0.72, [[0.04, 0], [0.16, 0.16], [0.12, 0.18]], 8, { smooth: false });
        brazierSpots.push({ x: px, y: 3.44, z: wz + inZ * 0.72, scale: 0.62 });
      }
    }
    // Beveled stone plinth & stringcourse strictly inside windowed bays
    for (const bi of [0, 1, 4]) {
      const bx = (G.BAYS[bi] + G.BAYS[bi + 1]) * 0.5;
      const bw = G.BAYS[bi] - G.BAYS[bi + 1];
      if (bi !== 0) b.dressed.addBox(bx, 0.12, wz + inZ * 0.08, bw, 0.28, 0.18, 0, 2.4, 0.015);
      else b.dressed.addBox((G.X0 + G.TERRACE_X) * 0.5, ly + 0.12, wz + inZ * 0.08, G.X0 - G.TERRACE_X, 0.24, 0.18, 0, 2.4, 0.015);
      b.dressed.addBox(bx, 2.86, wz + inZ * 0.07, bw, 0.14, 0.16, 0, 2.4, 0.012);
    }
    // Exterior battlements & massive grounded stepped buttresses
    const ewz = wz + zs * G.WALL_T;
    for (let cx = G.X1 - 0.4; cx <= G.X0 + 0.4; cx += 1.65) {
      b.dressed.addBox(cx, G.EAVE_Y + 0.72, ewz - zs * 0.12, 0.92, 0.96, 0.36, 0, 1.4, 0.02);
    }
    for (const bx of G.BAYS) {
      b.ghStone.addBox(bx, (G.EAVE_Y + G.ABYSS_Y) * 0.5, ewz + zs * 0.62, 1.08, G.EAVE_Y - G.ABYSS_Y, 1.24, 0, 2.6, 0.03);
      b.dressed.addLathe(bx, G.EAVE_Y, ewz + zs * 0.62, [[0.56, 0], [0.46, 0.65], [0.24, 1.65], [0.03, 2.45]], 4, { smooth: false });
    }
    // Sloped dark smoked-oak interior ceiling + exterior charcoal-slate pitched roof
    const zEaveIn = wz, zEaveOut = ewz + zs * 0.35;
    b.ghTimber.addQuad(
      [G.X1, G.EAVE_Y, zEaveIn], [G.X0, G.EAVE_Y, zEaveIn],
      [G.X0, G.APEX_Y, zc], [G.X1, G.APEX_Y, zc],
      [0, -0.82, inZ * 0.57], [[0, 0], [hallLen / 3.4, 0], [hallLen / 3.4, 3.6], [0, 3.6]],
    );
    b.ghRoofSlate.addQuad(
      [G.X1 - G.WALL_T - 0.2, G.EAVE_Y + 0.38, zEaveOut], [G.X0 + G.WALL_T + 0.2, G.EAVE_Y + 0.38, zEaveOut],
      [G.X0 + G.WALL_T + 0.2, G.APEX_Y + 0.58, zc], [G.X1 - G.WALL_T - 0.2, G.APEX_Y + 0.58, zc],
      [0, 0.82, zs * 0.57], [[0, 0], [hallLen / 2.8, 0], [hallLen / 2.8, 4.4], [0, 4.4]],
    );
  }
  b.wood.addBox(hallMidX, G.APEX_Y - 0.18, zc, hallLen + 0.2, 0.42, 0.36, 0, 2.4, 0.02);
  for (const zs of [-1, 1]) {
    const pz = zc + zs * 4.5;
    b.wood.addBox(hallMidX, hallRoofY(pz) - 0.16, pz, hallLen + 0.2, 0.34, 0.28, 0, 2.4, 0.015);
  }

  // =========================================================================
  // 4. OVERLOOK TERRACE & GRAND CENTRAL DESCENDING STAIRCASE (y = 2.16 -> 0.0)
  // =========================================================================
  b.ghFloor.addQuad(
    [G.TERRACE_X, ly, G.Z_S], [G.X0, ly, G.Z_S], [G.X0, ly, G.Z_N], [G.TERRACE_X, ly, G.Z_N],
    [0, 1, 0], [[0, 0], [(G.X0 - G.TERRACE_X) / 4.2, 0], [(G.X0 - G.TERRACE_X) / 4.2, hallW / 2.1], [0, hallW / 2.1]],
  );
  // Grand royal runner (CARPET_HALL_HW = 1.06) starts cleanly at brass bar inside Royal Portal!
  b.ghCarpet.addQuad(
    [G.TERRACE_X, ly + 0.012, zc - chHW], [G.X0 - 0.04, ly + 0.012, zc - chHW],
    [G.X0 - 0.04, ly + 0.012, zc + chHW], [G.TERRACE_X, ly + 0.012, zc + chHW],
    [0, 1, 0], [[0, 0], [0, 1.8], [1, 1.8], [1, 0]],
  );
  b.brass.addStrut([G.X0 - 0.04, ly + 0.020, zc - chHW - 0.05], [G.X0 - 0.04, ly + 0.020, zc + chHW + 0.05], 0.016, 0.016, 6);

  // North & South terrace retaining walls + pierced 3D stone balustrades + MONOLITHIC full-height stairhead newel piers!
  for (const [zLo, zHi, zs] of [[G.Z_S, zc - G.DSC_HW, -1], [zc + G.DSC_HW, G.Z_N, 1]]) {
    const zm = (zLo + zHi) * 0.5;
    const len = zHi - zLo;
    b.ghStone.addQuad([G.TERRACE_X, 0, zLo], [G.TERRACE_X, 0, zHi], [G.TERRACE_X, ly, zHi], [G.TERRACE_X, ly, zLo], [-1, 0, 0], [[0, 0], [len / uvS, 0], [len / uvS, 0.72], [0, 0.72]]);
    b.dressed.addBox(G.TERRACE_X + 0.14, ly + 0.02, zm, 0.36, 0.16, len, 0, 1.8, 0.015);
    b.dressed.addBox(G.TERRACE_X + 0.14, ly + 1.04, zm, 0.30, 0.14, len, 0, 1.8, 0.018);
    const bCount = Math.floor(len / 0.48);
    for (let i = 1; i < bCount; i++) {
      const bz = zLo + (i / bCount) * len;
      b.dressed.addLathe(G.TERRACE_X + 0.14, ly + 0.08, bz, [
        [0.075, 0], [0.055, 0.16], [0.088, 0.44], [0.052, 0.76], [0.075, 0.90],
      ], 8, { smooth: true });
    }
    const aCount = 3;
    for (let i = 0; i < aCount; i++) {
      const az = zLo + ((i + 0.5) / aCount) * len;
      const ahw = len / (aCount * 2) - 0.18;
      b.dressed.addSweptTube(
        samplePointedArch(ahw, 0.85, 0.88, 10, 0.85).map(([u, y]) => [G.TERRACE_X - 0.07, y, az + u]),
        0.09, { sides: 6 },
      );
      if (i > 0) b.dressed.addBox(G.TERRACE_X - 0.08, ly * 0.5, zLo + (i / aCount) * len, 0.20, ly + 0.04, 0.30, 0, 1.4, 0.015);
    }
    // Monolithic solid newel pier anchored ALL THE WAY down to y = -0.02 (never floating!)
    const nz = zc + zs * (G.DSC_HW + 0.22);
    const pierTop = ly + 1.24;
    b.dressed.addBox(G.TERRACE_X + 0.10, (pierTop - 0.02) * 0.5, nz, 0.58, pierTop + 0.02, 0.58, 0, 1.6, 0.022);
    b.dressed.addBox(G.TERRACE_X + 0.10, pierTop + 0.06, nz, 0.68, 0.12, 0.68, 0, 1.6, 0.015);
    addStandingBrazier(b, brazierSpots, G.TERRACE_X + 0.10, pierTop + 0.12, nz, 0.92);
    colliders.push({ type: 'box', minX: G.TERRACE_X - 0.22, maxX: G.TERRACE_X + 0.36, minZ: zLo, maxZ: zHi });
  }
  addStandingBrazier(b, brazierSpots, G.TERRACE_X + 1.45, ly, G.Z_S + 1.45, 1.05, colliders);
  addStandingBrazier(b, brazierSpots, G.TERRACE_X + 1.45, ly, G.Z_N - 1.45, 1.05, colliders);

  // Grand central descending staircase: watertight 12 risers with sealed top riser & unified 1.06 m runner!
  addStoneStairFlight(b, {
    axis: 'X', pHi: G.TERRACE_X, pLo: G.DSC_X1, center: zc, halfW: G.DSC_HW,
    yHi: ly, yLo: 0.0, risers: 12, stoneMat: 'ghStone', carpetHW: chHW, uvOffset: 0.2,
  });
  // Solid trapezoidal stone cheek-walls with exact flat-top sloped coping (no twisted 4-sided struts!)
  for (const zs of [-1, 1]) {
    const cz = zc + zs * (G.DSC_HW + 0.22);
    const chW = 0.22;
    const capW = 0.28;
    const yTopE = ly + 1.02, yTopW = 1.02;
    b.ghStone.addQuad([G.TERRACE_X, -0.02, cz - chW], [G.DSC_X1, -0.02, cz - chW], [G.DSC_X1, yTopW, cz - chW], [G.TERRACE_X, yTopE, cz - chW], [0, 0, -1], [[0, 0], [2.4, 0], [2.4, 0.6], [0, 1.2]]);
    b.ghStone.addQuad([G.TERRACE_X, -0.02, cz + chW], [G.DSC_X1, -0.02, cz + chW], [G.DSC_X1, yTopW, cz + chW], [G.TERRACE_X, yTopE, cz + chW], [0, 0, 1], [[0, 0], [2.4, 0], [2.4, 0.6], [0, 1.2]]);
    // Solid sloped dressed-stone coping slab sealing the top & vertical cheeks of the parapet!
    b.dressed.addQuad([G.TERRACE_X, yTopE + 0.08, cz - capW], [G.DSC_X1, yTopW + 0.08, cz - capW], [G.DSC_X1, yTopW + 0.08, cz + capW], [G.TERRACE_X, yTopE + 0.08, cz + capW], [-0.41, 0.91, 0], [[0, 0], [2.8, 0], [2.8, 0.3], [0, 0.3]]);
    b.dressed.addQuad([G.TERRACE_X, yTopE - 0.04, cz - capW], [G.DSC_X1, yTopW - 0.04, cz - capW], [G.DSC_X1, yTopW + 0.08, cz - capW], [G.TERRACE_X, yTopE + 0.08, cz - capW], [0, 0, -1]);
    b.dressed.addQuad([G.TERRACE_X, yTopE - 0.04, cz + capW], [G.DSC_X1, yTopW - 0.04, cz + capW], [G.DSC_X1, yTopW + 0.08, cz + capW], [G.TERRACE_X, yTopE + 0.08, cz + capW], [0, 0, 1]);
    b.dressed.addBox(G.DSC_X1 - 0.12, 0.62, cz, 0.58, 1.28, 0.58, 0, 1.4, 0.02);
    b.dressed.addBox(G.DSC_X1 - 0.12, 1.32, cz, 0.68, 0.12, 0.68, 0, 1.4, 0.015);
    addStandingBrazier(b, brazierSpots, G.DSC_X1 - 0.12, 1.38, cz, 1.02);
    colliders.push({ type: 'box', minX: G.DSC_X1 - 0.36, maxX: G.TERRACE_X + 0.18, minZ: cz - 0.28, maxZ: cz + 0.28 });
  }

  // =========================================================================
  // 5. 8 FULL-HEIGHT ARCADE PILLARS, ENGAGED WALL RESPONDS & 4 HAMMERBEAM TRUSSES
  // =========================================================================
  const pillarXs = G.BAYS.slice(1, 5); // [-30.56, -36.80, -43.04, -49.28]
  for (const zs of [-1, 1]) {
    const pz = zc + zs * G.AISLE_OFFSET; // zc ± 5.40
    const wz = zs < 0 ? G.Z_S : G.Z_N;
    const pRoofY = hallRoofY(pz) - 0.10; // ~12.98 m — pillars reach ALL the way to the roof rafters!

    // Full-height engaged respond pilasters on East (terrace y=2.16) & West (floor y=0) gable walls!
    addWallRespond(b, G.X0, ly, 6.45, pRoofY, pz, 0.44);
    addWallRespond(b, G.X1, 0.0, 6.45, pRoofY, pz, 0.44);
    colliders.push({ type: 'circle', x: G.X0 - 0.18, z: pz, r: 0.42 });
    colliders.push({ type: 'circle', x: G.X1 + 0.18, z: pz, r: 0.42 });

    for (const px of pillarXs) {
      // Full-height octagonal ashlar column rising from floor (0) -> capital (6.45) -> hammerbeam corbel (10.15) -> roof rafter (12.98)!
      b.dressed.addLathe(px, -0.04, pz, [
        [0.86, 0], [0.86, 0.38], [0.72, 0.58], [0.62, 0.82],
        [0.62, 6.08], [0.80, 6.38], [0.90, 6.56], [0.58, 6.72],
        [0.54, 9.95], [0.74, 10.18], [0.74, 10.34], [0.46, 10.48],
        [0.44, pRoofY - 0.12], [0.58, pRoofY + 0.08],
      ], 8, { smooth: false });
      // Subtle forged iron & slim brass collar band (embedded inside shaft -> zero floating lip!)
      b.iron.addLathe(px, 3.40, pz, [[0.52, 0], [0.67, 0.03], [0.67, 0.17], [0.52, 0.20]], 12, { smooth: true, capTop: false, capBottom: false });
      b.brass.addLathe(px, 3.47, pz, [[0.54, 0], [0.685, 0.015], [0.685, 0.045], [0.54, 0.06]], 12, { smooth: true, capTop: false, capBottom: false });
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.72 });

      // Full-height engaged respond pilaster on outer North/South wall supporting transverse aisle arch!
      addWallRespond(b, px, 0.0, 6.45, G.EAVE_Y - 0.08, wz, 0.40);
      colliders.push({ type: 'circle', x: px, z: wz - zs * 0.15, r: 0.38 });

      // Transverse pointed arch cleanly seated on both pillar capital & outer wall respond capital!
      const midZ = (pz + wz) * 0.5;
      const aHW = Math.abs(wz - pz) * 0.5;
      b.dressed.addSweptTube(
        samplePointedArch(aHW, 6.48, 2.25, 14, 0.86).map(([u, y]) => [px, y, midZ + u]),
        0.24, { sides: 6 },
      );
    }
    // Longitudinal pointed arcade arches connecting all 5 bays (all seated on pillars or E/W responds!)
    for (let bi = 0; bi < 5; bi++) {
      const mx = (G.BAYS[bi] + G.BAYS[bi + 1]) * 0.5;
      const bhw = (G.BAYS[bi] - G.BAYS[bi + 1]) * 0.5;
      b.dressed.addSweptTube(
        samplePointedArch(bhw, 6.48, 2.55, 16, 0.86).map(([u, y]) => [mx + u, y, pz]),
        0.28, { sides: 6 },
      );
    }
  }

  // 4 Monumental Dark-Oak Hammerbeam Roof Trusses strictly at the 4 INTERIOR bay lines (NEVER blocking E/W gable windows!)
  for (const tx of pillarXs) {
    for (const zs of [-1, 1]) {
      const wz = zc + zs * G.HW;
      const pz = zc + zs * G.AISLE_OFFSET;
      const hz = zc + zs * 2.75;
      b.wood.addStrut([tx, G.EAVE_Y - 0.15, wz], [tx, G.APEX_Y - 0.15, zc], 0.24, 0.22, 4);
      b.wood.addStrut([tx, 10.18, wz], [tx, 10.18, hz], 0.22, 0.20, 4);
      const bracePts = Array.from({ length: 10 }, (_, i) => {
        const t = i / 9;
        const ang = Math.PI * 0.5 * t;
        return [tx, 7.25 + Math.sin(ang) * 2.93, pz - zs * (1.0 - Math.cos(ang)) * (G.AISLE_OFFSET - 2.75)];
      });
      b.wood.addSweptTube(bracePts, 0.17, { sides: 4 });
      b.wood.addStrut([tx, 10.18, hz], [tx, hallRoofY(hz) - 0.15, hz], 0.19, 0.19, 4);
      b.iron.addLathe(tx, 9.90, hz, [[0.03, 0], [0.16, 0.16], [0.11, 0.28]], 8, { smooth: true });
    }
    b.wood.addStrut([tx, 13.65, zc - 3.65], [tx, 13.65, zc + 3.65], 0.20, 0.20, 4);
    b.wood.addSweptTube(
      samplePointedArch(2.75, 10.18, 3.45, 14, 0.80).map(([u, y]) => [tx, y, zc + u]),
      0.16, { sides: 4 },
    );
    b.wood.addStrut([tx, 13.65, zc], [tx, G.APEX_Y - 0.18, zc], 0.18, 0.18, 4);
  }
  // Subtle verge rafters hugging East & West gable roof slopes (zero crossbars over the stained glass!)
  for (const gx of [G.X0 - 0.10, G.X1 + 0.10]) {
    for (const zs of [-1, 1]) {
      b.wood.addStrut([gx, G.EAVE_Y - 0.12, zc + zs * G.HW], [gx, G.APEX_Y - 0.12, zc], 0.16, 0.16, 4);
    }
  }

  // =========================================================================
  // 6. HIGH THRONE DAIS (5 risers, y = 0 -> 0.90) & SCULPTED GOTHIC HIGH THRONE
  // =========================================================================
  const dy = G.DAIS_Y;
  b.ghFloor.addQuad(
    [G.X1, dy, zc - G.DAIS_HW], [G.DAIS_X1, dy, zc - G.DAIS_HW],
    [G.DAIS_X1, dy, zc + G.DAIS_HW], [G.X1, dy, zc + G.DAIS_HW],
    [0, 1, 0], [[0, 0], [1.4, 0], [1.4, 4.4], [0, 4.4]],
  );
  addStoneStairFlight(b, {
    axis: 'X', pHi: G.DAIS_X1, pLo: G.DAIS_X0, center: zc, halfW: G.DAIS_HW,
    yHi: dy, yLo: 0.0, risers: 5, stoneMat: 'ghStone', carpetHW: chHW, uvOffset: 0.6,
  });
  b.ghCarpet.addQuad(
    [G.X1 + 0.6, dy + 0.012, zc - chHW], [G.DAIS_X1, dy + 0.012, zc - chHW],
    [G.DAIS_X1, dy + 0.012, zc + chHW], [G.X1 + 0.6, dy + 0.012, zc + chHW],
    [0, 1, 0], [[0, 0], [0, 2.4], [1, 2.4], [1, 0]],
  );
  for (const zs of [-1, 1]) {
    const cz = zc + zs * (G.DAIS_HW + 0.16);
    b.dressed.addBox((G.X1 + G.DAIS_X0) * 0.5, dy * 0.5 + 0.10, cz, G.DAIS_X0 - G.X1, dy + 0.24, 0.32, 0, 2.0, 0.02);
    colliders.push({ type: 'box', minX: G.X1, maxX: G.DAIS_X0 + 0.1, minZ: cz - 0.20, maxZ: cz + 0.20 });
    addStandingBrazier(b, brazierSpots, G.DAIS_X0 + 0.65, 0, zc + zs * 3.35, 1.25, colliders);
    addStandingBrazier(b, brazierSpots, -52.85, dy, zc + zs * 2.95, 1.25, colliders);
  }

  // Sculpted Gothic High Throne («Престол Пепла и Клятв») with framed velvet backrest, gothic finials & footstool
  const tx = -53.65;
  b.dressed.addBox(tx + 0.15, dy + 0.16, zc, 2.65, 0.36, 2.85, 0, 1.8, 0.025);
  b.wood.addBox(tx, dy + 0.62, zc, 1.52, 0.58, 1.76, 0, 1.6, 0.025);
  b.velvet.addBox(tx + 0.14, dy + 0.94, zc, 1.12, 0.14, 1.26, 0, 1.0, 0.025);
  // Sculpted dark-oak & velvet footstool on plinth
  b.wood.addBox(tx + 0.98, dy + 0.42, zc, 0.46, 0.18, 0.78, 0, 1.2, 0.015);
  b.velvet.addBox(tx + 0.98, dy + 0.53, zc, 0.38, 0.07, 0.68, 0, 1.0, 0.012);
  // Carved dark-stone & oak tall backrest with framed pointed-arch recessed velvet panel
  b.dressed.addBox(tx - 0.56, dy + 2.48, zc, 0.42, 3.72, 1.92, 0, 1.8, 0.025);
  b.wood.addBox(tx - 0.34, dy + 2.28, zc, 0.10, 2.86, 1.48, 0, 1.4, 0.02);
  b.velvet.addBox(tx - 0.28, dy + 2.15, zc, 0.06, 2.28, 1.10, 0, 1.0, 0.015);
  b.iron.addSweptTube(samplePointedArch(0.60, dy + 2.95, 0.62, 12, 0.85).map(([u, y]) => [tx - 0.24, y, zc + u]), 0.045, { sides: 6 });
  for (const s of [-0.60, 0.60]) b.iron.addStrut([tx - 0.24, dy + 0.98, zc + s], [tx - 0.24, dy + 2.95, zc + s], 0.045, 0.045, 6);
  // Carved backrest gothic finials + embossed bronze crown crest at top
  for (const s of [-0.72, 0, 0.72]) {
    b.iron.addLathe(tx - 0.36, dy + 4.30, zc + s, [[0.08, 0], [0.05, 0.32], [0.01, 0.62]], 4, { smooth: false });
  }
  b.brass.addBox(tx - 0.22, dy + 3.42, zc, 0.05, 0.16, 0.48, 0, 1.0, 0.012);
  for (const s of [-0.18, 0, 0.18]) b.brass.addLathe(tx - 0.22, dy + 3.50, zc + s, [[0.045, 0], [0.01, 0.14]], 4, { smooth: false });
  for (const zs of [-1, 1]) {
    b.dressed.addBox(tx + 0.08, dy + 1.18, zc + zs * 0.76, 1.44, 0.56, 0.26, 0, 1.4, 0.02);
    b.wood.addBox(tx + 0.12, dy + 1.49, zc + zs * 0.76, 1.48, 0.08, 0.28, 0, 1.2, 0.015);
    b.brass.addLathe(tx + 0.78, dy + 1.52, zc + zs * 0.76, [[0.06, 0], [0.095, 0.07], [0.02, 0.18]], 10, { smooth: true });
    b.dressed.addLathe(tx + 0.58, dy + 0.34, zc + zs * 1.12, [[0.14, 0], [0.12, 4.10], [0.18, 4.35]], 8, { smooth: false });
    b.dressed.addLathe(tx - 0.68, dy + 0.34, zc + zs * 1.12, [[0.16, 0], [0.14, 4.10], [0.20, 4.35]], 8, { smooth: false });
    b.dressed.addLathe(tx + 0.58, dy + 4.68, zc + zs * 1.12, [[0.18, 0], [0.09, 0.72], [0.01, 1.28]], 4, { smooth: false });
    addFloorCandelabrum(b, candleSpots, tx + 1.15, dy + 0.34, zc + zs * 1.28, 1.62);
  }
  b.dressed.addSweptTube(
    samplePointedArch(1.12, dy + 4.15, 1.28, 12, 0.88).map(([u, y]) => [tx + 0.58, y, zc + u]),
    0.13, { sides: 6 },
  );
  b.dressed.addBox(tx - 0.05, dy + 4.55, zc, 1.52, 0.32, 2.46, 0, 1.6, 0.02);
  b.dressed.addLathe(tx - 0.05, dy + 4.70, zc, [[1.05, 0], [0.56, 0.72], [0.16, 1.32], [0.02, 1.65]], 4, { smooth: false });
  b.brass.addLathe(tx - 0.05, dy + 6.32, zc, [[0.05, 0], [0.08, 0.07], [0.01, 0.22]], 8, { smooth: true });
  colliders.push({ type: 'box', minX: tx - 1.18, maxX: tx + 1.48, minZ: zc - 1.52, maxZ: zc + 1.52 });

  // =========================================================================
  // 7. BANQUET TABLES, ROYAL TAPESTRIES (STRICTLY IN UNOBSTRUCTED BAYS) & PROPS
  // =========================================================================
  addBanquetTable(b, candleSpots, colliders, -46.4, -34.0, zc - 3.15, rng);
  addBanquetTable(b, candleSpots, colliders, -46.4, -34.0, zc + 3.15, rng);

  // 10 Grand Royal Heraldic Tapestries (exact 1.362:1 ratio, strictly clear of ±5.40 piers & windows!)
  addRoyalTapestry(b, G.X0 - 0.16, 8.75, zc - 3.60, '-X', 2.45);
  addRoyalTapestry(b, G.X0 - 0.16, 8.75, zc + 3.60, '-X', 2.45);
  addRoyalTapestry(b, G.X0 - 0.16, 7.65, zc - 7.25, '-X', 2.35);
  addRoyalTapestry(b, G.X0 - 0.16, 7.65, zc + 7.25, '-X', 2.35);
  addRoyalTapestry(b, G.X1 + 0.18, 6.20, zc - 3.45, '+X', 2.55);
  addRoyalTapestry(b, G.X1 + 0.18, 6.20, zc + 3.45, '+X', 2.55);
  addRoyalTapestry(b, -33.68, 2.75, G.Z_N - 0.16, '-Z', 2.50);
  addRoyalTapestry(b, -33.68, 2.75, G.Z_S + 0.16, '+Z', 2.50);
  addRoyalTapestry(b, -52.40, 2.75, G.Z_N - 0.16, '-Z', 2.50);
  addRoyalTapestry(b, -52.40, 2.75, G.Z_S + 0.16, '+Z', 2.50);

  // Side-aisle weapon racks, oak wine barrels & iron-bound war chests
  addWeaponRack(b, colliders, -35.4, G.Z_N, -1);
  addWeaponRack(b, colliders, -35.4, G.Z_S, 1);
  addWeaponRack(b, colliders, -50.8, G.Z_N, -1);
  addWeaponRack(b, colliders, -50.8, G.Z_S, 1);
  addBarrelStack(b, colliders, -28.65, G.Z_S + 1.35);
  addBarrelStack(b, colliders, -28.65, G.Z_N - 1.35);
  for (const [cx, cz] of [[-31.6, G.Z_S + 0.65], [-31.6, G.Z_N - 0.65], [-43.6, G.Z_S + 0.65], [-53.8, G.Z_S + 1.25]]) {
    b.wood.addBox(cx, 0.30, cz, 1.18, 0.64, 0.62, 0, 1.4, 0.02);
    for (const s of [-0.38, 0, 0.38]) b.iron.addBox(cx + s, 0.31, cz, 0.08, 0.66, 0.66, 0, 1.0, 0.008);
    b.brass.addBox(cx, 0.38, cz + (cz < zc ? 0.33 : -0.33), 0.14, 0.16, 0.04, 0, 1.0, 0.008);
    colliders.push({ type: 'box', minX: cx - 0.64, maxX: cx + 0.64, minZ: cz - 0.38, maxZ: cz + 0.38 });
  }

  // =========================================================================
  // 8. DEEP HERMETICALLY ENCLOSED CRYPT DESCENT & LOWER VAULTED CHAMBER
  // =========================================================================
  buildDeepCrypt(b, colliders, candleSpots, lanternAnchors, brazierSpots);

  return { brazierSpots };
}
