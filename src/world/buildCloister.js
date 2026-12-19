import { GeoBuilder } from '../utils/geoBuilder.js';
import { pointedArchY, samplePointedArch } from '../utils/archMath.js';
import { CLOISTER } from './cloisterState.js';

const UV_STONE = 2.4;
const UV_CARVED = 1.8;

// Inner arcade pier sizes (single source shared by the arcade builder and roof stations)
const CLOISTER_CORNER_PIER = 0.52;
const CLOISTER_MID_PIER = 0.38;

/**
 * Structural stations for exposed roof carpentry, derived 1:1 from the inner arcade
 * below: every pier centerline, both bifora bay centers and both gate axes — mirrored
 * about the cloister centerlines, plus the midpoint common rafter of each bay span.
 * Rafters therefore land on piers/gate axes the eye already reads as structure,
 * instead of an arbitrary 0.92 m phase that fought the bay rhythm (Pass 16, img-3/4).
 */
export function computeCloisterRoofStations() {
  const C = CLOISTER;
  const nsMidW = C.CX - C.GATE_NS_HW - CLOISTER_MID_PIER * 0.5;
  const nsMidE = C.CX + C.GATE_NS_HW + CLOISTER_MID_PIER * 0.5;
  const bifW = ((C.GX_W + CLOISTER_CORNER_PIER * 0.5) + (nsMidW - CLOISTER_MID_PIER * 0.5)) * 0.5;
  const bifE = ((nsMidE + CLOISTER_MID_PIER * 0.5) + (C.GX_E - CLOISTER_CORNER_PIER * 0.5)) * 0.5;
  const ewMidS = C.CZ - C.GATE_EW_HW - CLOISTER_MID_PIER * 0.5;
  const ewMidN = C.CZ + C.GATE_EW_HW + CLOISTER_MID_PIER * 0.5;
  const bifS = ((C.GZ_S + CLOISTER_CORNER_PIER * 0.5) + (ewMidS - CLOISTER_MID_PIER * 0.5)) * 0.5;
  const bifN = ((ewMidN + CLOISTER_MID_PIER * 0.5) + (C.GZ_N - CLOISTER_CORNER_PIER * 0.5)) * 0.5;
  const withMidpoints = (structural) => {
    const out = [];
    for (let i = 0; i < structural.length - 1; i++) {
      out.push((structural[i] + structural[i + 1]) * 0.5);
      if (i > 0) out.push(structural[i]);
    }
    return out.sort((a, b) => a - b);
  };
  return {
    // Common-rafter stations along X (N/S slopes) and along Z (E/W slopes); corner
    // stations are carried by the diagonal hip rafters, never duplicated.
    ns: withMidpoints([C.GX_W, bifW, nsMidW, C.CX, nsMidE, bifE, C.GX_E]),
    ew: withMidpoints([C.GZ_S, bifS, ewMidS, C.CZ, ewMidN, bifN, C.GZ_N]),
    nsStructural: [C.GX_W, bifW, nsMidW, C.CX, nsMidE, bifE, C.GX_E],
    ewStructural: [C.GZ_S, bifS, ewMidS, C.CZ, ewMidN, bifN, C.GZ_N],
  };
}

/**
 * Sunken monastic ledger slabs in the garth quadrants (Pass 16): aligned to each
 * quadrant's grid (no crooked rotations), fully inside the moss beds, clear of the
 * yews, paths and herb clumps. Exported for navigation/clearance regression tests.
 */
export const CLOISTER_LEDGERS = [
  { x: -17.45, z: -20.15, w: 0.98, d: 1.32, rot: 0.015 },  // NW quadrant
  { x: -13.45, z: -20.15, w: 0.98, d: 1.32, rot: -0.012 }, // NE quadrant
  { x: -17.35, z: -24.35, w: 0.98, d: 1.32, rot: -0.010 }, // SW quadrant
];

/**
 * Helper: evaluate quadratic Bezier curve in 3D for smooth gnarled tree trunks,
 * branches, and forged iron wellhead scrolls.
 */
function sampleQuad3(p0, p1, p2, steps = 8) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const m = 1 - t;
    pts.push([
      m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
      m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1],
      m * m * p0[2] + 2 * m * t * p1[2] + t * t * p2[2],
    ]);
  }
  return pts;
}

/**
 * Helper: upright multi-card crossed foliage clump anchored strictly at `baseY`
 * (slightly buried below the moss plane so stems never float).
 */
function addFoliageClump(builder, cx, baseY, cz, width, height, rng, cards = 3, tintMin = 0.84, tintMax = 1.06) {
  const hw = width * 0.5;
  const baseRot = rng() * Math.PI * 2;
  for (let i = 0; i < cards; i++) {
    const a = baseRot + (i / cards) * Math.PI + (rng() - 0.5) * 0.24;
    const cs = Math.cos(a), sn = Math.sin(a);
    const tilt = (rng() - 0.5) * 0.08;
    const jx = (rng() - 0.5) * 0.04;
    const jz = (rng() - 0.5) * 0.04;
    const w = hw * (0.90 + rng() * 0.20);
    const h = height * (0.88 + rng() * 0.22);
    const p0 = [cx + jx - cs * w, baseY, cz + jz - sn * w];
    const p1 = [cx + jx + cs * w, baseY, cz + jz + sn * w];
    const p2 = [cx + jx + cs * w - sn * tilt, baseY + h, cz + jz + sn * w + cs * tilt];
    const p3 = [cx + jx - cs * w - sn * tilt, baseY + h, cz + jz - sn * w + cs * tilt];
    const n = [-sn, 0.25, cs];
    const shade = tintMin + rng() * (tintMax - tintMin);
    builder.setTint(shade * 0.96, shade, shade * 1.02);
    builder.addQuad(p0, p1, p2, p3, n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  builder.resetTint();
}

/**
 * Helper: strict zero-brass open-caged 4-sided blackened wrought-iron cloister lantern.
 * Suspended either from a ceiling chain or an iron wall bracket; when `lit = true`,
 * holds a forged iron oil saucer + wick flame (never a decorative candle or gold ring).
 */
function addCloisterIronLantern(b, lanternAnchors, x, topY, z, drop, scale = 1.0, lit = false) {
  const s = scale;
  const lTop = topY - drop;
  const lBot = lTop - 0.34 * s;
  const r = 0.115 * s;
  const iron = b.cloisterIron;

  if (drop > 0.02) {
    iron.addStrut([x, topY, z], [x, lTop + 0.14 * s, z], 0.010 * s, 0.010 * s, 5);
  }
  // Steep 4-sided forged pyramidal rain hood + vented chimney cap
  iron.addLathe(x, lTop, z, [
    [r * 1.38, 0], [r * 1.24, 0.024 * s], [r * 0.56, 0.105 * s],
    [r * 0.28, 0.13 * s], [r * 0.28, 0.155 * s], [0.014 * s, 0.185 * s],
  ], 4, { rotY: Math.PI / 4, smooth: false, capTop: true });
  // Tapered bottom drip pan & dark iron drop finial
  iron.addLathe(x, lBot - 0.075 * s, z, [
    [0.010 * s, 0], [0.032 * s, 0.04 * s], [r * 0.96, 0.072 * s], [r * 0.88, 0.095 * s],
  ], 4, { rotY: Math.PI / 4, smooth: false, capTop: true });

  // 4 slender tapered square-cage iron corner bars + top/bottom horizontal rails
  const botPts = [];
  const topPts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cs = Math.cos(a), sn = Math.sin(a);
    const pB = [x + cs * r * 0.88, lBot + 0.012 * s, z + sn * r * 0.88];
    const pT = [x + cs * r * 1.08, lTop + 0.004 * s, z + sn * r * 1.08];
    botPts.push(pB);
    topPts.push(pT);
    iron.addStrut(pB, pT, 0.009 * s, 0.009 * s, 4);
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    iron.addStrut(botPts[i], botPts[j], 0.007 * s, 0.007 * s, 4);
    iron.addStrut(topPts[i], topPts[j], 0.007 * s, 0.007 * s, 4);
  }
  // Small forged iron oil dish inside cage (empty when unlit; short iron wick + dim flame when lit)
  iron.addLathe(x, lBot + 0.024 * s, z, [
    [0.048 * s, 0], [0.056 * s, 0.018 * s], [0.038 * s, 0.028 * s],
  ], 8, { smooth: false, capTop: true });
  if (lit) {
    iron.addStrut([x, lBot + 0.046 * s, z], [x, lBot + 0.095 * s, z], 0.008 * s, 0.006 * s, 5);
    lanternAnchors?.push([x, lBot + 0.165 * s, z]);
  }
}

/**
 * Helper: double-faced pierced pointed-arch cloister wall panel with finely subdivided
 * spandrels (no flat-chord gaps), jamb/sill reveals, curved arch intrados soffit, deep
 * exterior cliff skirt to ABYSS_Y, and optional pure-stone Gothic tracery.
 */
function addPiercedCloisterWall(b, at, inN, outN, uDir, opts) {
  const {
    uMin, uMax, yBot = 0, yTop,
    openHW, openYBot = 0, openSpring, openRise,
    wallT = CLOISTER.WALL_T,
    centerOffset = 0.84,
    extYBot = CLOISTER.ABYSS_Y,
    tracery = 'none', // 'none' | 'twin' | 'lancet'
    withExtTrim = true,
    withInTrim = true,
    // Blind finished panel (carved stone, recessed behind the tracery): used where a
    // neighboring wing stands 0.4-1.1 m beyond the opening, so an open window would
    // stare into a blank foreign wall instead of sky. South loggia windows stay open.
    blindPanel = false,
  } = opts;
  const stone = b.cloisterStone;
  const carved = b.cloisterCarved;
  const archY = (u) => openSpring + openRise * pointedArchY(Math.min(1, Math.abs(u) / openHW), centerOffset);

  const emitRect = (mat, ua, ub, ya, yb, d, n, uvS = UV_STONE) => {
    if (ub - ua < 0.003 || yb - ya < 0.003) return;
    mat.addQuad(
      at(ua, ya, d), at(ub, ya, d), at(ub, yb, d), at(ua, yb, d),
      n, [[ua / uvS, ya / uvS], [ub / uvS, ya / uvS], [ub / uvS, yb / uvS], [ua / uvS, yb / uvS]],
    );
  };

  // Flanking full-height piers/cheeks
  emitRect(stone, uMin, -openHW, yBot, yTop, 0, inN);
  emitRect(stone, openHW, uMax, yBot, yTop, 0, inN);
  emitRect(stone, uMin, -openHW, extYBot, yTop, wallT, outN);
  emitRect(stone, openHW, uMax, extYBot, yTop, wallT, outN);

  // Lower apron / parapet beneath opening sill
  if (openYBot > yBot + 0.005) {
    emitRect(stone, -openHW, openHW, yBot, openYBot, 0, inN);
    emitRect(stone, -openHW, openHW, extYBot, openYBot, wallT, outN);
    // Horizontal stone sill reveal & projecting chamfered coping ledge (pure carved stone)
    carved.addQuad(
      at(-openHW, openYBot, -0.04), at(openHW, openYBot, -0.04),
      at(openHW, openYBot, wallT + 0.05), at(-openHW, openYBot, wallT + 0.05),
      [0, 1, 0], [[0, 0], [(openHW * 2) / UV_CARVED, 0], [(openHW * 2) / UV_CARVED, 0.35], [0, 0.35]],
    );
    // Subtle underside sill drip lip on inner & outer faces
    emitRect(carved, -openHW - 0.02, openHW + 0.02, openYBot - 0.09, openYBot, -0.04, inN, UV_CARVED);
    emitRect(carved, -openHW - 0.02, openHW + 0.02, openYBot - 0.09, openYBot, wallT + 0.05, outN, UV_CARVED);
    carved.addQuad(
      at(-openHW - 0.02, openYBot - 0.09, -0.04), at(openHW + 0.02, openYBot - 0.09, -0.04),
      at(openHW + 0.02, openYBot - 0.09, 0.0), at(-openHW - 0.02, openYBot - 0.09, 0.0),
      [0, -1, 0],
    );
    carved.addQuad(
      at(-openHW - 0.02, openYBot - 0.09, wallT), at(openHW + 0.02, openYBot - 0.09, wallT),
      at(openHW + 0.02, openYBot - 0.09, wallT + 0.05), at(-openHW - 0.02, openYBot - 0.09, wallT + 0.05),
      [0, -1, 0],
    );
  } else {
    // Grounded exterior cliff skirt strictly below threshold y = yBot
    emitRect(stone, -openHW, openHW, extYBot, yBot, wallT, outN);
  }

  // Vertical stone jamb reveals (from sill up to arch springing)
  for (const s of [-1, 1]) {
    const ju = s * openHW;
    const jn = [-s * uDir[0], 0, -s * uDir[2]];
    carved.addQuad(
      at(ju, openYBot, 0), at(ju, openYBot, wallT),
      at(ju, openSpring, wallT), at(ju, openSpring, 0),
      jn, [[0, openYBot / UV_CARVED], [wallT / UV_CARVED, openYBot / UV_CARVED], [wallT / UV_CARVED, openSpring / UV_CARVED], [0, openSpring / UV_CARVED]],
    );
  }

  // Finely subdivided arched spandrel & curved intrados soffit (20 segments -> zero chord gaps!)
  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const ua = -openHW + (i / segs) * (openHW * 2);
    const ub = -openHW + ((i + 1) / segs) * (openHW * 2);
    const ya = archY(ua);
    const yb = archY(ub);
    if (yTop - Math.min(ya, yb) > 0.005) {
      stone.addQuad(
        at(ua, ya, 0), at(ub, yb, 0), at(ub, yTop, 0), at(ua, yTop, 0),
        inN, [[ua / UV_STONE, ya / UV_STONE], [ub / UV_STONE, yb / UV_STONE], [ub / UV_STONE, yTop / UV_STONE], [ua / UV_STONE, yTop / UV_STONE]],
      );
      stone.addQuad(
        at(ub, yb, wallT), at(ua, ya, wallT), at(ua, yTop, wallT), at(ub, yTop, wallT),
        outN, [[ub / UV_STONE, yb / UV_STONE], [ua / UV_STONE, ya / UV_STONE], [ua / UV_STONE, yTop / UV_STONE], [ub / UV_STONE, yTop / UV_STONE]],
      );
    }
    const du = ub - ua, dy = yb - ya, dl = Math.hypot(du, dy) || 1;
    const sn = [(dy / dl) * uDir[0], -Math.abs(du / dl), (dy / dl) * uDir[2]];
    carved.addQuad(
      at(ua, ya, 0), at(ub, yb, 0), at(ub, yb, wallT), at(ua, ya, wallT),
      sn, [[i * 0.18, 0], [(i + 1) * 0.18, 0], [(i + 1) * 0.18, wallT / UV_CARVED], [i * 0.18, wallT / UV_CARVED]],
    );
  }

  // Carved stone archivolt mouldings (use smooth: false when openHW < 1.05 to avoid miter flips!)
  const archPts = samplePointedArch(openHW + 0.02, openSpring, openRise + 0.02, 14, centerOffset);
  const smoothArch = openHW >= 1.05;
  if (withInTrim) {
    carved.addSweptTube(archPts.map(([u, y]) => at(u, y, -0.02)), 0.075, { sides: 6, smooth: smoothArch });
  }
  if (withExtTrim) {
    carved.addSweptTube(archPts.map(([u, y]) => at(u, y, wallT + 0.02)), 0.075, { sides: 6, smooth: smoothArch });
  }

  // Blind finished panel recessed behind the tracery (both faces, 14 mm apart so the
  // two skins never z-fight): the opening reads as an intentional blind bifora whose
  // carved panel sits deep in the reveal, not as a hole onto a foreign blank wall.
  if (blindPanel) {
    const dPIn = wallT * 0.60;
    const dPOut = dPIn + 0.014;
    const segsP = 16;
    for (let i = 0; i < segsP; i++) {
      const ua = -openHW + (i / segsP) * (openHW * 2);
      const ub = -openHW + ((i + 1) / segsP) * (openHW * 2);
      const ya = archY(ua), yb = archY(ub);
      carved.addQuad(
        at(ua, openYBot, dPIn), at(ub, openYBot, dPIn), at(ub, yb, dPIn), at(ua, ya, dPIn),
        inN, [[ua / UV_CARVED, openYBot / UV_CARVED], [ub / UV_CARVED, openYBot / UV_CARVED], [ub / UV_CARVED, yb / UV_CARVED], [ua / UV_CARVED, ya / UV_CARVED]],
      );
      carved.addQuad(
        at(ub, openYBot, dPOut), at(ua, openYBot, dPOut), at(ua, ya, dPOut), at(ub, yb, dPOut),
        outN, [[ub / UV_CARVED, openYBot / UV_CARVED], [ua / UV_CARVED, openYBot / UV_CARVED], [ua / UV_CARVED, ya / UV_CARVED], [ub / UV_CARVED, yb / UV_CARVED]],
      );
    }
  }

  // Engaged jamb colonnettes + impost blocks on BOTH faces of an opening: every window,
  // from either side, has finished shafts landing on the sill and capitals under the
  // springing (no more tracery tubes ending in mid-air at a bare jamb reveal).
  const addJambColonnettes = () => {
    const springH = openSpring - openYBot;
    const rotY = Math.atan2(uDir[2], uDir[0]);
    for (const s of [-1, 1]) {
      for (const dFace of [-0.03, wallT + 0.03]) {
        const [jx, , jz] = at(s * (openHW - 0.035), openYBot, dFace);
        carved.addLathe(jx, openYBot, jz, [
          [0.088, 0], [0.090, 0.07], [0.060, 0.15],
          [0.057, springH - 0.20], [0.072, springH - 0.09], [0.090, springH - 0.02],
        ], 10, { smooth: false, capTop: true });
        const [ix, iy, iz] = at(s * (openHW - 0.02), openSpring - 0.015, dFace);
        carved.addBox(ix, iy, iz, 0.20, 0.11, 0.16, rotY, 1.2, 0.012);
      }
    }
  };

  // Optional unglazed pure-stone Gothic twin-lancet tracery (ZERO gold/brass, ZERO glass!)
  if (tracery === 'twin') {
    const dm = wallT * 0.5;
    const subSpring = openSpring - 0.12;
    addJambColonnettes();
    // Coupled (paired) central colonnettes front-and-back across the wall thickness,
    // like the inner bifora arcade — never a single flat post floating mid-wall
    for (const ds of [dm - 0.105, dm + 0.105]) {
      const [mx, , mz] = at(0, 0, ds);
      carved.addLathe(mx, openYBot, mz, [
        [0.096, 0], [0.096, 0.08], [0.062, 0.15],
        [0.060, subSpring - openYBot - 0.17],
        [0.098, subSpring - openYBot - 0.04], [0.106, subSpring - openYBot],
      ], 8, { smooth: false, capTop: true });
    }
    // Shared double capital block tying the coupled colonnettes under the sub-arches
    {
      const [cx0, cy0, cz0] = at(0, subSpring - 0.015, dm);
      carved.addBox(cx0, cy0, cz0, 0.26, 0.11, wallT * 0.62, Math.atan2(uDir[2], uDir[0]), 1.2, 0.012);
    }
    // Twin pointed sub-arches on BOTH tracery planes (smooth: false -> zero flipped miters!)
    const subHW = openHW * 0.5;
    const subRise = Math.max(0.32, openRise * 0.56);
    for (const ds of [dm - 0.105, dm + 0.105]) {
      for (const sc of [-subHW, subHW]) {
        const sPts = samplePointedArch(subHW, subSpring, subRise, 10, 0.88)
          .map(([u, y]) => at(sc + u, Math.min(y, archY(sc + u) - 0.02), ds));
        carved.addSweptTube(sPts, 0.042, { sides: 6, smooth: false });
      }
    }
    // Pierced circular stone oculus rings on both planes, seated between sub-arches & apex
    const apex = openSpring + openRise;
    const ocuR = Math.min(0.24, (apex - subSpring) * 0.28);
    const ocuY = apex - ocuR - 0.09;
    if (ocuR >= 0.10 && ocuY - ocuR > subSpring + 0.04) {
      for (const ds of [dm - 0.105, dm + 0.105]) {
        const oPts = Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return at(Math.cos(a) * ocuR, ocuY + Math.sin(a) * ocuR, ds);
        });
        carved.addSweptTube(oPts, 0.034, { sides: 6, closed: true, smooth: false });
        carved.addStrut(at(0, subSpring, ds), at(0, ocuY - ocuR + 0.01, ds), 0.032, 0.032, 6);
      }
    }
  } else if (tracery === 'lancet') {
    // Austere narrow lancet finished the same way: jamb colonnettes on both faces
    // plus the projecting mid-depth impost blocks at springing.
    addJambColonnettes();
    for (const s of [-1, 1]) {
      const [px, py, pz] = at(s * (openHW - 0.01), openSpring - 0.04, wallT * 0.5);
      carved.addBox(px, py, pz, 0.16, 0.10, wallT + 0.08, Math.atan2(uDir[2], uDir[0]), 1.2, 0.012);
    }
  }
}

/**
 * Helper: build one square/rectangular chamfered pure-stone cloister pier
 * (stepped carved plinth, weathered ashlar shaft, molded stone capital & abacus — NO gold rings!).
 */
function addStonePier(b, x, z, sizeX, sizeZ, height, colliders, tag = 'cloister-pier') {
  const stone = b.cloisterStone;
  const carved = b.cloisterCarved;
  // Stepped carved plinth
  carved.addBox(x, 0.09, z, sizeX + 0.12, 0.18, sizeZ + 0.12, 0, 1.4, 0.016);
  carved.addBox(x, 0.24, z, sizeX + 0.06, 0.12, sizeZ + 0.06, 0, 1.4, 0.014);
  // Main stone shaft
  const shaftH = height - 0.56;
  stone.addBox(x, 0.30 + shaftH * 0.5, z, sizeX, shaftH, sizeZ, 0, 2.0, 0.022);
  // Simple stone necking band & flaring carved abacus block (strictly stone, zero brass!)
  carved.addBox(x, height - 0.23, z, sizeX + 0.05, 0.07, sizeZ + 0.05, 0, 1.4, 0.010);
  carved.addBox(x, height - 0.11, z, sizeX + 0.14, 0.14, sizeZ + 0.14, 0, 1.4, 0.014);
  if (colliders) {
    colliders.push({
      type: 'box',
      minX: x - sizeX * 0.5 - 0.04, maxX: x + sizeX * 0.5 + 0.04,
      minZ: z - sizeZ * 0.5 - 0.04, maxZ: z + sizeZ * 0.5 + 0.04,
      tag,
    });
  }
}

/**
 * Helper: classic medieval Gothic cloister twin-arch (bifora) arcade bay on a low parapet wall,
 * featuring COUPLED (paired) slender carved stone colonnettes sharing one double stone base and
 * double stone capital — 100% pure stone, ZERO gold/brass rings!
 */
function addCloisterBiforaBay(b, at, walkN, garthN, uDir, spanLen, colliders) {
  const hw = spanLen * 0.5;
  const wallT = 0.34;
  const halfT = wallT * 0.5;
  const paraH = CLOISTER.PARAPET_H; // 0.78
  const springY = 2.18;
  const archRise = 0.78;            // apex = 2.96
  const topY = CLOISTER.EAVE_IN_Y;  // 3.38
  const stone = b.cloisterStone;
  const carved = b.cloisterCarved;
  const rotY = Math.atan2(-uDir[2], uDir[0]);

  const [mx, , mz] = at(0, 0, 0);
  // Low stone dwarf parapet wall (y = 0..0.70) + overhanging chamfered carved stone coping sill (0.70..0.78)
  stone.addBox(mx, 0.35, mz, spanLen, 0.70, wallT, rotY, 1.8, 0.014);
  carved.addBox(mx, 0.74, mz, spanLen + 0.04, 0.085, wallT + 0.14, rotY, 1.4, 0.016);
  // Subtle base plinth along the dwarf parapet
  carved.addBox(mx, 0.055, mz, spanLen + 0.02, 0.11, wallT + 0.06, rotY, 1.4, 0.010);

  // Coupled (paired) central slender stone colonnettes — spaced across wall thickness (d = ±0.095)
  const colY0 = paraH;
  const colY1 = springY - 0.14;
  const colH = colY1 - colY0;
  // Shared double stone plinth & shared double stone abacus block (no gold!)
  carved.addBox(mx, colY0 + 0.05, mz, 0.24, 0.10, 0.38, rotY, 1.2, 0.012);
  carved.addBox(mx, springY - 0.07, mz, 0.28, 0.14, 0.42, rotY, 1.2, 0.014);
  for (const ds of [-0.092, 0.092]) {
    const [cx, , cz] = at(0, 0, ds);
    carved.addLathe(cx, colY0 + 0.09, cz, [
      [0.088, 0], [0.066, 0.06], [0.062, colH - 0.22],
      [0.072, colH - 0.16], [0.064, colH - 0.13], [0.094, colH - 0.02],
    ], 12, { smooth: true, capTop: true });
  }
  // Engaged slender colonnettes against the flanking pier ends (u = ±(hw - 0.04))
  for (const us of [-1, 1]) {
    const eu = us * (hw - 0.04);
    const [ex, , ez] = at(eu, 0, 0);
    carved.addBox(ex, colY0 + 0.045, ez, 0.14, 0.09, 0.34, rotY, 1.0, 0.010);
    carved.addBox(ex, springY - 0.065, ez, 0.18, 0.13, 0.38, rotY, 1.0, 0.012);
    for (const ds of [-0.082, 0.082]) {
      const [cx, , cz] = at(eu, 0, ds);
      carved.addLathe(cx, colY0 + 0.08, cz, [
        [0.074, 0], [0.056, 0.05], [0.052, colH - 0.20], [0.078, colH - 0.02],
      ], 10, { smooth: true, capTop: true });
    }
  }

  // Twin pointed sub-arches (smooth: false -> zero flipped miter tris!)
  const archHW = hw - 0.02;
  const subHW = archHW * 0.5;
  const subRise = 0.44;
  const relArchY = (u) => springY + archRise * pointedArchY(Math.min(1, Math.abs(u) / archHW), 0.86);
  for (const sc of [-subHW, subHW]) {
    for (const ds of [-0.085, 0.085]) {
      const sPts = samplePointedArch(subHW, springY, subRise, 10, 0.88)
        .map(([u, y]) => at(sc + u, Math.min(y, relArchY(sc + u) - 0.02), ds));
      carved.addSweptTube(sPts, 0.048, { sides: 6, smooth: false });
    }
  }
  // Pierced carved stone oculus ring centered in the pointed relieving arch tympanum
  const ocuR = 0.165;
  const ocuY = springY + archRise - ocuR - 0.07; // 2.725
  const oPts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return at(Math.cos(a) * ocuR, ocuY + Math.sin(a) * ocuR, 0);
  });
  carved.addSweptTube(oPts, 0.042, { sides: 6, closed: true, smooth: false });
  carved.addStrut(at(0, springY, 0), at(0, ocuY - ocuR + 0.01, 0), 0.038, 0.038, 6);

  // Outer relieving arch molded stone archivolts + finely subdivided solid spandrel up to EAVE_IN_Y
  const rPts = samplePointedArch(archHW, springY, archRise, 14, 0.86);
  for (const ds of [-halfT - 0.01, halfT + 0.01]) {
    carved.addSweptTube(rPts.map(([u, y]) => at(u, y, ds)), 0.068, { sides: 6, smooth: archHW >= 1.05 });
  }
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const ua = -hw + (i / segs) * spanLen;
    const ub = -hw + ((i + 1) / segs) * spanLen;
    const ya = relArchY(ua);
    const yb = relArchY(ub);
    stone.addQuad(
      at(ua, ya, -halfT), at(ub, yb, -halfT), at(ub, topY, -halfT), at(ua, topY, -halfT),
      walkN, [[ua / UV_STONE, ya / UV_STONE], [ub / UV_STONE, yb / UV_STONE], [ub / UV_STONE, topY / UV_STONE], [ua / UV_STONE, topY / UV_STONE]],
    );
    stone.addQuad(
      at(ub, yb, halfT), at(ua, ya, halfT), at(ua, topY, halfT), at(ub, topY, halfT),
      garthN, [[ub / UV_STONE, yb / UV_STONE], [ua / UV_STONE, ya / UV_STONE], [ua / UV_STONE, topY / UV_STONE], [ub / UV_STONE, topY / UV_STONE]],
    );
    const du = ub - ua, dy = yb - ya, dl = Math.hypot(du, dy) || 1;
    const sn = [(dy / dl) * uDir[0], -Math.abs(du / dl), (dy / dl) * uDir[2]];
    carved.addQuad(
      at(ua, ya, -halfT), at(ub, yb, -halfT), at(ub, yb, halfT), at(ua, ya, halfT),
      sn, [[i * 0.2, 0], [(i + 1) * 0.2, 0], [(i + 1) * 0.2, 0.25], [i * 0.2, 0.25]],
    );
  }
  // Top continuous stringcourse cap along the inner arcade beam
  stone.addQuad(
    at(-hw, topY, -halfT), at(hw, topY, -halfT), at(hw, topY, halfT), at(-hw, topY, halfT),
    [0, 1, 0],
  );

  // Collider for the low dwarf parapet (walk cleanly through the central open doorway bays instead!)
  const pA = at(-hw, 0, -halfT - 0.04);
  const pB = at(hw, 0, halfT + 0.04);
  colliders.push({
    type: 'box',
    minX: Math.min(pA[0], pB[0]), maxX: Math.max(pA[0], pB[0]),
    minZ: Math.min(pA[2], pB[2]), maxZ: Math.max(pA[2], pB[2]),
    tag: 'cloister-parapet',
  });
}

/**
 * Helper: open central pointed-arch portal through the inner cloister arcade into the garth.
 */
function addCloisterArcadePortal(b, at, walkN, garthN, uDir, openSpan) {
  const hw = openSpan * 0.5;
  const wallT = 0.34;
  const halfT = wallT * 0.5;
  const springY = 2.26;
  const rise = 0.80; // apex = 3.06
  const topY = CLOISTER.EAVE_IN_Y;
  const stone = b.cloisterStone;
  const carved = b.cloisterCarved;
  const archY = (u) => springY + rise * pointedArchY(Math.min(1, Math.abs(u) / hw), 0.86);

  // Flush carved stone threshold step marker (strictly 0.006 m proud, easy to step over)
  const rotY = Math.atan2(-uDir[2], uDir[0]);
  const [mx, , mz] = at(0, 0, 0);
  carved.addBox(mx, 0.003, mz, openSpan, 0.008, wallT + 0.08, rotY, 1.4, 0.003);

  // Double-sided molded stone archivolts
  const aPts = samplePointedArch(hw, springY, rise, 14, 0.86);
  for (const ds of [-halfT - 0.015, halfT + 0.015]) {
    carved.addSweptTube(aPts.map(([u, y]) => at(u, y, ds)), 0.075, { sides: 6, smooth: hw >= 1.05 });
  }
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const ua = -hw + (i / segs) * openSpan;
    const ub = -hw + ((i + 1) / segs) * openSpan;
    const ya = archY(ua);
    const yb = archY(ub);
    stone.addQuad(
      at(ua, ya, -halfT), at(ub, yb, -halfT), at(ub, topY, -halfT), at(ua, topY, -halfT),
      walkN, [[ua / UV_STONE, ya / UV_STONE], [ub / UV_STONE, yb / UV_STONE], [ub / UV_STONE, topY / UV_STONE], [ua / UV_STONE, topY / UV_STONE]],
    );
    stone.addQuad(
      at(ub, yb, halfT), at(ua, ya, halfT), at(ua, topY, halfT), at(ub, topY, halfT),
      garthN, [[ub / UV_STONE, yb / UV_STONE], [ua / UV_STONE, ya / UV_STONE], [ua / UV_STONE, topY / UV_STONE], [ub / UV_STONE, topY / UV_STONE]],
    );
    const du = ub - ua, dy = yb - ya, dl = Math.hypot(du, dy) || 1;
    const sn = [(dy / dl) * uDir[0], -Math.abs(du / dl), (dy / dl) * uDir[2]];
    carved.addQuad(
      at(ua, ya, -halfT), at(ub, yb, -halfT), at(ub, yb, halfT), at(ua, ya, halfT),
      sn,
    );
  }
  stone.addQuad(
    at(-hw, topY, -halfT), at(hw, topY, -halfT), at(hw, topY, halfT), at(-hw, topY, halfT),
    [0, 1, 0],
  );
}

/**
 * Helper: branch-attached yew foliage. Cards are spanned ALONG the bough axis (bottom edge
 * glued to the branch from p0 toward the tip p1) and rotated around that axis in crossed
 * layers, so needle sprays grow out of the wood instead of hanging as detached vertical
 * ribbons beside it. Root edge (uv.y = 0) stays on the branch, matching sway < 0.
 */
function addBranchFoliage(builder, p0, p1, height, rng, cards = 4) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const len = Math.hypot(...u) || 1;
  u[0] /= len; u[1] /= len; u[2] /= len;
  // Horizontal perpendicular (w) and up-ish perpendicular (v0) around the bough axis
  let w = [-u[2], 0, u[0]];
  const wl = Math.hypot(...w);
  if (wl < 1e-4) w = [1, 0, 0]; else { w[0] /= wl; w[2] /= wl; }
  const v0 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const a = [p0[0] + u[0] * len * 0.10, p0[1] + u[1] * len * 0.10, p0[2] + u[2] * len * 0.10];
  const b = [p1[0] + u[0] * 0.05, p1[1] + u[1] * 0.05, p1[2] + u[2] * 0.05];
  const phase = rng() * Math.PI;
  for (let i = 0; i < cards; i++) {
    const th = phase + (i / cards) * Math.PI + (rng() - 0.5) * 0.3;
    const cs = Math.cos(th), sn = Math.sin(th);
    // Card "height" direction: perpendicular to the bough, rotated around it
    const h = [w[0] * cs + v0[0] * sn, w[1] * cs + v0[1] * sn, w[2] * cs + v0[2] * sn];
    const hh = height * (0.85 + rng() * 0.3);
    const droop = 0.10 + rng() * 0.12; // outer edge sags slightly like real yew sprays
    const pA = a;
    const pB = b;
    const pC = [b[0] + h[0] * hh - u[0] * droop * 0.4, b[1] + h[1] * hh - droop * 0.35, b[2] + h[2] * hh - u[2] * droop * 0.4];
    const pD = [a[0] + h[0] * hh * 0.82, a[1] + h[1] * hh * 0.82, a[2] + h[2] * hh * 0.82];
    const n = [
      u[1] * h[2] - u[2] * h[1],
      u[2] * h[0] - u[0] * h[2],
      u[0] * h[1] - u[1] * h[0],
    ];
    const shade = 0.80 + rng() * 0.22;
    builder.setTint(shade * 0.96, shade, shade * 1.03);
    builder.addQuad(pA, pB, pC, pD, n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  builder.resetTint();
}

/**
 * Helper: sculpted somber Gothic churchyard yew tree (gnarled tapered weathered oak trunk,
 * ascending crooked boughs, and layered dark crossed-card `cloisterYew` foliage — ZERO glow!).
 */
function addCloisterYewTree(b, x, baseY, z, height, rng, colliders) {
  const timber = b.cloisterTimber;
  const leanX = (rng() - 0.5) * 0.22;
  const leanZ = (rng() - 0.5) * 0.22;
  const trunkR = 0.105 * (height / 3.0);
  const trunkTopY = baseY + height * 0.62;
  const trunkPts = [
    [x, baseY - 0.04, z],
    [x + leanX * 0.35, baseY + height * 0.20, z + leanZ * 0.35],
    [x - leanX * 0.20, baseY + height * 0.42, z + leanZ * 0.65],
    [x + leanX * 0.55, trunkTopY, z + leanZ * 0.85],
  ];
  timber.addSweptTube(trunkPts, trunkR, { sides: 8, radiusEnd: trunkR * 0.32, smooth: true });

  // 3 short exposed gnarled root flares gripping the damp moss
  for (let i = 0; i < 3; i++) {
    const a = i * ((Math.PI * 2) / 3) + rng() * 0.6;
    const rPts = sampleQuad3(
      [x + Math.cos(a) * trunkR * 2.3, baseY - 0.04, z + Math.sin(a) * trunkR * 2.3],
      [x + Math.cos(a) * trunkR * 1.1, baseY + 0.12, z + Math.sin(a) * trunkR * 1.1],
      [x + Math.cos(a) * trunkR * 0.3, baseY + 0.34, z + Math.sin(a) * trunkR * 0.3],
      5,
    );
    timber.addSweptTube(rPts, trunkR * 0.38, { sides: 6, radiusEnd: trunkR * 0.58, smooth: true });
  }

  // 4 ascending crooked dark boughs; needle sprays are glued ALONG each bough (never
  // detached vertical cards at the tip), plus one slender sub-twig per bough.
  const branchSegs = []; // exported for the foliage-attachment regression test
  const crownW = 0.92 * (height / 3.0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.45;
    const by0 = baseY + height * (0.28 + i * 0.09);
    const reach = crownW * (0.42 + rng() * 0.22);
    const bx1 = x + Math.cos(a) * reach;
    const bz1 = z + Math.sin(a) * reach;
    const by1 = by0 + height * (0.18 + rng() * 0.08);
    const midX = x + Math.cos(a) * reach * 0.55, midZ = z + Math.sin(a) * reach * 0.55, midY = by0 + 0.12;
    timber.addSweptTube(
      sampleQuad3([x, by0, z], [midX, midY, midZ], [bx1, by1, bz1], 5),
      trunkR * 0.42, { sides: 5, radiusEnd: 0.014, smooth: true },
    );
    // Foliage rooted along the whole bough axis, root edge on the wood
    branchSegs.push([[x, by0 + 0.05, z], [bx1, by1, bz1]]);
    addBranchFoliage(b.cloisterYew, [x, by0 + 0.05, z], [bx1, by1, bz1], crownW * 0.52, rng, 4);
    // Slender secondary twig branching off the bough mid-point, carrying its own spray
    const ta = a + 0.55 + rng() * 0.3;
    const tLen = reach * (0.42 + rng() * 0.15);
    const tx1 = midX + Math.cos(ta) * tLen, tz1 = midZ + Math.sin(ta) * tLen, ty1 = midY + height * (0.13 + rng() * 0.05);
    timber.addSweptTube(
      sampleQuad3([midX, midY, midZ], [(midX + tx1) * 0.5, (midY + ty1) * 0.5 + 0.05, (midZ + tz1) * 0.5], [tx1, ty1, tz1], 4),
      trunkR * 0.20, { sides: 5, radiusEnd: 0.008, smooth: true },
    );
    branchSegs.push([[midX, midY, midZ], [tx1, ty1, tz1]]);
    addBranchFoliage(b.cloisterYew, [midX, midY, midZ], [tx1, ty1, tz1], crownW * 0.36, rng, 3);
  }
  // Terminal leader twig rising past the trunk top, fully dressed along its length
  const apexX = x + leanX * 0.72, apexZ = z + leanZ * 1.05, apexY = baseY + height * 1.0;
  const leadBase = [x + leanX * 0.55, trunkTopY - 0.30, z + leanZ * 0.85];
  timber.addSweptTube(
    sampleQuad3(leadBase, [(leadBase[0] + apexX) * 0.5, (leadBase[1] + apexY) * 0.5, (leadBase[2] + apexZ) * 0.5], [apexX, apexY, apexZ], 4),
    trunkR * 0.26, { sides: 5, radiusEnd: 0.010, smooth: true },
  );
  branchSegs.push([leadBase, [apexX, apexY, apexZ]]);
  addBranchFoliage(b.cloisterYew, leadBase, [apexX, apexY, apexZ], crownW * 0.50, rng, 5);

  if (colliders) {
    colliders.push({ type: 'circle', x, z, r: Math.max(0.22, trunkR * 2.1), tag: 'cloister-yew' });
  }
  return branchSegs;
}

/**
 * Helper: simple austere monastic weathered-stone & oak cloister bench (zero gold!).
 */
function addCloisterBench(b, x, z, length, rotY, colliders) {
  const depth = 0.44;
  const seatH = 0.46;
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  // Thick weathered oak seat plank with subtle overhang
  b.cloisterTimber.addBox(x, seatH, z, length, 0.075, depth, rotY, 1.4, 0.010);
  // Twin carved stone slab legs
  for (const s of [-1, 1]) {
    const off = s * (length * 0.36);
    const lx = x + cs * off, lz = z - sn * off;
    b.cloisterCarved.addBox(lx, seatH * 0.5 - 0.02, lz, 0.14, seatH - 0.04, depth - 0.04, rotY, 1.2, 0.014);
    b.cloisterCarved.addBox(lx, 0.045, lz, 0.20, 0.09, depth + 0.02, rotY, 1.2, 0.010);
  }
  if (colliders) {
    const hx = Math.abs(cs) * (length * 0.5 + 0.04) + Math.abs(sn) * (depth * 0.5 + 0.04);
    const hz = Math.abs(sn) * (length * 0.5 + 0.04) + Math.abs(cs) * (depth * 0.5 + 0.04);
    colliders.push({ type: 'box', minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, tag: 'cloister-bench' });
  }
}

/**
 * Build the complete Open-Air Cloister («Открытый Клуатр · Тихие Аркады»).
 * Uses ONLY the 12 bespoke `cloister*` materials + `mats.cloisterWater` (ZERO brass, copper, or candles!).
 */
export function buildCloister(scene, b, mats, colliders, lanternAnchors, rng) {
  const C = CLOISTER;
  const stone = b.cloisterStone;
  const carved = b.cloisterCarved;
  const flag = b.cloisterFlagstone;
  const gravel = b.cloisterGravel;
  const moss = b.cloisterMoss;
  const slate = b.cloisterSlate;
  const timber = b.cloisterTimber;
  const iron = b.cloisterIron;

  // =========================================================================
  // 1. FLOORS, CRUCIFORM WET-GRAVEL PATHS, 4 MOSSY GARTHS & SUBSTRUCTURE
  // =========================================================================
  // 4 exact non-overlapping wet-flagstone ambulatory walks (y = 0.0)
  const emitFloor = (mat, x0, x1, z0, z1, y, uvU, uvV) => {
    mat.addQuad(
      [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1],
      [0, 1, 0], [[0, 0], [(x1 - x0) / uvU, 0], [(x1 - x0) / uvU, (z1 - z0) / uvV], [0, (z1 - z0) / uvV]],
    );
  };
  emitFloor(flag, C.X_W, C.X_E, C.GZ_N, C.Z_N, 0.0, 3.6, 1.8); // North walk
  emitFloor(flag, C.X_W, C.X_E, C.Z_S, C.GZ_S, 0.0, 3.6, 1.8); // South walk
  emitFloor(flag, C.X_W, C.GX_W, C.GZ_S, C.GZ_N, 0.0, 3.6, 1.8); // West walk
  emitFloor(flag, C.GX_E, C.X_E, C.GZ_S, C.GZ_N, 0.0, 3.6, 1.8); // East walk

  // East portal throat flagstone floor (x = -9.00 .. -7.40) + carved threshold slab
  emitFloor(flag, C.THROAT_X0, C.THROAT_X1, C.CZ - C.THROAT_HW, C.CZ + C.THROAT_HW, 0.0, 3.2, 1.6);
  // Threshold strips sit 5 mm proud of the flagstones (never coplanar with the floor quad:
  // a buried bottom face flush with y=0 shimmered through at grazing angles)
  carved.addBox(C.THROAT_X1 - 0.14, 0.014, C.CZ, 0.28, 0.018, C.THROAT_HW * 2.02, 0, 1.6, 0.006);
  carved.addBox(C.THROAT_X0 + 0.14, 0.014, C.CZ, 0.28, 0.018, C.THROAT_HW * 2.02, 0, 1.6, 0.006);

  // Cruciform wet-gravel walkways inside the open garth (y = -0.004, non-overlapping!)
  const pHW = C.PATH_HW;
  emitFloor(gravel, C.GX_W, C.GX_E, C.CZ - pHW, C.CZ + pHW, -0.004, 3.2, 1.6); // E-W spine
  emitFloor(gravel, C.CX - pHW, C.CX + pHW, C.CZ + pHW, C.GZ_N, -0.004, 3.2, 1.6); // N arm
  emitFloor(gravel, C.CX - pHW, C.CX + pHW, C.GZ_S, C.CZ - pHW, -0.004, 3.2, 1.6); // S arm

  // 4 recessed mossy lawn garth quadrants (y = -0.030) framed by chamfered carved stone curbs
  const quads = [
    { name: 'NW', x0: C.GX_W, x1: C.CX - pHW, z0: C.CZ + pHW, z1: C.GZ_N },
    { name: 'NE', x0: C.CX + pHW, x1: C.GX_E, z0: C.CZ + pHW, z1: C.GZ_N },
    { name: 'SW', x0: C.GX_W, x1: C.CX - pHW, z0: C.GZ_S, z1: C.CZ - pHW },
    { name: 'SE', x0: C.CX + pHW, x1: C.GX_E, z0: C.GZ_S, z1: C.CZ - pHW },
  ];
  for (const q of quads) {
    emitFloor(moss, q.x0, q.x1, q.z0, q.z1, -0.030, 2.8, 1.4);
    const qmx = (q.x0 + q.x1) * 0.5, qmz = (q.z0 + q.z1) * 0.5;
    const qw = q.x1 - q.x0, qd = q.z1 - q.z0;
    const curbW = 0.13, curbH = 0.085, curbY = 0.012;
    // Only curb the 2 interior edges bordering the gravel walkways (outer edges meet the arcade parapet!)
    const pathEdgeX = q.x0 < C.CX ? q.x1 - curbW * 0.5 : q.x0 + curbW * 0.5;
    const pathEdgeZ = q.z0 < C.CZ ? q.z1 - curbW * 0.5 : q.z0 + curbW * 0.5;
    carved.addBox(pathEdgeX, curbY, qmz, curbW, curbH, qd, 0, 1.2, 0.012);
    carved.addBox(qmx, curbY, pathEdgeZ, qw, curbH, curbW, 0, 1.2, 0.012);
  }

  // Solid underside plinth cap beneath the whole cloister so steep chasm views never see hollow floors
  stone.addQuad(
    [C.X_W - C.WALL_T, -0.42, C.Z_S - C.WALL_T],
    [C.X_W - C.WALL_T, -0.42, C.Z_N + C.WALL_T],
    [C.X_E + C.WALL_T, -0.42, C.Z_N + C.WALL_T],
    [C.X_E + C.WALL_T, -0.42, C.Z_S - C.WALL_T],
    [0, -1, 0],
  );

  // =========================================================================
  // 2. EAST PORTAL THROAT (x = -9.00 .. -7.40, z = -22.20) & OPEN OAK GATES
  // =========================================================================
  const tHW = C.THROAT_HW;
  const tSp = C.THROAT_SPRING;
  const tRise = C.THROAT_RISE;
  const tLen = C.THROAT_X1 - C.THROAT_X0; // 1.60
  const tWallT = 0.46;
  const tMidX = (C.THROAT_X0 + C.THROAT_X1) * 0.5;
  for (const zs of [-1, 1]) {
    const iz = C.CZ + zs * tHW;
    const oz = iz + zs * tWallT;
    // Inner throat side wall (y = 0 .. tSp). Segment x=-9.00..-8.44 is NOT repeated here:
    // the East wall's carved jamb reveal already skins exactly that patch on this plane,
    // and a second coplanar stone quad fought it as a ghosting texture (Pass 16, img-2).
    const jambEndX = C.X_E + C.WALL_T; // -8.44
    stone.addQuad(
      [jambEndX, 0, iz], [C.THROAT_X1, 0, iz], [C.THROAT_X1, tSp, iz], [jambEndX, tSp, iz],
      [0, 0, -zs], [[0.18, 0], [(C.THROAT_X1 - jambEndX) / UV_STONE + 0.18, 0], [(C.THROAT_X1 - jambEndX) / UV_STONE + 0.18, tSp / UV_STONE], [0.18, tSp / UV_STONE]],
    );
    // Outward-facing throat wall extending deep to ABYSS_Y (closes gap between Conservatory & Cloister!)
    stone.addQuad(
      [C.X_E + C.WALL_T, C.ABYSS_Y, oz], [C.THROAT_X1 - 0.24, C.ABYSS_Y, oz],
      [C.THROAT_X1 - 0.24, tSp + 0.26, oz], [C.X_E + C.WALL_T, tSp + 0.26, oz],
      [0, 0, zs], [[0, 0], [0.5, 0], [0.5, 14.0], [0, 14.0]],
    );
    // Carved stone impost stringcourse along throat springing line
    carved.addBox(tMidX, tSp - 0.03, iz - zs * 0.04, tLen + 0.04, 0.11, 0.12, 0, 1.4, 0.012);
    // Pitched slate exterior roof cap over the short throat bridge
    slate.addQuad(
      [C.X_E + C.WALL_T - 0.04, tSp + 0.24, oz + zs * 0.12],
      [C.THROAT_X1 - 0.02, tSp + 0.24, oz + zs * 0.12],
      [C.THROAT_X1 - 0.02, tSp + tRise + 0.34, C.CZ],
      [C.X_E + C.WALL_T - 0.04, tSp + tRise + 0.34, C.CZ],
      [0, 0.72, zs * 0.68], [[0, 0], [0.8, 0], [0.8, 1.1], [0, 1.1]],
    );
  }
  // Throat pointed barrel vault intrados + central transverse stone rib
  const tVaultPts = samplePointedArch(tHW, tSp, tRise, 14, 0.84);
  for (let i = 0; i < tVaultPts.length - 1; i++) {
    const [u0, y0] = tVaultPts[i], [u1, y1] = tVaultPts[i + 1];
    const du = u1 - u0, dy = y1 - y0, dl = Math.hypot(du, dy) || 1;
    const nIn = [0, -Math.abs(du / dl), dy / dl];
    stone.addQuad(
      [C.THROAT_X0, y0, C.CZ + u0], [C.THROAT_X1, y0, C.CZ + u0],
      [C.THROAT_X1, y1, C.CZ + u1], [C.THROAT_X0, y1, C.CZ + u1],
      nIn, [[0, i * 0.2], [tLen / UV_STONE, i * 0.2], [tLen / UV_STONE, (i + 1) * 0.2], [0, (i + 1) * 0.2]],
    );
  }
  carved.addSweptTube(tVaultPts.map(([u, y]) => [tMidX, y - 0.02, C.CZ + u]), 0.075, { sides: 6, smooth: true });
  // Pure carved stone archivolts & engaged jamb colonnettes framing BOTH ends of the portal throat (NO brass!)
  for (const [fx, dirX] of [[C.THROAT_X1, 1], [C.THROAT_X0, -1]]) {
    carved.addSweptTube(
      samplePointedArch(tHW + 0.02, tSp, tRise + 0.02, 16, 0.84).map(([u, y]) => [fx + dirX * 0.03, y, C.CZ + u]),
      0.11, { sides: 8, smooth: true },
    );
    carved.addSweptTube(
      samplePointedArch(tHW + 0.22, tSp, tRise + 0.20, 16, 0.84).map(([u, y]) => [fx + dirX * 0.06, y, C.CZ + u]),
      0.065, { sides: 6, smooth: true },
    );
    for (const zs of [-1, 1]) {
      const jz = C.CZ + zs * (tHW + 0.04);
      carved.addLathe(fx + dirX * 0.05, 0, jz, [
        [0.19, 0], [0.19, 0.18], [0.14, 0.28], [0.13, tSp - 0.16],
        [0.18, tSp - 0.02], [0.20, tSp + 0.04],
      ], 12, { smooth: true, capTop: true });
      carved.addBox(fx + dirX * 0.05, tSp + 0.06, jz, 0.30, 0.12, 0.42, 0, 1.4, 0.014);
    }
  }

  // Wide-open heavy weathered-oak & blackened-iron cloister gates folded back flat inside East ambulatory
  for (const zs of [-1, 1]) {
    const gx = C.X_E - 0.12;
    const zHinge = C.CZ + zs * (tHW + 0.10);
    const leafW = 1.05;
    const zEnd = zHinge + zs * leafW;
    const zMid = (zHinge + zEnd) * 0.5;
    const y0 = 0.04, y1 = 2.92;
    timber.addBox(gx, (y0 + y1) * 0.5, zMid, 0.075, y1 - y0, leafW, 0, 1.2, 0.008);
    // Blackened forged iron perimeter frame, 3 strap hinges bolted to jamb & dark iron ring pull (NO brass!)
    iron.addBox(gx - 0.042, (y0 + y1) * 0.5, zHinge, 0.03, y1 - y0, 0.08, 0, 0.8, 0.004);
    iron.addBox(gx - 0.042, (y0 + y1) * 0.5, zEnd, 0.03, y1 - y0, 0.08, 0, 0.8, 0.004);
    for (const hy of [0.46, 1.48, 2.52]) {
      iron.addBox(gx - 0.042, hy, zMid, 0.032, 0.085, leafW + 0.02, 0, 0.9, 0.004);
      iron.addStrut([C.X_E, hy, zHinge], [gx - 0.04, hy, zHinge], 0.026, 0.026, 6);
    }
    const rz = zEnd - zs * 0.20, ry = 1.32;
    iron.addBox(gx - 0.052, ry + 0.05, rz, 0.03, 0.18, 0.11, 0, 0.8, 0.004);
    const ringPts = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return [gx - 0.082, ry + Math.sin(a) * 0.058, rz + Math.cos(a) * 0.058];
    });
    iron.addSweptTube(ringPts, 0.011, { sides: 5, closed: true, smooth: false });
  }

  // =========================================================================
  // 3. OUTER PERIMETER WALLS, OPEN TRACERIED LOGGIAS & WEST MEMORIAL NICHE
  // =========================================================================
  const wt = C.WALL_T;
  const outH = C.OUT_WALL_H; // 4.38
  const pH = C.OUT_PARAPET_H; // 1.04

  // 4 solid outer corner piers + grounded stepped exterior buttresses dropping to ABYSS_Y
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx > 0 ? C.X_E + wt * 0.5 : C.X_W - wt * 0.5;
      const pz = sz > 0 ? C.Z_N + wt * 0.5 : C.Z_S - wt * 0.5;
      stone.addBox(px, (outH + 0.24 + C.ABYSS_Y) * 0.5, pz, wt + 0.14, outH + 0.24 - C.ABYSS_Y, wt + 0.14, 0, 2.4, 0.02);
      // Stepped exterior buttress only on South & West/East corners (keep North tight inside UpperLanding gap!)
      if (sz < 0) {
        stone.addBox(px, (outH - 0.4 + C.ABYSS_Y) * 0.5, pz - wt * 0.68, 0.56, outH - 0.4 - C.ABYSS_Y, 0.46, 0, 2.4, 0.02);
        carved.addBox(px, outH - 0.36, pz - wt * 0.68, 0.64, 0.14, 0.52, 0, 1.4, 0.016);
      }
      if (sx < 0) {
        stone.addBox(px - wt * 0.64, (outH - 0.4 + C.ABYSS_Y) * 0.5, pz, 0.40, outH - 0.4 - C.ABYSS_Y, 0.56, 0, 2.4, 0.02);
        carved.addBox(px - wt * 0.64, outH - 0.36, pz, 0.46, 0.14, 0.64, 0, 1.4, 0.016);
      }
    }
  }

  // SOUTH outer wall (z = -27.80): 3 grand open unglazed twin-lancet traceried viewing loggia bays
  // looking straight out over the moonlit mountain abyss!
  const nsBays = [C.X_W, C.CX - 2.15, C.CX + 2.15, C.X_E]; // widths 4.25, 4.30, 4.25
  for (let i = 0; i < 3; i++) {
    const xa = nsBays[i], xb = nsBays[i + 1], xm = (xa + xb) * 0.5, bhw = (xb - xa) * 0.5;
    addPiercedCloisterWall(b, (u, y, d) => [xm + u, y, C.Z_S - d], [0, 0, 1], [0, 0, -1], [1, 0, 0], {
      uMin: -bhw, uMax: bhw, yBot: 0, yTop: outH,
      openHW: 1.32, openYBot: pH, openSpring: 2.52, openRise: 1.04,
      tracery: 'twin',
    });
    if (i > 0) {
      // Exterior stepped South buttress plunging to ABYSS_Y + interior engaged respond pilaster
      stone.addBox(xa, (outH - 0.3 + C.ABYSS_Y) * 0.5, C.Z_S - wt - 0.24, 0.52, outH - 0.3 - C.ABYSS_Y, 0.48, 0, 2.4, 0.02);
      carved.addBox(xa, outH - 0.24, C.Z_S - wt - 0.24, 0.60, 0.14, 0.54, 0, 1.4, 0.014);
      carved.addBox(xa, outH * 0.5 - 0.1, C.Z_S + 0.08, 0.34, outH - 0.2, 0.18, 0, 1.8, 0.014);
    }
  }

  // NORTH outer wall (z = -16.60): 3 twin-lancet traceried BLIND panels. The Upper Landing
  // bastion stands only 0.42 m beyond this wall, so open windows stared into its blank
  // masonry (and through its doorway slit) — finished blind bifora are the honest form here.
  for (let i = 0; i < 3; i++) {
    const xa = nsBays[i], xb = nsBays[i + 1], xm = (xa + xb) * 0.5, bhw = (xb - xa) * 0.5;
    addPiercedCloisterWall(b, (u, y, d) => [xm + u, y, C.Z_N + d], [0, 0, -1], [0, 0, 1], [1, 0, 0], {
      uMin: -bhw, uMax: bhw, yBot: 0, yTop: outH,
      openHW: 1.18, openYBot: pH + 0.06, openSpring: 2.52, openRise: 0.98,
      tracery: 'twin', blindPanel: true, withExtTrim: false, // keep exterior flush at z = -16.04 (0.42 m clear of Upper Landing)
    });
    if (i > 0) {
      carved.addBox(xa, outH * 0.5 - 0.1, C.Z_N - 0.08, 0.34, outH - 0.2, 0.18, 0, 1.8, 0.014);
    }
  }

  // EAST outer wall (x = -9.00): center open portal into Conservatory throat + 2 open twin-lancet viewing windows
  const ewBays = [C.Z_S, C.CZ - 1.90, C.CZ + 1.90, C.Z_N]; // widths 3.70, 3.80, 3.70
  for (let i = 0; i < 3; i++) {
    const za = ewBays[i], zb = ewBays[i + 1], zm = (za + zb) * 0.5, bhw = (zb - za) * 0.5;
    if (i === 1) {
      // Open portal meeting the East portal throat (exact THROAT_HW / SPRING / RISE)
      addPiercedCloisterWall(b, (u, y, d) => [C.X_E + d, y, zm + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
        uMin: -bhw, uMax: bhw, yBot: 0, yTop: outH,
        openHW: tHW, openYBot: 0, openSpring: tSp, openRise: tRise,
        tracery: 'none', withInTrim: false, withExtTrim: false, // double-order throat archivolts frame this
      });
    } else {
      addPiercedCloisterWall(b, (u, y, d) => [C.X_E + d, y, zm + u], [-1, 0, 0], [1, 0, 0], [0, 0, 1], {
        uMin: -bhw, uMax: bhw, yBot: 0, yTop: outH,
        openHW: 1.06, openYBot: pH + 0.10, openSpring: 2.52, openRise: 0.92,
        // Blind twin panels: the Conservatory west wall stands 0.76 m beyond this face
        tracery: 'twin', blindPanel: true, withExtTrim: true,
      });
    }
    if (i > 0) {
      carved.addBox(C.X_E - 0.08, outH * 0.5 - 0.1, za, 0.18, outH - 0.2, 0.34, 0, 1.8, 0.014);
    }
  }

  // WEST outer wall (x = -21.80): 2 austere narrow lancet openings (revealing the towering Great Hall wall)
  // flanking the central monumental blind-arch memorial niche («Ниша Зодчего Клуатра»)!
  for (let i = 0; i < 3; i++) {
    const za = ewBays[i], zb = ewBays[i + 1], zm = (za + zb) * 0.5, bhw = (zb - za) * 0.5;
    if (i === 1) {
      // Solid inner & outer masonry backing across the central axial memorial bay
      stone.addQuad(
        [C.X_W, 0, za], [C.X_W, 0, zb], [C.X_W, outH, zb], [C.X_W, outH, za],
        [1, 0, 0], [[0, 0], [(zb - za) / UV_STONE, 0], [(zb - za) / UV_STONE, outH / UV_STONE], [0, outH / UV_STONE]],
      );
      stone.addQuad(
        [C.X_W - wt, C.ABYSS_Y, zb], [C.X_W - wt, C.ABYSS_Y, za], [C.X_W - wt, outH, za], [C.X_W - wt, outH, zb],
        [-1, 0, 0], [[0, 0], [(zb - za) / UV_STONE, 0], [(zb - za) / UV_STONE, (outH - C.ABYSS_Y) / UV_STONE], [0, (outH - C.ABYSS_Y) / UV_STONE]],
      );
    } else {
      addPiercedCloisterWall(b, (u, y, d) => [C.X_W - d, y, zm + u], [1, 0, 0], [-1, 0, 0], [0, 0, 1], {
        uMin: -bhw, uMax: bhw, yBot: 0, yTop: outH,
        openHW: 0.72, openYBot: pH + 0.14, openSpring: 2.58, openRise: 0.88,
        // Blind lancet panels: the Great Hall bastion wall stands 1.06 m beyond this face
        tracery: 'lancet', blindPanel: true,
      });
    }
    if (i > 0) {
      carved.addBox(C.X_W + 0.08, outH * 0.5 - 0.1, za, 0.18, outH - 0.2, 0.34, 0, 1.8, 0.014);
      stone.addBox(C.X_W - wt - 0.18, (outH - 0.3 + C.ABYSS_Y) * 0.5, za, 0.36, outH - 0.3 - C.ABYSS_Y, 0.50, 0, 2.4, 0.02);
      carved.addBox(C.X_W - wt - 0.18, outH - 0.24, za, 0.42, 0.14, 0.56, 0, 1.4, 0.014);
    }
  }

  // Monumental recessed West Memorial Niche («Ниша Зодчего Клуатра» — Lore #24, ZERO gold!)
  {
    const nx = C.X_W + 0.04;
    const nz = C.CZ;
    // Projecting carved stone pier cheeks framing the deep blind arch
    for (const zs of [-1, 1]) {
      stone.addBox(nx + 0.16, 1.65, nz + zs * 1.04, 0.36, 3.30, 0.34, 0, 1.8, 0.016);
      carved.addLathe(nx + 0.28, 0.46, nz + zs * 0.82, [
        [0.12, 0], [0.09, 0.08], [0.085, 1.82], [0.13, 1.96],
      ], 10, { smooth: true, capTop: true });
      carved.addBox(nx + 0.28, 2.46, nz + zs * 0.82, 0.26, 0.10, 0.26, 0, 1.2, 0.012);
    }
    // Double-order stone hood archivolt & carved keystone block (smooth: false for crisp facet miter!)
    carved.addSweptTube(
      samplePointedArch(0.84, 2.48, 0.92, 14, 0.86).map(([u, y]) => [nx + 0.26, y, nz + u]),
      0.085, { sides: 6, smooth: false },
    );
    carved.addSweptTube(
      samplePointedArch(1.04, 2.48, 1.08, 14, 0.86).map(([u, y]) => [nx + 0.30, y, nz + u]),
      0.055, { sides: 6, smooth: false },
    );
    carved.addBox(nx + 0.32, 3.58, nz, 0.18, 0.28, 0.18, 0, 1.0, 0.016);
    // Low stepped stone cenotaph plinth + upright weathered epitaph stele (pure stone!)
    carved.addBox(nx + 0.28, 0.14, nz, 0.62, 0.28, 1.88, 0, 1.6, 0.018);
    stone.addBox(nx + 0.24, 0.42, nz, 0.48, 0.28, 1.56, 0, 1.6, 0.016);
    carved.addBox(nx + 0.24, 0.59, nz, 0.54, 0.08, 1.66, 0, 1.4, 0.012);
    // Bespoke memorial stele (Pass 16): carved stone core + dedicated epitaph-textured
    // front panel (weathered inscription field with beveled border groove — never reused
    // ashlar masonry) + raised carved-stone cross relief in place of the old iron plates
    stone.addBox(nx + 0.08, 1.46, nz, 0.16, 1.66, 1.16, 0, 1.4, 0.014);
    const panelX = nx + 0.168, panelHW = 0.54, panelY0 = 0.81, panelY1 = 2.11;
    b.cloisterEpitaph.addQuad(
      [panelX, panelY0, nz - panelHW], [panelX, panelY0, nz + panelHW],
      [panelX, panelY1, nz + panelHW], [panelX, panelY1, nz - panelHW],
      [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
    carved.addBox(nx + 0.185, 1.66, nz, 0.045, 0.56, 0.065, 0, 0.9, 0.010);
    carved.addBox(nx + 0.185, 1.75, nz, 0.045, 0.065, 0.34, 0, 0.9, 0.010);
    // 2 extinguished blackened-iron wall-bracket lanterns flanking the niche
    for (const zs of [-1, 1]) {
      const lz = nz + zs * 1.42;
      iron.addStrut([C.X_W, 2.38, lz], [C.X_W + 0.34, 2.52, lz], 0.016, 0.016, 5);
      iron.addStrut([C.X_W, 2.18, lz], [C.X_W + 0.22, 2.46, lz], 0.012, 0.012, 4);
      addCloisterIronLantern(b, lanternAnchors, C.X_W + 0.34, 2.52, lz, 0.12, 0.92, false);
    }
    colliders.push({ type: 'box', minX: C.X_W, maxX: nx + 0.60, minZ: nz - 1.00, maxZ: nz + 1.00, tag: 'cloister-niche' });
  }

  // Outer roofline coping parapet wall (low austere monastic battlement coping)
  const copY = outH + 0.16;
  carved.addBox(C.CX, copY, C.Z_S - wt * 0.5, C.HALF_X * 2 + wt * 2, 0.32, wt + 0.08, 0, 2.2, 0.018);
  carved.addBox(C.CX, copY, C.Z_N + wt * 0.5, C.HALF_X * 2 + wt * 2, 0.32, wt + 0.04, 0, 2.2, 0.018);
  carved.addBox(C.X_W - wt * 0.5, copY, C.CZ, wt + 0.08, 0.32, C.HALF_Z * 2 + wt * 2, 0, 2.2, 0.018);
  carved.addBox(C.X_E + wt * 0.5, copY, C.CZ, wt + 0.08, 0.32, C.HALF_Z * 2 + wt * 2, 0, 2.2, 0.018);

  // =========================================================================
  // 4. INNER CLOISTER ARCADE (4 corner piers, 8 bifora twin-arch bays, 4 open portals)
  // =========================================================================
  const cornerP = CLOISTER_CORNER_PIER;
  const midP = CLOISTER_MID_PIER;
  const arcH = C.EAVE_IN_Y;
  // 4 corner piers
  for (const px of [C.GX_W, C.GX_E]) {
    for (const pz of [C.GZ_S, C.GZ_N]) {
      addStonePier(b, px, pz, cornerP, cornerP, arcH, colliders, 'cloister-corner-pier');
    }
  }
  // North & South arcade sides (along X: corner -> bifora -> midPier -> openPortal -> midPier -> bifora -> corner)
  const nsGateHW = C.GATE_NS_HW; // 1.02
  const nsMidW = C.CX - nsGateHW - midP * 0.5;
  const nsMidE = C.CX + nsGateHW + midP * 0.5;
  for (const [gz, walkN, garthN] of [[C.GZ_N, [0, 0, 1], [0, 0, -1]], [C.GZ_S, [0, 0, -1], [0, 0, 1]]]) {
    addStonePier(b, nsMidW, gz, midP, midP, arcH, colliders);
    addStonePier(b, nsMidE, gz, midP, midP, arcH, colliders);
    // West & East bifora spans
    for (const [xa, xb] of [[C.GX_W + cornerP * 0.5, nsMidW - midP * 0.5], [nsMidE + midP * 0.5, C.GX_E - cornerP * 0.5]]) {
      const xm = (xa + xb) * 0.5;
      addCloisterBiforaBay(b, (u, y, d) => [xm + u, y, gz + garthN[2] * d], walkN, garthN, [1, 0, 0], xb - xa, colliders);
    }
    // Central open portal into the moonlit garth
    addCloisterArcadePortal(b, (u, y, d) => [C.CX + u, y, gz + garthN[2] * d], walkN, garthN, [1, 0, 0], nsGateHW * 2);
  }
  // East & West arcade sides (along Z)
  const ewGateHW = C.GATE_EW_HW; // 0.96
  const ewMidS = C.CZ - ewGateHW - midP * 0.5;
  const ewMidN = C.CZ + ewGateHW + midP * 0.5;
  for (const [gx, walkN, garthN] of [[C.GX_W, [-1, 0, 0], [1, 0, 0]], [C.GX_E, [1, 0, 0], [-1, 0, 0]]]) {
    addStonePier(b, gx, ewMidS, midP, midP, arcH, colliders);
    addStonePier(b, gx, ewMidN, midP, midP, arcH, colliders);
    for (const [za, zb] of [[C.GZ_S + cornerP * 0.5, ewMidS - midP * 0.5], [ewMidN + midP * 0.5, C.GZ_N - cornerP * 0.5]]) {
      const zm = (za + zb) * 0.5;
      addCloisterBiforaBay(b, (u, y, d) => [gx + garthN[0] * d, y, zm + u], walkN, garthN, [0, 0, 1], zb - za, colliders);
    }
    addCloisterArcadePortal(b, (u, y, d) => [gx + garthN[0] * d, y, C.CZ + u], walkN, garthN, [0, 0, 1], ewGateHW * 2);
  }

  // =========================================================================
  // 5. MITERED 4-SIDED LEAN-TO SLATE ROOF, EXPOSED OAK RAFTERS & RAIN SPOUTS
  // =========================================================================
  const owE = C.X_E + wt, owW = C.X_W - wt, owN = C.Z_N + wt, owS = C.Z_S - wt;
  const ieE = C.GX_E - 0.28, ieW = C.GX_W + 0.28, ieN = C.GZ_N - 0.28, ieS = C.GZ_S + 0.28;
  const yOut = C.OUT_WALL_H + 0.04;
  const yIn = C.EAVE_IN_Y - 0.06;
  const roofThick = 0.14;

  // 4 exact mitered outer slate roof slopes (zero overlapping corners!)
  slate.addQuad([owW, yOut, owN], [owE, yOut, owN], [ieE, yIn, ieN], [ieW, yIn, ieN], [0, 0.90, -0.43], [[0, 0], [6.2, 0], [4.2, 1.5], [2.0, 1.5]]); // North slope
  slate.addQuad([owE, yOut, owS], [owW, yOut, owS], [ieW, yIn, ieS], [ieE, yIn, ieS], [0, 0.90, 0.43], [[0, 0], [6.2, 0], [4.2, 1.5], [2.0, 1.5]]);  // South slope
  slate.addQuad([owW, yOut, owS], [owW, yOut, owN], [ieW, yIn, ieN], [ieW, yIn, ieS], [0.43, 0.90, 0], [[0, 0], [5.4, 0], [3.6, 1.5], [1.8, 1.5]]);  // West slope
  slate.addQuad([owE, yOut, owN], [owE, yOut, owS], [ieE, yIn, ieS], [ieE, yIn, ieN], [-0.43, 0.90, 0], [[0, 0], [5.4, 0], [3.6, 1.5], [1.8, 1.5]]); // East slope

  // 4 exact mitered underside weathered-oak roof decking slopes
  const yOutD = yOut - roofThick, yInD = yIn - roofThick;
  timber.addQuad([ieW, yInD, ieN], [ieE, yInD, ieN], [C.X_E, yOutD, C.Z_N], [C.X_W, yOutD, C.Z_N], [0, -0.90, 0.43], [[0, 0], [5.5, 0], [6.2, 1.6], [0, 1.6]]);
  timber.addQuad([ieE, yInD, ieS], [ieW, yInD, ieS], [C.X_W, yOutD, C.Z_S], [C.X_E, yOutD, C.Z_S], [0, -0.90, -0.43], [[0, 0], [5.5, 0], [6.2, 1.6], [0, 1.6]]);
  timber.addQuad([ieW, yInD, ieS], [ieW, yInD, ieN], [C.X_W, yOutD, C.Z_N], [C.X_W, yOutD, C.Z_S], [-0.43, -0.90, 0], [[0, 0], [4.8, 0], [5.4, 1.6], [0, 1.6]]);
  timber.addQuad([ieE, yInD, ieN], [ieE, yInD, ieS], [C.X_E, yOutD, C.Z_S], [C.X_E, yOutD, C.Z_N], [0.43, -0.90, 0], [[0, 0], [4.8, 0], [5.4, 1.6], [0, 1.6]]);

  // Inner eave fascia beams sealing the vertical thickness of the overhanging roof + 4 carved corner rain-spouts
  timber.addBox(C.CX, (yIn + yInD) * 0.5, ieN, ieE - ieW + 0.08, roofThick + 0.02, 0.08, 0, 2.0, 0.008);
  timber.addBox(C.CX, (yIn + yInD) * 0.5, ieS, ieE - ieW + 0.08, roofThick + 0.02, 0.08, 0, 2.0, 0.008);
  timber.addBox(ieW, (yIn + yInD) * 0.5, C.CZ, 0.08, roofThick + 0.02, ieN - ieS + 0.08, 0, 2.0, 0.008);
  timber.addBox(ieE, (yIn + yInD) * 0.5, C.CZ, 0.08, roofThick + 0.02, ieN - ieS + 0.08, 0, 2.0, 0.008);
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const cx = sx > 0 ? C.GX_E : C.GX_W;
    const cz = sz > 0 ? C.GZ_N : C.GZ_S;
    const ox = sx > 0 ? C.X_E : C.X_W;
    const oz = sz > 0 ? C.Z_N : C.Z_S;
    // Diagonal oak corner hip rafter
    timber.addStrut([ox, yOutD - 0.04, oz], [cx - sx * 0.24, yInD - 0.02, cz - sz * 0.24], 0.075, 0.065, 4);
    // Projecting carved stone rainwater gargoyle-spout at each inner garth corner (pointing diagonally inward)
    const diagA = Math.atan2(sz, -sx);
    carved.addBox(cx - sx * 0.28, yIn + 0.02, cz - sz * 0.28, 0.44, 0.12, 0.14, diagA, 1.0, 0.014);
  }
  // Continuous oak wall plates on the outer wall faces: every rafter foot lands on a plate
  timber.addBox(C.CX, yOutD - 0.08, C.Z_N - 0.10, C.X_E - C.X_W + 0.5, 0.13, 0.18, 0, 2.0, 0.010);
  timber.addBox(C.CX, yOutD - 0.08, C.Z_S + 0.10, C.X_E - C.X_W + 0.5, 0.13, 0.18, 0, 2.0, 0.010);
  timber.addBox(C.X_W + 0.10, yOutD - 0.08, C.CZ, 0.18, 0.13, C.Z_N - C.Z_S + 0.5, 0, 2.0, 0.010);
  timber.addBox(C.X_E - 0.10, yOutD - 0.08, C.CZ, 0.18, 0.13, C.Z_N - C.Z_S + 0.5, 0, 2.0, 0.010);

  // Exposed oak common rafters ONLY at arcade-derived stations (piers, bifora centers,
  // gate axes + bay midpoints, mirrored about both centerlines — Pass 16 rhythm fix).
  const roofStations = computeCloisterRoofStations();
  for (const x of roofStations.ns) {
    timber.addStrut([x, yOutD - 0.04, C.Z_N - 0.10], [x, yInD - 0.03, ieN], 0.048, 0.048, 4);
    timber.addStrut([x, yOutD - 0.04, C.Z_S + 0.10], [x, yInD - 0.03, ieS], 0.048, 0.048, 4);
  }
  for (const z of roofStations.ew) {
    timber.addStrut([C.X_W + 0.10, yOutD - 0.04, z], [ieW, yInD - 0.03, z], 0.048, 0.048, 4);
    timber.addStrut([C.X_E - 0.10, yOutD - 0.04, z], [ieE, yInD - 0.03, z], 0.048, 0.048, 4);
  }
  // Tie beams ONLY over the mid-pier stations (where the arcade actually carries load),
  // beds embedded 0.12 m into both walls, stone corbels under BOTH ends.
  for (const tx of [nsMidW, nsMidE]) {
    timber.addBox(tx, arcH - 0.06, (C.Z_N + C.GZ_N) * 0.5, 0.15, 0.16, C.WALK_W + 0.24, 0, 1.8, 0.010);
    timber.addBox(tx, arcH - 0.06, (C.Z_S + C.GZ_S) * 0.5, 0.15, 0.16, C.WALK_W + 0.24, 0, 1.8, 0.010);
    carved.addBox(tx, arcH - 0.19, C.Z_N - 0.07, 0.20, 0.15, 0.26, 0, 1.2, 0.014);
    carved.addBox(tx, arcH - 0.19, C.GZ_N + 0.09, 0.20, 0.15, 0.26, 0, 1.2, 0.014);
    carved.addBox(tx, arcH - 0.19, C.Z_S + 0.07, 0.20, 0.15, 0.26, 0, 1.2, 0.014);
    carved.addBox(tx, arcH - 0.19, C.GZ_S - 0.09, 0.20, 0.15, 0.26, 0, 1.2, 0.014);
  }
  for (const tz of [ewMidS, ewMidN]) {
    timber.addBox((C.X_W + C.GX_W) * 0.5, arcH - 0.06, tz, C.WALK_W + 0.24, 0.16, 0.15, 0, 1.8, 0.010);
    timber.addBox((C.X_E + C.GX_E) * 0.5, arcH - 0.06, tz, C.WALK_W + 0.24, 0.16, 0.15, 0, 1.8, 0.010);
    carved.addBox(C.X_W + 0.07, arcH - 0.19, tz, 0.26, 0.15, 0.20, 0, 1.2, 0.014);
    carved.addBox(C.GX_W - 0.09, arcH - 0.19, tz, 0.26, 0.15, 0.20, 0, 1.2, 0.014);
    carved.addBox(C.X_E - 0.07, arcH - 0.19, tz, 0.26, 0.15, 0.20, 0, 1.2, 0.014);
    carved.addBox(C.GX_E + 0.09, arcH - 0.19, tz, 0.26, 0.15, 0.20, 0, 1.2, 0.014);
  }

  // =========================================================================
  // 6. CENTRAL HERO PIECE: ANCIENT OCTAGONAL RAINWATER WELL (Lore #25, ZERO gold!)
  // =========================================================================
  const wx = C.WELL_X, wz = C.WELL_Z;
  const wR = C.WELL_R; // 0.84
  // Low octagonal stepped carved-stone paving apron
  carved.addLathe(wx, -0.004, wz, [
    [C.WELL_APRON_R, 0], [C.WELL_APRON_R, 0.055], [C.WELL_APRON_R - 0.08, 0.078],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  // Thick hollow 8-sided weathered stone wellhead drum + deep descending wet interior shaft
  stone.addLathe(wx, 0.06, wz, [
    [wR + 0.06, 0], [wR, 0.08], [wR - 0.02, 0.72], [wR + 0.06, 0.80],
    [wR + 0.04, 0.84], [wR - 0.19, 0.84], [wR - 0.20, 0.72], [wR - 0.20, -1.40],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: false, capBottom: false });
  // Dark stone shaft floor far beneath the calm rainwater
  stone.addLathe(wx, -1.40, wz, [[wR - 0.18, 0], [wR - 0.18, 0.04]], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  // Broad overhanging chamfered carved stone coping ring (y = 0.82 .. 0.92)
  carved.addLathe(wx, 0.80, wz, [
    [wR - 0.02, 0], [wR + 0.09, 0.04], [wR + 0.09, 0.10], [wR + 0.05, 0.125],
    [wR - 0.21, 0.125], [wR - 0.23, 0.09], [wR - 0.20, 0.04],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: false, capBottom: false });
  // 8 subtle vertical carved stone corner-pilaster strips around the octagonal well drum (pure stone!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    carved.addBox(wx + Math.cos(a) * (wR - 0.01), 0.44, wz + Math.sin(a) * (wR - 0.01), 0.09, 0.68, 0.09, -a, 0.8, 0.010);
  }
  // Calm dark moonlit rainwater surface inside the well shaft (distinct vertices via addTri -> 0 degen tris!)
  const waterGb = new GeoBuilder('cloisterWellWater', null);
  const wSegs = 16;
  const wr = wR - 0.18;
  const wy = 0.38;
  for (let i = 0; i < wSegs; i++) {
    const a0 = (i / wSegs) * Math.PI * 2;
    const a1 = ((i + 1) / wSegs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    waterGb.addTri(
      [wx, wy, wz],
      [wx + c1 * wr, wy, wz + s1 * wr],
      [wx + c0 * wr, wy, wz + s0 * wr],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.5 * c1, 0.5 + 0.5 * s1], [0.5 + 0.5 * c0, 0.5 + 0.5 * s0]],
    );
  }
  const wellWaterMesh = scene ? waterGb.toMesh(scene, mats.cloisterWater) : null;
  if (wellWaterMesh) wellWaterMesh.alphaIndex = 1;

  // Forged blackened wrought-iron arch & weathered-oak windlass drum (open sky above, ZERO gold!)
  const postZ = wR - 0.08;
  for (const zs of [-1, 1]) {
    const pz = wz + zs * postZ;
    // Stone socket foot collar + stout vertical hammered-iron standard
    carved.addBox(wx, 0.94, pz, 0.16, 0.08, 0.16, 0, 0.8, 0.010);
    iron.addStrut([wx, 0.92, pz], [wx, 1.96, pz], 0.028, 0.024, 6);
    // Curved diagonal forged side brace anchored on the well rim
    iron.addSweptTube(
      sampleQuad3([wx, 0.92, pz - zs * 0.06], [wx, 1.24, pz - zs * 0.18], [wx, 1.62, pz], 6),
      0.013, { sides: 5, smooth: false },
    );
  }
  // Graceful pointed wrought-iron arch crossbar spanning over the windlass + forged spear finial
  const wellArch = samplePointedArch(postZ, 1.96, 0.66, 12, 0.92).map(([u, y]) => [wx, y, wz + u]);
  iron.addSweptTube(wellArch, 0.024, { sides: 6, smooth: false });
  iron.addLathe(wx, 2.60, wz, [[0.024, 0], [0.036, 0.06], [0.008, 0.22]], 4, { smooth: false });
  // Horizontal iron axle + turned weathered-oak windlass roller (y = 1.86) + S-crank handle
  iron.addStrut([wx, 1.86, wz - postZ - 0.08], [wx, 1.86, wz + postZ + 0.18], 0.020, 0.020, 8);
  const drumLen = 0.86;
  const drumSegs = 12;
  const drumR = 0.095;
  for (let i = 0; i < drumSegs; i++) {
    const a0 = (i / drumSegs) * Math.PI * 2, a1 = ((i + 1) / drumSegs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const n = [(c0 + c1) * 0.5, (s0 + s1) * 0.5, 0];
    timber.addQuad(
      [wx + c0 * drumR, 1.86 + s0 * drumR, wz - drumLen * 0.5],
      [wx + c0 * drumR, 1.86 + s0 * drumR, wz + drumLen * 0.5],
      [wx + c1 * drumR, 1.86 + s1 * drumR, wz + drumLen * 0.5],
      [wx + c1 * drumR, 1.86 + s1 * drumR, wz - drumLen * 0.5],
      n, [[0, i * 0.2], [1.2, i * 0.2], [1.2, (i + 1) * 0.2], [0, (i + 1) * 0.2]],
    );
  }
  // Iron windlass end-bands & S-crank handle on the north end
  for (const zs of [-1, 1]) {
    iron.addBox(wx, 1.86, wz + zs * (drumLen * 0.5 - 0.03), drumR * 2.08, drumR * 2.08, 0.04, 0, 0.6, 0.012);
  }
  iron.addStrut([wx, 1.86, wz + postZ + 0.16], [wx + 0.22, 1.68, wz + postZ + 0.16], 0.016, 0.014, 5);
  iron.addStrut([wx + 0.22, 1.68, wz + postZ + 0.16], [wx + 0.22, 1.68, wz + postZ + 0.34], 0.018, 0.018, 6);
  // Hanging dark iron chain/rope plunging vertically from the windlass drum straight into the dark water
  iron.addStrut([wx + 0.04, 1.78, wz + 0.02], [wx + 0.04, wy - 0.08, wz + 0.02], 0.011, 0.011, 5);
  // Weathered oak-stave bucket bound with blackened iron hoops resting on the eastern well coping rim
  const bkx = wx + wR - 0.08, bkz = wz - 0.14, bky = 0.922;
  timber.addLathe(bkx, bky, bkz, [
    [0.105, 0], [0.138, 0.24], [0.124, 0.24], [0.095, 0.04],
  ], 10, { smooth: false, capTop: false, capBottom: true });
  for (const [hy, hr] of [[0.06, 0.114], [0.19, 0.133]]) {
    iron.addLathe(bkx, bky + hy, bkz, [[hr, 0], [hr + 0.006, 0.012], [hr, 0.024]], 10, { smooth: false, capTop: false, capBottom: false });
  }
  // Bucket bail handle draped down one side
  iron.addSweptTube(
    sampleQuad3([bkx, bky + 0.22, bkz - 0.13], [bkx + 0.16, bky + 0.10, bkz], [bkx, bky + 0.22, bkz + 0.13], 6),
    0.007, { sides: 4, smooth: false },
  );
  colliders.push({ type: 'circle', x: wx, z: wz, r: C.WELL_R + 0.08, tag: 'cloister-well' });

  // =========================================================================
  // 7. MOSSY GARTH FLORA, YEW TREES, WEATHERED SLABS & STONE SUNDIAL (Lore #26)
  // =========================================================================
  // 3 asymmetric dark sculpted churchyard yew trees in NW, SW, NE quadrants
  const yewBranches = [];
  yewBranches.push(...addCloisterYewTree(b, C.GX_W + 1.05, -0.025, C.GZ_N - 0.88, 3.65, rng, colliders)); // NW tall sentinel
  yewBranches.push(...addCloisterYewTree(b, C.GX_W + 1.25, -0.025, C.GZ_S + 0.92, 2.95, rng, colliders)); // SW leaning yew
  yewBranches.push(...addCloisterYewTree(b, C.GX_E - 1.15, -0.025, C.GZ_N - 0.92, 2.45, rng, colliders)); // NE modest yew

  // SE quadrant: weathered octagonal carved-stone monastic sundial with blackened-iron gnomon (Lore #26, ZERO brass!)
  const sdx = C.CX + 2.38, sdz = C.CZ - 2.12;
  carved.addLathe(sdx, -0.02, sdz, [
    [0.42, 0], [0.42, 0.10], [0.30, 0.18], [0.22, 0.26],
    [0.16, 0.42], [0.145, 0.92], [0.24, 1.04], [0.36, 1.10], [0.36, 1.16],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  // Triangular blackened-iron gnomon blade bolted onto the carved stone dial plate
  iron.addBox(sdx, 1.175, sdz, 0.04, 0.025, 0.30, 0, 0.6, 0.004);
  iron.addTri([sdx, 1.17, sdz - 0.14], [sdx, 1.17, sdz + 0.14], [sdx, 1.38, sdz + 0.14], [1, 0, 0]);
  iron.addTri([sdx, 1.17, sdz + 0.14], [sdx, 1.17, sdz - 0.14], [sdx, 1.38, sdz + 0.14], [-1, 0, 0]);
  colliders.push({ type: 'circle', x: sdx, z: sdz, r: 0.40, tag: 'cloister-sundial' });

  // Sunken weathered monastic ledger slabs: chamfered carved-stone bodies with a dedicated
  // engraved-cross ledger texture on the top face (Pass 16 — never a masonry offcut),
  // aligned to their quadrants and sunk into the moss, clear of kerbs, yews and herbs.
  for (const slab of CLOISTER_LEDGERS) {
    const { x: lx, z: lz, w: lw, d: ld, rot } = slab;
    carved.addBox(lx, 0.020, lz, lw, 0.09, ld, rot, 1.2, 0.018);
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const topY = 0.0675; // 2.5 mm above the chamfered top face — no coplanar fight
    const hw2 = lw * 0.5 - 0.07, hd2 = ld * 0.5 - 0.07;
    const pt = (ux, uz) => [lx + ux * cs + uz * sn, topY, lz - ux * sn + uz * cs];
    b.cloisterLedger.addQuad(
      pt(-hw2, -hd2), pt(hw2, -hd2), pt(hw2, hd2), pt(-hw2, hd2),
      [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
  }

  // Dark wild wormwood & fern clumps rooted strictly inside the moss (zero glow!)
  // Dark wild wormwood & fern clumps rooted strictly inside the moss (zero glow!).
  // Pass 16 placement: every clump keeps >= 0.5 m plan clearance from ledger slabs,
  // yew trunks, the sundial pedestal, path kerbs and dwarf parapets — no card ever
  // slices through stone (the old scatter overlapped slabs and the sundial base).
  const herbSpots = [
    [-18.90, -20.50, 0.84, 0.52], // NW west strip (sole NW clump: yew + ledger own the rest)
    [-11.90, -20.48, 0.82, 0.50], // NE east strip, south
    [-11.92, -19.55, 0.80, 0.48], // NE east strip, north
    [-18.90, -24.92, 0.86, 0.52], // SW west strip, south
    [-18.90, -23.95, 0.82, 0.50], // SW west strip, north
    [-11.90, -24.92, 0.84, 0.50], // SE east strip, south
    [-11.90, -23.95, 0.82, 0.50], // SE east strip, north
    [-13.66, -24.90, 0.72, 0.44], // SE south-west corner, clear of the sundial
  ];
  for (const [hx, hz, hw, hh] of herbSpots) {
    addFoliageClump(b.cloisterHerb, hx, -0.045, hz, hw, hh, rng, 3, 0.76, 1.02);
  }

  // =========================================================================
  // 8. AMBULATORY BENCHES & RESTRAINED CORNER IRON LANTERNS (2 lit, 2 unlit)
  // =========================================================================
  addCloisterBench(b, C.CX - 4.25, C.Z_N - 0.30, 1.56, 0, colliders);
  addCloisterBench(b, C.CX + 4.25, C.Z_N - 0.30, 1.56, 0, colliders);
  addCloisterBench(b, C.X_W + 0.30, C.CZ - 3.65, 1.48, Math.PI / 2, colliders);
  addCloisterBench(b, C.X_W + 0.30, C.CZ + 3.65, 1.48, Math.PI / 2, colliders);

  // 4 hooded blackened-iron hanging lanterns in the 4 sheltered ambulatory corners
  // (NE & SW faintly lit oil-wick lanterns; NW & SE extinguished for moody asymmetry!)
  for (const [lx, lz, lit] of [
    [(C.X_E + C.GX_E) * 0.5, (C.Z_N + C.GZ_N) * 0.5, true],
    [(C.X_W + C.GX_W) * 0.5, (C.Z_S + C.GZ_S) * 0.5, true],
    [(C.X_W + C.GX_W) * 0.5, (C.Z_N + C.GZ_N) * 0.5, false],
    [(C.X_E + C.GX_E) * 0.5, (C.Z_S + C.GZ_S) * 0.5, false],
  ]) {
    addCloisterIronLantern(b, lanternAnchors, lx, 3.76, lz, 0.68, 0.96, lit);
  }

  // =========================================================================
  // 9. MOONLIGHT-DOMINATED LIGHT RIG (appended after existing lightDefs!)
  // =========================================================================
  const lightDefs = [
    // Cold silver-blue open-sky moonlight pouring into the central garth & well
    { x: C.CX, y: 7.4, z: C.CZ, range: 23.0, r: 0.58, g: 0.70, b: 0.90, base: 3.8, fl: 0.015, sp: 1.4 },
    // Soft pale moonlight bounce across the South viewing loggia
    { x: C.CX, y: 3.4, z: C.Z_S + 1.0, range: 13.5, r: 0.52, g: 0.65, b: 0.86, base: 2.0, fl: 0.015, sp: 1.2 },
    // Cool transitional spill in the East portal throat linking Conservatory & Cloister
    { x: tMidX, y: 2.85, z: C.CZ, range: 9.5, r: 0.64, g: 0.74, b: 0.82, base: 1.9, fl: 0.025, sp: 1.8 },
    // 2 muted warm-pale oil-lantern pools (NE & SW corners) contrasting gently with the cold moon
    { x: (C.X_E + C.GX_E) * 0.5, y: 2.82, z: (C.Z_N + C.GZ_N) * 0.5, range: 9.2, r: 0.92, g: 0.72, b: 0.46, base: 1.95, fl: 0.08, sp: 5.8 },
    { x: (C.X_W + C.GX_W) * 0.5, y: 2.82, z: (C.Z_S + C.GZ_S) * 0.5, range: 9.2, r: 0.92, g: 0.72, b: 0.46, base: 1.85, fl: 0.08, sp: 6.2 },
    // Pale austere highlight on the West Memorial Niche
    { x: C.X_W + 0.85, y: 2.15, z: C.CZ, range: 7.8, r: 0.60, g: 0.68, b: 0.82, base: 1.55, fl: 0.015, sp: 1.6 },
  ].map((l, i) => ({ ...l, intensity: l.base, phase: 4.1 + i * 2.17 }));

  return { wellWaterMesh, lightDefs, yewBranches };
}
