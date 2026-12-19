/**
 * Shared dimensions and navigation rules for the Lower Necropolis.
 *
 * The stair is a real exterior wing of the viaduct: its upper landing is at
 * y = 0 and its lower landing meets the open courtyard at y = -7.20 m.  The
 * 2D walkable contour in archMath.js uses these exact inner faces; the renderer
 * uses the same constants so collision and visible geometry cannot drift apart.
 */
const STAIR_TOP_Z = -13.95; // exact south edge of the Viaduct cobbled deck
const STAIR_BOTTOM_Z = -26.0;
const STAIR_UPPER_STEPS = 18;
const STAIR_LOWER_STEPS = 22;
const STAIR_LANDING_DEPTH = 1.25;
const STAIR_RUN =
  (STAIR_TOP_Z - STAIR_BOTTOM_Z - STAIR_LANDING_DEPTH) / (STAIR_UPPER_STEPS + STAIR_LOWER_STEPS);
const STAIR_LANDING_Z1 = STAIR_TOP_Z - STAIR_UPPER_STEPS * STAIR_RUN;
const STAIR_LANDING_Z0 = STAIR_LANDING_Z1 - STAIR_LANDING_DEPTH;
const STAIR_LANDING_Y = -STAIR_UPPER_STEPS * 0.18;

export const NECROPOLIS = Object.freeze({
  STAIR_X0: 21.65,
  STAIR_X1: 23.15,
  STAIR_TOP_Z,
  // Inner face of the Viaduct's south parapet cap. It is 3 cm north of the
  // cobbled deck edge and must remain the collision boundary outside the stair.
  DECK_SOUTH_Z: -13.92,
  STAIR_BOTTOM_Z,
  STAIR_TOP_Y: 0.0,
  STAIR_BOTTOM_Y: -7.20,
  STAIR_STEPS: STAIR_UPPER_STEPS + STAIR_LOWER_STEPS,
  STAIR_UPPER_STEPS,
  STAIR_LOWER_STEPS,
  STAIR_RISE: 0.18,
  STAIR_RUN,
  STAIR_LANDING_DEPTH,
  STAIR_LANDING_Z1,
  STAIR_LANDING_Z0,
  STAIR_LANDING_Y,

  COURT_MIN_X: 17.50,
  COURT_MAX_X: 31.50,
  COURT_MIN_Z: -38.0,
  COURT_MAX_Z: -26.0,
  COURT_FLOOR_Y: -7.20,

  WALL_T: 0.40,
  WALL_TOP_Y: -5.85,
  ABYSS_Y: -32.0,
});

export const NECROPOLIS_STAIR_RUN = STAIR_RUN;

export function isPointInNecropolisStair(x, z, pad = 0) {
  return x >= NECROPOLIS.STAIR_X0 - pad
    && x <= NECROPOLIS.STAIR_X1 + pad
    && z <= NECROPOLIS.STAIR_TOP_Z + pad
    && z >= NECROPOLIS.STAIR_BOTTOM_Z - pad;
}

export function isPointInNecropolisLanding(x, z, pad = 0) {
  return x >= NECROPOLIS.STAIR_X0 - pad
    && x <= NECROPOLIS.STAIR_X1 + pad
    && z <= NECROPOLIS.STAIR_LANDING_Z1 + pad
    && z >= NECROPOLIS.STAIR_LANDING_Z0 - pad;
}

export function isPointInNecropolisCourt(x, z, pad = 0) {
  return x >= NECROPOLIS.COURT_MIN_X - pad
    && x <= NECROPOLIS.COURT_MAX_X + pad
    && z >= NECROPOLIS.COURT_MIN_Z - pad
    && z <= NECROPOLIS.COURT_MAX_Z + pad;
}

export function isPointInNecropolis(x, z, pad = 0) {
  return isPointInNecropolisStair(x, z, pad) || isPointInNecropolisCourt(x, z, pad);
}

/**
 * Continuous linear height used only for the sloping side stringers and the
 * underside of the stair.  The intermediate landing is flat; walking height is
 * stepped below, matching the visible treads exactly instead of letting the
 * camera hover over a ramp.
 */
export function getNecropolisStairLinearY(z) {
  const top = NECROPOLIS.STAIR_TOP_Z;
  const bottom = NECROPOLIS.STAIR_BOTTOM_Z;
  const landingZ1 = NECROPOLIS.STAIR_LANDING_Z1;
  const landingZ0 = NECROPOLIS.STAIR_LANDING_Z0;
  const landingY = NECROPOLIS.STAIR_LANDING_Y;
  if (z >= landingZ1) {
    const t = Math.min(1, Math.max(0, (top - z) / (top - landingZ1)));
    return NECROPOLIS.STAIR_TOP_Y + (landingY - NECROPOLIS.STAIR_TOP_Y) * t;
  }
  if (z <= landingZ0) {
    const t = Math.min(1, Math.max(0, (landingZ0 - z) / (landingZ0 - bottom)));
    return landingY + (NECROPOLIS.STAIR_BOTTOM_Y - landingY) * t;
  }
  return landingY;
}

/**
 * Floor elevation for the new wing, or null when the point belongs to the
 * original castle.  The top landing remains at y=0; each following tread drops
 * by exactly one 0.18 m riser.  The controller's existing smoothing turns those
 * risers into a comfortable walk rather than a teleport.
 */
export function getNecropolisFloorHeight(x, z) {
  if (isPointInNecropolisStair(x, z)) {
    if (z >= NECROPOLIS.STAIR_TOP_Z - 1e-7) return NECROPOLIS.STAIR_TOP_Y;
    if (z <= NECROPOLIS.STAIR_LANDING_Z1 + 1e-7
      && z >= NECROPOLIS.STAIR_LANDING_Z0 - 1e-7) return NECROPOLIS.STAIR_LANDING_Y;
    if (z > NECROPOLIS.STAIR_LANDING_Z1) {
      const step = Math.min(
        NECROPOLIS.STAIR_UPPER_STEPS - 1,
        Math.floor((NECROPOLIS.STAIR_TOP_Z - z) / NECROPOLIS_STAIR_RUN),
      );
      return NECROPOLIS.STAIR_TOP_Y - (step + 1) * NECROPOLIS.STAIR_RISE;
    }
    const step = Math.min(
      NECROPOLIS.STAIR_LOWER_STEPS - 1,
      Math.floor((NECROPOLIS.STAIR_LANDING_Z0 - z) / NECROPOLIS_STAIR_RUN),
    );
    return NECROPOLIS.STAIR_LANDING_Y - (step + 1) * NECROPOLIS.STAIR_RISE;
  }
  if (isPointInNecropolisCourt(x, z)) return NECROPOLIS.COURT_FLOOR_Y;
  return null;
}
