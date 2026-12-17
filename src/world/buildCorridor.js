import { ARCH } from '../config.js';
import { pointedArchY, samplePointedArch } from '../utils/archMath.js';

// Shared Grand East-West Connecting Corridor («Галерея Сводов») dimensions
export const CORR = {
  X_MIN: -14.80,
  X_MAX: 14.80,
  Z_N: -10.20,
  Z_S: -14.20,
  Z_MID: -12.20,
  HALF_D: 2.00,
  SPRING_Y: 5.05,
  VAULT_RISE: 1.95, // apex = 7.00 m
  BAYS: [-14.80, -10.60, -6.40, -2.20, 2.20, 6.40, 10.60, 14.80],
  // North vestibule (connects Hall 1 portal z=-8.78 -> corridor z=-10.20; clears swung-open oak doors!)
  NVEST_Z0: -8.78,
  NVEST_HW: 1.56,
  // South portal throat (connects corridor z=-14.20 -> Conservatory z=-15.40)
  STHROAT_Z1: -15.40,
  STHROAT_HW: 1.52,
  PORTAL_SPRING: 3.88,
  PORTAL_RISE: 0.95, // apex = 4.83 m (fits cleanly beneath CORR.SPRING_Y = 5.05!)
  // Interior arched viewing windows bridging corridor z=-14.20 <-> Conservatory z=-15.40
  VIEW_WIN_XS: [-4.30, 4.30],
  VIEW_WIN_HW: 1.18,
  VIEW_WIN_YBOT: 1.46,
  VIEW_WIN_SPRING: 3.55,
  VIEW_WIN_RISE: 1.12, // apex = 4.67 m
};

export function corrVaultY(z) {
  const u = Math.min(1, Math.abs(z - CORR.Z_MID) / CORR.HALF_D);
  return CORR.SPRING_Y + CORR.VAULT_RISE * pointedArchY(u, 0.86);
}

export function portalArchY(x, hw) {
  const u = Math.min(1, Math.abs(x) / hw);
  return CORR.PORTAL_SPRING + CORR.PORTAL_RISE * pointedArchY(u, 0.78);
}

/**
 * Helper: suspended Gothic forged-iron & brass octagonal gallery lantern.
 */
function addGalleryLantern(b, x, topY, z, rodLen, lanternAnchors, scale = 1.0) {
  const lTop = topY - rodLen;
  const lBot = lTop - 0.40 * scale;
  const lR = 0.145 * scale;
  if (rodLen > 0.02) {
    b.iron.addStrut([x, topY, z], [x, lTop + 0.12 * scale, z], 0.013 * scale, 0.013 * scale, 6);
  }
  b.iron.addLathe(x, lBot - 0.06 * scale, z, [
    [0.012 * scale, 0], [0.06 * scale, 0.04 * scale], [lR, 0.06 * scale], [lR * 0.88, 0.09 * scale],
  ], 8, { smooth: false, capTop: true });
  b.iron.addLathe(x, lTop, z, [
    [lR * 1.28, 0], [lR * 0.78, 0.09 * scale], [0.026 * scale, 0.15 * scale],
  ], 8, { smooth: false, capTop: true });
  b.brass.addLathe(x, lTop - 0.015 * scale, z, [
    [lR * 1.18, 0], [lR * 1.28, 0.015 * scale], [lR * 1.18, 0.03 * scale],
  ], 8, { smooth: false, capTop: false, capBottom: false });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.brass.addStrut(
      [x + Math.cos(a) * lR * 0.88, lBot + 0.015 * scale, z + Math.sin(a) * lR * 0.88],
      [x + Math.cos(a) * lR * 1.06, lTop + 0.01 * scale, z + Math.sin(a) * lR * 1.06],
      0.008 * scale, 0.008 * scale, 5
    );
  }
  b.wax.addLathe(x, lBot + 0.03 * scale, z, [
    [0.034 * scale, 0], [0.036 * scale, 0.11 * scale], [0.028 * scale, 0.15 * scale],
  ], 8, { smooth: true });
  lanternAnchors.push([x, lBot + 0.26 * scale, z]);
}

/**
 * Helper: twin aligned triple-lancet Gothic tracery inside a pointed window opening (ZERO floating arches!).
 * Vertical mullions sit at exact sub-arch spring points u = ±hw/3 and run straight from yBot up to the main arch!
 */
export function addAlignedLancetTracery(b, at, hw, yBot, springY, rise, glassDepth, isClear = false) {
  const glassBuilder = isClear ? b.clearGlass : b.glass;
  const frameBuilder = isClear ? b.consVerdigris : b.iron;
  const steps = 14;
  const archPts = samplePointedArch(hw, springY, rise, steps, 0.88);
  const archYAt = (u) => springY + rise * pointedArchY(Math.min(1, Math.abs(u) / hw), 0.88);

  // Fill pointed arch window opening cleanly with glass quads (no overflow into masonry!)
  const nIn = [
    at(0, yBot, 1)[0] - at(0, yBot, 0)[0],
    0,
    at(0, yBot, 1)[2] - at(0, yBot, 0)[2],
  ];
  for (let i = 0; i < archPts.length - 1; i++) {
    const [ua, ya] = archPts[i];
    const [ub, yb] = archPts[i + 1];
    const u0 = (ua + hw) / (hw * 2), u1 = (ub + hw) / (hw * 2);
    const v0 = (ya - yBot) / (springY + rise - yBot);
    const v1 = (yb - yBot) / (springY + rise - yBot);
    glassBuilder.addQuad(
      at(ua, yBot, glassDepth), at(ub, yBot, glassDepth),
      at(ub, yb, glassDepth), at(ua, ya, glassDepth),
      nIn, [[u0, 0], [u1, 0], [u1, v1], [u0, v0]]
    );
  }

  // Outer perimeter iron/verdigris frame & two horizontal transoms (mid + exact spring line!)
  const midY = yBot + (springY - yBot) * 0.50;
  frameBuilder.addStrut(at(-hw, yBot + 0.02, glassDepth), at(hw, yBot + 0.02, glassDepth), 0.032, 0.032, 6);
  frameBuilder.addStrut(at(-hw, midY, glassDepth), at(hw, midY, glassDepth), 0.026, 0.026, 6);
  frameBuilder.addStrut(at(-hw, springY, glassDepth), at(hw, springY, glassDepth), 0.028, 0.028, 6);
  for (const s of [-1, 1]) {
    frameBuilder.addStrut(at(s * hw, yBot, glassDepth), at(s * hw, springY, glassDepth), 0.034, 0.034, 6);
  }

  // Two primary vertical mullions at EXACT ±hw/3 — meeting the 3 sub-arch spring cusps with zero gap!
  const third = (hw * 2) / 3;
  for (const mu of [-hw + third, hw - third]) {
    frameBuilder.addStrut(at(mu, yBot, glassDepth), at(mu, archYAt(mu) - 0.02, glassDepth), 0.028, 0.028, 6);
  }
  // Three equal sub-lancet pointed arches whose ends rest squarely on [-hw, -hw/3, +hw/3, +hw] at y = springY!
  const subHW = third * 0.5;
  const subRise = Math.min(rise * 0.52, archYAt(hw - third) - springY - 0.02);
  if (subRise > 0.14) {
    for (const sc of [-hw + subHW, 0, hw - subHW]) {
      const subA = samplePointedArch(subHW, springY, subRise, 8, 0.90)
        .map(([u, y]) => at(sc + u, Math.min(y, archYAt(sc + u) - 0.02), glassDepth));
      b.iron.addSweptTube(subA, 0.020, { sides: 6 });
    }
  }
  // Main outer pointed archivolt sash
  const outerTube = archPts.map(([u, y]) => at(u, y, glassDepth));
  frameBuilder.addSweptTube(outerTube, 0.038, { sides: 8, smooth: true });
  // Upper tracery oculus ring centered cleanly above the middle sub-arch and touching the main arch!
  const ocuR = Math.min(subHW * 0.68, (rise - subRise) * 0.44);
  if (ocuR > 0.10) {
    const ocuY = springY + subRise + ocuR + 0.01;
    const ocuPts = Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return at(Math.cos(a) * ocuR, ocuY + Math.sin(a) * ocuR, glassDepth);
    });
    frameBuilder.addSweptTube(ocuPts, 0.022, { sides: 6, closed: true, smooth: true });
  }
}

/**
 * Helper: build a corridor bay wall along Z = zWall spanning [x0, x1] with an optional pointed-arch window opening,
 * full solid dressed-stone reveal cheeks, sill, and arched soffit!
 * `inZ` is +1 for South wall (faces North +Z into corridor), -1 for North wall (faces South -Z into corridor).
 */
function buildWallBayWithWindow(b, x0, x1, zWall, inZ, topY, win = null) {
  const uvS = 2.6;
  const addSolidStrip = (xa, xb, ya, yb) => {
    if (xb - xa < 1e-4 || yb - ya < 1e-4) return;
    b.corrStone.addQuad(
      [xa, ya, zWall], [xb, ya, zWall], [xb, yb, zWall], [xa, yb, zWall],
      [0, 0, inZ], [[xa / uvS, ya / uvS], [xb / uvS, ya / uvS], [xb / uvS, yb / uvS], [xa / uvS, yb / uvS]]
    );
  };

  const addExtStrip = (xa, xb, ya, yb, zb, oz) => {
    if (xb - xa < 1e-4 || yb - ya < 1e-4) return;
    b.corrStone.addQuad(
      [xb, ya, zb], [xa, ya, zb], [xa, yb, zb], [xb, yb, zb],
      [0, 0, oz], [[xb / uvS, ya / uvS], [xa / uvS, ya / uvS], [xa / uvS, yb / uvS], [xb / uvS, yb / uvS]]
    );
  };

  if (!win) {
    addSolidStrip(x0, x1, 0, topY);
    b.dressed.addBox((x0 + x1) * 0.5, 0.10, zWall + inZ * 0.05, x1 - x0, 0.20, 0.14, 0, 2.0, 0.018);
    b.dressed.addBox((x0 + x1) * 0.5, 1.30, zWall + inZ * 0.05, x1 - x0, 0.12, 0.14, 0, 2.0, 0.015);
    // Outward-facing solid exterior castle masonry + foundation skirt (prevents see-through backfaces from outside!)
    const outZ = -inZ;
    addExtStrip(x0, x1, -32.0, topY + 0.05, zWall + outZ * 0.56, outZ);
    return;
  }

  const { xc, hw, yBot, springY, rise, depth, isClear } = win;
  const wx0 = xc - hw, wx1 = xc + hw;
  const outZ = -inZ;
  const zBack = zWall + outZ * depth;
  // Left & right full-height wall piers + solid sill apron below window
  addSolidStrip(x0, wx0, 0, topY);
  addSolidStrip(wx1, x1, 0, topY);
  addSolidStrip(wx0, wx1, 0, yBot);
  if (!isClear) {
    // Solid outward-facing exterior piers, sill apron, and deep foundation skirt (fixes hollow walls seen through windows!)
    addExtStrip(x0, wx0, -32.0, topY + 0.05, zBack, outZ);
    addExtStrip(wx1, x1, -32.0, topY + 0.05, zBack, outZ);
    addExtStrip(wx0, wx1, -32.0, yBot, zBack, outZ);
    // Molded exterior eave cornice & lower water-table plinth + pointed stone window hood-mould
    b.dressed.addBox((x0 + x1) * 0.5, topY + 0.02, zBack + outZ * 0.05, x1 - x0 + 0.04, 0.22, 0.22, 0, 2.0, 0.02);
    b.dressed.addBox((x0 + x1) * 0.5, 0.08, zBack + outZ * 0.06, x1 - x0 + 0.04, 0.34, 0.22, 0, 2.0, 0.02);
    const extHood = samplePointedArch(hw + 0.12, springY, rise + 0.12, 12, 0.88)
      .map(([u, y]) => [xc + u, y, zBack + outZ * 0.06]);
    b.dressed.addSweptTube(extHood, 0.07, { sides: 8, smooth: true });
  }

  // Continuous plinth & sill dado across bay
  b.dressed.addBox((x0 + x1) * 0.5, 0.10, zWall + inZ * 0.05, x1 - x0, 0.20, 0.14, 0, 2.0, 0.018);
  b.dressed.addBox((x0 + wx0) * 0.5, 1.30, zWall + inZ * 0.05, wx0 - x0, 0.12, 0.14, 0, 2.0, 0.015);
  b.dressed.addBox((wx1 + x1) * 0.5, 1.30, zWall + inZ * 0.05, x1 - wx1, 0.12, 0.14, 0, 2.0, 0.015);

  // Spandrel masonry above pointed arch up to topY + recessed stone arch soffit
  const archPts = samplePointedArch(hw, springY, rise, 14, 0.88);
  for (let i = 0; i < archPts.length - 1; i++) {
    const [ua, ya] = archPts[i], [ub, yb] = archPts[i + 1];
    const xa = xc + ua, xb = xc + ub;
    b.corrStone.addQuad(
      [xa, ya, zWall], [xb, yb, zWall], [xb, topY, zWall], [xa, topY, zWall],
      [0, 0, inZ], [[xa / uvS, ya / uvS], [xb / uvS, yb / uvS], [xb / uvS, topY / uvS], [xa / uvS, topY / uvS]]
    );
    const xm = (ua + ub) * 0.5;
    b.dressed.addQuad(
      [xa, ya, zWall], [xa, ya, zBack], [xb, yb, zBack], [xb, yb, zWall],
      [-xm * 0.5, -1, 0], [[i * 0.2, 0], [i * 0.2, depth / 1.4], [(i + 1) * 0.2, depth / 1.4], [(i + 1) * 0.2, 0]]
    );
    // Exterior wall spandrel backing for exterior windows (so thickness never shows paper-thin from outside!)
    if (!isClear) {
      b.corrStone.addQuad(
        [xb, yb, zBack], [xa, ya, zBack], [xa, topY, zBack], [xb, topY, zBack],
        [0, 0, outZ], [[xb / uvS, yb / uvS], [xa / uvS, yb / uvS], [xa / uvS, topY / uvS], [xb / uvS, topY / uvS]]
      );
    }
  }
  // Vertical reveal cheeks & carved overhanging sill slab
  for (const s of [-1, 1]) {
    const jx = xc + s * hw;
    b.dressed.addQuad(
      [jx, yBot, zWall], [jx, yBot, zBack], [jx, springY, zBack], [jx, springY, zWall],
      [-s, 0, 0], [[0, 0], [depth / 1.4, 0], [depth / 1.4, (springY - yBot) / 1.4], [0, (springY - yBot) / 1.4]]
    );
    // Flanking aligned slender Gothic colonnette jamb shafts supporting the molded stone archivolt!
    b.dressed.addLathe(jx + s * 0.06, yBot, zWall + inZ * 0.06, [
      [0.10, 0], [0.10, 0.12], [0.068, 0.18], [0.068, springY - yBot - 0.10], [0.11, springY - yBot], [0.115, springY - yBot + 0.04],
    ], 12, { smooth: true, capTop: true });
  }
  b.dressed.addBox(xc, yBot - 0.05, (zWall + zBack) * 0.5, hw * 2 + 0.26, 0.14, depth + 0.22, 0, 1.8, 0.02);
  // Molded dressed-stone inner archivolt resting squarely on the ±(hw + 0.06) colonnette capitals!
  const hoodPts = samplePointedArch(hw + 0.06, springY + 0.02, rise + 0.08, 16, 0.88)
    .map(([u, y]) => [xc + u, y, zWall + inZ * 0.06]);
  b.dressed.addSweptTube(hoodPts, 0.075, { sides: 10, smooth: true });

  // Glaze the opening with aligned 3-lancet tracery (centered inside deep reveal for interior viewing windows)
  const gOff = isClear ? depth * 0.50 : depth * 0.72;
  const at = (u, y, d = 0) => [xc + u * inZ, y, zWall + outZ * d];
  addAlignedLancetTracery(b, at, hw - 0.01, yBot + 0.02, springY, rise - 0.01, gOff, isClear);
}

/**
 * Helper: build a monumentally framed antique oil painting on the corridor's North wall with twin candle sconces.
 */
function buildFramedPainting(b, matKey, cx, cy, zWall, w, h, candleSpots) {
  const hw = w * 0.5, hh = h * 0.5;
  const zFace = zWall - 0.055; // wall faces -Z into corridor
  // Dark-oak recessed backing board
  b.wood.addBox(cx, cy, zWall - 0.025, w + 0.24, h + 0.24, 0.05, 0, 1.5, 0.01);
  // Canvas quad facing -Z (u=0 right, u=1 left -> viewed from South looking North, left-to-right is -X -> +X!)
  b[matKey].addQuad(
    [cx - hw, cy - hh, zFace], [cx + hw, cy - hh, zFace],
    [cx + hw, cy + hh, zFace], [cx - hw, cy + hh, zFace],
    [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  // Deep molded carved oak outer frame + slim antique-brass inner fillet
  const fw = 0.11, fd = 0.075;
  b.wood.addBox(cx, cy - hh - fw * 0.5, zWall - fd * 0.5, w + fw * 2, fw, fd, 0, 1.4, 0.018);
  b.wood.addBox(cx, cy + hh + fw * 0.5, zWall - fd * 0.5, w + fw * 2, fw, fd, 0, 1.4, 0.018);
  b.wood.addBox(cx - hw - fw * 0.5, cy, zWall - fd * 0.5, fw, h, fd, 0, 1.4, 0.018);
  b.wood.addBox(cx + hw + fw * 0.5, cy, zWall - fd * 0.5, fw, h, fd, 0, 1.4, 0.018);
  const bw = 0.024, bd = 0.068;
  b.brass.addBox(cx, cy - hh - bw * 0.5, zWall - bd * 0.5, w + bw * 2, bw, bd, 0, 1.0, 0.005);
  b.brass.addBox(cx, cy + hh + bw * 0.5, zWall - bd * 0.5, w + bw * 2, bw, bd, 0, 1.0, 0.005);
  b.brass.addBox(cx - hw - bw * 0.5, cy, zWall - bd * 0.5, bw, h, bd, 0, 1.0, 0.005);
  b.brass.addBox(cx + hw + bw * 0.5, cy, zWall - bd * 0.5, bw, h, bd, 0, 1.0, 0.005);
  // Brass museum plaque centered below frame
  b.brass.addBox(cx, cy - hh - 0.19, zWall - 0.014, 0.34, 0.055, 0.018, 0, 1.0, 0.004);
  // Twin flanking wrought-iron Gothic candle sconces softly illuminating the painting
  for (const s of [-1, 1]) {
    const sx = cx + s * (hw + 0.30);
    const sy = cy - 0.10;
    b.iron.addBox(sx, sy, zWall - 0.018, 0.08, 0.24, 0.024, 0, 1.0, 0.006);
    b.iron.addSweptTube([
      [sx, sy - 0.02, zWall - 0.03],
      [sx, sy - 0.10, zWall - 0.14],
      [sx, sy - 0.04, zWall - 0.22],
    ], 0.014, { sides: 6 });
    b.brass.addLathe(sx, sy - 0.04, zWall - 0.22, [[0.018, 0], [0.058, 0.016], [0.052, 0.028]], 12, { smooth: true });
    candleSpots.push({ x: sx, y: sy - 0.012, z: zWall - 0.22, h: 0.17, r: 0.022, halo: 0.26 });
  }
}

/**
 * Helper: sculpted carved-oak Gothic gallery bench against the North wall (zWall faces -Z).
 */
function buildOakGalleryBench(b, cx, zWall, colliders) {
  const bz = zWall - 0.36;
  const w = 1.92, d = 0.56, h = 0.48;
  b.wood.addBox(cx, h - 0.03, bz, w, 0.06, d, 0, 1.6, 0.014);
  // Low carved backrest wainscot board hugging the wall dado
  b.wood.addBox(cx, h + 0.22, bz + d * 0.5 - 0.04, w - 0.08, 0.44, 0.06, 0, 1.6, 0.012);
  b.wood.addBox(cx, h + 0.46, bz + d * 0.5 - 0.04, w + 0.02, 0.055, 0.09, 0, 1.6, 0.012);
  // Twin shaped Gothic trestle end-legs & stretcher rail
  for (const s of [-1, 1]) {
    const lx = cx + s * (w * 0.5 - 0.14);
    b.wood.addBox(lx, h * 0.5 - 0.02, bz, 0.09, h - 0.04, d - 0.08, 0, 1.4, 0.012);
    b.wood.addBox(lx, 0.04, bz, 0.13, 0.08, d + 0.04, 0, 1.4, 0.014);
    b.wood.addBox(lx, h + 0.18, bz, 0.075, 0.34, d - 0.04, 0, 1.4, 0.014);
    b.brass.addLathe(lx, h + 0.36, bz - d * 0.5 + 0.05, [[0.028, 0], [0.038, 0.025], [0.012, 0.06]], 12, { smooth: true });
  }
  b.wood.addBox(cx, 0.18, bz, w - 0.28, 0.07, 0.07, 0, 1.4, 0.01);
  // Deep crimson velvet seat cushion resting softly on the oak bench
  b.velvet.addBox(cx, h + 0.028, bz - 0.02, w - 0.32, 0.052, d - 0.14, 0, 1.2, 0.018);
  colliders.push({ type: 'box', minX: cx - w * 0.5 - 0.06, maxX: cx + w * 0.5 + 0.06, minZ: bz - d * 0.5 - 0.06, maxZ: zWall });
}

/**
 * Helper: monumental sealed wrought-iron portcullis gate at corridor end (xEnd = ±14.80)
 * + deep 4.8 m vaulted vista extension glimpsing the next unbuilt castle wing!
 */
function buildSealedWingGate(b, xEnd, side, lanternAnchors) {
  // `side` = -1 for West end (inward normal +X, extension goes -X), +1 for East end (inward -X, extension +X)
  const inX = -side;
  const outX = side;
  const zc = CORR.Z_MID;
  const hw = 1.46;
  const springY = 3.32;
  const rise = 1.42; // apex = 4.74 m
  const depth = 0.62;
  const xBack = xEnd + outX * depth;
  const uvS = 2.6;

  // Flanking solid wall cheeks between z in [Z_S, zc-hw] and [zc+hw, Z_N] up to vault curve
  for (const zs of [-1, 1]) {
    const za = zs < 0 ? CORR.Z_S : zc + hw;
    const zb = zs < 0 ? zc - hw : CORR.Z_N;
    const sub = 4;
    for (let i = 0; i < sub; i++) {
      const z0 = za + (i / sub) * (zb - za), z1 = za + ((i + 1) / sub) * (zb - za);
      b.corrStone.addQuad(
        [xEnd, 0, z0], [xEnd, 0, z1], [xEnd, corrVaultY(z1), z1], [xEnd, corrVaultY(z0), z0],
        [inX, 0, 0], [[z0 / uvS, 0], [z1 / uvS, 0], [z1 / uvS, corrVaultY(z1) / uvS], [z0 / uvS, corrVaultY(z0) / uvS]]
      );
    }
    // Deep jamb reveal + aligned jamb column supporting the gate archivolt
    const jz = zc + zs * hw;
    b.dressed.addQuad(
      [xEnd, 0, jz], [xBack, 0, jz], [xBack, springY, jz], [xEnd, springY, jz],
      [0, 0, -zs]
    );
    b.dressed.addLathe(xEnd + inX * 0.08, 0, jz + zs * 0.10, [
      [0.22, 0], [0.22, 0.24], [0.16, 0.36], [0.16, springY - 0.18], [0.23, springY], [0.24, springY + 0.06],
    ], 14, { smooth: true, capTop: true });
    b.brass.addLathe(xEnd + inX * 0.08, 1.95, jz + zs * 0.10, [[0.15, 0], [0.19, 0.025], [0.15, 0.05]], 14, { smooth: true, capTop: false, capBottom: false });
  }
  // Spandrel tympanum above pointed gate arch -> corridor barrel vault
  const archPts = samplePointedArch(hw, springY, rise, 16, 0.86);
  for (let i = 0; i < archPts.length - 1; i++) {
    const [ua, ya] = archPts[i], [ub, yb] = archPts[i + 1];
    const za = zc + ua, zb = zc + ub;
    b.corrStone.addQuad(
      [xEnd, ya, za], [xEnd, yb, zb], [xEnd, corrVaultY(zb), zb], [xEnd, corrVaultY(za), za],
      [inX, 0, 0], [[za / uvS, ya / uvS], [zb / uvS, yb / uvS], [zb / uvS, corrVaultY(zb) / uvS], [za / uvS, corrVaultY(za) / uvS]]
    );
    b.dressed.addQuad([xEnd, ya, za], [xBack, ya, za], [xBack, yb, zb], [xEnd, yb, zb], [0, -1, 0]);
  }
  // Aligned double-order molded gate archivolts resting squarely on the ±(hw+0.10) column capitals!
  b.dressed.addSweptTube(
    samplePointedArch(hw + 0.10, springY + 0.02, rise + 0.10, 18, 0.86).map(([u, y]) => [xEnd + inX * 0.08, y, zc + u]),
    0.13, { sides: 10, smooth: true }
  );
  b.iron.addSweptTube(
    samplePointedArch(hw + 0.24, springY, rise + 0.22, 18, 0.86).map(([u, y]) => [xEnd + inX * 0.14, y, zc + u]),
    0.042, { sides: 8, smooth: true }
  );
  b.dressed.addBox(xEnd + outX * (depth * 0.5), 0.015, zc, depth + 0.24, 0.03, hw * 2 + 0.24, 0, 1.8, 0.008);

  // Heavy forged wrought-iron portcullis grille: lowered & sealed on West (side < 0),
  // DRAMATICALLY RAISED OVERHEAD on East (side > 0) opening the passage to the Viaduct & Observatory!
  const xg = xEnd + outX * 0.18;
  const archYAt = (u) => springY + rise * pointedArchY(Math.min(1, Math.abs(u) / hw), 0.86);
  const isOpen = side > 0;
  const liftY = isOpen ? 3.26 : 0.0;
  for (let i = -4; i <= 4; i++) {
    const u = (i / 4.5) * hw;
    const yt = archYAt(u) - 0.02;
    const yb = liftY + 0.04;
    if (yt > yb + 0.12) {
      b.iron.addStrut([xg, yb, zc + u], [xg, yt, zc + u], 0.028, 0.028, 8);
      // Forged spear-finial spike at bottom (looms menacingly at y ≈ 3.12..3.26 on raised East gate!)
      b.iron.addLathe(xg, liftY + 0.01, zc + u, [[0.006, 0], [0.034, 0.12], [0.024, 0.16]], 6, { smooth: false });
    }
  }
  const crossYs = isOpen ? [3.42, 3.96] : [0.52, 1.38, 2.24, 3.12, 3.78];
  for (const hy of crossYs) {
    let uMax = hw - 0.02;
    if (hy > springY) {
      while (uMax > 0.1 && archYAt(uMax) < hy + 0.04) uMax -= 0.04;
    }
    if (uMax > 0.18) b.iron.addBox(xg, hy, zc, 0.048, 0.065, uMax * 2, 0, 1.2, 0.006);
  }
  if (!isOpen) {
    // Tarnished brass heraldic name-plate & padlock mounted centrally on the sealed West portcullis
    b.brass.addBox(xg + inX * 0.035, 1.48, zc, 0.024, 0.22, 0.56, 0, 1.0, 0.006);
    b.brass.addBox(xg + inX * 0.042, 1.48, zc - 0.24, 0.028, 0.028, 0.028, 0, 1.0, 0.004);
    b.brass.addBox(xg + inX * 0.042, 1.48, zc + 0.24, 0.028, 0.028, 0.028, 0, 1.0, 0.004);
    b.iron.addBox(xg + inX * 0.04, 1.18, zc, 0.065, 0.14, 0.10, 0, 1.0, 0.012);
  } else {
    // Raised portcullis winch chains descending along the North & South jambs + side brass plaque on pier
    for (const zs of [-1, 1]) {
      b.iron.addStrut([xg + inX * 0.06, 0.85, zc + zs * (hw - 0.09)], [xg + inX * 0.06, springY + 0.15, zc + zs * (hw - 0.09)], 0.018, 0.018, 6);
      b.iron.addLathe(xg + inX * 0.06, 0.72, zc + zs * (hw - 0.09), [[0.045, 0], [0.055, 0.10], [0.032, 0.16]], 8, { smooth: true });
    }
    // Framed iron-and-brass plaque mounted on the South pier beside the raised East portcullis (never a bare sticker!)
    b.iron.addBox(xEnd + inX * 0.024, 1.56, zc - hw - 0.30, 0.026, 0.28, 0.42, 0, 1.0, 0.008);
    b.brass.addBox(xEnd + inX * 0.036, 1.56, zc - hw - 0.30, 0.020, 0.20, 0.34, 0, 1.0, 0.006);
    // Solid exterior East end-wall cheeks & upper spandrel (Viaduct connects directly at x = xBack = 15.42!)
    const xEndFace = xEnd + outX * 0.56;
    const zMainS = CORR.Z_S - 0.56, zMainN = CORR.Z_N + 0.56;
    b.corrStone.addQuad([xEndFace, -32.0, zMainS], [xEndFace, -32.0, zc - hw], [xEndFace, CORR.SPRING_Y + 0.08, zc - hw], [xEndFace, CORR.SPRING_Y + 0.08, zMainS], [outX, 0, 0]);
    b.corrStone.addQuad([xEndFace, -32.0, zc + hw], [xEndFace, -32.0, zMainN], [xEndFace, CORR.SPRING_Y + 0.08, zMainN], [xEndFace, CORR.SPRING_Y + 0.08, zc + hw], [outX, 0, 0]);
    for (let i = 0; i < archPts.length - 1; i++) {
      const [ua, ya] = archPts[i], [ub, yb] = archPts[i + 1];
      b.corrStone.addQuad([xEndFace, ya, zc + ua], [xEndFace, yb, zc + ub], [xEndFace, CORR.SPRING_Y + 0.08, zc + ub], [xEndFace, CORR.SPRING_Y + 0.08, zc + ua], [outX, 0, 0]);
    }
    return;
  }

  // Deep 4.8 m recessed vaulted stone vista extension beyond the portcullis (gives real castle depth!)
  const extLen = 4.8;
  const xFar = xBack + outX * extLen;
  const eHW = hw + 0.08;
  const xLo = Math.min(xBack, xFar), xHi = Math.max(xBack, xFar);
  b.corrFloor.addQuad(
    [xLo, 0, zc - eHW], [xHi, 0, zc - eHW], [xHi, 0, zc + eHW], [xLo, 0, zc + eHW],
    [0, 1, 0], [[0, 0], [extLen / 2.4, 0], [extLen / 2.4, (eHW * 2) / 1.2], [0, (eHW * 2) / 1.2]]
  );
  for (const zs of [-1, 1]) {
    const wz = zc + zs * eHW;
    b.corrStone.addQuad([xLo, 0, wz], [xHi, 0, wz], [xHi, springY, wz], [xLo, springY, wz], [0, 0, -zs], [[0, 0], [2, 0], [2, 1.5], [0, 1.5]]);
  }
  const eArch = samplePointedArch(eHW, springY, rise + 0.05, 12, 0.86);
  for (let i = 0; i < eArch.length - 1; i++) {
    const [ua, ya] = eArch[i], [ub, yb] = eArch[i + 1];
    b.corrStone.addQuad([xLo, ya, zc + ua], [xHi, ya, zc + ua], [xHi, yb, zc + ub], [xLo, yb, zc + ub], [0, -1, 0]);
  }
  // One transverse rib & hanging atmospheric lantern inside the vista extension
  const xMidExt = xBack + outX * 2.4;
  b.dressed.addSweptTube(eArch.map(([u, y]) => [xMidExt, y, zc + u]), 0.09, { sides: 8, smooth: true });
  addGalleryLantern(b, xMidExt, springY + rise - 0.04, zc, 1.25, lanternAnchors, 0.96);

  // Far end wall of extension + unique wing silhouette hint!
  if (side < 0) {
    // West: ascending grand stone staircase climbing toward the Clock Tower & Upper Library!
    for (let st = 0; st < 11; st++) {
      const sx = xBack + outX * (1.15 + st * 0.32);
      const sh = (st + 1) * 0.19;
      b.dressed.addBox(sx, sh * 0.5, zc, 0.34, sh, eHW * 2 - 0.08, 0, 1.6, 0.012);
    }
    b.corrStone.addQuad([xFar, 0, zc - eHW], [xFar, 0, zc + eHW], [xFar, springY + rise + 0.1, zc + eHW], [xFar, springY + rise + 0.1, zc - eHW], [inX, 0, 0]);
    // Distant closed arched oak library door at the top of the stairs (bottom flush on top step y=2.09)
    b.wood.addBox(xFar + inX * 0.06, 3.12, zc, 0.08, 2.06, 1.56, 0, 1.4, 0.015);
    b.dressed.addSweptTube(samplePointedArch(0.84, 3.35, 0.88, 12, 0.85).map(([u, y]) => [xFar + inX * 0.10, y, zc + u]), 0.08, { sides: 8, smooth: true });
  } else {
    // East: tall glowing moonlit stained-glass lancet window at far end beckoning toward the Old Viaduct!
    const fhw = 0.88, fy0 = 1.05, fs = 3.10, fr = 1.15;
    b.corrStone.addQuad([xFar, 0, zc - eHW], [xFar, 0, zc - fhw], [xFar, springY + rise + 0.1, zc - fhw], [xFar, springY + rise + 0.1, zc - eHW], [inX, 0, 0]);
    b.corrStone.addQuad([xFar, 0, zc + fhw], [xFar, 0, zc + eHW], [xFar, springY + rise + 0.1, zc + eHW], [xFar, springY + rise + 0.1, zc + fhw], [inX, 0, 0]);
    b.corrStone.addQuad([xFar, 0, zc - fhw], [xFar, 0, zc + fhw], [xFar, fy0, zc + fhw], [xFar, fy0, zc - fhw], [inX, 0, 0]);
    const fa = samplePointedArch(fhw, fs, fr, 10, 0.88);
    for (let i = 0; i < fa.length - 1; i++) {
      b.corrStone.addQuad([xFar, fa[i][1], zc + fa[i][0]], [xFar, fa[i + 1][1], zc + fa[i + 1][0]], [xFar, springY + rise + 0.1, zc + fa[i + 1][0]], [xFar, springY + rise + 0.1, zc + fa[i][0]], [inX, 0, 0]);
    }
    const atFar = (u, y, d = 0) => [xFar + outX * d, y, zc + u];
    addAlignedLancetTracery(b, atFar, fhw, fy0, fs, fr, 0.08, false);
    b.dressed.addSweptTube(fa.map(([u, y]) => [xFar + inX * 0.06, y, zc + u]), 0.08, { sides: 8 });
  }

  // Solid outward-facing exterior castle shell wrapping the 4.8 m wing extension & end-wall cheeks (never hollow!)
  const wallT = 0.50;
  const zExtS = zc - eHW - wallT, zExtN = zc + eHW + wallT;
  const xExtEnd = xFar + outX * wallT;
  const xEndFace = xEnd + outX * 0.56;
  const xELo = Math.min(xEndFace, xExtEnd), xEHi = Math.max(xEndFace, xExtEnd);
  const extEave = springY + 0.18;
  const extApex = springY + rise + 0.45;
  // Exterior South & North stone walls of the 4.8 m extension + foundation skirt
  for (const [zw, oz] of [[zExtS, -1], [zExtN, 1]]) {
    b.corrStone.addQuad(
      [xELo, -18.0, zw], [xEHi, -18.0, zw], [xEHi, extEave, zw], [xELo, extEave, zw],
      [0, 0, oz], [[0, 0], [(xEHi - xELo) / uvS, 0], [(xEHi - xELo) / uvS, (extEave + 18) / uvS], [0, (extEave + 18) / uvS]]
    );
    b.dressed.addBox((xELo + xEHi) * 0.5, extEave, zw + oz * 0.06, xEHi - xELo + 0.1, 0.20, 0.20, 0, 2.0, 0.02);
  }
  // Pitched stone roof over the extension + far gable cap + vertical exterior end face
  b.corrStone.addQuad([xELo, extEave, zExtS], [xEHi, extEave, zExtS], [xEHi, extApex, zc], [xELo, extApex, zc], [0, 0.72, -0.68], [[0, 0], [2.4, 0], [2.4, 1.4], [0, 1.4]]);
  b.corrStone.addQuad([xEHi, extEave, zExtN], [xELo, extEave, zExtN], [xELo, extApex, zc], [xEHi, extApex, zc], [0, 0.72, 0.68], [[0, 0], [2.4, 0], [2.4, 1.4], [0, 1.4]]);
  b.corrStone.addTri([xExtEnd, extEave, zExtS], [xExtEnd, extEave, zExtN], [xExtEnd, extApex, zc], [outX, 0, 0]);
  if (side < 0) {
    b.corrStone.addQuad([xExtEnd, -18.0, zExtS], [xExtEnd, -18.0, zExtN], [xExtEnd, extEave, zExtN], [xExtEnd, extEave, zExtS], [outX, 0, 0]);
  } else {
    // East end exterior wall keeping the far lancet window open to the night sky!
    const fhw = 0.88;
    b.corrStone.addQuad([xExtEnd, -18.0, zExtS], [xExtEnd, -18.0, zc - fhw], [xExtEnd, extEave, zc - fhw], [xExtEnd, extEave, zExtS], [outX, 0, 0]);
    b.corrStone.addQuad([xExtEnd, -18.0, zc + fhw], [xExtEnd, -18.0, zExtN], [xExtEnd, extEave, zExtN], [xExtEnd, extEave, zc + fhw], [outX, 0, 0]);
    b.corrStone.addQuad([xExtEnd, -18.0, zc - fhw], [xExtEnd, -18.0, zc + fhw], [xExtEnd, 1.05, zc + fhw], [xExtEnd, 1.05, zc - fhw], [outX, 0, 0]);
  }
  // Solid vertical exterior end-wall cheeks closing the main corridor gable face at x = ±15.36 down to foundation!
  const zMainS = CORR.Z_S - 0.56, zMainN = CORR.Z_N + 0.56;
  b.corrStone.addQuad([xEndFace, -18.0, zMainS], [xEndFace, -18.0, zExtS], [xEndFace, CORR.SPRING_Y + 0.08, zExtS], [xEndFace, CORR.SPRING_Y + 0.08, zMainS], [outX, 0, 0]);
  b.corrStone.addQuad([xEndFace, -18.0, zExtN], [xEndFace, -18.0, zMainN], [xEndFace, CORR.SPRING_Y + 0.08, zMainN], [xEndFace, CORR.SPRING_Y + 0.08, zExtN], [outX, 0, 0]);
  b.corrStone.addQuad([xEndFace, extEave, zExtS], [xEndFace, extEave, zExtN], [xEndFace, CORR.SPRING_Y + 0.08, zExtN], [xEndFace, CORR.SPRING_Y + 0.08, zExtS], [outX, 0, 0]);
}

/**
 * Helper: build a short connecting portal throat (zA -> zB, zA > zB) with side walls, pointed vault,
 * and transverse stone ribs.
 */
function buildPortalThroat(b, zNorth, zSouth, hw, stoneMatKey, floorMatKey) {
  const uvS = 2.6;
  const len = zNorth - zSouth;
  const zm = (zNorth + zSouth) * 0.5;
  b[floorMatKey].addQuad(
    [-hw, 0, zNorth], [hw, 0, zNorth], [hw, 0, zSouth], [-hw, 0, zSouth],
    [0, 1, 0], [[0, 0], [(hw * 2) / 2.6, 0], [(hw * 2) / 2.6, len / 1.3], [0, len / 1.3]]
  );
  for (const s of [-1, 1]) {
    b[stoneMatKey].addQuad(
      [s * hw, 0, zNorth], [s * hw, 0, zSouth], [s * hw, CORR.PORTAL_SPRING, zSouth], [s * hw, CORR.PORTAL_SPRING, zNorth],
      [-s, 0, 0], [[0, 0], [len / uvS, 0], [len / uvS, CORR.PORTAL_SPRING / uvS], [0, CORR.PORTAL_SPRING / uvS]]
    );
    b.dressed.addBox(s * (hw - 0.05), 0.09, zm, 0.12, 0.18, len, 0, 1.6, 0.015);
    b.dressed.addBox(s * (hw - 0.05), CORR.PORTAL_SPRING - 0.04, zm, 0.14, 0.12, len, 0, 1.6, 0.015);
  }
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const xa = -hw + (i / steps) * (hw * 2), xb = -hw + ((i + 1) / steps) * (hw * 2);
    const ya = portalArchY(xa, hw), yb = portalArchY(xb, hw);
    b[stoneMatKey].addQuad(
      [xa, ya, zNorth], [xa, ya, zSouth], [xb, yb, zSouth], [xb, yb, zNorth],
      [-(xa + xb) * 0.25, -1, 0], [[i * 0.22, 0], [i * 0.22, len / 1.8], [(i + 1) * 0.22, len / 1.8], [(i + 1) * 0.22, 0]]
    );
  }
  const midRib = samplePointedArch(hw - 0.02, CORR.PORTAL_SPRING, CORR.PORTAL_RISE, 16, 0.78).map(([x, y]) => [x, y, zm]);
  b.dressed.addSweptTube(midRib, 0.08, { sides: 8, smooth: true });
}

/**
 * Helper: build the corridor center-bay portal surround (North or South) with aligned jamb shafts & impost blocks!
 */
function buildCenterPortalWall(b, zWall, inZ, hw) {
  const uvS = 2.6;
  const x0 = -2.20, x1 = 2.20;
  for (const s of [-1, 1]) {
    const xa = s < 0 ? x0 : hw, xb = s < 0 ? -hw : x1;
    b.corrStone.addQuad(
      [xa, 0, zWall], [xb, 0, zWall], [xb, CORR.SPRING_Y, zWall], [xa, CORR.SPRING_Y, zWall],
      [0, 0, inZ], [[xa / uvS, 0], [xb / uvS, 0], [xb / uvS, CORR.SPRING_Y / uvS], [xa / uvS, CORR.SPRING_Y / uvS]]
    );
    // Aligned jamb shaft seated directly at ±hw (impost capital supports the archivolt springing at ±hw!)
    const cx = s * hw;
    b.dressed.addLathe(cx, 0, zWall + inZ * 0.08, [
      [0.21, 0], [0.21, 0.24], [0.155, 0.36], [0.155, CORR.PORTAL_SPRING - 0.16], [0.22, CORR.PORTAL_SPRING], [0.23, CORR.PORTAL_SPRING + 0.05],
    ], 14, { smooth: true, capTop: true });
    // Sculpted square impost block crowning the capital
    b.dressed.addBox(cx, CORR.PORTAL_SPRING + 0.06, zWall + inZ * 0.08, 0.44, 0.12, 0.30, 0, 1.4, 0.015);
    b.brass.addLathe(cx, 2.08, zWall + inZ * 0.08, [[0.145, 0], [0.185, 0.025], [0.145, 0.05]], 14, { smooth: true, capTop: false, capBottom: false });
  }
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const xa = -hw + (i / steps) * (hw * 2), xb = -hw + ((i + 1) / steps) * (hw * 2);
    const ya = portalArchY(xa, hw), yb = portalArchY(xb, hw);
    b.corrStone.addQuad(
      [xa, ya, zWall], [xb, yb, zWall], [xb, CORR.SPRING_Y, zWall], [xa, CORR.SPRING_Y, zWall],
      [0, 0, inZ], [[xa / uvS, ya / uvS], [xb / uvS, yb / uvS], [xb / uvS, CORR.SPRING_Y / uvS], [xa / uvS, CORR.SPRING_Y / uvS]]
    );
  }
  // Inner dressed-stone archivolt centered squarely on ±hw capital shafts!
  const innerArch = samplePointedArch(hw, CORR.PORTAL_SPRING + 0.06, CORR.PORTAL_RISE + 0.04, 18, 0.78)
    .map(([x, y]) => [x, y, zWall + inZ * 0.08]);
  b.dressed.addSweptTube(innerArch, 0.13, { sides: 10, smooth: true });
  b.brass.addSweptTube(
    samplePointedArch(hw + 0.19, CORR.PORTAL_SPRING + 0.04, CORR.PORTAL_RISE + 0.18, 18, 0.78).map(([x, y]) => [x, y, zWall + inZ * 0.13]),
    0.032, { sides: 8, smooth: true }
  );
  b.dressed.addBox(0, 0.014, zWall, hw * 2 + 0.20, 0.028, 0.36, 0, 1.8, 0.008);
}

/**
 * Build the entire 29.6 m monumental Grand East-West Connecting Corridor («Галерея Сводов»).
 */
export function buildCorridor(b, colliders, candleSpots, lanternAnchors) {
  const { X_MIN, X_MAX, Z_N, Z_S, Z_MID, SPRING_Y, BAYS, NVEST_Z0, NVEST_HW, STHROAT_Z1, STHROAT_HW } = CORR;

  // 1. Diagonal checkerboard slate & warm limestone floor (full 29.6 × 4.0 m corridor)
  b.corrFloor.addQuad(
    [X_MIN, 0, Z_S], [X_MAX, 0, Z_S], [X_MAX, 0, Z_N], [X_MIN, 0, Z_N],
    [0, 1, 0], [[0, 0], [(X_MAX - X_MIN) / 3.2, 0], [(X_MAX - X_MIN) / 3.2, (Z_N - Z_S) / 1.6], [0, (Z_N - Z_S) / 1.6]]
  );
  // Subtle perimeter dressed-stone floor curb
  b.dressed.addBox(0, 0.01, Z_N - 0.08, X_MAX - X_MIN, 0.02, 0.16, 0, 2.0, 0.006);
  b.dressed.addBox(0, 0.01, Z_S + 0.08, X_MAX - X_MIN, 0.02, 0.16, 0, 2.0, 0.006);

  // Heraldic burgundy-emerald-gold runner carpet along corridor centerline (single clean unbroken East-West runner —
  // no crossing spurs diving underneath the raised stone portal thresholds!)
  const rugHW = 0.72, rugX0 = -13.95, rugX1 = 13.95;
  b.corrRug.addQuad(
    [rugX0, 0.008, Z_MID - rugHW], [rugX1, 0.008, Z_MID - rugHW],
    [rugX1, 0.008, Z_MID + rugHW], [rugX0, 0.008, Z_MID + rugHW],
    [0, 1, 0], [[0, 0], [(rugX1 - rugX0) / 2.8, 0], [(rugX1 - rugX0) / 2.8, 1], [0, 1]]
  );
  for (const rx of [rugX0, rugX1]) {
    b.brass.addStrut([rx, 0.016, Z_MID - rugHW - 0.05], [rx, 0.016, Z_MID + rugHW + 0.05], 0.014, 0.014, 8);
  }

  // 2. North Portal Vestibule (z = -8.78 .. -10.20, + floor pad under Hall 1 threshold to -8.10)
  b.corrFloor.addQuad(
    [-NVEST_HW, 0, ARCH.SOUTH_Z], [NVEST_HW, 0, ARCH.SOUTH_Z],
    [NVEST_HW, 0, NVEST_Z0], [-NVEST_HW, 0, NVEST_Z0], [0, 1, 0]
  );
  buildPortalThroat(b, NVEST_Z0, Z_N, NVEST_HW, 'corrStone', 'corrFloor');
  // Seal North vestibule return step from Hall 1 doorway (±1.28) to vestibule (±1.56) at z = -8.78
  const doorHW = 1.28, doorSpring = 2.45, doorRise = 1.38;
  const doorArchAt = (x) => (Math.abs(x) >= doorHW ? doorSpring : doorSpring + doorRise * pointedArchY(Math.abs(x) / doorHW, 0.9));
  for (const s of [-1, 1]) {
    const xa = Math.min(s * doorHW, s * NVEST_HW), xb = Math.max(s * doorHW, s * NVEST_HW);
    b.corrStone.addQuad([xa, 0, NVEST_Z0], [xb, 0, NVEST_Z0], [xb, CORR.PORTAL_SPRING, NVEST_Z0], [xa, CORR.PORTAL_SPRING, NVEST_Z0], [0, 0, -1]);
  }
  const vXs = [-NVEST_HW];
  for (let i = 0; i <= 14; i++) vXs.push(-doorHW + (i / 14) * (doorHW * 2));
  vXs.push(NVEST_HW);
  for (let i = 0; i < vXs.length - 1; i++) {
    const xa = vXs[i], xb = vXs[i + 1], xm = (xa + xb) * 0.5;
    const inDoor = Math.abs(xm) < doorHW;
    const yaB = inDoor ? doorArchAt(xa) : CORR.PORTAL_SPRING;
    const ybB = inDoor ? doorArchAt(xb) : CORR.PORTAL_SPRING;
    const yaT = portalArchY(xa, NVEST_HW), ybT = portalArchY(xb, NVEST_HW);
    if (yaT - yaB > 1e-3 && ybT - ybB > 1e-3) {
      b.corrStone.addQuad([xb, ybB, NVEST_Z0], [xa, yaB, NVEST_Z0], [xa, yaT, NVEST_Z0], [xb, ybT, NVEST_Z0], [0, 0, -1]);
    } else if (ybT - ybB > 1e-3) {
      b.corrStone.addTri([xb, ybB, NVEST_Z0], [xa, yaB, NVEST_Z0], [xb, ybT, NVEST_Z0], [0, 0, -1]);
    } else if (yaT - yaB > 1e-3) {
      b.corrStone.addTri([xb, ybB, NVEST_Z0], [xa, yaB, NVEST_Z0], [xa, yaT, NVEST_Z0], [0, 0, -1]);
    }
  }
  b.dressed.addSweptTube(
    samplePointedArch(doorHW + 0.04, doorSpring, doorRise + 0.04, 16, 0.9).map(([x, y]) => [x, y, NVEST_Z0 - 0.04]),
    0.09, { sides: 8, smooth: true }
  );

  // 3. South Portal Throat (z = -14.20 .. -15.40, stepping smoothly into Conservatory)
  buildPortalThroat(b, Z_S, STHROAT_Z1, STHROAT_HW, 'consStone', 'consCobble');

  // 4. North & South Corridor Walls (7 symmetric Gothic bays!)
  buildCenterPortalWall(b, Z_N, -1, NVEST_HW);
  buildCenterPortalWall(b, Z_S, 1, STHROAT_HW);

  // Bays 2 & 4 ([-6.4, -2.2] & [2.2, 6.4]): North solid painting wall + South clear interior Conservatory window!
  for (const [s, x0, x1, xc, paintKey] of [[-1, -6.40, -2.20, -4.30, 'corrPainting1'], [1, 2.20, 6.40, 4.30, 'corrPainting2']]) {
    buildWallBayWithWindow(b, x0, x1, Z_N, -1, SPRING_Y, null);
    buildFramedPainting(b, paintKey, xc, 2.75, Z_N, 2.22, 1.18, candleSpots);
    buildOakGalleryBench(b, xc, Z_N, colliders);
    buildWallBayWithWindow(b, x0, x1, Z_S, 1, SPRING_Y, {
      xc, hw: CORR.VIEW_WIN_HW, yBot: CORR.VIEW_WIN_YBOT,
      springY: CORR.VIEW_WIN_SPRING, rise: CORR.VIEW_WIN_RISE,
      depth: Z_S - STHROAT_Z1, isClear: true,
    });
    // Subtle decorative brass banner finials on the inner flank pier
    b.brass.addLathe(s * 2.20, 3.05, Z_N - 0.08, [[0.14, 0], [0.18, 0.025], [0.14, 0.05]], 12, { smooth: true, capTop: false, capBottom: false });
  }

  // Bays 1 & 5 ([-10.6, -6.4] & [6.4, 10.6]): North centered exterior lancet + South exterior lancet strictly clear of Conservatory |x|=7.4!
  for (const [x0, x1, s] of [[-10.60, -6.40, -1], [6.40, 10.60, 1]]) {
    buildWallBayWithWindow(b, x0, x1, Z_N, -1, SPRING_Y, {
      xc: s * 8.50, hw: 1.24, yBot: 1.38, springY: 3.55, rise: 1.20, depth: 0.56, isClear: false,
    });
    buildWallBayWithWindow(b, x0, x1, Z_S, 1, SPRING_Y, {
      xc: s * 9.08, hw: 1.06, yBot: 1.38, springY: 3.55, rise: 1.18, depth: 0.56, isClear: false,
    });
    // Hanging crimson heraldic banner on the solid stone pier cheek facing inside corridor (|x| = 7.12, flush off stone!)
    const bx = s * 7.12;
    b.iron.addStrut([bx - 0.42, 4.18, Z_S + 0.14], [bx + 0.42, 4.18, Z_S + 0.14], 0.018, 0.018, 6);
    b.banner.addQuad(
      [bx - 0.36, 1.95, Z_S + 0.14], [bx + 0.36, 1.95, Z_S + 0.14],
      [bx + 0.36, 4.15, Z_S + 0.14], [bx - 0.36, 4.15, Z_S + 0.14],
      [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]
    );
    // Solid exterior stone return block capping the 1.2 m Conservatory North wall corner cheek at |x| = 7.40
    b.corrStone.addBox(s * 7.46, 3.0, (Z_S + STHROAT_Z1) * 0.5, 0.24, 6.0, Z_S - STHROAT_Z1 + 0.16, 0, 2.0, 0.01);
  }

  // Bays 0 & 6 ([-14.8, -10.6] & [10.6, 14.8]): Twin exterior moonlit lancet windows on both North & South walls!
  for (const [x0, x1, s] of [[-14.80, -10.60, -1], [10.60, 14.80, 1]]) {
    buildWallBayWithWindow(b, x0, x1, Z_N, -1, SPRING_Y, {
      xc: s * 12.70, hw: 1.22, yBot: 1.38, springY: 3.55, rise: 1.20, depth: 0.56, isClear: false,
    });
    buildWallBayWithWindow(b, x0, x1, Z_S, 1, SPRING_Y, {
      xc: s * 12.70, hw: 1.22, yBot: 1.38, springY: 3.55, rise: 1.20, depth: 0.56, isClear: false,
    });
  }

  // 5. Soaring Pointed Barrel Vault, Transverse Gothic Ribs, Wall Piers & Horizontal Cornice Stringcourse
  for (const [zw, inZ] of [[Z_N, -1], [Z_S, 1]]) {
    b.dressed.addBox(0, SPRING_Y - 0.06, zw + inZ * 0.07, X_MAX - X_MIN, 0.16, 0.18, 0, 2.0, 0.02);
  }
  const vSegs = 16;
  for (let i = 0; i < BAYS.length - 1; i++) {
    const xa = BAYS[i], xb = BAYS[i + 1];
    for (let k = 0; k < vSegs; k++) {
      const za = Z_S + (k / vSegs) * (Z_N - Z_S);
      const zb = Z_S + ((k + 1) / vSegs) * (Z_N - Z_S);
      const ya = corrVaultY(za), yb = corrVaultY(zb);
      const zm = (za + zb) * 0.5;
      b.vaultPlain.addQuad(
        [xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb],
        [0, -1, (Z_MID - zm) * 0.35],
        [[xa / 2.8, k * 0.32], [xb / 2.8, k * 0.32], [xb / 2.8, (k + 1) * 0.32], [xa / 2.8, (k + 1) * 0.32]]
      );
    }
    // Hang warm octagonal Gothic gallery lantern at exact center of every bay!
    const xc = (xa + xb) * 0.5;
    addGalleryLantern(b, xc, SPRING_Y + CORR.VAULT_RISE - 0.04, Z_MID, 2.55, lanternAnchors, i === 3 ? 1.18 : 1.0);
  }
  // Longitudinal ridge rib running the entire 29.6 m vault apex + 8 transverse ribs + engaged piers
  const apexY = SPRING_Y + CORR.VAULT_RISE;
  b.dressed.addStrut([X_MIN, apexY - 0.04, Z_MID], [X_MAX, apexY - 0.04, Z_MID], 0.075, 0.075, 8);
  for (const bx of BAYS) {
    const ribPts = Array.from({ length: 17 }, (_, k) => {
      const z = Z_S + (k / 16) * (Z_N - Z_S);
      return [bx, corrVaultY(z) - 0.04, z];
    });
    b.dressed.addSweptTube(ribPts, 0.11, { sides: 10, smooth: true });
    b.brass.addSweptTube([[bx, apexY - 0.08, Z_MID - 0.12], [bx, apexY - 0.08, Z_MID + 0.12]], 0.05, { sides: 8 });
    for (const [zw, inZ] of [[Z_N, -1], [Z_S, 1]]) {
      b.dressed.addLathe(bx, 0, zw + inZ * 0.08, [
        [0.24, 0], [0.24, 0.28], [0.17, 0.42], [0.17, SPRING_Y - 0.22], [0.26, SPRING_Y - 0.04], [0.28, SPRING_Y + 0.04],
      ], 14, { smooth: true, capTop: true });
    }
  }

  // 6. Solid Exterior Masonry Casing (Hall 1 cathedral keep + polygonal North apse + corridor roof & buttresses!)
  // Every wall & buttress plunges continuously to y = -32 m into the abyssal mist — zero floating masonry!
  const zRoofS = Z_S - 0.60; // aligns tightly with exterior South wall zBack = -14.76 (no eave gap!)
  const zRoofN = Z_N + 0.60;
  const roofMat = b.obsCopper || b.corrStone;
  // Center South roof reaches behind Conservatory North wall (STHROAT_Z1 = -15.40); outer wings align tightly at zRoofS!
  for (const [rx0, rx1, zsEave] of [[X_MIN - 0.58, -7.35, zRoofS], [-7.35, 7.35, STHROAT_Z1 + 0.06], [7.35, X_MAX + 0.58, zRoofS]]) {
    roofMat.addQuad(
      [rx0, SPRING_Y + 0.04, zsEave], [rx1, SPRING_Y + 0.04, zsEave],
      [rx1, apexY + 0.35, Z_MID], [rx0, apexY + 0.35, Z_MID],
      [0, 0.72, -0.68], [[rx0 / 2.8, 0], [rx1 / 2.8, 0], [rx1 / 2.8, 2.2], [rx0 / 2.8, 2.2]]
    );
  }
  roofMat.addQuad(
    [X_MAX + 0.58, SPRING_Y + 0.04, zRoofN], [X_MIN - 0.58, SPRING_Y + 0.04, zRoofN],
    [X_MIN - 0.58, apexY + 0.35, Z_MID], [X_MAX + 0.58, apexY + 0.35, Z_MID],
    [0, 0.72, 0.68], [[0, 0], [10, 0], [10, 2.2], [0, 2.2]]
  );
  // Continuous exterior stone cornice along the corridor eaves
  for (const [zw, oz] of [[zRoofS, -1], [zRoofN, 1]]) {
    b.dressed.addBox(0, SPRING_Y + 0.06, zw + oz * 0.04, (X_MAX + 0.65) * 2, 0.22, 0.24, 0, 2.2, 0.02);
  }
  // Solid triangular gable caps at East & West corridor ends (x = ±15.36) + grounded stepped Gothic buttresses!
  for (const s of [-1, 1]) {
    const gx = s * (X_MAX + 0.56);
    b.corrStone.addTri([gx, SPRING_Y + 0.04, zRoofS], [gx, SPRING_Y + 0.04, zRoofN], [gx, apexY + 0.35, Z_MID], [s, 0, 0], [[0, 0], [2.2, 0], [1.1, 1.0]]);
    for (const bx of [s * 10.60, s * 14.80]) {
      for (const [zw, oz] of [[Z_S - 0.56, -1], [Z_N + 0.56, 1]]) {
        b.corrStone.addBox(bx, -14.6, zw + oz * 0.34, 0.64, 34.8, 0.68, 0, 2.6, 0.02); // y = -32.0 .. +2.8
        b.corrStone.addBox(bx, 3.92, zw + oz * 0.22, 0.52, 2.28, 0.44, 0, 2.4, 0.02);
        b.dressed.addBox(bx, 2.84, zw + oz * 0.44, 0.70, 0.16, 0.44, 0, 1.6, 0.02);
        b.dressed.addBox(bx, 5.08, zw + oz * 0.24, 0.58, 0.18, 0.48, 0, 1.6, 0.02);
      }
    }
    // Grounded exterior stone buttress framing the South roof step corner at |x| = 7.48
    b.corrStone.addBox(s * 7.48, -13.0, Z_S - 0.42, 0.44, 38.0, 0.56, 0, 2.6, 0.02);
  }

  // Hall 1 («Ночной придел») complete Gothic cathedral exterior: aligned flush with WALL_THICK = 1.50 (keepX = 6.50),
  // tall parapet concealing the y = 11.2 m vault, steep copper/slate pitched roof, grounded buttresses + pinnacles,
  // AND closed 3-sided polygonal North apse exterior with open stained-glass lancets & faceted apse roof!
  const keepX = ARCH.NAVE_HALF_W + ARCH.WALL_THICK; // 6.50 m (matches buildHall.js outer window embrasures!)
  const keepZ = ARCH.SOUTH_Z - 0.10; // -8.20 m
  const keepEave = 9.40;
  const keepParapet = 10.15;
  const keepApex = 14.30;
  const uvExt = 2.6;

  // Exact mitered outer corners of the 3-sided polygonal North apse offset outward by WALL_THICK = 1.50 m
  const apIn = ARCH.APSE_PTS; // [[-5,8.1], [-2.2,11.7], [2.2,11.7], [5,8.1]]
  const edgeOutN = (p0, p1) => {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l]; // points outward (NW, N, NE) for west->north->east traversal
  };
  const miterIntersect = (pA, nA, pB, nB) => {
    const cA = nA[0] * pA[0] + nA[1] * pA[1] + ARCH.WALL_THICK;
    const cB = nB[0] * pB[0] + nB[1] * pB[1] + ARCH.WALL_THICK;
    const det = nA[0] * nB[1] - nA[1] * nB[0];
    return [(cA * nB[1] - nA[1] * cB) / det, (nA[0] * cB - cA * nB[0]) / det];
  };
  const nW = [-1, 0], nE = [1, 0];
  const nAp0 = edgeOutN(apIn[0], apIn[1]);
  const nAp1 = edgeOutN(apIn[1], apIn[2]);
  const nAp2 = edgeOutN(apIn[2], apIn[3]);
  const apOut = [
    miterIntersect(apIn[0], nW, apIn[0], nAp0),
    miterIntersect(apIn[1], nAp0, apIn[1], nAp1),
    miterIntersect(apIn[2], nAp1, apIn[2], nAp2),
    miterIntersect(apIn[3], nAp2, apIn[3], nE),
  ];
  const keepN = apOut[3][1]; // ~8.615 m

  // South keep facade, stepped gable & turrets rising above the corridor roof
  b.corrStone.addBox(0, (keepParapet + 5.0) * 0.5, keepZ - 0.32, keepX * 2, keepParapet - 5.0, 0.65, 0, 2.6, 0.02);
  b.corrStone.addTri([-keepX, keepEave, keepZ - 0.64], [keepX, keepEave, keepZ - 0.64], [0, keepApex, keepZ - 0.64], [0, 0, -1], [[0, 0], [5, 0], [2.5, 2.2]]);
  b.corrStone.addQuad([-keepX, keepEave, keepZ], [0, keepApex, keepZ], [0, keepApex, keepZ - 0.64], [-keepX, keepEave, keepZ - 0.64], [-0.7, 0.7, 0], [[0, 0], [3, 0], [3, 0.4], [0, 0.4]]);
  b.corrStone.addQuad([0, keepApex, keepZ], [keepX, keepEave, keepZ], [keepX, keepEave, keepZ - 0.64], [0, keepApex, keepZ - 0.64], [0.7, 0.7, 0], [[0, 0], [3, 0], [3, 0.4], [0, 0.4]]);
  // Solid North gable triangle above the apse roof junction (z = keepN) so the nave roof never opens into the sky!
  b.corrStone.addTri([keepX, keepEave, keepN], [-keepX, keepEave, keepN], [0, keepApex, keepN], [0, 0, 1], [[0, 0], [5, 0], [2.5, 2.2]]);

  // West solid exterior wall & East exterior wall (x = ±6.50, descending to y = -32.0, keeping all 3 East windows open!)
  const naveLen = keepN - keepZ;
  b.corrStone.addQuad([-keepX, -32.0, keepZ], [-keepX, -32.0, keepN], [-keepX, keepParapet, keepN], [-keepX, keepParapet, keepZ], [-1, 0, 0], [[0, 0], [naveLen / uvExt, 0], [naveLen / uvExt, 16], [0, 16]]);
  b.corrStone.addQuad([keepX, -32.0, keepZ], [keepX, -32.0, keepN], [keepX, 1.44, keepN], [keepX, 1.44, keepZ], [1, 0, 0], [[0, 0], [naveLen / uvExt, 0], [naveLen / uvExt, 13], [0, 13]]);
  for (const [za, zb] of [[keepZ, -6.72], [-4.08, -1.32], [1.32, 4.08], [6.72, keepN]]) {
    b.corrStone.addQuad([keepX, 1.44, za], [keepX, 1.44, zb], [keepX, keepParapet, zb], [keepX, keepParapet, za], [1, 0, 0], [[za / uvExt, 1.44 / uvExt], [zb / uvExt, 1.44 / uvExt], [zb / uvExt, keepParapet / uvExt], [za / uvExt, keepParapet / uvExt]]);
  }
  for (const zc of ARCH.BAY_CENTERS_Z) {
    const ea = samplePointedArch(1.32, 5.55, 2.41, 10, 0.95);
    for (let i = 0; i < ea.length - 1; i++) {
      const ya = ea[i][1], yb = ea[i + 1][1];
      b.corrStone.addQuad([keepX, ya, zc + ea[i][0]], [keepX, yb, zc + ea[i + 1][0]], [keepX, keepParapet, zc + ea[i + 1][0]], [keepX, keepParapet, zc + ea[i][0]], [1, 0, 0],
        [[(zc + ea[i][0]) / uvExt, ya / uvExt], [(zc + ea[i + 1][0]) / uvExt, yb / uvExt], [(zc + ea[i + 1][0]) / uvExt, keepParapet / uvExt], [(zc + ea[i][0]) / uvExt, keepParapet / uvExt]]);
    }
    // Exterior beveled sill & pointed hood-mould framing each of the 3 cathedral East windows!
    b.dressed.addBox(keepX + 0.08, 1.40, zc, 0.34, 0.16, 2.96, 0, 1.8, 0.02);
    b.dressed.addSweptTube(ea.map(([u, y]) => [keepX + 0.06, y + 0.02, zc + u]), 0.095, { sides: 8, smooth: true });
  }
  // Exterior East & West stone cornice, parapet coping & crenellated battlements + solid roof-eave soffit
  for (const s of [-1, 1]) {
    b.dressed.addBox(s * (keepX + 0.08), keepEave + 0.04, (keepZ + keepN) * 0.5, 0.32, 0.24, naveLen + 0.2, 0, 2.0, 0.02);
    b.dressed.addBox(s * (keepX - 0.02), keepParapet + 0.06, (keepZ + keepN) * 0.5, 0.42, 0.14, naveLen + 0.2, 0, 2.0, 0.02);
    for (let mz = keepZ + 0.8; mz <= keepN - 0.8; mz += 1.35) {
      b.corrStone.addBox(s * (keepX - 0.04), keepParapet + 0.38, mz, 0.32, 0.52, 0.62, 0, 1.6, 0.015);
    }
  }
  // Steep double-pitched dark patinated copper/slate nave roof with proper tiled UVs & copper ridge crest!
  roofMat.addQuad([-keepX, keepEave, keepZ], [-keepX, keepEave, keepN], [0, keepApex, keepN], [0, keepApex, keepZ], [-0.62, 0.78, 0], [[0, 0], [6.5, 0], [6.5, 3.4], [0, 3.4]]);
  roofMat.addQuad([keepX, keepEave, keepN], [keepX, keepEave, keepZ], [0, keepApex, keepZ], [0, keepApex, keepN], [0.62, 0.78, 0], [[0, 0], [6.5, 0], [6.5, 3.4], [0, 3.4]]);
  b.brass.addStrut([0, keepApex + 0.06, keepZ], [0, keepApex + 0.06, keepN], 0.055, 0.055, 8);

  // 3-sided polygonal North apse exterior walls (respecting all 3 starry apse windows!) + steep faceted apse roof!
  const apseWinMeta = [
    { gHalfW: 1.00, gSillY: 1.71, springY: 5.65, gRise: 2.24 },
    { gHalfW: 1.22, gSillY: 1.64, springY: 5.65, gRise: 2.54 },
    { gHalfW: 1.00, gSillY: 1.71, springY: 5.65, gRise: 2.24 },
  ];
  const apseApex = [0, keepApex - 0.35, keepN + 0.15];
  for (let i = 0; i < 3; i++) {
    const [ix0, iz0] = apIn[i], [ix1, iz1] = apIn[i + 1];
    const [ox0, oz0] = apOut[i], [ox1, oz1] = apOut[i + 1];
    const n = edgeOutN(apIn[i], apIn[i + 1]);
    const tdx = ox1 - ox0, tdz = oz1 - oz0, extL = Math.hypot(tdx, tdz);
    const tx = tdx / extL, tz = tdz / extL;
    // Project inner facet midpoint straight outward along n -> exact center of window cutout on outer facet
    const wmx = (ix0 + ix1) * 0.5 + n[0] * ARCH.WALL_THICK;
    const wmz = (iz0 + iz1) * 0.5 + n[1] * ARCH.WALL_THICK;
    const uMin = (ox0 - wmx) * tx + (oz0 - wmz) * tz;
    const uMax = (ox1 - wmx) * tx + (oz1 - wmz) * tz;
    const apAt = (u, y, off = 0) => [wmx + tx * u + n[0] * off, y, wmz + tz * u + n[1] * off];
    const { gHalfW, gSillY, springY, gRise } = apseWinMeta[i];
    const addApQ = (u0, u1, y0, y1) => b.corrStone.addQuad(apAt(u0, y0), apAt(u1, y0), apAt(u1, y1), apAt(u0, y1), [n[0], 0, n[1]],
      [[u0 / uvExt, y0 / uvExt], [u1 / uvExt, y0 / uvExt], [u1 / uvExt, y1 / uvExt], [u0 / uvExt, y1 / uvExt]]);
    addApQ(uMin, uMax, -32.0, gSillY);
    addApQ(uMin, -gHalfW, gSillY, keepParapet);
    addApQ(gHalfW, uMax, gSillY, keepParapet);
    const aa = samplePointedArch(gHalfW, springY, gRise, 10, 0.95);
    for (let j = 0; j < aa.length - 1; j++) {
      b.corrStone.addQuad(apAt(aa[j][0], aa[j][1]), apAt(aa[j + 1][0], aa[j + 1][1]), apAt(aa[j + 1][0], keepParapet), apAt(aa[j][0], keepParapet), [n[0], 0, n[1]],
        [[aa[j][0] / uvExt, aa[j][1] / uvExt], [aa[j + 1][0] / uvExt, aa[j + 1][1] / uvExt], [aa[j + 1][0] / uvExt, keepParapet / uvExt], [aa[j][0] / uvExt, keepParapet / uvExt]]);
    }
    const ayaw = Math.atan2(n[0], n[1]);
    b.dressed.addBox(wmx + n[0] * 0.08, gSillY - 0.06, wmz + n[1] * 0.08, gHalfW * 2 + 0.30, 0.16, 0.32, ayaw, 1.8, 0.02);
    b.dressed.addSweptTube(aa.map(([u, y]) => apAt(u, y + 0.02, 0.06)), 0.09, { sides: 8, smooth: true });
    b.dressed.addBox((ox0 + ox1) * 0.5 + n[0] * 0.08, keepEave + 0.04, (oz0 + oz1) * 0.5 + n[1] * 0.08, extL + 0.16, 0.24, 0.32, ayaw, 2.0, 0.02);
    b.dressed.addBox((ox0 + ox1) * 0.5, keepParapet + 0.06, (oz0 + oz1) * 0.5, extL + 0.16, 0.14, 0.42, ayaw, 2.0, 0.02);
    // Faceted steep copper/slate apse roof slope closing seamlessly into the nave roof peak
    roofMat.addTri([ox0, keepEave, oz0], [ox1, keepEave, oz1], apseApex, [n[0] * 0.72, 0.69, n[1] * 0.72], [[0, 0], [extL / 2.2, 0], [extL / 4.4, 2.8]]);
  }
  // Helper: grounded stepped cathedral buttress with pointed Gothic pinnacle & brass finial!
  const addKeepButtress = (bx, bz, nx, nz) => {
    const yaw = Math.atan2(nx, nz);
    b.corrStone.addBox(bx + nx * 0.42, -14.0, bz + nz * 0.42, 0.78, 36.0, 0.84, yaw, 3.0, 0.03); // y = -32.0 .. +4.0
    b.corrStone.addBox(bx + nx * 0.28, 7.15, bz + nz * 0.28, 0.62, 6.30, 0.58, yaw, 2.6, 0.02);   // y = +4.0 .. +10.3
    b.dressed.addBox(bx + nx * 0.52, 4.02, bz + nz * 0.52, 0.86, 0.18, 0.48, yaw, 1.6, 0.02);
    b.dressed.addBox(bx + nx * 0.30, 10.30, bz + nz * 0.30, 0.70, 0.18, 0.68, yaw, 1.6, 0.02);
    b.corrStone.addLathe(bx + nx * 0.28, 10.39, bz + nz * 0.28, [
      [0.36, 0], [0.27, 0.55], [0.06, 2.15], [0.015, 2.45],
    ], 4, { smooth: false });
    b.brass.addLathe(bx + nx * 0.28, 12.80, bz + nz * 0.28, [[0.038, 0], [0.012, 0.38]], 8, { smooth: true });
  };
  for (const bz of [-7.9, -2.7, 2.7, 8.1]) addKeepButtress(keepX, bz, 1, 0);
  for (const [cx, cz, nx, nz] of [[apOut[1][0], apOut[1][1], -0.42, 0.91], [apOut[2][0], apOut[2][1], 0.42, 0.91]]) {
    addKeepButtress(cx, cz, nx, nz);
  }
  for (const s of [-1, 1]) {
    b.corrStone.addLathe(s * (keepX - 0.15), 5.0, keepZ - 0.25, [
      [0.64, 0], [0.64, 5.2], [0.74, 5.45], [0.74, 5.95], [0.58, 5.95], [0.05, 8.2],
    ], 12, { smooth: true, capTop: true });
    // Connect Hall 1 South keep outer walls seamlessly to corridor North exterior wall (z = -9.64) down to y = -32
    b.corrStone.addQuad([s * keepX, -32.0, Z_N + 0.56], [s * keepX, -32.0, keepZ], [s * keepX, SPRING_Y + 0.08, keepZ], [s * keepX, SPRING_Y + 0.08, Z_N + 0.56], [s, 0, 0], [[0, 0], [0.6, 0], [0.6, 14], [0, 14]]);
  }

  // 7. West & East Monumental Sealed Wrought-Iron Portcullis Wing Gates + 4.8 m vista extensions!
  buildSealedWingGate(b, X_MIN, -1, lanternAnchors);
  buildSealedWingGate(b, X_MAX, 1, lanternAnchors);
}
