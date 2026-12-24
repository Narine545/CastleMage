import { LOGGIA_EDGE, loggiaFloor } from '../world/castle/loggiaPlan.js';
import { counterweightContour, counterweightFloor } from '../world/counterweightState.js';
import { ARCH } from '../config.js';
import { CLOISTER, isPointInCloister } from '../world/cloisterState.js';
import { isPointInScriptorium, SCRIPTORIUM } from '../world/scriptoriumState.js';
import {
  NECROPOLIS,
  getNecropolisContour,
  getNecropolisFloorHeight,
} from '../world/necropolisState.js';

/**
 * Exact two-centered pointed Gothic arch height profile normalized to [0, 1].
 * t = 0 -> pointed apex (returns 1.0)
 * t = 1 -> springing line (returns 0.0)
 * centerOffset controls pointedness (1.0 = equilateral, 1.8 = lancet, 0.45 = drop arch).
 */
export function pointedArchY(t, centerOffset = 1.0) {
  const a = Math.min(1, Math.max(0, Math.abs(t)));
  const r = centerOffset + 1.0;
  const h0 = Math.sqrt(r * r - centerOffset * centerOffset);
  const d = a + centerOffset;
  const under = Math.max(0, r * r - d * d);
  return Math.sqrt(under) / h0;
}

/** Height of the Scriptorium barrel vault at a world-space Z coordinate. */
export function getScriptoriumVaultY(z) {
  const room = SCRIPTORIUM.room;
  const halfDepth = (room.maxZ - room.minZ) * 0.5;
  return room.springY + room.vaultRise * pointedArchY(Math.abs(z - room.centerZ) / halfDepth, 0.9);
}

/**
 * Sample a full symmetric pointed arch from u = -halfW to u = +halfW.
 * Includes the crisp apex point at index steps (total 2*steps + 1 points).
 */
export function samplePointedArch(halfW, springY, rise, halfSteps = 10, centerOffset = 1.0) {
  const pts = [];
  for (let i = 0; i <= halfSteps * 2; i++) {
    const s = (i - halfSteps) / halfSteps; // -1 .. 1
    pts.push([s * halfW, springY + rise * pointedArchY(Math.abs(s), centerOffset)]);
  }
  return pts;
}

/**
 * Exact 3D height of a quadripartite domed Gothic ribbed vault over a rectangular nave bay.
 * u = |x| / NAVE_HALF_W in [0, 1]
 * v = |z - bayCenterZ| / (BAY_LEN / 2) in [0, 1]
 * Matches all 4 boundary arches exactly and adds subtle authentic masonry pouching inside severies.
 */
export function naveVaultY(u, v, withPouch = true) {
  const ua = Math.min(1, Math.max(0, Math.abs(u)));
  const va = Math.min(1, Math.max(0, Math.abs(v)));
  const pu = pointedArchY(ua, 0.85);
  const pv = pointedArchY(va, 0.9);
  const yTrans = ARCH.SPRING_Y + ARCH.TRANS_ARCH_RISE * pu; // at v=1 (pier transverse arch)
  const yMid = (ARCH.SPRING_Y + ARCH.WALL_ARCH_RISE) +
    (ARCH.TRANS_ARCH_RISE - ARCH.WALL_ARCH_RISE) * pu;       // at v=0 (transverse ridge)
  let y = yTrans + (yMid - yTrans) * pv;
  if (withPouch) {
    // Subtle convex masonry swell between diagonal ribs (strictly 0 on ribs & boundaries)
    const diag = Math.sin(Math.PI * Math.abs(ua - va));
    const edge = Math.sin(Math.PI * ua) * Math.sin(Math.PI * va);
    y += 0.14 * diag * edge;
  }
  return y;
}

/**
 * Exact ambient occlusion heuristic baked into RGB vertex colors!
 * Gives lush, painterly, grounded PS1 chiaroscuro with zero lighting cost.
 */
export function roomVertexAO(x, y, z, nx = 0, ny = 0, nz = 0) {
  let ao = 1.0;

  // Floor contact darkening (walls, piers, furniture feet)
  const floorBase = getFloorHeight(x, z);
  const h = Math.max(0, y - floorBase);
  if (ny < 0.85) {
    ao *= 0.56 + 0.44 * smoothstep(0.0, 0.85, h);
  }

  // Wall-to-floor perimeter occlusion on horizontal floor surfaces
  if (ny > 0.7) {
    const distWall = distanceToRoomWall(x, z);
    ao *= 0.58 + 0.42 * smoothstep(0.0, 1.35, distWall);
    // Dais step riser pocket
    if (y < 0.05 && z > ARCH.DAIS_Z0 - 0.9 && z <= ARCH.DAIS_Z0 + 0.05) {
      ao *= 0.65 + 0.35 * smoothstep(0.0, 0.75, ARCH.DAIS_Z0 - z);
    }
  }

  // Vault pocket / tas-de-charge darkening near Hall 1 piers at SPRING_Y (skip under open glass conservatory dome!)
  if (y > 5.8 && z > ARCH.SOUTH_Z - 0.5) {
    const distWall = distanceToRoomWall(x, z);
    const nearSpring = 1.0 - smoothstep(0.0, 2.2, Math.abs(y - ARCH.SPRING_Y));
    ao *= 1.0 - 0.36 * nearSpring * (1.0 - smoothstep(0.0, 1.8, distWall));
    // Softly darken upper vault recess except where chandelier shines
    const distApex = Math.max(0, y - 9.2) / 2.2;
    ao *= 0.84 + 0.16 * (1.0 - Math.min(1, distApex));
  }

  // Under west & south mezzanine gallery soffit shadow (Hall 1 only)
  if (y < ARCH.GAL_Y + 0.05 && z > -8.15) {
    const underWest = x > -ARCH.NAVE_HALF_W - 0.1 && x < -ARCH.NAVE_HALF_W + ARCH.GAL_DEPTH + 0.2 && z > ARCH.SOUTH_Z && z < ARCH.NORTH_Z;
    const underSouth = z < ARCH.SOUTH_Z + ARCH.GAL_DEPTH + 0.2;
    if (underWest || underSouth) {
      const topProx = smoothstep(2.6, ARCH.GAL_Y, y);
      ao *= 1.0 - 0.34 * topProx;
    }
  }
  // Subtle vault crown AO in the East-West Grand Corridor (z in [-14.2, -10.2], x in [-15.2, 15.2])
  if (z <= -10.1 && z >= -14.3 && Math.abs(x) <= 15.2 && y > 4.2) {
    const distApex = Math.max(0, y - 5.1) / 1.4;
    ao *= 0.84 + 0.16 * (1.0 - Math.min(1, distApex));
  }
  // Subtle dome crown darkening inside the Observatory rotunda (x > 33.0, y > 8.6)
  if (x > 33.0 && y > 8.6) {
    const distApex = Math.max(0, y - 9.2) / 5.2;
    ao *= 0.86 + 0.14 * (1.0 - Math.min(1, distApex));
  }
  // High timber-roof vault darkening inside the Great Hall (x < -24.0, y > 10.0)
  if (x < -24.0 && y > 10.0) {
    const distApex = Math.max(0, y - 10.6) / 6.2;
    ao *= 0.80 + 0.20 * (1.0 - Math.min(1, distApex));
  }

  // Near major Hall 1 piers
  if (z > ARCH.SOUTH_Z - 1.2) {
    for (const pz of ARCH.PIER_Z) {
      for (const px of [-ARCH.NAVE_HALF_W, ARCH.NAVE_HALF_W]) {
        const d = Math.hypot(x - px, z - pz);
        if (d < 1.15) {
          ao *= 0.74 + 0.26 * smoothstep(0.25, 1.15, d);
        }
      }
    }
  }

  // Downward-facing undersides slightly darker
  if (ny < -0.25) {
    ao *= 0.82 + 0.18 * (1.0 + ny);
  }

  ao = Math.min(1.0, Math.max(0.32, ao));
  // Subtle cool indigo shift in Hall 1, smoky warm bronze in Corridor, mossy emerald-teal in Conservatory,
  // crisp silver-indigo on Viaduct, regal midnight-violet in Observatory, warm ember-umber in Great Hall,
  // damp slate-olive in the Sunken Crypt stairwell, and austere cold moonlight-slate in the Open Cloister!
  const cloisterT = isPointInCloister(x, z, 0.72) ? 1.0 : 0.0;
  const westT = (1.0 - cloisterT) * (1.0 - smoothstep(-24.2, -15.6, x));
  const cryptT = westT * smoothstep(-3.8, 0.4, z) * smoothstep(-57.0, -53.2, x) * (1.0 - smoothstep(-39.0, -36.0, x));
  const greatT = westT * (1.0 - cryptT);
  const consT = (1.0 - cloisterT) * smoothstep(-13.8, -15.8, z) * (1.0 - westT);
  const necroT = smoothstep(15.5, 18.0, x) * (1.0 - smoothstep(31.5, 34.0, x))
    * (1.0 - smoothstep(-27.0, -14.0, z));
  const viaT = smoothstep(14.8, 17.5, x) * (1.0 - smoothstep(32.0, 34.5, x)) * (1.0 - necroT);
  const obsT = smoothstep(32.0, 34.8, x);
  const corrT = (1.0 - cloisterT) * (1.0 - consT) * (1.0 - viaT) * (1.0 - obsT) * (1.0 - westT) * smoothstep(-8.8, -10.6, z);
  const r = ao * (0.90 + 0.10 * ao + 0.03 * corrT - 0.04 * consT - 0.03 * viaT + 0.02 * obsT + 0.08 * greatT - 0.09 * cryptT - 0.05 * cloisterT - 0.08 * necroT);
  const g = ao * (0.93 + 0.07 * ao + 0.01 * corrT + 0.06 * consT + 0.01 * viaT - 0.04 * obsT + 0.02 * greatT - 0.02 * cryptT - 0.02 * cloisterT - 0.03 * necroT);
  const b = ao * (1.03 - 0.03 * ao - 0.05 * corrT - 0.02 * consT + 0.07 * viaT + 0.09 * obsT - 0.09 * greatT - 0.04 * cryptT + 0.04 * cloisterT + 0.08 * necroT);
  return [r, g, b];
}

export function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/**
 * Approximate signed/unsigned distance from point (x, z) to nearest interior wall segment.
 */
export function distanceToRoomWall(x, z) {
  const poly = getRoomPolygon();
  let best = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
    const px = ax + t * dx;
    const pz = az + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Even-odd ray-cast test checking whether (x, z) lies inside a (possibly concave) 2D polygon.
 */
export function isPointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect = ((zi > z) !== (zj > z))
      && (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Floor elevation at (x, z) including the 3 chamfered northern dais steps and flat conservatory wing.
 */
export function getFloorHeight(x, z) {
  const overlook = loggiaFloor(x,z);
  if (overlook !== null) return overlook;
  const machineFloor = counterweightFloor(x, z);
  if (machineFloor !== null) return machineFloor;
  // The hidden western room and its throat share Hall 1's flat floor. This early
  // exit also prevents the northern dais heuristic from leaking into the addition.
  if (isPointInScriptorium(x, z)) return 0.0;
  // Open-Air Cloister sits south of the Grand Corridor / west of the Conservatory on a flat courtyard plane.
  // Gated before x < -15.42 so the West Wing ascending ramp heuristic never leaks into the Cloister.
  if (isPointInCloister(x, z)) return 0.0;
  // Lower Necropolis: exterior stair from the Viaduct and its open lower court.
  // This check must precede the generic east-wing flat-floor heuristic.
  const necropolisFloor = getNecropolisFloorHeight(x, z);
  if (necropolisFloor !== null) return necropolisFloor;
  // West Wing: Ascending Stairs, Upper Landing, Overlook Terrace, Descending Staircase, Throne Dais & Crypt Stairwell
  if (x < -15.42) {
    if (z > -3.20 && x < -37.0 && x > -56.0) {
      if (z < 4.00) return -3.24 * ((z + 3.20) / 7.20);
      if (z < 7.60) return -3.24;
      if (z < 16.40) return -3.24 - 3.96 * ((z - 7.60) / 8.80);
      if (z >= 20.00 && z <= 34.00) {
        const dx = Math.abs(x + 46.16), dz = Math.abs(z - 27.00);
        if (dx <= 1.75 && dz <= 2.35) return -6.84;
        if (dx <= 2.15 && dz <= 2.75) return -7.02;
      }
      return -7.20;
    }
    if (x >= -20.22) {
      return 2.16 * ((-15.42 - x) / 4.80);
    }
    if (x >= -27.52) return 2.16;
    if (x >= -32.32 && z >= -14.48 && z <= -9.92) {
      return 2.16 * (1.0 - (-27.52 - x) / 4.80);
    }
    if (x <= -48.60 && z >= -16.80 && z <= -7.60) {
      if (x <= -50.60) return 0.90;
      return 0.90 * ((-48.60 - x) / 2.00);
    }
    return 0.0;
  }
  if (z < -8.0) {
    if (x > 33.5) {
      const d = Math.hypot(x - 39.80, z + 12.20);
      if (d < 1.85) return 0.28;
      if (d < 2.45) return 0.14;
    }
    return 0.0;
  }
  const ax = Math.abs(x);
  // Chamfered corner: step front stays at zStep for ax <= 3.0, angles back to (5.0, zStep + 1.15)
  const stepFront = (zStep) => {
    if (ax <= 3.0) return zStep;
    return zStep + (ax - 3.0) * 0.52;
  };
  if (z >= stepFront(ARCH.DAIS_Z2)) return ARCH.DAIS_Y;
  if (z >= stepFront(ARCH.DAIS_Z1)) return ARCH.DAIS_STEP_H * 2;
  if (z >= stepFront(ARCH.DAIS_Z0)) return ARCH.DAIS_STEP_H;
  return 0.0;
}

/**
 * Continuous CCW polygonal interior perimeter covering:
 * - Hall 1 (Nocturnal Chancel, z in [-8.1, 11.7], x in [-5.0, 5.0])
 * - North Portal Vestibule (z in [-10.2, -8.1], x in [-1.22, 1.22])
 * - Grand East-West Cross-Corridor / Gallery of Vaults (x in [-14.8, 14.8], z in [-14.2, -10.2])
 * - South Portal Throat & Hall 2 (Moondew Conservatory, z in [-29.0, -15.4], x in [-7.4, 7.4])
 * - East Gatehouse, Open-Air Gothic Viaduct (x in [14.8, 33.8]), and 12-sided Observatory Rotunda (center 39.8, -12.2)
 * Concave at the portal jamb corners — inward normal for CCW edge A->B is (-ez, +ex).
 */
let _roomPolygonCache = null;

export function getRoomPolygon() {
  if (_roomPolygonCache) return _roomPolygonCache;
  const ocx = 39.80, ocz = -12.20, oRv = 6.22;
  // Walk CCW around the 12-sided rotunda from West-South corner (k=7, 195 deg) -> East (0 deg) -> West-North corner (k=6, 165 deg)
  const obsVerts = [];
  for (let step = 0; step < 12; step++) {
    const k = (7 + step) % 12;
    const a = (k - 0.5) * (Math.PI * 2 / 12);
    obsVerts.push([+(ocx + Math.cos(a) * oRv).toFixed(4), +(ocz + Math.sin(a) * oRv).toFixed(4)]);
  }
  // West flat wall (between k=6 & k=7) sits at x = ocx - 6.22*cos(15 deg) = 33.7919
  const obsWestX = +(ocx - oRv * Math.cos(Math.PI / 12)).toFixed(4);
  _roomPolygonCache = [
    [-5.0, -8.1],
    [-1.22, -8.1],
    [-1.22, -10.2],
    [-14.8, -10.2],
    // West Gatehouse -> Ascending Stair Gallery -> Upper Landing -> Royal Portal -> Great Hall & Crypt Stairwell
    [-14.8, -10.84],
    [-20.22, -10.84],
    [-20.22, -9.40],
    [-23.42, -9.40],
    [-23.42, -10.30],
    [-24.32, -10.30],
    [-24.32, -3.20],
    // Deep Crypt descent (Flight 1 -> Mid-Landing -> Flight 2 -> Vestibule -> Lower Crypt Chamber at y = -7.20)
    [-44.31, -3.20],
    [-44.31, 4.00],
    [-43.56, 4.00],
    [-43.56, 7.60],
    [-44.31, 7.60],
    [-44.31, 16.40],
    [-43.76, 16.40],
    [-43.76, 20.00],
    [-39.36, 20.00],
    [-39.36, 34.00],
    [-52.96, 34.00],
    [-52.96, 20.00],
    [-48.56, 20.00],
    [-48.56, 16.40],
    [-48.01, 16.40],
    [-48.01, 7.60],
    [-48.76, 7.60],
    [-48.76, 4.00],
    [-48.01, 4.00],
    [-48.01, -3.20],
    [-55.52, -3.20],
    [-55.52, -21.20],
    ...counterweightContour(),
    [-24.32, -21.20],
    [-24.32, -14.10],
    [-23.42, -14.10],
    [-23.42, -15.00],
    [-20.22, -15.00],
    [-20.22, -13.56],
    [-14.8, -13.56],
    [-14.8, -14.2],
    [-1.22, -14.2],
    [-1.22, -15.4],
    [-7.4, -15.4],
    // Open-Air Cloister («Открытый Клуатр») entry throat & courtyard perimeter (CCW)
    [-7.4, +(CLOISTER.CZ + CLOISTER.THROAT_HW).toFixed(4)],
    [CLOISTER.X_E, +(CLOISTER.CZ + CLOISTER.THROAT_HW).toFixed(4)],
    [CLOISTER.X_E, CLOISTER.Z_N],
    [CLOISTER.X_W, CLOISTER.Z_N],
    [CLOISTER.X_W, CLOISTER.Z_S],
    [CLOISTER.X_E, CLOISTER.Z_S],
    [CLOISTER.X_E, +(CLOISTER.CZ - CLOISTER.THROAT_HW).toFixed(4)],
    [-7.4, +(CLOISTER.CZ - CLOISTER.THROAT_HW).toFixed(4)],
    [-7.4, -29.0],
    [7.4, -29.0],
    [7.4, -15.4],
    [1.22, -15.4],
    [1.22, -14.2],
    [14.8, -14.2],
    // East Gatehouse -> Open-Air Viaduct -> Observatory Throat -> 12-sided Rotunda -> back North edge
    [14.8, -13.56],
    [16.4, -13.56],
    [16.4, NECROPOLIS.DECK_SOUTH_Z],
    // Lower Necropolis: a real exterior lobe attached to the Viaduct's south
    // parapet opening.  The contour detours around the stair and courtyard,
    // preserving one simple CCW perimeter instead of a second collision world.
    // Outside the opening, retain the original parapet-cap clearance (-13.92).
    ...getNecropolisContour(),
    [32.4, NECROPOLIS.DECK_SOUTH_Z],
    [32.4, -13.54],
    [obsWestX, -13.54],
    ...obsVerts,
    [obsWestX, -10.86],
    [32.4, -10.86],
    [32.4, -10.48],
    ...LOGGIA_EDGE,
    [16.4, -10.48],
    [16.4, -10.84],
    [14.8, -10.84],
    [14.8, -10.2],
    [1.22, -10.2],
    [1.22, -8.1],
    [5.0, -8.1],
    [5.0, 8.1],
    [2.2, 11.7],
    [-2.2, 11.7],
    [-5.0, 8.1],
    // Hidden Scriptorium: a real concave connection through the west wall.
    [-5.0, SCRIPTORIUM.portal.centerZ + SCRIPTORIUM.portal.halfWidth],
    [SCRIPTORIUM.portal.outerX, SCRIPTORIUM.portal.centerZ + SCRIPTORIUM.portal.halfWidth],
    [SCRIPTORIUM.portal.outerX, SCRIPTORIUM.room.maxZ],
    [SCRIPTORIUM.room.minX, SCRIPTORIUM.room.maxZ],
    [SCRIPTORIUM.room.minX, SCRIPTORIUM.room.minZ],
    [SCRIPTORIUM.portal.outerX, SCRIPTORIUM.room.minZ],
    [SCRIPTORIUM.portal.outerX, SCRIPTORIUM.portal.centerZ - SCRIPTORIUM.portal.halfWidth],
    [-5.0, SCRIPTORIUM.portal.centerZ - SCRIPTORIUM.portal.halfWidth],
  ];
  return _roomPolygonCache;
}

/**
 * 2D wall frame helper: given interior start A and end B (going left->right when viewed from inside the room),
 * returns an orthonormal basis { origin, right, up, out, len } where `out` points INTO the masonry (away from room).
 */
export function wallFrame(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const rx = dx / len;
  const rz = dz / len;
  // In left-handed Y-up: for North wall (-2.2, 11.7) -> (+2.2, 11.7), right=(1,0,0), out should be (0,0,+1) = (-rz, 0, rx)
  const ox = -rz;
  const oz = rx;
  return {
    ax, az, bx, bz, len,
    right: [rx, 0, rz],
    out: [ox, 0, oz],
    inward: [-ox, 0, -oz],
    at(u, y, d = 0) {
      // u measured from wall midpoint (-len/2 .. +len/2), d > 0 goes outward into wall
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      return [mx + rx * u + ox * d, y, mz + rz * u + oz * d];
    },
  };
}
