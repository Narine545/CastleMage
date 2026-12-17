import { ARCH } from '../config.js';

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
  const floorBase = z > ARCH.DAIS_Z2 ? ARCH.DAIS_Y : 0.0;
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
    const underWest = x < -ARCH.NAVE_HALF_W + ARCH.GAL_DEPTH + 0.2 && z > ARCH.SOUTH_Z && z < ARCH.NORTH_Z;
    const underSouth = z < ARCH.SOUTH_Z + ARCH.GAL_DEPTH + 0.2;
    if (underWest || underSouth) {
      const topProx = smoothstep(2.6, ARCH.GAL_Y, y);
      ao *= 1.0 - 0.34 * topProx;
    }
  }
  // Subtle vault crown AO in the East-West Grand Corridor (z in [-14.2, -10.2])
  if (z <= -10.1 && z >= -14.3 && y > 4.2) {
    const distApex = Math.max(0, y - 5.1) / 1.4;
    ao *= 0.84 + 0.16 * (1.0 - Math.min(1, distApex));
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
  // Subtle cool indigo shift in Hall 1, smoky warm bronze in Corridor, mossy emerald-teal in Conservatory!
  const consT = smoothstep(-13.8, -15.8, z);
  const corrT = (1.0 - consT) * smoothstep(-8.8, -10.6, z);
  const r = ao * (0.90 + 0.10 * ao + 0.03 * corrT - 0.04 * consT);
  const g = ao * (0.93 + 0.07 * ao + 0.01 * corrT + 0.06 * consT);
  const b = ao * (1.03 - 0.03 * ao - 0.05 * corrT - 0.02 * consT);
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
  if (z < -8.0) return 0.0;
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
 * Continuous CCW 22-vertex polygonal interior perimeter covering:
 * - Hall 1 (Nocturnal Chancel, z in [-8.1, 11.7], x in [-5.0, 5.0])
 * - North Portal Vestibule (z in [-10.2, -8.1], x in [-1.22, 1.22])
 * - Grand East-West Cross-Corridor / Gallery of Vaults (x in [-14.8, 14.8], z in [-14.2, -10.2])
 * - South Portal Throat (z in [-15.4, -14.2], x in [-1.22, 1.22])
 * - Hall 2 (Moondew Conservatory, z in [-29.0, -15.4], x in [-7.4, 7.4])
 * Concave at the portal jamb corners — inward normal for CCW edge A->B is (-ez, +ex).
 */
export function getRoomPolygon() {
  return [
    [-5.0, -8.1],
    [-1.22, -8.1],
    [-1.22, -10.2],
    [-14.8, -10.2],
    [-14.8, -14.2],
    [-1.22, -14.2],
    [-1.22, -15.4],
    [-7.4, -15.4],
    [-7.4, -29.0],
    [7.4, -29.0],
    [7.4, -15.4],
    [1.22, -15.4],
    [1.22, -14.2],
    [14.8, -14.2],
    [14.8, -10.2],
    [1.22, -10.2],
    [1.22, -8.1],
    [5.0, -8.1],
    [5.0, 8.1],
    [2.2, 11.7],
    [-2.2, 11.7],
    [-5.0, 8.1],
  ];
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
