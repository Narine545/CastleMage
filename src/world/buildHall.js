import { ARCH } from '../config.js';
import { naveVaultY, pointedArchY, samplePointedArch, wallFrame } from '../utils/archMath.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { SCRIPTORIUM } from './scriptoriumState.js';

/**
 * Helper: point along a clustered pier profile [radius, y]
 */
function buildClusteredPier(b, cx, cz, height = ARCH.SPRING_Y, scale = 1.0, hasAnnulet = true) {
  const s = scale;
  // Stepped octagonal plinth & Attic molded base (faceted for crisp carved Gothic shadow)
  b.dressed.addLathe(cx, 0, cz, [
    [0.54 * s, 0.0],
    [0.54 * s, 0.28],
    [0.48 * s, 0.34],
    [0.48 * s, 0.54],
    [0.42 * s, 0.62],
    [0.44 * s, 0.70],
    [0.36 * s, 0.78],
    [0.39 * s, 0.86],
    [0.33 * s, 0.94],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true, uvScaleV: 1.8 });

  // Central octagonal stone drum shaft
  b.dressed.addLathe(cx, 0, cz, [
    [0.31 * s, 0.92],
    [0.29 * s, height - 0.62],
  ], 8, { rotY: Math.PI / 8, smooth: false, uvScaleU: 1.5, uvScaleV: 2.2 });

  // Flared Gothic bell capital & stepped octagonal abacus
  b.dressed.addLathe(cx, height - 0.64, cz, [
    [0.29 * s, 0.0],
    [0.35 * s, 0.07],
    [0.31 * s, 0.13],
    [0.38 * s, 0.28],
    [0.49 * s, 0.44],
    [0.46 * s, 0.50],
    [0.56 * s, 0.56],
    [0.56 * s, 0.66],
    [0.42 * s, 0.72],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true, uvScaleV: 1.6 });

  // 4 engaged cardinal colonnettes + 4 slender diagonal shafts
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const major = i % 2 === 0;
    const dist = (major ? 0.30 : 0.26) * s;
    const r = (major ? 0.115 : 0.072) * s;
    const sx = cx + Math.cos(a) * dist;
    const sz = cz + Math.sin(a) * dist;
    b.dressed.addLathe(sx, 0, sz, [
      [r * 1.45, 0.54],
      [r * 1.5, 0.70],
      [r * 1.15, 0.80],
      [r, 0.92],
      [r * 0.96, height - 0.68],
      [r * 1.38, height - 0.50],
      [r * 1.58, height - 0.24],
      [r * 1.65, height - 0.10],
    ], major ? 8 : 6, { smooth: true, uvScaleV: 2.2 });
  }

  // Mid-height molded stone & tarnished brass annulet shaft-ring at gallery level
  if (hasAnnulet && height > ARCH.GAL_Y + 1.0) {
    b.dressed.addLathe(cx, ARCH.GAL_Y - 0.12, cz, [
      [0.39 * s, 0.0],
      [0.47 * s, 0.07],
      [0.47 * s, 0.17],
      [0.39 * s, 0.24],
    ], 12, { smooth: false });
    b.brass.addLathe(cx, ARCH.GAL_Y - 0.03, cz, [
      [0.475 * s, 0.0],
      [0.495 * s, 0.03],
      [0.475 * s, 0.06],
    ], 12, { smooth: false });
  }
}

/**
 * Helper: sculpted gilded foliate vault boss.
 */
function buildVaultBoss(b, x, y, z, scale = 1.0) {
  b.dressed.addLathe(x, y - 0.18 * scale, z, [
    [0.10 * scale, 0.0],
    [0.24 * scale, 0.07 * scale],
    [0.34 * scale, 0.16 * scale],
    [0.38 * scale, 0.26 * scale],
    [0.28 * scale, 0.34 * scale],
  ], 8, { smooth: false });
  b.brass.addLathe(x, y - 0.30 * scale, z, [
    [0.02 * scale, 0.0],
    [0.13 * scale, 0.07 * scale],
    [0.20 * scale, 0.13 * scale],
    [0.15 * scale, 0.19 * scale],
    [0.27 * scale, 0.25 * scale],
    [0.22 * scale, 0.31 * scale],
  ], 8, { rotY: Math.PI / 8, smooth: false });
}

/**
 * Deep-splayed Gothic pointed-arch stained-glass window bay in a parametric wall frame!
 * Features: 1.5m masonry walls, angled embrasure reveals, triple-order molded archivolts,
 * engaged jamb colonnettes, mathematically inscribed circular rose oculus (zero overlap!),
 * pointed lancet sub-arches, carved dado frieze, optional window seat, exterior buttresses,
 * and returns a descriptor for volumetric moonlight shafts.
 */
function buildGothicWindowBay(b, frame, {
  winHalfW,
  sillY,
  springY,
  archRise,
  wallArchRise,
  hasSeat = false,
  lancetCount = 2,
  floorY = 0.0,
}) {
  const halfLen = frame.len * 0.5;
  const T = ARCH.WALL_THICK;
  const glassD = 0.94;          // depth of leaded glass inside 1.5m thick wall
  const splay = 0.24;           // embrasure narrows inward toward glazing plane
  const gHalfW = winHalfW - splay;
  const gSillY = sillY + 0.16;  // sloped sill drains light & rain outward
  const gRise = archRise - 0.14;
  const inN = frame.inward;
  const outN = frame.out;
  const rt = frame.right;
  const lt = [-rt[0], 0, -rt[2]];

  const uvW = (u, y) => [u / 2.6, y / 2.6];

  // Helper to emit a wall quad mapped in local (u, y) space
  const wallQuad = (builder, p0, p1, p2, p3, facing, uvs = null, colMul = null) => {
    builder.addQuad(p0, p1, p2, p3, facing, uvs, colMul);
  };

  const f = (u, y, d = 0) => frame.at(u, y, d);
  const steps = 10;
  const innerCurve = samplePointedArch(winHalfW, springY, archRise, steps, 0.95);
  const glassCurve = samplePointedArch(gHalfW, springY, gRise, steps, 0.95);

  // 1. Left & right masonry jamb piers (floor -> springY on interior, floor -> wallArch on exterior)
  for (const side of [-1, 1]) {
    const uIn = side * winHalfW;
    const uOut = side * (halfLen + 0.04); // tiny overlap into corner piers to kill hairline seams
    const u0 = Math.min(uIn, uOut);
    const u1 = Math.max(uIn, uOut);
    wallQuad(b.ashlar, f(u0, floorY, 0), f(u1, floorY, 0), f(u1, springY, 0), f(u0, springY, 0), inN,
      [uvW(u0, floorY), uvW(u1, floorY), uvW(u1, springY), uvW(u0, springY)]);

    // Splayed jamb reveal from interior (uIn, d=0) to glazing plane (side*gHalfW, d=glassD)
    const uG = side * gHalfW;
    const splayN = side < 0 ? [rt[0] * 0.96 - outN[0] * 0.25, 0, rt[2] * 0.96 - outN[2] * 0.25]
      : [lt[0] * 0.96 - outN[0] * 0.25, 0, lt[2] * 0.96 - outN[2] * 0.25];
    wallQuad(b.dressed, f(uIn, sillY, 0), f(uG, gSillY, glassD), f(uG, springY, glassD), f(uIn, springY, 0), splayN,
      [[0, sillY / 2.2], [glassD / 2.2, gSillY / 2.2], [glassD / 2.2, springY / 2.2], [0, springY / 2.2]]);
    // Outer stone reveal beyond glass (glassD -> T) so looking diagonally outside feels thick!
    wallQuad(b.ashlar, f(uG, gSillY, glassD), f(uG, gSillY, T), f(uG, springY, T), f(uG, springY, glassD),
      side < 0 ? rt : lt, [[0, 0], [0.5, 0], [0.5, (springY - gSillY) / 2.4], [0, (springY - gSillY) / 2.4]], [0.55, 0.60, 0.72]);
  }

  // 2. Wall below sill + carved Gothic frieze dado panel + molded sloped sill
  wallQuad(b.ashlar, f(-winHalfW, floorY, 0), f(winHalfW, floorY, 0), f(winHalfW, sillY, 0), f(-winHalfW, sillY, 0), inN,
    [uvW(-winHalfW, floorY), uvW(winHalfW, floorY), uvW(winHalfW, sillY), uvW(-winHalfW, sillY)]);

  // Recessed carved Gothic blind-tracery frieze band across entire bay below sill!
  const fBot = floorY + 0.16;
  const fTop = Math.min(sillY - 0.12, floorY + 1.06);
  const fTiles = Math.max(2, Math.round((frame.len - 0.6) / 1.45));
  const fHalf = halfLen - 0.28;
  wallQuad(b.frieze, f(-fHalf, fBot, -0.025), f(fHalf, fBot, -0.025), f(fHalf, fTop, -0.025), f(-fHalf, fTop, -0.025), inN,
    [[0, 0], [fTiles, 0], [fTiles, 1], [0, 1]]);
  // Base plinth bar & dado cap cornice molding
  const addWallStrip = (builder, u0, u1, y0, y1, d0, d1) => {
    wallQuad(builder, f(u0, y0, d0), f(u1, y0, d0), f(u1, y1, d0), f(u0, y1, d0), inN, [[0, 0], [(u1 - u0) / 1.6, 0], [(u1 - u0) / 1.6, (y1 - y0) / 1.0], [0, (y1 - y0) / 1.0]]);
    wallQuad(builder, f(u0, y1, d0), f(u1, y1, d0), f(u1, y1, d1), f(u0, y1, d1), [0, 1, 0], [[0, 0], [(u1 - u0) / 1.6, 0], [(u1 - u0) / 1.6, 0.3], [0, 0.3]]);
    wallQuad(builder, f(u0, y0, d1), f(u1, y0, d1), f(u1, y0, d0), f(u0, y0, d0), [0, -1, 0]);
    // Left & right solid side end caps so sill lips & dado rails are never hollow
    const dd = Math.abs(d1 - d0) / 1.0;
    const dy = (y1 - y0) / 1.0;
    wallQuad(builder, f(u0, y0, d1), f(u0, y0, d0), f(u0, y1, d0), f(u0, y1, d1), lt, [[0, 0], [dd, 0], [dd, dy], [0, dy]]);
    wallQuad(builder, f(u1, y0, d0), f(u1, y0, d1), f(u1, y1, d1), f(u1, y1, d0), rt, [[0, 0], [dd, 0], [dd, dy], [0, dy]]);
  };
  addWallStrip(b.dressed, -halfLen, halfLen, floorY, fBot, -0.11, 0.02);
  addWallStrip(b.dressed, -halfLen, halfLen, fTop, fTop + 0.11, -0.12, 0.02);

  // Sloped chamfered stone window sill (sillY -> gSillY) + projecting sill lip
  wallQuad(b.dressed, f(-winHalfW, sillY, 0), f(winHalfW, sillY, 0), f(gHalfW, gSillY, glassD), f(-gHalfW, gSillY, glassD),
    [inN[0] * 0.25, 0.96, inN[2] * 0.25], [[0, 0], [winHalfW * 1.1, 0], [gHalfW * 1.1, 0.6], [0, 0.6]]);
  addWallStrip(b.dressed, -winHalfW - 0.22, winHalfW + 0.22, sillY - 0.14, sillY + 0.02, -0.14, 0.04);
  // Outer stone sill ledge extending to T
  wallQuad(b.ashlar, f(-gHalfW, gSillY, glassD), f(gHalfW, gSillY, glassD), f(gHalfW, gSillY - 0.12, T + 0.15), f(-gHalfW, gSillY - 0.12, T + 0.15),
    [0, 1, 0], null, [0.55, 0.62, 0.76]);

  // Optional carved window-seat cushion tucked into East deep sill
  if (hasSeat) {
    const sW = winHalfW * 1.55;
    const sC = frame.at(0, sillY + 0.055, 0.34);
    const rotY = Math.atan2(rt[0], rt[2]) - Math.PI / 2;
    b.velvet.addBox(sC[0], sC[1], sC[2], sW, 0.10, 0.56, rotY, 1.2, 0.035);
    // Subtle gold piping corner tassels
    b.brass.addBox(sC[0], sillY + 0.02, sC[2], sW + 0.04, 0.025, 0.60, rotY, 1.0, 0.01);
  }

  // 3. Arched stone spandrel wall above springY up to the exact vault wall-arch curve!
  const topYAt = (u) => {
    const t = Math.min(1, Math.abs(u) / halfLen);
    return ARCH.SPRING_Y + wallArchRise * pointedArchY(t, 0.9) + 0.18;
  };
  // Left & right side strips above springY
  for (const side of [-1, 1]) {
    const sub = 4;
    for (let i = 0; i < sub; i++) {
      const uA = side * (winHalfW + (i / sub) * (halfLen + 0.04 - winHalfW));
      const uB = side * (winHalfW + ((i + 1) / sub) * (halfLen + 0.04 - winHalfW));
      const u0 = Math.min(uA, uB), u1 = Math.max(uA, uB);
      wallQuad(b.ashlar, f(u0, springY, 0), f(u1, springY, 0), f(u1, topYAt(u1), 0), f(u0, topYAt(u0), 0), inN,
        [uvW(u0, springY), uvW(u1, springY), uvW(u1, topYAt(u1)), uvW(u0, topYAt(u0))]);
    }
  }
  // Curved spandrel above the pointed arch opening + curved splayed arch soffit reveal!
  for (let i = 0; i < innerCurve.length - 1; i++) {
    const [ua, ya] = innerCurve[i];
    const [ub, yb] = innerCurve[i + 1];
    const [ga, gya] = glassCurve[i];
    const [gb, gyb] = glassCurve[i + 1];
    const ta = topYAt(ua), tb = topYAt(ub);
    wallQuad(b.ashlar, f(ua, ya, 0), f(ub, yb, 0), f(ub, tb, 0), f(ua, ta, 0), inN,
      [uvW(ua, ya), uvW(ub, yb), uvW(ub, tb), uvW(ua, ta)]);
    // Splayed soffit curving down toward glass
    const midU = (ua + ub) * 0.5;
    const soffitN = [
      -rt[0] * Math.sign(midU) * 0.45 + inN[0] * 0.2,
      -0.88,
      -rt[2] * Math.sign(midU) * 0.45 + inN[2] * 0.2,
    ];
    wallQuad(b.dressed, f(ua, ya, 0), f(ga, gya, glassD), f(gb, gyb, glassD), f(ub, yb, 0), soffitN,
      [[i / 10, 0], [i / 10, 0.55], [(i + 1) / 10, 0.55], [(i + 1) / 10, 0]]);
    // Exterior arch soffit thickness (glassD -> T)
    wallQuad(b.ashlar, f(ga, gya, glassD), f(ga, gya, T), f(gb, gyb, T), f(gb, gyb, glassD), [0, -1, 0], null, [0.5, 0.58, 0.72]);
  }

  // 4. Stepped triple-order molded archivolts + engaged jamb colonnettes!
  const orders = [
    { offW: 0.02, offD: -0.08, r: 0.145, builder: b.dressed },
    { offW: 0.14, offD: 0.18, r: 0.105, builder: b.dressed },
    { offW: 0.22, offD: -0.055, r: 0.032, builder: b.brass }, // delicate gilded hood-mould flush on wall
    { offW: splay + 0.01, offD: glassD - 0.08, r: 0.085, builder: b.dressed },
  ];
  for (const ord of orders) {
    const isBrass = ord.builder === b.brass;
    const hw = Math.max(0.4, winHalfW - ord.offW + (isBrass ? 0.34 : 0));
    const rise = archRise + (isBrass ? 0.22 : -ord.offW * 0.55);
    const startY = sillY;
    const pts = [
      f(-hw, startY, ord.offD),
      ...samplePointedArch(hw, springY, rise, 12, 0.95).map(([u, y]) => f(u, y, ord.offD)),
      f(hw, startY, ord.offD),
    ];
    ord.builder.addSweptTube(pts, ord.r, { sides: 7, uvScaleV: 1.8 });
    // Anchor gilded hood-mould cleanly onto small molded brass base bosses on the sill
    if (isBrass) {
      for (const s of [-1, 1]) {
        const bp = f(s * hw, startY, ord.offD);
        b.brass.addLathe(bp[0], bp[1], bp[2], [[0.068, 0], [0.068, 0.05], [0.044, 0.10]], 8, { smooth: false });
      }
    }
  }
  // Engaged slender colonnettes inside splayed jambs
  for (const side of [-1, 1]) {
    for (const [uOff, dOff, r] of [[0.04, -0.06, 0.09], [0.14, 0.24, 0.07]]) {
      const p = f(side * (winHalfW - uOff), sillY, dOff);
      const colH = springY - sillY;
      b.dressed.addLathe(p[0], p[1], p[2], [
        [r * 1.5, 0], [r * 1.5, 0.10], [r, 0.18],
        [r, colH - 0.22], [r * 1.55, colH - 0.08], [r * 1.7, colH + 0.02],
      ], 8, { smooth: true });
    }
  }

  // 5. Real mathematically-fitted Gothic bar tracery (mullions, transoms, lancet heads, inscribed rose!)
  const tD = glassD - 0.06;
  const lancetSpring = springY - 0.48;
  const roseR = Math.min(gHalfW * 0.43, gRise * 0.27);
  const roseY = springY + gRise * 0.44;
  const lancetTop = Math.min(springY + gRise * 0.16, roseY - roseR - 0.06);
  const lancetRise = Math.max(0.32, lancetTop - lancetSpring);
  const lancetW = (gHalfW * 2) / lancetCount;

  // Vertical mullions & pointed lancet sub-arches
  for (let k = 1; k < lancetCount; k++) {
    const mu = -gHalfW + k * lancetW;
    b.dressed.addSweptTube([f(mu, gSillY, tD), f(mu, lancetSpring, tD)], 0.055, { sides: 6 });
  }
  for (let k = 0; k < lancetCount; k++) {
    const cu = -gHalfW + (k + 0.5) * lancetW;
    const lpts = samplePointedArch(lancetW * 0.48, lancetSpring, lancetRise, 7, 1.1).map(([u, y]) => f(cu + u, y, tD));
    b.dressed.addSweptTube(lpts, 0.048, { sides: 6 });
    // Trefoil cusp shoulder nubs inside each lancet head
    for (const s of [-1, 1]) {
      const cp = f(cu + s * lancetW * 0.26, lancetSpring + lancetRise * 0.42, tD);
      b.dressed.addLathe(cp[0], cp[1] - 0.04, cp[2], [[0.01, 0], [0.055, 0.04], [0.01, 0.08]], 5, { smooth: false });
    }
  }
  // Horizontal iron saddle-bar transoms
  for (const frac of [0.33, 0.66]) {
    const ty = gSillY + (lancetSpring - gSillY) * frac;
    b.iron.addSweptTube([f(-gHalfW, ty, tD + 0.02), f(gHalfW, ty, tD + 0.02)], 0.026, { sides: 5 });
  }

  // Inscribed circular Gothic rose/oculus stone frame + 8 spokes + gilded hub
  const rosePts = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return f(Math.cos(a) * roseR, roseY + Math.sin(a) * roseR, tD);
  });
  b.dressed.addSweptTube(rosePts, 0.068, { sides: 6, closed: true });
  b.brass.addSweptTube(
    Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return f(Math.cos(a) * (roseR - 0.085), roseY + Math.sin(a) * (roseR - 0.085), tD - 0.015);
    }),
    0.022,
    { sides: 5, closed: true }
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.dressed.addSweptTube([
      f(Math.cos(a) * 0.08, roseY + Math.sin(a) * 0.08, tD),
      f(Math.cos(a) * (roseR - 0.03), roseY + Math.sin(a) * (roseR - 0.03), tD),
    ], 0.024, { sides: 5 });
  }
  const hub = f(0, roseY, tD - 0.02);
  b.brass.addLathe(hub[0], hub[1] - 0.06, hub[2], [[0.02, 0], [0.095, 0.06], [0.02, 0.12]], 8, { smooth: false });

  // 6. Stained-glass glazing surface (exact pointed arch mesh, single clean UV sheet -> 1 draw call for all windows!)
  const gD = glassD + 0.03;
  const totalH = (springY + gRise) - gSillY;
  // Rectangular lower zone (gSillY -> springY)
  const vSpring = (springY - gSillY) / totalH;
  b.glass.addQuad(
    f(-gHalfW, gSillY, gD), f(gHalfW, gSillY, gD), f(gHalfW, springY, gD), f(-gHalfW, springY, gD),
    inN, [[0.03, 0.02], [0.97, 0.02], [0.97, vSpring], [0.03, vSpring]]
  );
  // Pointed arch upper zone (paired strips from left arc to right arc)
  for (let i = 0; i < steps; i++) {
    const [uL0, y0] = glassCurve[i];
    const [uL1, y1] = glassCurve[i + 1];
    const uR0 = -uL0, uR1 = -uL1;
    const v0 = (y0 - gSillY) / totalH;
    const v1 = (y1 - gSillY) / totalH;
    const uvL0 = 0.03 + ((uL0 / gHalfW) * 0.5 + 0.5) * 0.94;
    const uvR0 = 0.03 + ((uR0 / gHalfW) * 0.5 + 0.5) * 0.94;
    const uvL1 = 0.03 + ((uL1 / gHalfW) * 0.5 + 0.5) * 0.94;
    const uvR1 = 0.03 + ((uR1 / gHalfW) * 0.5 + 0.5) * 0.94;
    if (i === steps - 1) {
      b.glass.addTri(f(uL0, y0, gD), f(uR0, y0, gD), f(0, y1, gD), inN, [[uvL0, v0], [uvR0, v0], [0.5, v1]]);
    } else {
      b.glass.addQuad(f(uL0, y0, gD), f(uR0, y0, gD), f(uR1, y1, gD), f(uL1, y1, gD), inN,
        [[uvL0, v0], [uvR0, v0], [uvR1, v1], [uvL1, v1]]);
    }
  }
  // Radiant circular rose stained-glass disc nested cleanly inside the stone oculus
  const rD = tD + 0.03;
  const rQuad = roseR * 0.97;
  b.glassRose.addQuad(
    f(-rQuad, roseY - rQuad, rD), f(rQuad, roseY - rQuad, rD), f(rQuad, roseY + rQuad, rD), f(-rQuad, roseY + rQuad, rD),
    inN, [[0, 0], [1, 0], [1, 1], [0, 1]]
  );

  // 7. Exterior buttress piers flanking window + low exterior parapet stone ledge for realism
  for (const side of [-1, 1]) {
    const bp = frame.at(side * halfLen, 4.5, T + 0.72);
    const rotY = Math.atan2(rt[0], rt[2]) - Math.PI / 2;
    b.ashlar.setTint(0.55, 0.62, 0.78);
    b.ashlar.addBox(bp[0], bp[1], bp[2], 0.95, 10.6, 1.55, rotY, 2.8, 0.05);
    b.ashlar.resetTint();
  }

  return {
    frame,
    winHalfW: gHalfW,
    sillY: gSillY,
    topY: springY + gRise,
    center: frame.at(0, (gSillY + springY + gRise) * 0.5, 0.25),
    inward: inN,
    right: rt,
  };
}

/**
 * Build the complete Gothic cathedral-observatory chamber shell.
 */
export function buildHall(b, colliders) {
  const hw = ARCH.NAVE_HALF_W;
  const windows = [];

  // ---------------------------------------------------------------------------
  // 1. FLOOR (subdivided dark reflective slate flagstones)
  // ---------------------------------------------------------------------------
  const nx = 12, nz = 18;
  const dx = (hw * 2) / nx;
  const dz = (ARCH.NORTH_Z - ARCH.SOUTH_Z) / nz;
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x0 = -hw + ix * dx, x1 = x0 + dx;
      const z0 = ARCH.SOUTH_Z + iz * dz, z1 = z0 + dz;
      const s = 2.6;
      b.floor.addQuad(
        [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1],
        [0, 1, 0], [[x0 / s, z0 / s], [x1 / s, z0 / s], [x1 / s, z1 / s], [x0 / s, z1 / s]]
      );
    }
  }
  // Base slab beneath dais/apse so no crack can ever show under steps
  const [ap0, ap1, ap2, ap3] = ARCH.APSE_PTS;
  b.floor.addQuad([ap0[0], 0, ap0[1]], [ap3[0], 0, ap3[1]], [ap2[0], 0, ap2[1]], [ap1[0], 0, ap1[1]], [0, 1, 0]);

  // ---------------------------------------------------------------------------
  // 2. THREE-STEPPED CHAMFERED NORTHERN DAIS (y = 0 -> 0.16 -> 0.32 -> 0.48)
  // ---------------------------------------------------------------------------
  const stepZ = [ARCH.DAIS_Z0, ARCH.DAIS_Z1, ARCH.DAIS_Z2];
  for (let s = 0; s < 3; s++) {
    const yBot = s * ARCH.DAIS_STEP_H;
    const yTop = (s + 1) * ARCH.DAIS_STEP_H;
    const zf = stepZ[s];
    const zSide = zf + (hw - 3.0) * 0.52;
    const poly = [
      [-hw, zSide],
      [-3.0, zf],
      [3.0, zf],
      [hw, zSide],
      [ap3[0], ap3[1]],
      [ap2[0], ap2[1]],
      [ap1[0], ap1[1]],
      [ap0[0], ap0[1]],
    ];
    // Top tread surface (dark slate-tinted dressed stone)
    b.dressed.setTint(0.76, 0.80, 0.88);
    const center = [0, yTop, 9.0];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length];
      b.dressed.addTri(center, [a[0], yTop, a[1]], [c[0], yTop, c[1]], [0, 1, 0],
        [[center[0] / 2.6, center[2] / 2.6], [a[0] / 2.6, a[1] / 2.6], [c[0] / 2.6, c[1] / 2.6]]);
    }
    b.dressed.resetTint();
    // Molded vertical risers + subtle brass nosing trim along the 3 front edges
    for (let i = 0; i < 3; i++) {
      const a = poly[i], c = poly[i + 1];
      const f = wallFrame(a[0], a[1], c[0], c[1]);
      b.dressed.addQuad(
        [a[0], yBot, a[1]], [c[0], yBot, c[1]], [c[0], yTop, c[1]], [a[0], yTop, a[1]],
        f.inward, [[0, 0], [f.len / 1.4, 0], [f.len / 1.4, 0.25], [0, 0.25]]
      );
      b.brass.addSweptTube(
        [[a[0] + f.inward[0] * 0.015, yTop - 0.012, a[1] + f.inward[2] * 0.015],
         [c[0] + f.inward[0] * 0.015, yTop - 0.012, c[1] + f.inward[2] * 0.015]],
        0.016, { sides: 4 }
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 3. INLAID CELESTIAL BRASS COMPASS ROSES & FLOOR MERIDIANS
  // ---------------------------------------------------------------------------
  const addCompass = (cx, y, cz, r) => {
    b.compass.addQuad(
      [cx - r, y, cz - r], [cx + r, y, cz - r], [cx + r, y, cz + r], [cx - r, y, cz + r],
      [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]
    );
    const ring = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [cx + Math.cos(a) * r * 0.94, y + 0.004, cz + Math.sin(a) * r * 0.94];
    });
    b.brass.addSweptTube(ring, 0.018, { sides: 4, closed: true });
  };
  addCompass(0, 0.012, 0.0, 2.05);
  addCompass(0, ARCH.DAIS_Y + 0.012, 9.6, 1.85);
  // Inlaid brass aisle meridian bars flanking the carpet runner
  for (const sx of [-1.22, 1.22]) {
    b.brass.addQuad([sx - 0.025, 0.010, -7.2], [sx + 0.025, 0.010, -7.2], [sx + 0.025, 0.010, -2.15], [sx - 0.025, 0.010, -2.15], [0, 1, 0]);
    b.brass.addQuad([sx - 0.025, 0.010, 2.15], [sx + 0.025, 0.010, 2.15], [sx + 0.025, 0.010, ARCH.DAIS_Z0 - 0.05], [sx - 0.025, 0.010, ARCH.DAIS_Z0 - 0.05], [0, 1, 0]);
  }

  // ---------------------------------------------------------------------------
  // 4. EAST WALL — 3 DEEP-SPLAYED GOTHIC WINDOW BAYS
  // ---------------------------------------------------------------------------
  for (const zc of ARCH.BAY_CENTERS_Z) {
    // Going left->right when viewed from inside (looking +X East): +Z is left, -Z is right!
    const f = wallFrame(hw, zc + ARCH.BAY_LEN * 0.5, hw, zc - ARCH.BAY_LEN * 0.5);
    windows.push(buildGothicWindowBay(b, f, {
      winHalfW: 1.56,
      sillY: 1.32,
      springY: 5.55,
      archRise: 2.55,
      wallArchRise: ARCH.WALL_ARCH_RISE,
      hasSeat: true,
      lancetCount: 2,
      floorY: 0.0,
    }));
  }

  // ---------------------------------------------------------------------------
  // 5. NORTHERN 3-SIDED POLYGONAL APSE — 3 TOWERING STARRY WINDOWS
  // ---------------------------------------------------------------------------
  const apseConfigs = [
    { a: ap0, c: ap1, winHalfW: 1.24, sillY: 1.55, springY: 5.65, archRise: 2.38, lancetCount: 2 },
    { a: ap1, c: ap2, winHalfW: 1.46, sillY: 1.48, springY: 5.65, archRise: 2.68, lancetCount: 2 },
    { a: ap2, c: ap3, winHalfW: 1.24, sillY: 1.55, springY: 5.65, archRise: 2.38, lancetCount: 2 },
  ];
  for (const ac of apseConfigs) {
    // Going left->right when viewed from inside (looking +Z North): ap0 -> ap1 -> ap2 -> ap3!
    const f = wallFrame(ac.a[0], ac.a[1], ac.c[0], ac.c[1]);
    windows.push(buildGothicWindowBay(b, f, {
      winHalfW: ac.winHalfW,
      sillY: ac.sillY,
      springY: ac.springY,
      archRise: ac.archRise,
      wallArchRise: ARCH.APSE_ARCH_RISE,
      hasSeat: false,
      lancetCount: ac.lancetCount,
      floorY: ARCH.DAIS_Y,
    }));
  }

  // ---------------------------------------------------------------------------
  // 6. WEST WALL — MASONRY, CARVED FRIEZE & THE SCRIPTORIUM PORTAL
  // ---------------------------------------------------------------------------
  const portal = SCRIPTORIUM.portal;
  const portalMinZ = portal.centerZ - portal.halfWidth;
  const portalMaxZ = portal.centerZ + portal.halfWidth;
  for (const zc of ARCH.BAY_CENTERS_Z) {
    const z0 = zc - ARCH.BAY_LEN * 0.5;
    const z1 = zc + ARCH.BAY_LEN * 0.5;
    const topAt = (z) => ARCH.SPRING_Y + ARCH.WALL_ARCH_RISE * pointedArchY(Math.abs((z - zc) / (ARCH.BAY_LEN * 0.5)), 0.9) + 0.18;
    const emitSolid = (za, zb, reverse = false) => {
      const sub = Math.max(1, Math.ceil((zb - za) / (ARCH.BAY_LEN / 12)));
      const step = (zb - za) / sub;
      for (let i = 0; i < sub; i++) {
        const a = za + i * step, c = a + step;
        const ya = topAt(a), yb = topAt(c);
        const uv = [[a / 2.6, 0], [c / 2.6, 0], [c / 2.6, yb / 2.6], [a / 2.6, ya / 2.6]];
        b.ashlar.addQuad([-hw, 0, a], [-hw, 0, c], [-hw, yb, c], [-hw, ya, a], [1, 0, 0], uv);
        if (reverse) {
          // The Scriptorium can see these lower jambs obliquely from the west.
          // Offset beyond the Hall stringcourses (which reach X=-5.02) so the
          // reverse masonry neither disappears nor z-fights with those fittings.
          b.ashlar.addQuad([-hw - 0.04, 0, a], [-hw - 0.04, 0, c], [-hw - 0.04, yb, c], [-hw - 0.04, ya, a], [-1, 0, 0], uv);
        }
      }
    };

    if (Math.abs(zc - 5.4) < 0.001) {
      // Nothing is emitted across the walkable rectangular lower opening.
      emitSolid(z0, portalMinZ, true);
      emitSolid(portalMaxZ, z1, true);
      const curve = samplePointedArch(portal.halfWidth, portal.springY, portal.rise, 12, 0.9)
        .map(([u, y]) => [portal.centerZ + u, y]);
      for (let i = 0; i < curve.length - 1; i++) {
        const [za, ya] = curve[i], [zb, yb] = curve[i + 1];
        const ta = topAt(za), tb = topAt(zb);
        b.ashlar.addQuad([-hw, ya, za], [-hw, yb, zb], [-hw, tb, zb], [-hw, ta, za], [1, 0, 0],
          [[za / 2.6, ya / 2.6], [zb / 2.6, yb / 2.6], [zb / 2.6, tb / 2.6], [za / 2.6, ta / 2.6]]);
        // The addition is on the other side of this originally single-sided wall.
        // Keep a reverse face on the throat side so back-face culling cannot erase
        // the spandrel when the visitor looks back east from the Scriptorium. The
        // 4 cm offset also clears the gallery course at X=-5.02.
        b.ashlar.addQuad([-hw - 0.04, ya, za], [-hw - 0.04, yb, zb], [-hw - 0.04, tb, zb], [-hw - 0.04, ta, za], [-1, 0, 0],
          [[za / 2.6, ya / 2.6], [zb / 2.6, yb / 2.6], [zb / 2.6, tb / 2.6], [za / 2.6, ta / 2.6]]);
      }
    } else {
      emitSolid(z0, z1);
    }

    // Dado is split around both the hearth and the new floor-level portal.
    const fSpans = Math.abs(zc - 5.4) < 0.001
      ? [[z0 + 0.2, portalMinZ], [portalMaxZ, z1 - 0.2]]
      : Math.abs(zc) > 0.5 ? [[z0 + 0.2, z1 - 0.2]] : [[z0 + 0.2, -1.56], [1.56, z1 - 0.2]];
    for (const [fa, fb] of fSpans) {
      if (fb - fa < 0.02) continue;
      b.frieze.addQuad([-hw + 0.025, 0.16, fa], [-hw + 0.025, 0.16, fb], [-hw + 0.025, 1.04, fb], [-hw + 0.025, 1.04, fa],
        [1, 0, 0], [[0, 0], [(fb - fa) / 1.65, 0], [(fb - fa) / 1.65, 1], [0, 1]]);
    }
  }
  // Lower stringcourses also stop at the portal; the gallery course is above it.
  for (const [za, zb] of [[ARCH.SOUTH_Z, -1.52], [1.52, portalMinZ], [portalMaxZ, ARCH.NORTH_Z]]) {
    const len = zb - za, zm = (za + zb) * 0.5;
    b.dressed.addBox(-hw + 0.06, 0.08, zm, 0.16, 0.16, len, 0, 2.0, 0.02);
    b.dressed.addBox(-hw + 0.06, 1.08, zm, 0.16, 0.10, len, 0, 2.0, 0.02);
  }
  b.dressed.addBox(-hw + 0.08, ARCH.GAL_Y - 0.05, 0, 0.20, 0.14, ARCH.NORTH_Z - ARCH.SOUTH_Z, 0, 2.0, 0.02);

  // ---------------------------------------------------------------------------
  // 7. SOUTH WALL & MONUMENTAL POINTED-ARCH ENTRANCE PORTAL
  // ---------------------------------------------------------------------------
  const sz = ARCH.SOUTH_Z;
  const doorHW = 1.28;
  const doorSpring = 2.45;
  const doorRise = 1.38;
  const doorSteps = 16;
  const doorCurve = samplePointedArch(doorHW, doorSpring, doorRise, doorSteps, 0.9);
  const southTopAt = (x) => ARCH.SPRING_Y + ARCH.TRANS_ARCH_RISE * pointedArchY(Math.abs(x) / hw, 0.85) + 0.22;

  // Left & right of door
  for (const side of [-1, 1]) {
    const xA = side * doorHW, xB = side * (hw + 0.08);
    const x0 = Math.min(xA, xB), x1 = Math.max(xA, xB);
    const sub = 6;
    for (let i = 0; i < sub; i++) {
      const xa = x0 + (i / sub) * (x1 - x0), xb = x0 + ((i + 1) / sub) * (x1 - x0);
      b.ashlar.addQuad([xa, 0, sz], [xb, 0, sz], [xb, southTopAt(xb), sz], [xa, southTopAt(xa), sz], [0, 0, 1],
        [[xa / 2.6, 0], [xb / 2.6, 0], [xb / 2.6, southTopAt(xb) / 2.6], [xa / 2.6, southTopAt(xa) / 2.6]]);
    }
    b.frieze.addQuad([x0 + 0.15, 0.16, sz + 0.025], [x1 - 0.15, 0.16, sz + 0.025], [x1 - 0.15, 1.04, sz + 0.025], [x0 + 0.15, 1.04, sz + 0.025],
      [0, 0, 1], [[0, 0], [2, 0], [2, 1], [0, 1]]);
  }
  // Above door arch -> vault apex
  const dRecess = 0.68;
  for (let i = 0; i < doorCurve.length - 1; i++) {
    const [xa, ya] = doorCurve[i], [xb, yb] = doorCurve[i + 1];
    b.ashlar.addQuad([xa, ya, sz], [xb, yb, sz], [xb, southTopAt(xb), sz], [xa, southTopAt(xa), sz], [0, 0, 1],
      [[xa / 2.6, ya / 2.6], [xb / 2.6, yb / 2.6], [xb / 2.6, southTopAt(xb) / 2.6], [xa / 2.6, southTopAt(xa) / 2.6]]);
    // Recessed arch soffit
    b.dressed.addQuad([xa, ya, sz], [xa, ya, sz - dRecess], [xb, yb, sz - dRecess], [xb, yb, sz], [0, -1, 0]);
  }
  // Recessed jambs & stone threshold
  for (const side of [-1, 1]) {
    b.dressed.addQuad([side * doorHW, 0, sz], [side * doorHW, 0, sz - dRecess], [side * doorHW, doorSpring, sz - dRecess], [side * doorHW, doorSpring, sz], [-side, 0, 0]);
    b.dressed.addLathe(side * (doorHW + 0.05), 0, sz + 0.04, [
      [0.16, 0], [0.16, 0.25], [0.11, 0.35], [0.11, doorSpring - 0.2], [0.18, doorSpring - 0.05], [0.20, doorSpring + 0.08],
    ], 8, { smooth: true });
  }
  b.dressed.addBox(0, 0.015, sz - 0.34, doorHW * 2 + 0.36, 0.03, 0.72, 0, 2.0, 0.01);
  // Triple-order molded portal archivolts
  for (const [offW, offZ, r, builder] of [[0.04, 0.06, 0.14, b.dressed], [0.18, 0.14, 0.09, b.dressed], [-0.14, -0.26, 0.09, b.dressed], [0.28, 0.17, 0.035, b.brass]]) {
    const pts = [
      [-(doorHW + offW), 0.1, sz + offZ],
      ...samplePointedArch(doorHW + offW, doorSpring, doorRise + offW * 0.7, 10, 0.9).map(([x, y]) => [x, y, sz + offZ]),
      [doorHW + offW, 0.1, sz + offZ],
    ];
    builder.addSweptTube(pts, r, { sides: 7, uvScaleV: 1.6 });
  }
  // Twin heavy arched oak double doors swung WIDE OPEN inward into the vaulted South conservatory passage!
  const dzHinge = sz - dRecess + 0.04;
  const leafThick = 0.08;
  const leafW = doorHW - 0.02; // 1.26m wide per leaf
  for (const side of [-1, 1]) {
    // Hinge sits at x = side * 1.24, z = dzHinge (-8.74); leaf swings southward (-Z) and slightly outward (100 deg)
    // so it rests open along the widened vestibule wall (x = ±1.48) with full clear 2.44m passage width!
    const hx = side * (doorHW - 0.04);
    const openAngle = 1.66; // ~95 deg from closed (pointing -Z into vestibule, tucked back against ±1.48 jamb!)
    const dirX = -side * Math.cos(openAngle);
    const dirZ = -Math.sin(openAngle);
    // Outward normal of leaf inner/front face (points toward passage centerline when open)
    const nX = -side * Math.sin(openAngle);
    const nZ = Math.cos(openAngle);
    const pt = (u, y, t) => [hx + dirX * u + nX * t, y, dzHinge + dirZ * u + nZ * t];
    // Height of pointed arch at distance u from outer hinge (u = 0 -> edge, u = leafW -> apex)
    const archYAt = (u) => {
      const frac = Math.max(0, 1 - u / leafW);
      return doorSpring + doorRise * pointedArchY(frac, 0.9);
    };
    const subU = 12;
    const hT = leafThick * 0.5;
    for (let i = 0; i < subU; i++) {
      const u0 = (i / subU) * leafW, u1 = ((i + 1) / subU) * leafW;
      const y0 = archYAt(u0), y1 = archYAt(u1);
      // Both broad faces (solid 3D door leaf, never single-sided!)
      b.wood.addQuad(pt(u0, 0.04, hT), pt(u1, 0.04, hT), pt(u1, y1, hT), pt(u0, y0, hT), [nX, 0, nZ],
        [[u0 / 1.2, 0], [u1 / 1.2, 0], [u1 / 1.2, y1 / 1.6], [u0 / 1.2, y0 / 1.6]]);
      b.wood.addQuad(pt(u1, 0.04, -hT), pt(u0, 0.04, -hT), pt(u0, y0, -hT), pt(u1, y1, -hT), [-nX, 0, -nZ],
        [[u1 / 1.2, 0], [u0 / 1.2, 0], [u0 / 1.2, y0 / 1.6], [u1 / 1.2, y1 / 1.6]]);
      // Curved top arch edge thickness
      b.wood.addQuad(pt(u0, y0, hT), pt(u1, y1, hT), pt(u1, y1, -hT), pt(u0, y0, -hT), [0, 1, 0]);
    }
    // Vertical hinge & meeting edges + carved meeting astragal stile
    b.wood.addQuad(pt(0, 0.04, -hT), pt(0, 0.04, hT), pt(0, doorSpring, hT), pt(0, doorSpring, -hT), [-dirX, 0, -dirZ]);
    b.wood.addQuad(pt(leafW, 0.04, hT), pt(leafW, 0.04, -hT), pt(leafW, archYAt(leafW), -hT), pt(leafW, archYAt(leafW), hT), [dirX, 0, dirZ]);
    // Forged-iron hinge pintle rod anchored into the stone jamb
    b.iron.addStrut([hx, 0.04, dzHinge], [hx, doorSpring, dzHinge], 0.028, 0.028, 6);
    // Wrought-iron strap hinges & fleur-de-lis tips on the visible inner face
    const faceSign = 1; // +n points inward toward passage centerline
    const fT = faceSign * (hT + 0.014);
    for (const hy of [0.65, 1.55, 2.34]) {
      const sLen = hy > 2.2 ? 0.82 : 1.02;
      b.iron.addStrut(pt(0.02, hy, fT), pt(sLen, hy, fT), 0.032, 0.026, 5);
      b.iron.addSweptTube([pt(sLen - 0.12, hy, fT), pt(sLen, hy + 0.10, fT), pt(sLen + 0.07, hy + 0.06, fT)], 0.018, { sides: 5 });
      b.iron.addSweptTube([pt(sLen - 0.12, hy, fT), pt(sLen, hy - 0.10, fT), pt(sLen + 0.07, hy - 0.06, fT)], 0.018, { sides: 5 });
    }
    // Hammered iron pull-ring & smooth sculpted circular brass rosette medallion flush on door leaf
    const ru = leafW - 0.24, ry = 1.28;
    const rosSegs = 20;
    const rosRings = [[0.095, 0.0], [0.092, 0.012], [0.072, 0.020], [0.042, 0.024], [0.024, 0.042]];
    for (let ri = 0; ri < rosRings.length - 1; ri++) {
      const [r0, d0] = rosRings[ri], [r1, d1] = rosRings[ri + 1];
      for (let i = 0; i < rosSegs; i++) {
        const a0 = (i / rosSegs) * Math.PI * 2, a1 = ((i + 1) / rosSegs) * Math.PI * 2;
        const am = (a0 + a1) * 0.5;
        const out = [dirX * Math.cos(am) * (d1 - d0) + nX * (r0 - r1 + 0.01), Math.sin(am) * (d1 - d0), dirZ * Math.cos(am) * (d1 - d0) + nZ * (r0 - r1 + 0.01)];
        b.brass.addQuad(
          pt(ru + Math.cos(a0) * r0, ry + Math.sin(a0) * r0, hT + d0),
          pt(ru + Math.cos(a1) * r0, ry + Math.sin(a1) * r0, hT + d0),
          pt(ru + Math.cos(a1) * r1, ry + Math.sin(a1) * r1, hT + d1),
          pt(ru + Math.cos(a0) * r1, ry + Math.sin(a0) * r1, hT + d1),
          out
        );
      }
    }
    const rCenter = pt(ru, ry, hT + 0.046);
    for (let i = 0; i < rosSegs; i++) {
      const a0 = (i / rosSegs) * Math.PI * 2, a1 = ((i + 1) / rosSegs) * Math.PI * 2;
      b.brass.addTri(rCenter, pt(ru + Math.cos(a0) * 0.024, ry + Math.sin(a0) * 0.024, hT + 0.042), pt(ru + Math.cos(a1) * 0.024, ry + Math.sin(a1) * 0.024, hT + 0.042), [nX, 0, nZ]);
    }
    const ringPts = Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return pt(ru + Math.cos(a) * 0.088, ry - 0.055 + Math.sin(a) * 0.088, hT + 0.048);
    });
    b.iron.addSweptTube(ringPts, 0.015, { sides: 8, closed: true, smooth: true });
  }
  // Carved heraldic frieze ribbon directly above South portal at gallery level
  b.frieze.addQuad([-hw + 0.2, ARCH.GAL_Y - 0.35, sz + 0.025], [hw - 0.2, ARCH.GAL_Y - 0.35, sz + 0.025],
    [hw - 0.2, ARCH.GAL_Y + 0.12, sz + 0.025], [-hw + 0.2, ARCH.GAL_Y + 0.12, sz + 0.025], [0, 0, 1], [[0, 0], [5, 0], [5, 1], [0, 1]]);

  // ---------------------------------------------------------------------------
  // 8. CLUSTERED GOTHIC PIERS (8 nave stations + 2 inner apse corners)
  // ---------------------------------------------------------------------------
  for (const pz of ARCH.PIER_Z) {
    for (const side of [-1, 1]) {
      buildClusteredPier(b, side * (hw - ARCH.PIER_INSET), pz, ARCH.SPRING_Y, 1.0, true);
    }
  }
  buildClusteredPier(b, ap1[0] + 0.08, ap1[1] - 0.12, ARCH.SPRING_Y, 0.92, true);
  buildClusteredPier(b, ap2[0] - 0.08, ap2[1] - 0.12, ARCH.SPRING_Y, 0.92, true);

  // ---------------------------------------------------------------------------
  // 9. QUADRIPARTITE + TIERCERON RIBBED GOTHIC VAULT (3 NAVE BAYS)
  // ---------------------------------------------------------------------------
  const ribProfMajor = GeoBuilder.gothicRibProfile(0.165);
  const ribProfDiag = GeoBuilder.gothicRibProfile(0.13);
  const ribProfTier = GeoBuilder.gothicRibProfile(0.095);
  const ribProfWall = GeoBuilder.gothicRibProfile(0.12);

  for (const zc of ARCH.BAY_CENTERS_Z) {
    const hbl = ARCH.BAY_LEN * 0.5;
    const gx = 16, gz = 14;
    const base = b.vault.vertexCount;
    const stride = gz + 1;

    for (let ix = 0; ix <= gx; ix++) {
      const fx = ix / gx;         // 0..1
      const sx = fx * 2 - 1;      // -1..1
      const x = sx * (hw + 0.05);
      for (let iz = 0; iz <= gz; iz++) {
        const fz = iz / gz;
        const szn = fz * 2 - 1;
        const z = zc + szn * (hbl + 0.04);
        const y = naveVaultY(Math.abs(sx), Math.abs(szn), true);
        // Smooth inward-downward normal via finite differences
        const eps = 0.02;
        const dydx = (naveVaultY(Math.abs(sx) + eps, Math.abs(szn), true) - naveVaultY(Math.max(0, Math.abs(sx) - eps), Math.abs(szn), true)) / (2 * eps * hw) * Math.sign(sx || 1);
        const dydz = (naveVaultY(Math.abs(sx), Math.abs(szn) + eps, true) - naveVaultY(Math.abs(sx), Math.max(0, Math.abs(szn) - eps), true)) / (2 * eps * hbl) * Math.sign(szn || 1);
        // Tile stone_vault.png 1:1 per bay (so its X-coffer lines align with the 3D diagonals!)
        b.vault.addVertex(x, y, z, dydx, -1.0, dydz, fx, fz);
      }
    }
    for (let ix = 0; ix < gx; ix++) {
      for (let iz = 0; iz < gz; iz++) {
        const i0 = base + ix * stride + iz;
        const i1 = i0 + stride;
        const i2 = i1 + 1;
        const i3 = i0 + 1;
        b.vault.pushTri(i0, i1, i2, [0, -1, 0]);
        b.vault.pushTri(i0, i2, i3, [0, -1, 0]);
      }
    }

    // Diagonal groin ribs + tierceron ribs (swept directly along exact vault surface minus slight proud offset!)
    const sampleVaultCurve = (fn, n = 16, drop = 0.06) => Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const [sx, szn] = fn(t);
      return [sx * hw, naveVaultY(Math.abs(sx), Math.abs(szn), false) - drop, zc + szn * hbl];
    });
    for (const sgnX of [-1, 1]) {
      for (const sgnZ of [-1, 1]) {
        // Primary diagonal rib: pier corner -> central bay boss
        b.dressed.addSweptTube(sampleVaultCurve((t) => [sgnX * (1 - t), sgnZ * (1 - t)], 16, 0.06), 0.13, { profile2D: ribProfDiag, refUp: [0, 1, 0] });
        // Tierceron rib A: pier corner -> transverse ridge midpoint
        b.dressed.addSweptTube(sampleVaultCurve((t) => [sgnX * (1 - t * 0.52), sgnZ * (1 - t)], 12, 0.05), 0.095, { profile2D: ribProfTier, refUp: [0, 1, 0] });
        // Tierceron rib B: pier corner -> longitudinal ridge midpoint
        b.dressed.addSweptTube(sampleVaultCurve((t) => [sgnX * (1 - t), sgnZ * (1 - t * 0.52)], 12, 0.05), 0.095, { profile2D: ribProfTier, refUp: [0, 1, 0] });
      }
    }
    // Transverse ridge rib (East wall arch apex -> central boss -> West wall arch apex)
    const trPts = sampleVaultCurve((t) => [t * 2 - 1, 0], 18, 0.05);
    b.dressed.addSweptTube(trPts, 0.10, { profile2D: ribProfTier, refUp: [0, 1, 0] });
    // Longitudinal wall arches on East & West
    for (const side of [-1, 1]) {
      const waPts = sampleVaultCurve((t) => [side, t * 2 - 1], 14, 0.06).map((p) => [side * (hw - 0.08), p[1], p[2]]);
      b.dressed.addSweptTube(waPts, 0.12, { profile2D: ribProfWall, refUp: [0, 1, 0] });
    }
    // Grand central boss + 4 tierceron bosses per bay
    buildVaultBoss(b, 0, naveVaultY(0, 0, false), zc, 1.25);
    for (const sgn of [-1, 1]) {
      buildVaultBoss(b, sgn * hw * 0.48, naveVaultY(0.48, 0, false), zc, 0.68);
      buildVaultBoss(b, 0, naveVaultY(0, 0.48, false), zc + sgn * hbl * 0.48, 0.68);
    }
  }

  // Major transverse arch ribs at all 4 pier lines + gilded brass keel fillet!
  for (const pz of ARCH.PIER_Z) {
    const pts = Array.from({ length: 25 }, (_, i) => {
      const sx = (i / 24) * 2 - 1;
      return [sx * hw, naveVaultY(Math.abs(sx), 1.0, false) - 0.08, pz];
    });
    b.dressed.addSweptTube(pts, 0.165, { profile2D: ribProfMajor, refUp: [0, 1, 0] });
    b.brass.addSweptTube(pts.map((p) => [p[0], p[1] - 0.16, p[2]]), 0.032, { sides: 5 });
    buildVaultBoss(b, 0, naveVaultY(0, 1.0, false), pz, 1.0);
  }
  // Continuous longitudinal ridge rib down center of nave + gilded fillet
  b.dressed.addSweptTube([[0, ARCH.VAULT_APEX_Y - 0.05, ARCH.SOUTH_Z], [0, ARCH.VAULT_APEX_Y - 0.05, ARCH.NORTH_Z]], 0.12, { profile2D: ribProfWall, refUp: [0, 1, 0] });
  b.brass.addSweptTube([[0, ARCH.VAULT_APEX_Y - 0.17, ARCH.SOUTH_Z], [0, ARCH.VAULT_APEX_Y - 0.17, ARCH.NORTH_Z]], 0.03, { sides: 5 });

  // ---------------------------------------------------------------------------
  // 10. NORTHERN APSE RADIATING UMBRELLA SEMI-VAULT (100% watertight!)
  // ---------------------------------------------------------------------------
  const hub = ARCH.APSE_HUB;
  const apseCurvePt = (a, c, t, s) => {
    // t in [0,1] along wall segment, s in [0,1] from wall (0) to hub (1)
    const wx = a[0] + (c[0] - a[0]) * t;
    const wz = a[1] + (c[1] - a[1]) * t;
    const wy = ARCH.SPRING_Y + ARCH.APSE_ARCH_RISE * pointedArchY(Math.abs(t * 2 - 1), 0.9);
    const ps = pointedArchY(1 - s, 0.75);
    return [
      wx + (hub[0] - wx) * s,
      wy + (hub[1] - wy) * ps,
      wz + (hub[2] - wz) * s,
    ];
  };
  const apSegs = [[ap0, ap1], [ap1, ap2], [ap2, ap3]];
  for (const [a, c] of apSegs) {
    const nt = 10, ns = 8;
    for (let it = 0; it < nt; it++) {
      for (let is = 0; is < ns; is++) {
        const p0 = apseCurvePt(a, c, it / nt, is / ns);
        const p1 = apseCurvePt(a, c, (it + 1) / nt, is / ns);
        const p2 = apseCurvePt(a, c, (it + 1) / nt, (is + 1) / ns);
        const p3 = apseCurvePt(a, c, it / nt, (is + 1) / ns);
        if (is === ns - 1) {
          b.vaultPlain.addTri(p0, p1, p2, [0, -1, 0],
            [[(it / nt) * 2, (is / ns) * 2], [((it + 1) / nt) * 2, (is / ns) * 2], [((it + 0.5) / nt) * 2, 2]]);
        } else {
          b.vaultPlain.addQuad(p0, p1, p2, p3, [0, -1, 0],
            [[(it / nt) * 2, (is / ns) * 2], [((it + 1) / nt) * 2, (is / ns) * 2], [((it + 1) / nt) * 2, ((is + 1) / ns) * 2], [(it / nt) * 2, ((is + 1) / ns) * 2]]);
        }
      }
    }
    // Apse wall-arch rib + midpoint tierceron ridge rib
    const wa = Array.from({ length: 13 }, (_, i) => apseCurvePt(a, c, i / 12, 0.02));
    b.dressed.addSweptTube(wa, 0.11, { profile2D: ribProfWall, refUp: [0, 1, 0] });
    const mid = Array.from({ length: 11 }, (_, i) => apseCurvePt(a, c, 0.5, i / 10)).map((p) => [p[0], p[1] - 0.06, p[2]]);
    b.dressed.addSweptTube(mid, 0.09, { profile2D: ribProfTier, refUp: [0, 1, 0] });
  }
  // Stitch fan triangle between North transverse arch (z=8.1) and APSE_HUB (watertight transition!)
  const ntFan = 16;
  const northArchPt = (t) => {
    const sx = t * 2 - 1;
    return [sx * hw, naveVaultY(Math.abs(sx), 1.0, false), ARCH.NORTH_Z];
  };
  for (let i = 0; i < ntFan; i++) {
    const a = northArchPt(i / ntFan);
    const c = northArchPt((i + 1) / ntFan);
    for (let is = 0; is < 6; is++) {
      const s0 = is / 6, s1 = (is + 1) / 6;
      const interp = (pt, s) => [pt[0] + (hub[0] - pt[0]) * s, pt[1] + (hub[1] - pt[1]) * pointedArchY(1 - s, 0.7), pt[2] + (hub[2] - pt[2]) * s];
      if (is === 5) {
        b.vaultPlain.addTri(interp(a, s0), interp(c, s0), hub, [0, -1, 0],
          [[i / 6, s0 * 2], [(i + 1) / 6, s0 * 2], [(i + 0.5) / 6, 2]]);
      } else {
        b.vaultPlain.addQuad(interp(a, s0), interp(c, s0), interp(c, s1), interp(a, s1), [0, -1, 0],
          [[i / 6, s0 * 2], [(i + 1) / 6, s0 * 2], [(i + 1) / 6, s1 * 2], [i / 6, s1 * 2]]);
      }
    }
  }
  // Radiating apse ribs from all 4 piers + central ridge to hub + grand gilded apse pendant boss!
  for (const pt of ARCH.APSE_PTS) {
    const rpts = Array.from({ length: 13 }, (_, i) => {
      const s = i / 12;
      return [pt[0] + (hub[0] - pt[0]) * s, ARCH.SPRING_Y + (hub[1] - ARCH.SPRING_Y) * pointedArchY(1 - s, 0.75) - 0.08, pt[1] + (hub[2] - pt[1]) * s];
    });
    b.dressed.addSweptTube(rpts, 0.135, { profile2D: ribProfDiag, refUp: [0, 1, 0] });
    b.brass.addSweptTube(rpts.map((p) => [p[0], p[1] - 0.12, p[2]]), 0.025, { sides: 5 });
  }
  b.dressed.addSweptTube([[0, ARCH.VAULT_APEX_Y - 0.06, ARCH.NORTH_Z], [hub[0], hub[1] - 0.06, hub[2]]], 0.11, { profile2D: ribProfTier, refUp: [0, 1, 0] });
  buildVaultBoss(b, hub[0], hub[1], hub[2], 1.45);

  // Outer backup dark roof cap above vaults (safety shield against 1px vertex-snap cracks)
  b.soot.addQuad([-6.6, 11.75, -9.8], [6.6, 11.75, -9.8], [6.6, 11.75, 13.4], [-6.6, 11.75, 13.4], [0, -1, 0]);

  // ---------------------------------------------------------------------------
  // 11. WEST & SOUTH UPPER MEZZANINE SCHOLAR'S GALLERY (y = 4.35m)
  // ---------------------------------------------------------------------------
  const gy = ARCH.GAL_Y;
  const gd = ARCH.GAL_DEPTH;
  const railH = ARCH.GAL_RAIL_H;

  // West gallery deck (runs from z = -8.1 to z = +8.1, spanning 3 bays, leaving crisp cutout notch for chimney breast?
  // Better: gallery bridges cleanly right at x = -3.48 with chimney breast recessed into x = -5.0..-3.65, flue tapering gracefully!)
  const wLen = ARCH.NORTH_Z - ARCH.SOUTH_Z;
  b.wood.addBox(-hw + gd * 0.5, gy - 0.14, 0, gd, 0.28, wLen, 0, 2.2, 0.03);
  // Carved timber fascia & molded cornice lip
  b.wood.addBox(-hw + gd + 0.04, gy - 0.06, 0, 0.18, 0.22, wLen, 0, 2.0, 0.025);
  b.brass.addBox(-hw + gd + 0.12, gy - 0.16, 0, 0.03, 0.035, wLen, 0, 2.0, 0.0);
  // Exposed dark oak support joists underneath gallery
  for (let z = ARCH.SOUTH_Z + 0.6; z <= ARCH.NORTH_Z - 0.5; z += 1.08) {
    b.wood.addBox(-hw + gd * 0.5, gy - 0.34, z, gd + 0.06, 0.16, 0.16, 0, 1.8, 0.02);
  }
  // Sculpted stone corbels + pointed timber arches under West gallery
  for (const pz of ARCH.PIER_Z) {
    // Stepped stone bracket under gallery edge
    b.dressed.addLathe(-hw + 0.52, gy - 0.88, pz, [
      [0.08, 0], [0.22, 0.18], [0.26, 0.38], [0.38, 0.58], [0.42, 0.72],
    ], 6, { smooth: false });
    // Curved diagonal oak knee-brace from pier down to gallery outer beam
    b.wood.addSweptTube([
      [-hw + 0.28, gy - 1.15, pz],
      [-hw + 0.72, gy - 0.62, pz],
      [-hw + gd - 0.08, gy - 0.24, pz],
    ], 0.09, { sides: 6 });
    // Turned newel post & brass acorn finial on balustrade
    b.wood.addLathe(-hw + gd - 0.04, gy, pz, [
      [0.11, 0], [0.11, 0.16], [0.08, 0.24], [0.08, railH - 0.08], [0.12, railH], [0.11, railH + 0.08],
    ], 8, { smooth: false });
    b.brass.addLathe(-hw + gd - 0.04, gy + railH + 0.08, pz, [
      [0.07, 0], [0.085, 0.06], [0.055, 0.14], [0.01, 0.20],
    ], 8, { smooth: true });
  }
  // Pierced Gothic trefoil balustrade along West gallery (alpha-cutout panels + molded handrail)
  const wRailX = -hw + gd - 0.04;
  b.balustrade.addQuad(
    [wRailX, gy + 0.04, ARCH.SOUTH_Z + gd], [wRailX, gy + 0.04, ARCH.NORTH_Z - 0.1],
    [wRailX, gy + railH - 0.06, ARCH.NORTH_Z - 0.1], [wRailX, gy + railH - 0.06, ARCH.SOUTH_Z + gd],
    [1, 0, 0], [[0, 0], [16, 0], [16, 1], [0, 1]]
  );
  b.wood.addBox(wRailX, gy + railH - 0.02, (ARCH.SOUTH_Z + gd + ARCH.NORTH_Z) * 0.5, 0.18, 0.10, wLen - gd, 0, 1.8, 0.02);
  // North return rail closing off West gallery at z = +8.1
  b.balustrade.addQuad([-hw + 0.2, gy + 0.04, ARCH.NORTH_Z - 0.1], [wRailX, gy + 0.04, ARCH.NORTH_Z - 0.1],
    [wRailX, gy + railH - 0.06, ARCH.NORTH_Z - 0.1], [-hw + 0.2, gy + railH - 0.06, ARCH.NORTH_Z - 0.1],
    [0, 0, 1], [[0, 0], [2, 0], [2, 1], [0, 1]]);
  b.wood.addBox(-hw + gd * 0.5, gy + railH - 0.02, ARCH.NORTH_Z - 0.1, gd, 0.10, 0.18, 0, 1.6, 0.02);

  // South choir/organ gallery balcony returning across z = -8.1 -> -6.58
  const sRailZ = sz + gd - 0.04;
  b.wood.addBox(gd * 0.5, gy - 0.14, sz + gd * 0.5, hw * 2 - gd, 0.28, gd, 0, 2.2, 0.03);
  b.wood.addBox(gd * 0.5, gy - 0.06, sz + gd + 0.04, hw * 2 - gd, 0.22, 0.18, 0, 2.0, 0.025);
  b.brass.addBox(gd * 0.5, gy - 0.16, sz + gd + 0.12, hw * 2 - gd, 0.035, 0.03, 0, 2.0, 0);
  // Two slender carved oak columns flanking the South portal supporting the balcony!
  for (const cx of [-2.05, 2.05]) {
    b.wood.addLathe(cx, 0, sRailZ - 0.08, [
      [0.24, 0], [0.24, 0.28], [0.16, 0.42], [0.14, gy - 0.62], [0.22, gy - 0.36], [0.26, gy - 0.22],
    ], 8, { smooth: false });
    b.brass.addLathe(cx, 0.34, sRailZ - 0.08, [[0.18, 0], [0.20, 0.04], [0.18, 0.08]], 8);
    // Corner balustrade newel posts & finials
    b.wood.addLathe(cx, gy, sRailZ, [[0.11, 0], [0.08, 0.22], [0.08, railH - 0.08], [0.12, railH + 0.06]], 8, { smooth: false });
    b.brass.addLathe(cx, gy + railH + 0.06, sRailZ, [[0.065, 0], [0.08, 0.06], [0.01, 0.18]], 8, { smooth: true });
    colliders.push({ type: 'circle', x: cx, z: sRailZ - 0.08, r: 0.28 });
  }
  b.balustrade.addQuad([wRailX, gy + 0.04, sRailZ], [hw - 0.2, gy + 0.04, sRailZ],
    [hw - 0.2, gy + railH - 0.06, sRailZ], [wRailX, gy + railH - 0.06, sRailZ],
    [0, 0, 1], [[0, 0], [9, 0], [9, 1], [0, 1]]);
  b.wood.addBox((wRailX + hw) * 0.5, gy + railH - 0.02, sRailZ, hw - wRailX, 0.10, 0.18, 0, 1.8, 0.02);

  // ---------------------------------------------------------------------------
  // 12. SPIRAL TURRET STAIRCASE (South-West corner ascending into West gallery!)
  // ---------------------------------------------------------------------------
  const stX = -3.95, stZ = -7.05, stR = 0.92, stSteps = 20;
  // Central molded stone newel pillar
  b.dressed.addLathe(stX, 0, stZ, [
    [0.24, 0], [0.24, 0.28], [0.16, 0.42], [0.15, gy + 1.05], [0.22, gy + 1.25], [0.06, gy + 1.48],
  ], 8, { smooth: false });
  b.brass.addLathe(stX, gy + 1.46, stZ, [[0.04, 0], [0.10, 0.08], [0.02, 0.22]], 8, { smooth: true });

  const railPath = [];
  for (let i = 0; i < stSteps; i++) {
    const a0 = -0.35 + i * 0.31;
    const a1 = a0 + 0.33;
    const y = i * (gy / stSteps);
    const th = 0.12;
    const ri = 0.15;
    const p0i = [stX + Math.cos(a0) * ri, y + th, stZ + Math.sin(a0) * ri];
    const p0o = [stX + Math.cos(a0) * stR, y + th, stZ + Math.sin(a0) * stR];
    const p1o = [stX + Math.cos(a1) * stR, y + th, stZ + Math.sin(a1) * stR];
    const p1i = [stX + Math.cos(a1) * ri, y + th, stZ + Math.sin(a1) * ri];
    // Top tread
    b.wood.addQuad(p0i, p0o, p1o, p1i, [0, 1, 0], [[0, 0], [0.6, 0], [0.6, 0.25], [0, 0.25]]);
    // Underside
    b.wood.addQuad([p0i[0], y, p0i[2]], [p1i[0], y, p1i[2]], [p1o[0], y, p1o[2]], [p0o[0], y, p0o[2]], [0, -1, 0]);
    // Outer riser face
    const aMid = (a0 + a1) * 0.5;
    b.wood.addQuad([p0o[0], y, p0o[2]], [p1o[0], y, p1o[2]], p1o, p0o, [Math.cos(aMid), 0, Math.sin(aMid)]);
    // Front & back risers (seals every spiral stair wedge completely watertight!)
    b.dressed.addQuad([p0i[0], y, p0i[2]], [p0o[0], y, p0o[2]], p0o, p0i, [Math.sin(a0), 0, -Math.cos(a0)]);
    b.dressed.addQuad([p1o[0], y, p1o[2]], [p1i[0], y, p1i[2]], p1i, p1o, [-Math.sin(a1), 0, Math.cos(a1)]);
    // Vertical wrought-iron baluster & helical rail point
    const bx = stX + Math.cos(aMid) * (stR - 0.06);
    const bz = stZ + Math.sin(aMid) * (stR - 0.06);
    b.iron.addStrut([bx, y + th, bz], [bx, y + th + 0.92, bz], 0.018, 0.018, 5);
    railPath.push([bx, y + th + 0.92, bz]);
  }
  b.iron.addSweptTube(railPath, 0.032, { sides: 6 });
  colliders.push({ type: 'circle', x: stX, z: stZ, r: stR + 0.08 });

  // Pier circle colliders (keep player from clipping into clustered pier shafts)
  for (const pz of ARCH.PIER_Z) {
    colliders.push({ type: 'circle', x: -hw + 0.16, z: pz, r: 0.48 });
    colliders.push({ type: 'circle', x: hw - 0.16, z: pz, r: 0.48 });
  }
  colliders.push({ type: 'circle', x: ap1[0] + 0.08, z: ap1[1] - 0.12, r: 0.45 });
  colliders.push({ type: 'circle', x: ap2[0] - 0.08, z: ap2[1] - 0.12, r: 0.45 });

  return { windows };
}
