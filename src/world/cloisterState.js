/**
 * Shared immutable dimensions and containment helpers for the Open-Air Cloister
 * («Открытый Клуатр · Тихие Аркады»), nestled between the Moondew Conservatory
 * (east) and the Great Hall of Ash & Oaths (west), south of the Grand Corridor.
 */
export const CLOISTER = {
  // East portal throat bridging Conservatory west wall (x = -7.40) -> Cloister east inner wall (x = -9.00)
  THROAT_X1: -7.40,
  THROAT_X0: -9.00,
  THROAT_HW: 1.38,       // z in [-23.58, -20.82]
  THROAT_SPRING: 3.05,
  THROAT_RISE: 0.96,     // apex = 4.01 m (fits cleanly beneath OUT_WALL_H = 4.38 m & Conservatory EAVE_Y = 5.80 m)

  // Inner walkable cloister perimeter (12.80 m E-W x 11.20 m N-S, centered on Conservatory axis z = -22.20)
  X_E: -9.00,
  X_W: -21.80,
  Z_N: -16.60,
  Z_S: -27.80,
  CX: -15.40,
  CZ: -22.20,
  HALF_X: 6.40,
  HALF_Z: 5.60,
  WALL_T: 0.56,          // ext faces: N=-16.04, S=-28.36, E=-8.44, W=-22.36 (clear of every neighboring wing)
  ABYSS_Y: -32.0,

  // Covered ambulatory walk width & inner arcade centerline (open garth = 8.30 m E-W x 6.70 m N-S)
  WALK_W: 2.25,
  GX_E: -11.25,
  GX_W: -19.55,
  GZ_N: -18.85,
  GZ_S: -25.55,
  GARTH_HX: 4.15,
  GARTH_HZ: 3.35,

  // Vertical elevations (modest monastic scale so Great Hall, Corridor & Conservatory tower overhead)
  PARAPET_H: 0.78,       // inner arcade low dwarf wall coping top
  ARC_SPRING: 2.28,
  ARC_RISE: 0.84,        // arcade relieving arch apex = 3.12 m
  EAVE_IN_Y: 3.38,       // inner lean-to roof eave facing open garth
  OUT_WALL_H: 4.38,      // outer perimeter wall top beneath lean-to roof ridge
  OUT_PARAPET_H: 1.04,   // outer open-loggia stone parapet height

  // Open central arched portals through the 4 inner arcade sides into the open-air garth
  GATE_NS_HW: 1.02,      // 2.04 m wide on North & South arcade
  GATE_EW_HW: 0.96,      // 1.92 m wide on East & West arcade

  // Cruciform wet-gravel walkways & central octagonal rainwater well
  PATH_HW: 1.12,
  WELL_X: -15.40,
  WELL_Z: -22.20,
  WELL_R: 0.84,
  WELL_APRON_R: 1.16,
};

/** True when (x, z) lies inside the Cloister entry portal throat. */
export const CLOISTER_KERB_WIDTH=.13;

export function cloisterBedBounds(x,z,inset=0) {
  const C=CLOISTER,p=C.PATH_HW;
  return {
    x0:(x<C.CX?C.GX_W:C.CX+p)+inset,
    x1:(x<C.CX?C.CX-p:C.GX_E)-inset,
    z0:(z<C.CZ?C.GZ_S:C.CZ+p)+inset,
    z1:(z<C.CZ?C.CZ-p:C.GZ_N)-inset,
  };
}

export function isPointInCloisterThroat(x, z, pad = 0) {
  return x >= CLOISTER.THROAT_X0 - pad
    && x <= CLOISTER.THROAT_X1 + pad
    && Math.abs(z - CLOISTER.CZ) <= CLOISTER.THROAT_HW + pad;
}

/** True when (x, z) lies inside the Cloister courtyard rectangle or its entry throat. */
export function isPointInCloister(x, z, pad = 0) {
  if (isPointInCloisterThroat(x, z, pad)) return true;
  return x >= CLOISTER.X_W - pad
    && x <= CLOISTER.X_E + pad
    && z >= CLOISTER.Z_S - pad
    && z <= CLOISTER.Z_N + pad;
}

/** True when (x, z) stands inside the open-air central garth (sky directly overhead). */
export function isPointInCloisterGarth(x, z) {
  return x > CLOISTER.GX_W && x < CLOISTER.GX_E
    && z > CLOISTER.GZ_S && z < CLOISTER.GZ_N;
}

/** Exact pointed-arch height for the Cloister's east entrance portal at local offset u from CZ. */
export function cloisterPortalArchY(u, hw = CLOISTER.THROAT_HW, spring = CLOISTER.THROAT_SPRING, rise = CLOISTER.THROAT_RISE) {
  const a = Math.min(1, Math.abs(u) / hw);
  const c = 0.84;
  const r = c + 1.0;
  const h0 = Math.sqrt(r * r - c * c);
  const d = a + c;
  return spring + rise * (Math.sqrt(Math.max(0, r * r - d * d)) / h0);
}
