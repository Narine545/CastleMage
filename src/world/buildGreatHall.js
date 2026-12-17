import { pointedArchY, samplePointedArch } from '../utils/archMath.js';

/**
 * Exact architectural constants for the monumental West Wing:
 *   - Ascending Vaulted Stair Gallery («Западный Подъём», x = -15.42 -> -20.22, y = 0 -> +2.16)
 *   - Upper Gatehouse Landing («Верхние Сени», x = -20.22 -> -23.42, y = +2.16)
 *   - Colossal Royal Portal (x = -23.42 -> -24.32, y = +2.16, swung-open oak double doors)
 *   - Great Hall of Ash & Oaths («Великий Зал Пепла и Клятв», x = -24.32 -> -55.52, z = -21.20 -> -3.20, h = 16.80)
 *       * Elevated Overlook Terrace («Галерея Герольдов», y = +2.16)
 *       * Grand Central Descending Staircase (12 risers, y = +2.16 -> 0.00)
 *       * 8 octagonal arcade pillars + 6 soaring dark-oak hammerbeam roof trusses
 *       * 2 colossal roaring hooded side hearths (North & South center bay)
 *       * 2 long dark-oak banquet tables, 8 royal heraldic tapestries, weapon racks & wine barrels
 *       * 5-riser Throne Dais (y = 0 -> +0.90) & sculpted empty Gothic High Throne
 *   - Walkable Descending Crypt Stairwell («Спуск в Крипту», z = -3.20 -> +3.60, 10 risers, y = 0 -> -1.80)
 *     ending at a barred iron portcullis peering into a 6 m torchlit sarcophagus vault vista!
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
  // 4. Descending Crypt stairwell (off NW Bay 3)
  CRYPT_XC: -46.16,
  CRYPT_HW: 1.80,
  CRYPT_Z0: -3.20,
  CRYPT_Z1: 0.80,
  CRYPT_Z_GATE: 3.60,
  CRYPT_Z_FAR: 9.60,
  CRYPT_Y: -1.80,
};

function hallRoofY(z) {
  const t = Math.min(1, Math.abs(z - GREAT.Z_MID) / GREAT.HW);
  return GREAT.APEX_Y - (GREAT.APEX_Y - GREAT.EAVE_Y) * t;
}

/**
 * Helper: build a double-sided stone wall panel (interior + exterior + reveals) pierced by a pointed-arch
 * opening, with optional glowing amber-ruby leaded stained glass, mullions, and stone archivolt trim.
 * `at(u, y, d)` places a point along the wall: u in [-panelHW, +panelHW], d = 0 interior, d = wallT exterior.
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
    extOffset = 0,
    extOffsetL = null,
    extOffsetR = null,
    uvS = 3.1,
    centerOffset = 0.88,
  } = opts;
  const oL = openU - openHW;
  const oR = openU + openHW;
  const archPts = samplePointedArch(openHW, openSpring, openRise, 14, centerOffset);

  const emitBand = (ua, ub, ya, ybFn, d, n, matKey) => {
    if (ub - ua < 0.005) return;
    const sub = Math.max(1, Math.round((ub - ua) / 1.6));
    for (let i = 0; i < sub; i++) {
      const a = ua + (i / sub) * (ub - ua);
      const c = ua + ((i + 1) / sub) * (ub - ua);
      const t0 = typeof ybFn === 'function' ? ybFn(a) : ybFn;
      const t1 = typeof ybFn === 'function' ? ybFn(c) : ybFn;
      if (t0 <= ya + 0.005 && t1 <= ya + 0.005) continue;
      b[matKey].addQuad(
        at(a, ya, d), at(c, ya, d), at(c, t1, d), at(a, t0, d),
        n, [[a / uvS, ya / uvS], [c / uvS, ya / uvS], [c / uvS, t1 / uvS], [a / uvS, t0 / uvS]],
      );
    }
  };

  // Interior & exterior flanking cheeks + below-sill apron
  emitBand(uMin, oL, yBot, yTopFn, 0, inN, stoneMat);
  emitBand(oR, uMax, yBot, yTopFn, 0, inN, stoneMat);
  if (openYBot > yBot + 0.01) emitBand(oL, oR, yBot, openYBot, 0, inN, stoneMat);

  const eU0 = uMin - (extOffsetL !== null ? extOffsetL : extOffset);
  const eU1 = uMax + (extOffsetR !== null ? extOffsetR : extOffset);
  const extTopFn = typeof yTopFn === 'function' ? (u) => yTopFn(u) + 0.24 : yTopFn + 0.24;
  emitBand(eU0, oL, extYBot, extTopFn, wallT, outN, extStoneMat);
  emitBand(oR, eU1, extYBot, extTopFn, wallT, outN, extStoneMat);
  emitBand(oL, oR, extYBot, openYBot, wallT, outN, extStoneMat);

  // Spandrels above pointed arch (interior & exterior) + dressed stone arched soffit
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
    b[extStoneMat].addQuad(
      at(ua, ya, wallT), at(ub, yb, wallT), at(ub, tb + 0.24, wallT), at(ua, ta + 0.24, wallT),
      outN, [[ua / uvS, ya / uvS], [ub / uvS, yb / uvS], [ub / uvS, (tb + 0.24) / uvS], [ua / uvS, (ta + 0.24) / uvS]],
    );
    if (withJambs) b.dressed.addQuad(at(ua, ya, 0), at(ua, ya, wallT), at(ub, yb, wallT), at(ub, yb, 0), [0, -1, 0]);
  }

  // Side jamb reveals
  if (withJambs && openSpring > openYBot + 0.01) {
    const jL = [uN[0], uN[1], uN[2]];
    const jR = [-uN[0], -uN[1], -uN[2]];
    b.dressed.addQuad(at(oL, openYBot, 0), at(oL, openYBot, wallT), at(oL, openSpring, wallT), at(oL, openSpring, 0), jL);
    b.dressed.addQuad(at(oR, openYBot, 0), at(oR, openYBot, wallT), at(oR, openSpring, wallT), at(oR, openSpring, 0), jR);
  }
  // Stone sill ledge when it's a window
  if (openYBot > yBot + 0.15) {
    b.dressed.addQuad(at(oL, openYBot, -0.06), at(oR, openYBot, -0.06), at(oR, openYBot, wallT + 0.08), at(oL, openYBot, wallT + 0.08), [0, 1, 0]);
    b.dressed.addQuad(at(oL, openYBot - 0.16, -0.06), at(oR, openYBot - 0.16, -0.06), at(oR, openYBot, -0.06), at(oL, openYBot, -0.06), inN);
    b.dressed.addQuad(at(oL, openYBot - 0.16, wallT + 0.08), at(oR, openYBot - 0.16, wallT + 0.08), at(oR, openYBot, wallT + 0.08), at(oL, openYBot, wallT + 0.08), outN);
  }

  // Molded dressed-stone interior archivolt + jamb shafts
  if (withTrim) {
    b.dressed.addSweptTube(
      samplePointedArch(openHW + 0.09, openSpring + 0.02, openRise + 0.10, 16, centerOffset).map(([u, y]) => at(openU + u, y, -0.07)),
      0.11, { sides: 8, smooth: true },
    );
    for (const s of [-1, 1]) {
      const ju = openU + s * (openHW + 0.09);
      b.dressed.addStrut(at(ju, openYBot, -0.07), at(ju, openSpring + 0.02, -0.07), 0.105, 0.105, 8);
    }
  }
  if (withExtTrim) {
    b.dressed.addSweptTube(
      samplePointedArch(openHW + 0.10, openSpring + 0.02, openRise + 0.10, 14, centerOffset).map(([u, y]) => at(openU + u, y, wallT + 0.08)),
      0.12, { sides: 8, smooth: true },
    );
  }

  // Amber-ruby diamond-quarry stained glass + stone Gothic mullions & transoms
  if (withGlass) {
    const gd = wallT * 0.52;
    const totalH = (openSpring + openRise) - openYBot;
    const archY = (u) => openSpring + openRise * pointedArchY(Math.min(1, Math.abs(u) / openHW), centerOffset);
    // Lower rectangular pane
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
    // Vertical stone mullions
    const mCount = openHW > 1.45 ? 3 : 2;
    for (let m = 1; m <= mCount; m++) {
      const mu = -openHW + (m / (mCount + 1)) * openHW * 2;
      b.dressed.addStrut(at(openU + mu, openYBot, gd), at(openU + mu, archY(mu) - 0.02, gd), 0.048, 0.048, 6);
    }
    // Horizontal wrought-iron & stone transoms
    const tCount = totalH > 5.0 ? 2 : 1;
    for (let t = 1; t <= tCount; t++) {
      const ty = openYBot + (t / (tCount + 1)) * (openSpring - openYBot);
      b.iron.addStrut(at(oL + 0.02, ty, gd - 0.03), at(oR - 0.02, ty, gd - 0.03), 0.026, 0.026, 6);
    }
  }
}

/**
 * Helper: sculpted standing wrought-iron tripod fire brazier with glowing ember bowl.
 */
function addStandingBrazier(b, brazierSpots, x, baseY, z, scale = 1.0, colliders = null) {
  const h = 1.18 * scale;
  const rBase = 0.34 * scale;
  const rBowl = 0.38 * scale;
  // 3 flared forged iron legs + bottom tension ring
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
  // Flared hammered iron cauldron bowl
  b.iron.addLathe(x, baseY + h * 0.78, z, [
    [0.06 * scale, 0], [rBowl * 0.72, 0.08 * scale], [rBowl, 0.24 * scale],
    [rBowl * 1.08, 0.30 * scale], [rBowl * 0.94, 0.32 * scale], [rBowl * 0.78, 0.22 * scale],
  ], 12, { smooth: false });
  // Glowing domed ember coals
  b.ember.addLathe(x, baseY + h * 0.96, z, [
    [rBowl * 0.82, 0], [rBowl * 0.68, 0.09 * scale], [rBowl * 0.32, 0.14 * scale], [0.02, 0.16 * scale],
  ], 10, { smooth: true });
  brazierSpots.push({ x, y: baseY + h * 1.04, z, scale });
  if (colliders) colliders.push({ type: 'circle', x, z, r: rBase + 0.06 });
}

/**
 * Helper: hanging wrought-iron vault lantern.
 */
function addVaultLantern(b, lanternAnchors, x, ceilY, z, drop, scale = 1.0) {
  const ly = ceilY - drop;
  b.iron.addStrut([x, ceilY + 0.04, z], [x, ly + 0.24 * scale, z], 0.018, 0.016, 6);
  b.iron.addLathe(x, ly - 0.22 * scale, z, [
    [0.02, 0], [0.16 * scale, 0.10 * scale], [0.22 * scale, 0.28 * scale],
    [0.24 * scale, 0.42 * scale], [0.05 * scale, 0.54 * scale],
  ], 6, { smooth: false });
  b.brass.addLathe(x, ly - 0.08 * scale, z, [
    [0.14 * scale, 0], [0.16 * scale, 0.04 * scale], [0.14 * scale, 0.08 * scale],
  ], 8, { smooth: true, capTop: false, capBottom: false });
  lanternAnchors.push([x, ly + 0.04 * scale, z]);
}

/**
 * Helper: royal heraldic tapestry (`gh_banner.png`, exact 1.36:1 landscape ratio!) on a spear rod.
 */
function addRoyalTapestry(b, cx, yTop, cz, faceAxis, width = 2.72) {
  const height = width / 1.362;
  const hw = width * 0.5;
  const yBot = yTop - height;
  if (faceAxis === '+X' || faceAxis === '-X') {
    const sx = faceAxis === '+X' ? 1 : -1;
    b.iron.addStrut([cx, yTop + 0.05, cz - hw - 0.24], [cx, yTop + 0.05, cz + hw + 0.24], 0.028, 0.028, 8);
    for (const s of [-1, 1]) {
      b.brass.addStrut([cx, yTop + 0.05, cz + s * (hw + 0.22)], [cx, yTop + 0.05, cz + s * (hw + 0.36)], 0.052, 0.008, 6);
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
    b.iron.addStrut([cx - hw - 0.24, yTop + 0.05, cz], [cx + hw + 0.24, yTop + 0.05, cz], 0.028, 0.028, 8);
    for (const s of [-1, 1]) {
      b.brass.addStrut([cx + s * (hw + 0.22), yTop + 0.05, cz], [cx + s * (hw + 0.36), yTop + 0.05, cz], 0.052, 0.008, 6);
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
 * Helper: colossal hooded Gothic stone fireplace on the North or South Great Hall wall.
 */
function addGreatHearth(b, brazierSpots, colliders, xc, zWall, sideSign) {
  // sideSign = -1 for South wall (zWall=-21.20, inward +Z), +1 for North wall (zWall=-3.20, inward -Z)
  const inZ = -sideSign;
  const outZ = sideSign;
  const hw = 2.65;
  const openHW = 1.72;
  const openH = 2.55;
  const depth = 1.15;
  const zBack = zWall + outZ * depth;
  const zFront = zWall + inZ * 0.56;

  // Raised hearthstone apron slab (sunk -0.02 into y=0 floor, top at y=0.14)
  b.dressed.addBox(xc, 0.06, zWall + inZ * 0.62, hw * 2 + 0.45, 0.16, 1.38, 0, 1.8, 0.018);
  // Deep soot-blackened firebox interior floor, back wall & splayed cheeks
  b.soot.addQuad([xc - openHW, 0.14, zBack], [xc + openHW, 0.14, zBack], [xc + openHW, 0.14, zWall], [xc - openHW, 0.14, zWall], [0, 1, 0]);
  b.soot.addQuad([xc - openHW, 0.14, zBack], [xc + openHW, 0.14, zBack], [xc + openHW, openH + 0.4, zBack], [xc - openHW, openH + 0.4, zBack], [0, 0, inZ]);
  for (const s of [-1, 1]) {
    b.soot.addQuad([xc + s * (openHW - 0.015), 0.14, zBack], [xc + s * (openHW - 0.015), 0.14, zFront], [xc + s * (openHW - 0.015), openH, zFront], [xc + s * (openHW - 0.015), openH, zBack], [-s, 0, 0]);
    // Massive dressed-stone fireplace jamb piers & projecting corbels
    b.dressed.addBox(xc + s * (openHW + 0.46), openH * 0.5 + 0.06, (zBack + zFront) * 0.5, 0.92, openH + 0.16, Math.abs(zFront - zBack), 0, 1.8, 0.025);
    b.dressed.addBox(xc + s * (openHW + 0.46), openH + 0.18, zFront + inZ * 0.16, 0.86, 0.48, 0.52, 0, 1.6, 0.02);
  }
  // Heavy carved stone lintel & mantel shelf
  b.dressed.addBox(xc, openH + 0.34, (zWall + zFront) * 0.5 + inZ * 0.12, hw * 2 + 0.25, 0.52, 0.96, 0, 2.0, 0.028);
  b.dressed.addBox(xc, openH + 0.66, (zWall + zFront) * 0.5 + inZ * 0.18, hw * 2 + 0.55, 0.18, 1.18, 0, 2.0, 0.02);

  // Soaring tapering stone chimney hood from mantel (y=3.30) up to roof slope (y=10.75)
  const y0 = openH + 0.75, y1 = GREAT.EAVE_Y + 0.25;
  const z0 = zFront + inZ * 0.16, z1 = zWall + inZ * 0.48;
  const w0 = hw - 0.05, w1 = 1.65;
  b.ghStone.addQuad([xc - w0, y0, z0], [xc + w0, y0, z0], [xc + w1, y1, z1], [xc - w1, y1, z1], [0, 0.18, inZ]);
  b.ghStone.addQuad([xc - w0, y0, zWall], [xc - w0, y0, z0], [xc - w1, y1, z1], [xc - w1, y1, zWall], [-1, 0, 0]);
  b.ghStone.addQuad([xc + w0, y0, z0], [xc + w0, y0, zWall], [xc + w1, y1, zWall], [xc + w1, y1, z1], [1, 0, 0]);
  // Exterior chimney breast plunging to -32 and rising into twin crenellated flue stacks at y=16.4
  const zExt = zWall + outZ * (GREAT.WALL_T + 1.15);
  b.ghStone.addBox(xc, (15.4 + GREAT.ABYSS_Y) * 0.5, zExt - outZ * 0.55, 4.2, 15.4 - GREAT.ABYSS_Y, 1.9, 0, 2.8, 0.04);
  for (const s of [-0.95, 0.95]) {
    b.ghStone.addBox(xc + s, 16.05, zExt - outZ * 0.55, 0.88, 1.45, 0.98, 0, 1.8, 0.02);
    b.dressed.addBox(xc + s, 16.82, zExt - outZ * 0.55, 1.06, 0.18, 1.14, 0, 1.8, 0.02);
  }
  // Fill interior upper wall cheeks flanking the chimney hood within the 6.24 m bay
  const bayHW = 3.12;
  for (const s of [-1, 1]) {
    const xa = s < 0 ? xc - bayHW : xc + hw;
    const xb = s < 0 ? xc - hw : xc + bayHW;
    b.ghStone.addQuad([xa, 0, zWall], [xb, 0, zWall], [xb, GREAT.EAVE_Y, zWall], [xa, GREAT.EAVE_Y, zWall], [0, 0, inZ], [[0, 0], [0.2, 0], [0.2, 3.4], [0, 3.4]]);
  }
  // Exterior bay wall behind chimney
  b.ghStone.addQuad(
    [xc - bayHW, GREAT.ABYSS_Y, zWall + outZ * GREAT.WALL_T],
    [xc + bayHW, GREAT.ABYSS_Y, zWall + outZ * GREAT.WALL_T],
    [xc + bayHW, GREAT.EAVE_Y + 0.24, zWall + outZ * GREAT.WALL_T],
    [xc - bayHW, GREAT.EAVE_Y + 0.24, zWall + outZ * GREAT.WALL_T],
    [0, 0, outZ],
  );

  // Sculpted 3D crossed iron greatswords & bronze-bossed heater shield mounted above mantel!
  const sy = 5.05;
  const sz = z0 + (z1 - z0) * ((sy - y0) / (y1 - y0)) + inZ * 0.12;
  for (const s of [-1, 1]) {
    b.iron.addStrut([xc - s * 1.15, sy - 1.05, sz], [xc + s * 1.15, sy + 1.05, sz], 0.042, 0.018, 6);
    b.brass.addStrut([xc - s * 0.88 - 0.18, sy - 0.78 + 0.18, sz], [xc - s * 0.88 + 0.18, sy - 0.78 - 0.18, sz], 0.032, 0.032, 6);
  }
  b.iron.addBox(xc, sy, sz + inZ * 0.05, 0.88, 1.12, 0.08, 0, 1.2, 0.02);
  b.brass.addBox(xc, sy, sz + inZ * 0.10, 0.28, 0.28, 0.09, 0, 1.0, 0.035);

  // Glowing ember mound, charred oak logs, wrought-iron andirons & roaring 3-cluster hearth fire!
  const zFire = zWall + outZ * 0.42;
  b.ember.addLathe(xc, 0.14, zFire, [[1.35, 0], [1.10, 0.16], [0.55, 0.24], [0.04, 0.28]], 14, { smooth: true });
  for (const [dx, dz, ang, len] of [[-0.45, 0.08, 0.22, 1.15], [0.42, -0.06, -0.18, 1.18], [0.0, 0.05, 0.05, 1.32], [-0.15, -0.14, 0.42, 0.92]]) {
    const cx = xc + dx, cz = zFire + dz;
    b.wood.addStrut(
      [cx - Math.cos(ang) * len * 0.5, 0.26, cz - Math.sin(ang) * len * 0.5],
      [cx + Math.cos(ang) * len * 0.5, 0.34, cz + Math.sin(ang) * len * 0.5],
      0.095, 0.082, 7,
    );
  }
  for (const s of [-0.95, 0.95]) {
    b.iron.addStrut([xc + s, 0.14, zFire + inZ * 0.42], [xc + s, 0.88, zFire + inZ * 0.42], 0.04, 0.028, 6);
    b.iron.addLathe(xc + s, 0.88, zFire + inZ * 0.42, [[0.06, 0], [0.08, 0.06], [0.02, 0.14]], 8, { smooth: true });
  }
  brazierSpots.push({ x: xc - 0.72, y: 0.38, z: zFire, scale: 1.55 });
  brazierSpots.push({ x: xc, y: 0.44, z: zFire, scale: 2.05 });
  brazierSpots.push({ x: xc + 0.72, y: 0.38, z: zFire, scale: 1.55 });

  // Solid collider protecting the hearth apron & fire
  const minZ = Math.min(zWall + outZ * 0.5, zWall + inZ * 1.18);
  const maxZ = Math.max(zWall + outZ * 0.5, zWall + inZ * 1.18);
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
  // Thick oak tabletop
  b.wood.addBox(xc, topY - 0.045, zc, len, 0.09, tw, 0, 2.2, 0.018);
  // Crimson damask center runner (slightly above tabletop)
  b.ghCarpet.addQuad(
    [xMin - 0.02, topY + 0.008, zc - 0.28], [xMax + 0.02, topY + 0.008, zc - 0.28],
    [xMax + 0.02, topY + 0.008, zc + 0.28], [xMin - 0.02, topY + 0.008, zc + 0.28],
    [0, 1, 0], [[0, 0], [0, len / 1.1], [1, len / 1.1], [1, 0]],
  );
  // 5 heavy medieval trestle leg frames + longitudinal stretcher beam
  for (let i = 0; i < 5; i++) {
    const tx = xMin + 0.95 + (i / 4) * (len - 1.90);
    b.wood.addBox(tx, 0.04, zc, 0.18, 0.12, tw - 0.18, 0, 1.4, 0.012);
    b.wood.addBox(tx, topY * 0.5 - 0.02, zc - 0.42, 0.14, topY - 0.08, 0.14, 0, 1.4, 0.01);
    b.wood.addBox(tx, topY * 0.5 - 0.02, zc + 0.42, 0.14, topY - 0.08, 0.14, 0, 1.4, 0.01);
    b.iron.addBox(tx, 0.26, zc, 0.18, 0.06, 0.98, 0, 1.0, 0.008);
  }
  b.wood.addBox(xc, 0.26, zc, len - 1.4, 0.12, 0.12, 0, 2.0, 0.01);

  // Two flanking continuous oak benches
  for (const s of [-1, 1]) {
    const bz = zc + s * 1.02;
    b.wood.addBox(xc, 0.44, bz, len - 0.4, 0.065, 0.36, 0, 2.0, 0.012);
    for (let i = 0; i < 5; i++) {
      const tx = xMin + 1.15 + (i / 4) * (len - 2.30);
      b.wood.addBox(tx, 0.20, bz, 0.10, 0.44, 0.32, 0, 1.2, 0.01);
    }
  }

  // 4 three-branch wrought-iron candelabra per table (12 flickering candles!)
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

  // Place settings: iron trencher plates, turned brass goblets & occasional oak wine flagons
  const seats = 9;
  for (let i = 0; i < seats; i++) {
    const px = xMin + 0.85 + (i / (seats - 1)) * (len - 1.70);
    for (const s of [-1, 1]) {
      const pz = zc + s * 0.48;
      // Iron trencher plate
      b.iron.addLathe(px, topY + 0.002, pz, [[0.14, 0], [0.16, 0.022], [0.11, 0.014], [0.01, 0.012]], 10, { smooth: true });
      // Brass goblet slightly offset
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
 * Helper: wooden weapon & shield rack placed flush against an aisle wall.
 */
function addWeaponRack(b, colliders, cx, zWall, inZ) {
  const cz = zWall + inZ * 0.38;
  for (const s of [-0.68, 0.68]) {
    b.wood.addBox(cx + s, 0.06, cz, 0.12, 0.16, 0.52, 0, 1.2, 0.01);
    b.wood.addStrut([cx + s, 0.08, cz - inZ * 0.10], [cx + s, 1.72, cz - inZ * 0.10], 0.052, 0.044, 6);
  }
  b.wood.addBox(cx, 0.52, cz, 1.48, 0.08, 0.10, 0, 1.2, 0.008);
  b.wood.addBox(cx, 1.38, cz - inZ * 0.06, 1.48, 0.08, 0.10, 0, 1.2, 0.008);
  // 4 upright halberds/spears + 2 iron heater shields
  for (let i = 0; i < 4; i++) {
    const sx = cx - 0.45 + i * 0.30;
    b.wood.addStrut([sx, 0.10, cz + inZ * 0.08], [sx, 2.38, cz - inZ * 0.06], 0.022, 0.018, 6);
    b.iron.addLathe(sx, 2.34, cz - inZ * 0.06, [[0.032, 0], [0.058, 0.16], [0.008, 0.38]], 4, { smooth: false });
  }
  for (const s of [-0.36, 0.36]) {
    b.iron.addBox(cx + s, 0.92, cz + inZ * 0.14, 0.48, 0.62, 0.05, 0, 1.0, 0.012);
    b.brass.addBox(cx + s, 0.92, cz + inZ * 0.17, 0.14, 0.14, 0.05, 0, 1.0, 0.02);
  }
  const minZ = Math.min(zWall, cz + inZ * 0.30);
  const maxZ = Math.max(zWall, cz + inZ * 0.30);
  colliders.push({ type: 'box', minX: cx - 0.80, maxX: cx + 0.80, minZ, maxZ });
}

/**
 * Helper: oak wine-barrel stack on timber cradles.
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
 * Build the entire West Wing: Ascending Stairs, Upper Landing, Overlook Terrace,
 * Grand Central Staircase, Great Hall of Ash & Oaths, High Throne, and Descending Crypt Stairwell.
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
  const stSteps = 12;
  const treadW = stLen / stSteps; // 0.40
  const riseH = G.LAND_Y / stSteps; // 0.18
  for (let i = 0; i < stSteps; i++) {
    const xHi = G.STAIR_X0 - i * treadW;
    const xLo = xHi - treadW;
    const topY = (i + 1) * riseH;
    const xc = (xHi + xLo) * 0.5;
    // Solid ashlar riser block (sunk to -0.04 so zero y=0 coplanar hit)
    b.ghStone.addBox(xc, (topY - 0.04) * 0.5, zc, treadW + 0.005, topY + 0.04, G.STAIR_HW * 2, 0, 1.8, 0);
    // Dressed stone tread slab with subtle overhanging nosing
    b.dressed.addBox(xc + 0.015, topY - 0.025, zc, treadW + 0.035, 0.05, G.STAIR_HW * 2 - 0.02, 0, 1.8, 0.008);
    // Crimson damask stair runner strip + brass rod
    const rw = 0.62;
    b.ghCarpet.addQuad(
      [xHi, topY + 0.009, zc - rw], [xLo, topY + 0.009, zc - rw],
      [xLo, topY + 0.009, zc + rw], [xHi, topY + 0.009, zc + rw],
      [0, 1, 0], [[0, i * 0.35], [0, (i + 1) * 0.35], [1, (i + 1) * 0.35], [1, i * 0.35]],
    );
    b.ghCarpet.addQuad(
      [xHi + 0.036, topY - riseH, zc - rw], [xHi + 0.036, topY - riseH, zc + rw],
      [xHi + 0.036, topY, zc + rw], [xHi + 0.036, topY, zc - rw],
      [1, 0, 0], [[0, 0], [1, 0], [1, 0.16], [0, 0.16]],
    );
    b.brass.addStrut([xHi + 0.032, topY - riseH + 0.016, zc - rw - 0.04], [xHi + 0.032, topY - riseH + 0.016, zc + rw + 0.04], 0.012, 0.012, 6);
  }
  // Sloped North & South interior + exterior side walls & pointed barrel vault
  const stArch = samplePointedArch(G.STAIR_HW, 0, G.STAIR_RISE, 14, 0.86);
  const stExtT = 0.62;
  for (const zs of [-1, 1]) {
    const wz = zc + zs * G.STAIR_HW;
    const ewz = zc + zs * (G.STAIR_HW + stExtT);
    b.ghStone.addQuad(
      [G.STAIR_X1, G.LAND_Y - 0.2, wz], [G.STAIR_X0, -0.05, wz],
      [G.STAIR_X0, G.STAIR_SPRING, wz], [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING, wz],
      [0, 0, -zs], [[0, 0], [stLen / uvS, 0], [stLen / uvS, 1.4], [0, 1.4]],
    );
    // Dressed stone handrail climbing along the wall
    b.dressed.addStrut([G.STAIR_X0, 0.96, wz - zs * 0.10], [G.STAIR_X1, G.LAND_Y + 0.96, wz - zs * 0.10], 0.055, 0.055, 6);
    // Exterior wall down to abyss -32 + pitched slate roof slope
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
    b.ghStone.addQuad(
      [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + ya, zc + ua],
      [G.STAIR_X0, G.STAIR_SPRING + ya, zc + ua],
      [G.STAIR_X0, G.STAIR_SPRING + yb, zc + ub],
      [G.STAIR_X1, G.LAND_Y + G.STAIR_SPRING + yb, zc + ub],
      [0, -1, 0],
    );
  }
  // 3 transverse dressed-stone ribs & 2 hanging iron lanterns along the ascent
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
  // Crimson carpet crossing landing & Royal Portal throat
  b.ghCarpet.addQuad(
    [G.X0, ly + 0.009, zc - 0.78], [G.LAND_X0, ly + 0.009, zc - 0.78],
    [G.LAND_X0, ly + 0.009, zc + 0.78], [G.X0, ly + 0.009, zc + 0.78],
    [0, 1, 0], [[0, 0], [0, 2.8], [1, 2.8], [1, 0]],
  );
  // East wall of landing (x = -20.22) pierced by stair arch
  const landArch = samplePointedArch(G.LAND_HW, G.LAND_SPRING, G.LAND_RISE, 14, 0.86);
  const landTopFn = (u) => G.LAND_SPRING + G.LAND_RISE * pointedArchY(Math.min(1, Math.abs(u) / G.LAND_HW), 0.86);
  addPiercedArchWall(b, (u, y, d) => [G.LAND_X0 + d, y, zc + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
    uMin: -G.LAND_HW, uMax: G.LAND_HW, yBot: ly, yTopFn: landTopFn,
    openHW: G.STAIR_HW, openYBot: ly, openSpring: ly + G.STAIR_SPRING, openRise: G.STAIR_RISE,
    wallT: 0.62, extOffset: 0.62, withTrim: true, withJambs: false,
  });
  // North & South landing walls with glowing amber-ruby lancet windows
  for (const zs of [-1, 1]) {
    const wz = zc + zs * G.LAND_HW;
    addPiercedArchWall(b, (u, y, d) => [lMid + u, y, wz + zs * d], [0, 0, -zs], [0, 0, zs], [1, 0, 0], {
      uMin: -lLen * 0.5, uMax: lLen * 0.5, yBot: ly, yTopFn: G.LAND_SPRING,
      openHW: 0.82, openYBot: ly + 1.18, openSpring: ly + 3.05, openRise: 1.05,
      wallT: 0.62, withGlass: true, withTrim: true, withExtTrim: true,
    });
    // Pitched slate roof over landing
    b.ghRoofSlate.addQuad(
      [G.LAND_X1, G.LAND_SPRING + 0.24, wz + zs * 0.62], [G.LAND_X0, G.LAND_SPRING + 0.24, wz + zs * 0.62],
      [G.LAND_X0, G.LAND_SPRING + G.LAND_RISE + 0.65, zc], [G.LAND_X1, G.LAND_SPRING + G.LAND_RISE + 0.65, zc],
      [0, 0.72, zs * 0.68], [[0, 0], [2.0, 0], [2.0, 2.0], [0, 2.0]],
    );
  }
  for (let i = 0; i < landArch.length - 1; i++) {
    const [ua, ya] = landArch[i], [ub, yb] = landArch[i + 1];
    b.ghStone.addQuad([G.LAND_X1, ya, zc + ua], [G.LAND_X0, ya, zc + ua], [G.LAND_X0, yb, zc + ub], [G.LAND_X1, yb, zc + ub], [0, -1, 0]);
  }
  addVaultLantern(b, lanternAnchors, lMid, G.LAND_SPRING + G.LAND_RISE - 0.04, zc, 1.55, 1.15);
  // 2 flaming braziers flanking the Royal Portal on the Upper Landing
  addStandingBrazier(b, brazierSpots, G.LAND_X1 + 0.58, ly, zc - 2.25, 1.05, colliders);
  addStandingBrazier(b, brazierSpots, G.LAND_X1 + 0.58, ly, zc + 2.25, 1.05, colliders);

  // Royal Portal floor throat (x = -24.32 -> -23.42, disjoint from landing & terrace!)
  b.dressed.addQuad(
    [G.X0, ly, zc - G.PORTAL_HW], [G.LAND_X1, ly, zc - G.PORTAL_HW],
    [G.LAND_X1, ly, zc + G.PORTAL_HW], [G.X0, ly, zc + G.PORTAL_HW],
    [0, 1, 0],
  );
  // Two colossal iron-studded oak double doors swung 112 deg WIDE OPEN into the Great Hall (-X)!
  for (const zs of [-1, 1]) {
    const hx = G.X0 - 0.10;
    const hz = zc + zs * (G.PORTAL_HW - 0.04);
    const doorW = G.PORTAL_HW - 0.08;
    const doorH = G.PORTAL_SPRING - ly - 0.08;
    const dx = -0.36;
    const dz = zs * 0.933;
    const yaw = Math.atan2(-dz, dx); // GeoBuilder.addBox +X maps to (cos(rotY), -sin(rotY))
    const cx = hx + dx * (doorW * 0.5);
    const cz = hz + dz * (doorW * 0.5);
    b.ghTimber.addBox(cx, ly + doorH * 0.5, cz, doorW, doorH, 0.14, yaw, 1.6, 0.02);
    // Heavy wrought-iron strap hinges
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

  // Main flagstone floor at y = 0.0 (strictly west of terrace retaining wall x = -27.52!)
  b.ghFloor.addQuad(
    [G.X1, 0, G.Z_S], [G.TERRACE_X, 0, G.Z_S], [G.TERRACE_X, 0, G.Z_N], [G.X1, 0, G.Z_N],
    [0, 1, 0], [[0, 0], [(G.TERRACE_X - G.X1) / 4.2, 0], [(G.TERRACE_X - G.X1) / 4.2, hallW / 2.1], [0, hallW / 2.1]],
  );
  // Central royal crimson-gold runner from foot of stairs (-32.32) to Throne Dais (-48.60)
  b.ghCarpet.addQuad(
    [G.DAIS_X0, 0.010, zc - 1.15], [G.DSC_X1, 0.010, zc - 1.15],
    [G.DSC_X1, 0.010, zc + 1.15], [G.DAIS_X0, 0.010, zc + 1.15],
    [0, 1, 0], [[0, 0], [0, (G.DSC_X1 - G.DAIS_X0) / 1.8], [1, (G.DSC_X1 - G.DAIS_X0) / 1.8], [1, 0]],
  );

  // East wall of Great Hall (x = -24.32, pierced by Royal Portal!)
  addPiercedArchWall(b, (u, y, d) => [G.X0 + d, y, zc + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
    uMin: -G.HW, uMax: G.HW, yBot: ly, yTopFn: (u) => hallRoofY(zc + u),
    openHW: G.PORTAL_HW, openYBot: ly, openSpring: G.PORTAL_SPRING, openRise: G.PORTAL_RISE,
    wallT: G.WALL_T, extOffset: G.WALL_T, withTrim: true,
  });

  // West wall of Great Hall (x = -55.52) with 3 COLOSSAL amber-ruby stained-glass cathedral lancets!
  // Split into 3 clean panels across u = [-9.0, -3.0], [-3.0, +3.0], [+3.0, +9.0]
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: -9.0, uMax: -3.0, yBot: 0, yTopFn: (u) => hallRoofY(zc + u),
    openU: -6.0, openHW: 1.35, openYBot: 3.1, openSpring: 8.2, openRise: 2.35,
    wallT: G.WALL_T, extOffsetL: G.WALL_T, extOffsetR: 0, withGlass: true, withTrim: true, withExtTrim: true,
  });
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: -3.0, uMax: 3.0, yBot: G.DAIS_Y, yTopFn: (u) => hallRoofY(zc + u),
    openU: 0.0, openHW: 1.65, openYBot: 6.4, openSpring: 11.4, openRise: 3.15,
    wallT: G.WALL_T, extOffset: 0, withGlass: true, withTrim: true, withExtTrim: true,
  });
  addPiercedArchWall(b, (u, y, d) => [G.X1 - d, y, zc + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
    uMin: 3.0, uMax: 9.0, yBot: 0, yTopFn: (u) => hallRoofY(zc + u),
    openU: 6.0, openHW: 1.35, openYBot: 3.1, openSpring: 8.2, openRise: 2.35,
    wallT: G.WALL_T, extOffsetL: 0, extOffsetR: G.WALL_T, withGlass: true, withTrim: true, withExtTrim: true,
  });

  // North (z = -3.20) & South (z = -21.20) outer walls across 5 bays of 6.24 m
  for (const zs of [-1, 1]) {
    const wz = zs < 0 ? G.Z_S : G.Z_N;
    const inZ = -zs;
    for (let bi = 0; bi < 5; bi++) {
      const xA = G.BAYS[bi + 1]; // west edge of bay
      const xB = G.BAYS[bi];     // east edge of bay
      const bx = (xA + xB) * 0.5;
      const bhw = (xB - xA) * 0.5; // 3.12
      if (bi === 2) {
        // Center Bay 2: colossal roaring hooded stone fireplace!
        addGreatHearth(b, brazierSpots, colliders, bx, wz, zs);
      } else if (bi === 3 && zs > 0) {
        // NW Bay 3: open pointed archway descending into «Спуск в Крипту»!
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz + d], [0, 0, -1], [0, 0, 1], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: G.CRYPT_HW, openYBot: 0, openSpring: 3.60, openRise: 1.50,
          wallT: G.WALL_T, withTrim: true, withJambs: false,
        });
      } else if (bi === 3 && zs < 0) {
        // SW Bay 3: monumental sealed iron-studded oak double doors («Оружейный двор»)
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz - d], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: 1.65, openYBot: 0, openSpring: 3.55, openRise: 1.45,
          wallT: G.WALL_T, withTrim: true, withExtTrim: true,
        });
        const dz = wz - G.WALL_T * 0.52;
        b.ghTimber.addBox(bx, 2.48, dz, 3.30, 4.98, 0.22, 0, 1.8, 0.02);
        b.iron.addBox(bx, 2.48, dz + 0.13, 0.10, 4.96, 0.08, 0, 1.0, 0.01);
        for (const hy of [0.85, 2.10, 3.25]) {
          b.iron.addBox(bx, hy, dz + 0.13, 3.16, 0.09, 0.08, 0, 1.0, 0.008);
        }
        for (const s of [-0.42, 0.42]) {
          b.brass.addBox(bx + s, 1.42, dz + 0.17, 0.16, 0.16, 0.06, 0, 1.0, 0.022);
        }
      } else {
        // Bays 0, 1, 4: tall glowing amber-ruby Gothic lancet windows!
        const yBot = bi === 0 ? ly : 0;
        addPiercedArchWall(b, (u, y, d) => [bx + u, y, wz + zs * d], [0, 0, inZ], [0, 0, zs], [1, 0, 0], {
          uMin: -bhw, uMax: bhw, yBot: 0, yTopFn: G.EAVE_Y,
          openHW: 1.25, openYBot: yBot + 3.05, openSpring: 7.65, openRise: 1.95,
          wallT: G.WALL_T, extOffsetL: bi === 4 ? G.WALL_T : 0, extOffsetR: bi === 0 ? G.WALL_T : 0,
          withGlass: true, withTrim: true, withExtTrim: true,
        });
      }
      // Wall-mounted iron sconce torch on every bay pier (flanking hearths/windows)
      if (bi > 0 && bi < 5) {
        const px = G.BAYS[bi];
        b.iron.addStrut([px, 2.95, wz], [px, 3.32, wz + inZ * 0.44], 0.03, 0.025, 6);
        b.iron.addLathe(px, 3.28, wz + inZ * 0.46, [[0.04, 0], [0.16, 0.16], [0.12, 0.18]], 8, { smooth: false });
        brazierSpots.push({ x: px, y: 3.44, z: wz + inZ * 0.46, scale: 0.62 });
      }
    }
    // Clean beveled stone plinth & horizontal stringcourse strictly inside windowed bays (never across doors/hearths!)
    for (const bi of [0, 1, 4]) {
      const bx = (G.BAYS[bi] + G.BAYS[bi + 1]) * 0.5;
      const bw = G.BAYS[bi] - G.BAYS[bi + 1];
      if (bi !== 0) b.dressed.addBox(bx, 0.12, wz + inZ * 0.08, bw, 0.28, 0.18, 0, 2.4, 0.015);
      else b.dressed.addBox((G.X0 + G.TERRACE_X) * 0.5, ly + 0.12, wz + inZ * 0.08, G.X0 - G.TERRACE_X, 0.24, 0.18, 0, 2.4, 0.015);
      b.dressed.addBox(bx, 2.86, wz + inZ * 0.07, bw, 0.14, 0.16, 0, 2.4, 0.012);
    }

    // Exterior crenellated parapet battlements + massive grounded stepped Gothic buttresses at each bay line!
    const ewz = wz + zs * G.WALL_T;
    for (let cx = G.X1 - 0.4; cx <= G.X0 + 0.4; cx += 1.65) {
      b.dressed.addBox(cx, G.EAVE_Y + 0.72, ewz - zs * 0.12, 0.92, 0.96, 0.36, 0, 1.4, 0.02);
    }
    for (const bx of G.BAYS) {
      b.ghStone.addBox(bx, (G.EAVE_Y + G.ABYSS_Y) * 0.5, ewz + zs * 0.62, 1.08, G.EAVE_Y - G.ABYSS_Y, 1.24, 0, 2.6, 0.03);
      b.dressed.addLathe(bx, G.EAVE_Y, ewz + zs * 0.62, [[0.56, 0], [0.46, 0.65], [0.24, 1.65], [0.03, 2.45]], 4, { smooth: false });
    }
    // Sloped dark smoked-oak interior ceiling + exterior charcoal-slate pitched roof!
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
  // Heavy central dark-oak ridge beam & twin purlins running the full 31.2 m length
  b.wood.addBox(hallMidX, G.APEX_Y - 0.18, zc, hallLen + 0.2, 0.42, 0.36, 0, 2.4, 0.02);
  for (const zs of [-1, 1]) {
    const pz = zc + zs * 4.5;
    b.wood.addBox(hallMidX, hallRoofY(pz) - 0.16, pz, hallLen + 0.2, 0.34, 0.28, 0, 2.4, 0.015);
  }

  // =========================================================================
  // 4. OVERLOOK TERRACE & GRAND CENTRAL DESCENDING STAIRCASE (y = 2.16 -> 0.0)
  // =========================================================================
  // Solid terrace deck at y = 2.16 across full 18 m hall width
  b.ghFloor.addQuad(
    [G.TERRACE_X, ly, G.Z_S], [G.X0, ly, G.Z_S], [G.X0, ly, G.Z_N], [G.TERRACE_X, ly, G.Z_N],
    [0, 1, 0], [[0, 0], [(G.X0 - G.TERRACE_X) / 4.2, 0], [(G.X0 - G.TERRACE_X) / 4.2, hallW / 2.1], [0, hallW / 2.1]],
  );
  // Crimson runner across terrace to top of descending stair
  b.ghCarpet.addQuad(
    [G.TERRACE_X, ly + 0.010, zc - 1.00], [G.X0, ly + 0.010, zc - 1.00],
    [G.X0, ly + 0.010, zc + 1.00], [G.TERRACE_X, ly + 0.010, zc + 1.00],
    [0, 1, 0], [[0, 0], [0, 1.8], [1, 1.8], [1, 0]],
  );
  // North & South terrace retaining walls (x = -27.52, y = 0..2.16) + pierced 3D stone balustrades!
  for (const [zLo, zHi, zs] of [[G.Z_S, zc - G.DSC_HW, -1], [zc + G.DSC_HW, G.Z_N, 1]]) {
    const zm = (zLo + zHi) * 0.5;
    const len = zHi - zLo;
    b.ghStone.addQuad([G.TERRACE_X, 0, zLo], [G.TERRACE_X, 0, zHi], [G.TERRACE_X, ly, zHi], [G.TERRACE_X, ly, zLo], [-1, 0, 0], [[0, 0], [len / uvS, 0], [len / uvS, 0.72], [0, 0.72]]);
    // Dressed coping cornice along terrace ledge + balustrade base & top rail
    b.dressed.addBox(G.TERRACE_X + 0.14, ly + 0.02, zm, 0.36, 0.16, len, 0, 1.8, 0.015);
    b.dressed.addBox(G.TERRACE_X + 0.14, ly + 1.04, zm, 0.30, 0.14, len, 0, 1.8, 0.018);
    // Molded vertical stone balusters every 0.48 m + engaged pilasters on the retaining wall below
    const bCount = Math.floor(len / 0.48);
    for (let i = 1; i < bCount; i++) {
      const bz = zLo + (i / bCount) * len;
      b.dressed.addLathe(G.TERRACE_X + 0.14, ly + 0.08, bz, [
        [0.075, 0], [0.055, 0.16], [0.088, 0.44], [0.052, 0.76], [0.075, 0.90],
      ], 8, { smooth: true });
    }
    // Blind pointed-arch masonry arcading supporting the terrace below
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
    // Heavy newel pier at stairhead + flaming iron brazier
    const nz = zc + zs * (G.DSC_HW + 0.18);
    b.dressed.addBox(G.TERRACE_X + 0.12, ly + 0.62, nz, 0.54, 1.24, 0.54, 0, 1.4, 0.02);
    addStandingBrazier(b, brazierSpots, G.TERRACE_X + 0.12, ly + 1.24, nz, 0.92);
    // Solid cliff-guard box collider sealing the terrace balustrade (0.58 m thick -> impossible to slip over!)
    colliders.push({ type: 'box', minX: G.TERRACE_X - 0.22, maxX: G.TERRACE_X + 0.36, minZ: zLo, maxZ: zHi });
  }
  // 2 terrace end braziers near North & South overlook corners
  addStandingBrazier(b, brazierSpots, G.TERRACE_X + 1.45, ly, G.Z_S + 1.45, 1.05, colliders);
  addStandingBrazier(b, brazierSpots, G.TERRACE_X + 1.45, ly, G.Z_N - 1.45, 1.05, colliders);

  // Grand central descending staircase: 12 exact 0.18 m risers = 11 intermediate treads spanning -27.52 -> -32.32!
  // (Zero topY=0 coplanar box — the 12th riser drops cleanly onto the y=0 main flagstone floor!)
  const dscLen = G.TERRACE_X - G.DSC_X1; // 4.80
  const dscTreads = 11;
  const dscTW = dscLen / dscTreads;
  for (let i = 0; i < dscTreads; i++) {
    const xHi = G.TERRACE_X - i * dscTW;
    const xLo = xHi - dscTW;
    const topY = G.LAND_Y - (i + 1) * 0.18; // 1.98 down to 0.18
    const xc = (xHi + xLo) * 0.5;
    b.ghStone.addBox(xc, (topY - 0.04) * 0.5, zc, dscTW + 0.005, topY + 0.04, G.DSC_HW * 2, 0, 2.0, 0);
    b.dressed.addBox(xc - 0.015, topY - 0.025, zc, dscTW + 0.035, 0.05, G.DSC_HW * 2 - 0.02, 0, 2.0, 0.008);
    // Cascading 2.0 m crimson runner
    const rw = 1.00;
    b.ghCarpet.addQuad(
      [xHi, topY + 0.010, zc - rw], [xLo, topY + 0.010, zc - rw],
      [xLo, topY + 0.010, zc + rw], [xHi, topY + 0.010, zc + rw],
      [0, 1, 0], [[0, i * 0.30], [0, (i + 1) * 0.30], [1, (i + 1) * 0.30], [1, i * 0.30]],
    );
    b.ghCarpet.addQuad(
      [xLo - 0.036, topY - 0.18, zc - rw], [xLo - 0.036, topY - 0.18, zc + rw],
      [xLo - 0.036, topY, zc + rw], [xLo - 0.036, topY, zc - rw],
      [-1, 0, 0], [[0, 0], [1, 0], [1, 0.16], [0, 0.16]],
    );
    b.brass.addStrut([xLo - 0.032, topY - 0.164, zc - rw - 0.04], [xLo - 0.032, topY - 0.164, zc + rw + 0.04], 0.013, 0.013, 6);
  }
  // Heavy sloped stone cheek-walls flanking the descending staircase + bottom newel piers & braziers!
  for (const zs of [-1, 1]) {
    const cz = zc + zs * (G.DSC_HW + 0.22);
    const chW = 0.22;
    const yTopE = ly + 1.06, yTopW = 1.06;
    b.ghStone.addQuad([G.TERRACE_X, 0, cz - chW], [G.DSC_X1, 0, cz - chW], [G.DSC_X1, yTopW, cz - chW], [G.TERRACE_X, yTopE, cz - chW], [0, 0, -1]);
    b.ghStone.addQuad([G.TERRACE_X, 0, cz + chW], [G.DSC_X1, 0, cz + chW], [G.DSC_X1, yTopW, cz + chW], [G.TERRACE_X, yTopE, cz + chW], [0, 0, 1]);
    b.dressed.addStrut([G.TERRACE_X, yTopE, cz], [G.DSC_X1, yTopW, cz], 0.22, 0.22, 4);
    b.dressed.addBox(G.DSC_X1 - 0.12, 0.62, cz, 0.56, 1.28, 0.56, 0, 1.4, 0.02);
    addStandingBrazier(b, brazierSpots, G.DSC_X1 - 0.12, 1.26, cz, 1.02);
    colliders.push({ type: 'box', minX: G.DSC_X1 - 0.36, maxX: G.TERRACE_X + 0.18, minZ: cz - 0.28, maxZ: cz + 0.28 });
  }

  // =========================================================================
  // 5. 8 OCTAGONAL ARCADE PILLARS, ARCHES & 6 HAMMERBEAM TIMBER ROOF TRUSSES
  // =========================================================================
  const pillarXs = G.BAYS.slice(1, 5); // [-30.56, -36.80, -43.04, -49.28]
  for (const zs of [-1, 1]) {
    const pz = zc + zs * G.AISLE_OFFSET;
    const wz = zs < 0 ? G.Z_S : G.Z_N;
    for (const px of pillarXs) {
      // Colossal octagonal ashlar arcade column (sunk -0.04 into floor)
      b.dressed.addLathe(px, -0.04, pz, [
        [0.86, 0], [0.86, 0.38], [0.72, 0.58], [0.62, 0.82],
        [0.62, 6.05], [0.78, 6.38], [0.88, 6.58], [0.64, 6.72],
        [0.60, 10.15], [0.76, 10.45],
      ], 8, { smooth: false });
      // Embedded brass banding collar (inner radius 0.52 < shaft 0.62 -> zero floating lip!)
      b.brass.addLathe(px, 3.45, pz, [[0.52, 0], [0.67, 0.045], [0.67, 0.095], [0.52, 0.14]], 12, { smooth: true, capTop: false, capBottom: false });
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.72 });
      // Transverse pointed arch tying arcade pillar to outer aisle wall
      const midZ = (pz + wz) * 0.5;
      const aHW = Math.abs(wz - pz) * 0.5;
      b.dressed.addSweptTube(
        samplePointedArch(aHW, 6.45, 2.15, 12, 0.86).map(([u, y]) => [px, y, midZ + u]),
        0.24, { sides: 6 },
      );
    }
    // Longitudinal pointed arcade arches connecting all 5 bays (x = -24.32 -> -55.52)
    for (let bi = 0; bi < 5; bi++) {
      const mx = (G.BAYS[bi] + G.BAYS[bi + 1]) * 0.5;
      const bhw = (G.BAYS[bi] - G.BAYS[bi + 1]) * 0.5;
      b.dressed.addSweptTube(
        samplePointedArch(bhw, 6.45, 2.55, 16, 0.86).map(([u, y]) => [mx + u, y, pz]),
        0.28, { sides: 6 },
      );
    }
  }
  // 6 Monumental Dark-Oak Hammerbeam Roof Trusses (Westminster-Hall dark-fantasy silhouette!)
  for (const tx of G.BAYS) {
    for (const zs of [-1, 1]) {
      const wz = zc + zs * G.HW;
      const pz = zc + zs * G.AISLE_OFFSET;
      const hz = zc + zs * 2.75; // cantilevered hammerbeam tip
      // Steep principal rafter following roof pitch from outer eave to ridge apex
      b.wood.addStrut([tx, G.EAVE_Y - 0.15, wz], [tx, G.APEX_Y - 0.15, zc], 0.24, 0.22, 4);
      // Horizontal cantilevered hammerbeam & aisle tie-beam
      b.wood.addStrut([tx, 10.15, wz], [tx, 10.15, hz], 0.22, 0.20, 4);
      // Curved arched lower brace springing from arcade column (y=7.2) to hammerbeam tip (y=10.15)
      const bracePts = Array.from({ length: 10 }, (_, i) => {
        const t = i / 9;
        const ang = Math.PI * 0.5 * t;
        return [tx, 7.25 + Math.sin(ang) * 2.90, pz - zs * (1.0 - Math.cos(ang)) * (G.AISLE_OFFSET - 2.75)];
      });
      b.wood.addSweptTube(bracePts, 0.17, { sides: 4 });
      // Vertical hammer post rising from hammerbeam tip up to principal rafter
      b.wood.addStrut([tx, 10.15, hz], [tx, hallRoofY(hz) - 0.15, hz], 0.19, 0.19, 4);
      // Brass boss finial capping the cantilevered hammerbeam tip
      b.brass.addLathe(tx, 9.88, hz, [[0.03, 0], [0.18, 0.16], [0.12, 0.28]], 8, { smooth: true });
    }
    // High horizontal collar beam & sweeping central timber arch + vertical king post
    b.wood.addStrut([tx, 13.65, zc - 3.65], [tx, 13.65, zc + 3.65], 0.20, 0.20, 4);
    b.wood.addSweptTube(
      samplePointedArch(2.75, 10.15, 3.45, 14, 0.80).map(([u, y]) => [tx, y, zc + u]),
      0.16, { sides: 4 },
    );
    b.wood.addStrut([tx, 13.65, zc], [tx, G.APEX_Y - 0.18, zc], 0.18, 0.18, 4);
  }

  // =========================================================================
  // 6. HIGH THRONE DAIS (5 risers, y = 0 -> 0.90) & SCULPTED GOTHIC HIGH THRONE
  // =========================================================================
  const dy = G.DAIS_Y;
  // Dais platform slab (x = -55.52 -> -50.60, z = -16.80 -> -7.60)
  b.ghFloor.addQuad(
    [G.X1, dy, zc - G.DAIS_HW], [G.DAIS_X1, dy, zc - G.DAIS_HW],
    [G.DAIS_X1, dy, zc + G.DAIS_HW], [G.X1, dy, zc + G.DAIS_HW],
    [0, 1, 0], [[0, 0], [1.4, 0], [1.4, 4.4], [0, 4.4]],
  );
  // 4 intermediate broad stone treads (5 exact 0.18 m risers from y=0.00 -> y=0.90!)
  const dTreads = 4;
  const dTW = (G.DAIS_X0 - G.DAIS_X1) / dTreads; // 0.50
  for (let i = 0; i < dTreads; i++) {
    const xHi = G.DAIS_X0 - i * dTW;
    const xLo = xHi - dTW;
    const topY = (i + 1) * 0.18; // 0.18, 0.36, 0.54, 0.72
    const xc = (xHi + xLo) * 0.5;
    b.ghStone.addBox(xc, (topY - 0.04) * 0.5, zc, dTW + 0.005, topY + 0.04, G.DAIS_HW * 2, 0, 2.0, 0);
    b.dressed.addBox(xc + 0.015, topY - 0.025, zc, dTW + 0.035, 0.05, G.DAIS_HW * 2 - 0.02, 0, 2.0, 0.008);
    b.ghCarpet.addQuad(
      [xHi, topY + 0.010, zc - 1.15], [xLo, topY + 0.010, zc - 1.15],
      [xLo, topY + 0.010, zc + 1.15], [xHi, topY + 0.010, zc + 1.15],
      [0, 1, 0], [[0, i * 0.3], [0, (i + 1) * 0.3], [1, (i + 1) * 0.3], [1, i * 0.3]],
    );
  }
  // Riser facade of top platform at x = -50.60 + side curbs with colliders
  b.ghStone.addQuad([G.DAIS_X1, 0.72, zc - G.DAIS_HW], [G.DAIS_X1, 0.72, zc + G.DAIS_HW], [G.DAIS_X1, dy, zc + G.DAIS_HW], [G.DAIS_X1, dy, zc - G.DAIS_HW], [1, 0, 0]);
  b.ghCarpet.addQuad([G.X1 + 0.6, dy + 0.010, zc - 1.15], [G.DAIS_X1, dy + 0.010, zc - 1.15], [G.DAIS_X1, dy + 0.010, zc + 1.15], [G.X1 + 0.6, dy + 0.010, zc + 1.15], [0, 1, 0], [[0, 0], [0, 2.4], [1, 2.4], [1, 0]]);
  for (const zs of [-1, 1]) {
    const cz = zc + zs * (G.DAIS_HW + 0.16);
    b.dressed.addBox((G.X1 + G.DAIS_X0) * 0.5, dy * 0.5 + 0.10, cz, G.DAIS_X0 - G.X1, dy + 0.24, 0.32, 0, 2.0, 0.02);
    colliders.push({ type: 'box', minX: G.X1, maxX: G.DAIS_X0 + 0.1, minZ: cz - 0.20, maxZ: cz + 0.20 });
    // 4 grand flaming iron cauldrons framing the Throne Dais!
    addStandingBrazier(b, brazierSpots, G.DAIS_X0 + 0.65, 0, zc + zs * 3.35, 1.25, colliders);
    addStandingBrazier(b, brazierSpots, -52.85, dy, zc + zs * 2.55, 1.28, colliders);
  }

  // Sculpted Empty Gothic High Throne («Престол Пепла и Клятв») at (-53.65, 0.90, -12.20)
  const tx = -53.65;
  b.dressed.addBox(tx + 0.10, dy + 0.16, zc, 2.45, 0.36, 2.65, 0, 1.8, 0.025); // stepped plinth
  b.dressed.addBox(tx, dy + 0.62, zc, 1.48, 0.58, 1.72, 0, 1.6, 0.02);         // stone seat block
  b.velvet.addBox(tx + 0.12, dy + 0.95, zc, 1.12, 0.14, 1.24, 0, 1.0, 0.02);   // crimson velvet seat cushion
  b.dressed.addBox(tx - 0.56, dy + 2.45, zc, 0.38, 3.65, 1.78, 0, 1.8, 0.025); // tall carved stone backrest
  b.velvet.addBox(tx - 0.35, dy + 2.15, zc, 0.08, 2.35, 1.16, 0, 1.0, 0.012);  // draped crimson velvet backrest
  // Heavy armrests with bronze finials
  for (const zs of [-1, 1]) {
    b.dressed.addBox(tx + 0.08, dy + 1.18, zc + zs * 0.72, 1.38, 0.56, 0.24, 0, 1.4, 0.02);
    b.brass.addLathe(tx + 0.72, dy + 1.46, zc + zs * 0.72, [[0.08, 0], [0.11, 0.08], [0.02, 0.20]], 10, { smooth: true });
    // Flanking spire pinnacles & canopy corner columns
    b.dressed.addLathe(tx + 0.58, dy + 0.34, zc + zs * 1.08, [[0.14, 0], [0.12, 4.10], [0.18, 4.35]], 8, { smooth: false });
    b.dressed.addLathe(tx - 0.68, dy + 0.34, zc + zs * 1.08, [[0.16, 0], [0.14, 4.10], [0.20, 4.35]], 8, { smooth: false });
    b.dressed.addLathe(tx + 0.58, dy + 4.68, zc + zs * 1.08, [[0.18, 0], [0.09, 0.72], [0.01, 1.28]], 4, { smooth: false });
  }
  // Pointed Gothic baldachin canopy spire rising to y = 7.4 m (clear of the central West lancet sill y = 6.4!)
  b.dressed.addSweptTube(
    samplePointedArch(1.08, dy + 4.15, 1.35, 12, 0.88).map(([u, y]) => [tx + 0.58, y, zc + u]),
    0.13, { sides: 6 },
  );
  b.dressed.addBox(tx - 0.05, dy + 4.55, zc, 1.48, 0.32, 2.38, 0, 1.6, 0.02);
  b.dressed.addLathe(tx - 0.05, dy + 4.70, zc, [[1.05, 0], [0.58, 0.78], [0.18, 1.45], [0.02, 1.85]], 4, { smooth: false });
  b.brass.addLathe(tx - 0.05, dy + 6.50, zc, [[0.06, 0], [0.09, 0.08], [0.01, 0.24]], 8, { smooth: true });
  colliders.push({ type: 'box', minX: tx - 1.18, maxX: tx + 1.38, minZ: zc - 1.38, maxZ: zc + 1.38 });

  // =========================================================================
  // 7. BANQUET TABLES, ROYAL TAPESTRIES (1.36:1) & MEDIEVAL AISLE PROPS
  // =========================================================================
  addBanquetTable(b, candleSpots, colliders, -46.4, -34.0, zc - 3.15, rng);
  addBanquetTable(b, candleSpots, colliders, -46.4, -34.0, zc + 3.15, rng);

  // 8 Grand Royal Heraldic Tapestries (exact 1.362:1 landscape ratio matching cropped gh_banner.png!)
  addRoyalTapestry(b, G.X0 - 0.16, 8.85, zc - 5.45, '-X', 2.90);
  addRoyalTapestry(b, G.X0 - 0.16, 8.85, zc + 5.45, '-X', 2.90);
  addRoyalTapestry(b, G.X1 + 0.18, 6.20, zc - 2.95, '+X', 2.55);
  addRoyalTapestry(b, G.X1 + 0.18, 6.20, zc + 2.95, '+X', 2.55);
  addRoyalTapestry(b, -33.68, 2.75, G.Z_N - 0.16, '-Z', 2.60);
  addRoyalTapestry(b, -33.68, 2.75, G.Z_S + 0.16, '+Z', 2.60);
  addRoyalTapestry(b, -52.40, 2.75, G.Z_N - 0.16, '-Z', 2.60);
  addRoyalTapestry(b, -52.40, 2.75, G.Z_S + 0.16, '+Z', 2.60);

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
  // 8. WALKABLE DESCENDING CRYPT STAIRWELL («Спуск в Крипту», z = -3.20 -> +3.60)
  //    + 6 m torchlit recessed stone sarcophagus vault vista beyond bars!
  // =========================================================================
  const cxc = G.CRYPT_XC;
  const chw = G.CRYPT_HW;
  const cy = G.CRYPT_Y; // -1.80
  const cLen = G.CRYPT_Z1 - G.CRYPT_Z0; // 4.00
  // 9 intermediate rough-hewn stone treads (10 exact 0.18 m risers from y=0.00 -> y=-1.80!)
  const cTreads = 9;
  const cTW = cLen / cTreads;
  for (let i = 0; i < cTreads; i++) {
    const zLo = G.CRYPT_Z0 + i * cTW;
    const zHi = zLo + cTW;
    const topY = -(i + 1) * 0.18; // -0.18 down to -1.62
    const zm = (zLo + zHi) * 0.5;
    const h = topY - (cy - 0.06);
    b.ghCryptStone.addBox(cxc, cy - 0.06 + h * 0.5, zm, chw * 2, h, cTW + 0.005, 0, 1.8, 0.008);
    b.dressed.addBox(cxc, topY - 0.025, zm + 0.015, chw * 2 - 0.04, 0.05, cTW + 0.03, 0, 1.8, 0.008);
  }
  // Crypt landing floor (z = 0.80 -> 3.60) + recessed vault vista floor (z = 3.60 -> 9.60) at y = -1.80
  const vhw = 2.80;
  b.ghCryptStone.addQuad([cxc - chw, cy, G.CRYPT_Z1], [cxc + chw, cy, G.CRYPT_Z1], [cxc + chw, cy, G.CRYPT_Z_GATE], [cxc - chw, cy, G.CRYPT_Z_GATE], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 1.2], [0, 1.2]]);
  b.ghCryptStone.addQuad([cxc - vhw, cy, G.CRYPT_Z_GATE], [cxc + vhw, cy, G.CRYPT_Z_GATE], [cxc + vhw, cy, G.CRYPT_Z_FAR], [cxc - vhw, cy, G.CRYPT_Z_FAR], [0, 1, 0], [[0, 0], [2.4, 0], [2.4, 2.6], [0, 2.6]]);

  // Stairwell & landing side walls + descending barrel vault + exterior shell down to -32!
  const cArch = samplePointedArch(chw, 0, 1.50, 12, 0.82);
  const cExtT = 0.72;
  for (const xs of [-1, 1]) {
    const wx = cxc + xs * chw;
    // Sloped stair walls (z = -3.20 -> 0.80)
    b.ghCryptStone.addQuad([wx, cy - 0.2, G.CRYPT_Z1], [wx, -0.2, G.CRYPT_Z0], [wx, 3.60, G.CRYPT_Z0], [wx, cy + 3.60, G.CRYPT_Z1], [-xs, 0, 0], [[0, 0], [1.6, 0], [1.6, 1.5], [0, 1.5]]);
    // Stepped handrail along descent
    b.dressed.addStrut([wx - xs * 0.10, 0.94, G.CRYPT_Z0], [wx - xs * 0.10, cy + 0.94, G.CRYPT_Z1], 0.055, 0.055, 6);
    // Landing side walls (z = 0.80 -> 3.60)
    b.ghCryptStone.addQuad([wx, cy, G.CRYPT_Z_GATE], [wx, cy, G.CRYPT_Z1], [wx, cy + 3.60, G.CRYPT_Z1], [wx, cy + 3.60, G.CRYPT_Z_GATE], [-xs, 0, 0], [[0, 0], [1.2, 0], [1.2, 1.5], [0, 1.5]]);
    // Vista chamber side walls (z = 3.60 -> 9.60, wider vhw = 2.80)
    const vwx = cxc + xs * vhw;
    b.ghCryptStone.addQuad([vwx, cy, G.CRYPT_Z_FAR], [vwx, cy, G.CRYPT_Z_GATE], [vwx, cy + 3.60, G.CRYPT_Z_GATE], [vwx, cy + 3.60, G.CRYPT_Z_FAR], [-xs, 0, 0]);
    b.ghCryptStone.addQuad([wx, cy, G.CRYPT_Z_GATE], [vwx, cy, G.CRYPT_Z_GATE], [vwx, cy + 3.60, G.CRYPT_Z_GATE], [wx, cy + 3.60, G.CRYPT_Z_GATE], [0, 0, 1]);
    // Solid exterior masonry enclosure plunging to -32 + pitched slate hood
    const ewx = cxc + xs * (vhw + cExtT);
    b.ghStone.addQuad([ewx, G.ABYSS_Y, G.CRYPT_Z_FAR + cExtT], [ewx, G.ABYSS_Y, G.CRYPT_Z0], [ewx, 4.10, G.CRYPT_Z0], [ewx, 4.10, G.CRYPT_Z_FAR + cExtT], [xs, 0, 0]);
    b.ghRoofSlate.addQuad([ewx, 4.10, G.CRYPT_Z_FAR + cExtT], [ewx, 4.10, G.CRYPT_Z0], [cxc, 5.75, G.CRYPT_Z0], [cxc, 5.75, G.CRYPT_Z_FAR + cExtT], [xs * 0.65, 0.76, 0]);
  }
  for (let i = 0; i < cArch.length - 1; i++) {
    const [ua, ya] = cArch[i], [ub, yb] = cArch[i + 1];
    b.ghCryptStone.addQuad([cxc + ua, 3.60 + ya, G.CRYPT_Z0], [cxc + ub, 3.60 + yb, G.CRYPT_Z0], [cxc + ub, cy + 3.60 + yb, G.CRYPT_Z1], [cxc + ua, cy + 3.60 + ya, G.CRYPT_Z1], [0, -1, 0]);
    b.ghCryptStone.addQuad([cxc + ua, cy + 3.60 + ya, G.CRYPT_Z1], [cxc + ub, cy + 3.60 + yb, G.CRYPT_Z1], [cxc + ub, cy + 3.60 + yb, G.CRYPT_Z_GATE], [cxc + ua, cy + 3.60 + ya, G.CRYPT_Z_GATE], [0, -1, 0]);
  }
  // Flat dark vaulted vista ceiling + far catacomb wall + exterior North gable cap
  b.ghCryptStone.addQuad([cxc - vhw, cy + 3.60, G.CRYPT_Z_GATE], [cxc + vhw, cy + 3.60, G.CRYPT_Z_GATE], [cxc + vhw, cy + 3.60, G.CRYPT_Z_FAR], [cxc - vhw, cy + 3.60, G.CRYPT_Z_FAR], [0, -1, 0]);
  b.ghCryptStone.addQuad([cxc - vhw, cy, G.CRYPT_Z_FAR], [cxc + vhw, cy, G.CRYPT_Z_FAR], [cxc + vhw, cy + 3.60, G.CRYPT_Z_FAR], [cxc - vhw, cy + 3.60, G.CRYPT_Z_FAR], [0, 0, -1]);
  b.ghStone.addQuad([cxc - vhw - cExtT, G.ABYSS_Y, G.CRYPT_Z_FAR + cExtT], [cxc + vhw + cExtT, G.ABYSS_Y, G.CRYPT_Z_FAR + cExtT], [cxc + vhw + cExtT, 4.10, G.CRYPT_Z_FAR + cExtT], [cxc - vhw - cExtT, 4.10, G.CRYPT_Z_FAR + cExtT], [0, 0, 1]);
  b.ghStone.addTri([cxc - vhw - cExtT, 4.10, G.CRYPT_Z_FAR + cExtT], [cxc + vhw + cExtT, 4.10, G.CRYPT_Z_FAR + cExtT], [cxc, 5.75, G.CRYPT_Z_FAR + cExtT], [0, 0, 1]);

  // Transverse ribs + flickering landing sconces
  b.dressed.addSweptTube(cArch.map(([u, y]) => [cxc + u, 2.70 + y, -1.20]), 0.095, { sides: 6 });
  b.dressed.addSweptTube(cArch.map(([u, y]) => [cxc + u, cy + 3.60 + y, G.CRYPT_Z1]), 0.11, { sides: 6 });
  addVaultLantern(b, lanternAnchors, cxc, cy + 5.05, 2.20, 1.35, 0.92);

  // Heavy lowered & padlocked wrought-iron Crypt Portcullis at z = +3.60
  const zg = G.CRYPT_Z_GATE;
  const cArchY = (u) => cy + 3.60 + 1.50 * pointedArchY(Math.min(1, Math.abs(u) / chw), 0.82);
  for (let i = -5; i <= 5; i++) {
    const u = (i / 5.5) * chw;
    b.iron.addStrut([cxc + u, cy, zg], [cxc + u, cArchY(u) - 0.04, zg], 0.028, 0.028, 6);
  }
  for (const hy of [cy + 0.58, cy + 1.48, cy + 2.38, cy + 3.25]) {
    b.iron.addBox(cxc, hy, zg, chw * 2 - 0.04, 0.06, 0.05, 0, 1.2, 0.006);
  }
  // Framed brass plaque & heavy iron padlock on the Crypt gate
  b.iron.addBox(cxc, cy + 1.52, zg - 0.04, 0.62, 0.28, 0.03, 0, 1.0, 0.008);
  b.brass.addBox(cxc, cy + 1.52, zg - 0.055, 0.52, 0.20, 0.02, 0, 1.0, 0.006);
  b.iron.addBox(cxc, cy + 1.18, zg - 0.05, 0.12, 0.16, 0.07, 0, 1.0, 0.012);

  // Torchlit recessed Crypt vista beyond the bars: 2 squat Norman pillars + carved stepped sarcophagus + 2 braziers!
  for (const xs of [-1, 1]) {
    b.dressed.addLathe(cxc + xs * 1.95, cy - 0.02, 6.20, [
      [0.44, 0], [0.44, 0.28], [0.34, 0.42], [0.34, 3.10], [0.48, 3.45], [0.50, 3.62],
    ], 10, { smooth: false });
    addStandingBrazier(b, brazierSpots, cxc + xs * 1.55, cy, 7.20, 0.92);
  }
  b.dressed.addBox(cxc, cy + 0.14, 7.15, 1.72, 0.32, 2.85, 0, 1.6, 0.02); // stepped plinth
  b.ghCryptStone.addBox(cxc, cy + 0.64, 7.15, 1.18, 0.72, 2.38, 0, 1.6, 0.025); // stone sarcophagus chest
  b.dressed.addBox(cxc, cy + 1.08, 7.15, 1.32, 0.20, 2.52, 0, 1.6, 0.03); // chamfered stone lid
  b.iron.addBox(cxc, cy + 1.20, 7.15, 0.16, 0.05, 1.65, 0, 1.0, 0.008); // forged iron sword relief resting on lid
  b.iron.addBox(cxc, cy + 1.20, 6.65, 0.56, 0.05, 0.12, 0, 1.0, 0.008);

  return { brazierSpots };
}
