// Survey and safe walkable containment for "Шепчущий Бор · Ночной хвойный лес".
// Placed far west of the castle and Astral Sea so zero colliders, mirrors, or audio overlap.

export const FOREST = Object.freeze({
  CENTER_X: -260.0,
  CENTER_Z: -260.0,
  CLEARINGS: Object.freeze({
    gate: Object.freeze({ x: -260.0, z: -246.5, r: 8.6, name: 'ВРАТА БОРА' }),
    spring: Object.freeze({ x: -260.0, z: -264.5, r: 9.8, name: 'ЛУННЫЙ РОДНИК' }),
    elder: Object.freeze({ x: -243.0, z: -269.5, r: 7.4, name: 'КРУГ ДРЕВНЕЙ СОСНЫ' }),
  }),
  PATHS: Object.freeze([
    Object.freeze({ x0: -260.0, z0: -252.0, x1: -260.0, z1: -258.5, hw: 2.3 }),
    Object.freeze({ x0: -254.0, z0: -266.2, x1: -247.5, z1: -268.6, hw: 2.1 }),
  ]),
  SPRING_POOL: Object.freeze({ x: -260.0, z: -265.2, rx: 3.1, rz: 2.4 }),
  RETURN_PORTAL: Object.freeze({ x: -260.0, z: -242.5, y: 0.0 }),
  SPAWN: Object.freeze({ x: -260.0, z: -245.5, yaw: Math.PI }),
  NECRO_RETURN: Object.freeze({ x: 24.0, z: -49.85, yaw: 0.0 }),
});

// Flanking portal pillars ONLY — center doorway [-261.24..-258.76] is open to walk right through!
const PORTAL_PILLARS = Object.freeze([
  { x0: -261.88, x1: -261.24, z0: -243.06, z1: -241.94 },
  { x0: -258.76, x1: -258.12, z0: -243.06, z1: -241.94 },
]);

const CIRCLE_OBSTACLES = Object.freeze([
  { x: FOREST.CLEARINGS.elder.x, z: FOREST.CLEARINGS.elder.z, r: 1.55 }, // Ancient great pine trunk
  { x: -260.0, z: -270.4, r: 1.05 }, // Owl/deer shrine stele beyond the moonlit spring
]);

function distToSegment(px, pz, p) {
  const dx = p.x1 - p.x0;
  const dz = p.z1 - p.z0;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - p.x0) * dx + (pz - p.z0) * dz) / l2));
  return Math.hypot(px - (p.x0 + dx * t), pz - (p.z0 + dz * t));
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
  for (const cl of Object.values(FOREST.CLEARINGS)) {
    sd = Math.min(sd, Math.hypot(x - cl.x, z - cl.z) - (cl.r - 0.8));
  }
  for (const p of FOREST.PATHS) {
    sd = Math.min(sd, distToSegment(x, z, p) - (p.hw - 0.25));
  }
  // Open runway into the return portal dais threshold
  sd = Math.min(sd, signedDistBox(x, z, -261.55, -258.45, -244.8, -241.8));
  return sd;
}

export function isPointInForest(x, z) {
  return Math.hypot(x - FOREST.CENTER_X, z - FOREST.CENTER_Z) < 160;
}

export function getForestFloorHeight(x, z) {
  // Subtle natural forest loam undulation kept flat directly on portal dais & spring rim
  const dGate = Math.hypot(x - FOREST.CLEARINGS.gate.x, z - FOREST.CLEARINGS.gate.z);
  const dSpring = Math.hypot(x - FOREST.SPRING_POOL.x, z - FOREST.SPRING_POOL.z);
  const flatMask = Math.min(1, Math.max(0, (dGate - 5.6) / 4.0)) * Math.min(1, Math.max(0, (dSpring - 4.4) / 3.2));
  return (Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.18 + Math.sin(x * 0.06 + z * 0.05) * 0.16) * flatMask;
}

export function getForestZoneName(x, z) {
  let best = FOREST.CLEARINGS.gate;
  let bestD = Infinity;
  for (const cl of Object.values(FOREST.CLEARINGS)) {
    const d = Math.hypot(x - cl.x, z - cl.z);
    if (d < bestD) { bestD = d; best = cl; }
  }
  return `ШЕПЧУЩИЙ БОР · ${best.name}`;
}

export function resolveForestMove(x, z, prev = null) {
  const playerR = 0.36;
  let rx = x;
  let rz = z;
  if (signedDistWalkable(rx, rz) > 0) {
    const eps = 0.04;
    for (let iter = 0; iter < 5; iter++) {
      const sd = signedDistWalkable(rx, rz);
      if (sd <= 0) break;
      const gx = signedDistWalkable(rx + eps, rz) - signedDistWalkable(rx - eps, rz);
      const gz = signedDistWalkable(rx, rz + eps) - signedDistWalkable(rx, rz - eps);
      const glen = Math.hypot(gx, gz);
      if (glen < 1e-5) return prev ? [prev.posX, prev.posZ] : [FOREST.SPAWN.x, FOREST.SPAWN.z];
      rx -= (gx / glen) * (sd + 0.01);
      rz -= (gz / glen) * (sd + 0.01);
    }
  }
  // Keep player safely around the Moonlit Spring water rim
  const sp = FOREST.SPRING_POOL;
  const ex = (rx - sp.x) / (sp.rx + playerR * 0.65);
  const ez = (rz - sp.z) / (sp.rz + playerR * 0.65);
  const ed = Math.hypot(ex, ez);
  if (ed < 1.0 && ed > 1e-5) {
    rx = sp.x + (ex / ed) * (sp.rx + playerR * 0.65);
    rz = sp.z + (ez / ed) * (sp.rz + playerR * 0.65);
  }
  for (const ob of CIRCLE_OBSTACLES) {
    const dx = rx - ob.x, dz = rz - ob.z;
    const minD = ob.r + playerR;
    const d = Math.hypot(dx, dz);
    if (d < minD) {
      const nx = d > 1e-5 ? dx / d : 0;
      const nz = d > 1e-5 ? dz / d : 1;
      rx = ob.x + nx * minD;
      rz = ob.z + nz * minD;
    }
  }
  for (const box of PORTAL_PILLARS) {
    const px0 = box.x0 - playerR, px1 = box.x1 + playerR;
    const pz0 = box.z0 - playerR, pz1 = box.z1 + playerR;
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

export const forestMovementLayer = Object.freeze({
  riding: false,
  move: (x, z, state) => resolveForestMove(x, z, state),
  floor: (x, z) => getForestFloorHeight(x, z),
});
