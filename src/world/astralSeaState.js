// Survey and safe walkable containment for the Astral Sea ("Разлом Тишины · Море без берегов").
// Far outside the castle coordinates so zero colliders, rooms, mirrors, or audio zones overlap.

export const ASTRAL = Object.freeze({
  CENTER_X: 260.0,
  CENTER_Z: -260.0,
  SEA_Y: -0.78,
  ISLANDS: Object.freeze({
    entry: Object.freeze({ x: 260.0, z: -245.5, r: 5.2, y: 0.0, name: 'ПОРОГ ЗЕРКАЛА' }),
    center: Object.freeze({ x: 260.0, z: -260.0, r: 7.2, y: 0.25, name: 'СВЯТИЛИЩЕ КОЛЬЦА' }),
    west: Object.freeze({ x: 243.5, z: -262.8, r: 4.6, y: 0.45, name: 'САД ОБЕЛИСКОВ' }),
    east: Object.freeze({ x: 276.5, z: -263.2, r: 4.5, y: 0.35, name: 'ПРИСТАНЬ БЕЗМОЛВИЯ' }),
  }),
  BRIDGES: Object.freeze([
    Object.freeze({ x0: 260.0, z0: -249.6, y0: 0.0, x1: 260.0, z1: -253.8, y1: 0.25, hw: 1.35 }),
    Object.freeze({ x0: 253.6, z0: -261.1, y0: 0.25, x1: 247.3, z1: -262.3, y1: 0.45, hw: 1.18 }),
    Object.freeze({ x0: 266.4, z0: -261.3, y0: 0.25, x1: 272.7, z1: -262.6, y1: 0.35, hw: 1.18 }),
  ]),
  RETURN_PORTAL: Object.freeze({ x: 260.0, z: -241.55, y: 0.0 }),
  SPAWN: Object.freeze({ x: 260.0, z: -244.4, yaw: Math.PI }),
  NECRO_RETURN: Object.freeze({ x: 24.0, z: -49.85, yaw: 0.0 }),
});

// Obstacles inside the islands (keeps player out of the central mirror pool & return portal monolith).
const CIRCLE_OBSTACLES = Object.freeze([
  { x: ASTRAL.ISLANDS.center.x, z: ASTRAL.ISLANDS.center.z, r: 2.15 },
  { x: ASTRAL.ISLANDS.west.x - 1.5, z: ASTRAL.ISLANDS.west.z - 2.3, r: 0.95 },
  { x: ASTRAL.ISLANDS.west.x + 1.8, z: ASTRAL.ISLANDS.west.z - 1.9, r: 0.85 },
  { x: ASTRAL.ISLANDS.west.x - 2.6, z: ASTRAL.ISLANDS.west.z + 0.9, r: 0.78 },
]);

// Split pillar boxes — the doorway aperture [258.76..261.24] is completely open so players walk straight in!
const PORTAL_PILLARS = Object.freeze([
  { x0: 258.12, x1: 258.76, z0: -242.11, z1: -240.99 },
  { x0: 261.24, x1: 261.88, z0: -242.11, z1: -240.99 },
]);

function distToSegment(px, pz, b) {
  const dx = b.x1 - b.x0;
  const dz = b.z1 - b.z0;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - b.x0) * dx + (pz - b.z0) * dz) / l2));
  const qx = b.x0 + dx * t;
  const qz = b.z0 + dz * t;
  return { d: Math.hypot(px - qx, pz - qz), t };
}

function signedDistBox(x, z, x0, x1, z0, z1) {
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  const hx = (x1 - x0) * 0.5, hz = (z1 - z0) * 0.5;
  const dx = Math.abs(x - cx) - hx;
  const dz = Math.abs(z - cz) - hz;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
}

function signedDistWalkable(x, z) {
  let sd = Infinity;
  for (const isl of Object.values(ASTRAL.ISLANDS)) {
    sd = Math.min(sd, Math.hypot(x - isl.x, z - isl.z) - (isl.r - 0.55));
  }
  for (const br of ASTRAL.BRIDGES) {
    const { d } = distToSegment(x, z, br);
    sd = Math.min(sd, d - (br.hw - 0.32));
  }
  // Open runway straight through the return portal dais threshold
  sd = Math.min(sd, signedDistBox(x, z, 258.45, 261.55, -243.8, -240.9));
  return sd;
}

export function isPointInAstralSea(x, z) {
  return Math.hypot(x - ASTRAL.CENTER_X, z - ASTRAL.CENTER_Z) < 160;
}

export function getAstralFloorHeight(x, z) {
  let bestDist = Infinity;
  let bestY = 0;
  for (const isl of Object.values(ASTRAL.ISLANDS)) {
    const d = Math.hypot(x - isl.x, z - isl.z) - isl.r;
    if (d < bestDist) {
      bestDist = d;
      bestY = isl.y;
    }
  }
  for (const br of ASTRAL.BRIDGES) {
    const { d, t } = distToSegment(x, z, br);
    const edge = d - br.hw;
    if (edge < 0.45 && edge < bestDist + 0.55) {
      const s = t * t * (3 - 2 * t);
      const y = br.y0 + (br.y1 - br.y0) * s;
      if (d <= br.hw) return y;
      if (edge < bestDist) {
        bestDist = edge;
        bestY = y;
      }
    }
  }
  return bestY;
}

export function getAstralZoneName(x, z) {
  let best = ASTRAL.ISLANDS.center;
  let bestD = Infinity;
  for (const isl of Object.values(ASTRAL.ISLANDS)) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestD) {
      bestD = d;
      best = isl;
    }
  }
  return `РАЗЛОМ ТИШИНЫ · ${best.name}`;
}

export function resolveAstralMove(x, z, prev = null) {
  const playerR = 0.36;
  let rx = x;
  let rz = z;
  // Keep player safely inside the smooth union of floating islands & bridges
  if (signedDistWalkable(rx, rz) > 0) {
    const eps = 0.04;
    for (let iter = 0; iter < 5; iter++) {
      const sd = signedDistWalkable(rx, rz);
      if (sd <= 0) break;
      const gx = signedDistWalkable(rx + eps, rz) - signedDistWalkable(rx - eps, rz);
      const gz = signedDistWalkable(rx, rz + eps) - signedDistWalkable(rx, rz - eps);
      const glen = Math.hypot(gx, gz);
      if (glen < 1e-5) {
        if (prev) return [prev.posX, prev.posZ];
        return [ASTRAL.SPAWN.x, ASTRAL.SPAWN.z];
      }
      rx -= (gx / glen) * (sd + 0.01);
      rz -= (gz / glen) * (sd + 0.01);
    }
  }
  // Push cleanly around central altar pool & crystal spires
  for (const ob of CIRCLE_OBSTACLES) {
    const dx = rx - ob.x;
    const dz = rz - ob.z;
    const minD = ob.r + playerR;
    const d = Math.hypot(dx, dz);
    if (d < minD) {
      const nx = d > 1e-5 ? dx / d : 0;
      const nz = d > 1e-5 ? dz / d : 1;
      rx = ob.x + nx * minD;
      rz = ob.z + nz * minD;
    }
  }
  // Push cleanly around the twin return portal pillars ONLY — center doorway stays walkable!
  for (const box of PORTAL_PILLARS) {
    const px0 = box.x0 - playerR;
    const px1 = box.x1 + playerR;
    const pz0 = box.z0 - playerR;
    const pz1 = box.z1 + playerR;
    if (rx > px0 && rx < px1 && rz > pz0 && rz < pz1) {
      const dL = rx - px0, dR = px1 - rx, dB = rz - pz0, dF = pz1 - rz;
      const m = Math.min(dL, dR, dB, dF);
      if (m === dF) rz = pz1;
      else if (m === dB) rz = pz0;
      else if (m === dL) rx = px0;
      else rx = px1;
    }
  }
  return [rx, rz];
}

export const astralMovementLayer = Object.freeze({
  riding: false,
  move: (x, z, state) => resolveAstralMove(x, z, state),
  floor: (x, z) => getAstralFloorHeight(x, z),
});
