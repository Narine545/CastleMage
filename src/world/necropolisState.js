/** Shared survey: render, floor, collision envelope and audio use the same plan. */
const top = -13.95;
const run = 0.32;
const rise = 0.18;
const upper = 18;
const lower = 22;
const landingNorth = top - upper * run;
const landingSouth = landingNorth - 3.1;
const bottom = landingSouth - lower * run;
const floor = -(upper + lower) * rise;

export const NECROPOLIS = Object.freeze({
  DECK_SOUTH_Z: -13.92,
  STAIR_TOP_Z: top,
  STAIR_BOTTOM_Z: bottom,
  STAIR_TOP_Y: 0,
  STAIR_BOTTOM_Y: floor,
  STAIR_RUN: run,
  STAIR_RISE: rise,
  STAIR_UPPER_STEPS: upper,
  STAIR_LOWER_STEPS: lower,
  PORTAL_WALL: 0.38,
  STAIR_X0: 21.1,
  STAIR_X1: 23.7,
  LOWER_X0: 25.8,
  LOWER_X1: 28.8,
  STAIR_LANDING_Z0: landingSouth,
  STAIR_LANDING_Z1: landingNorth,
  STAIR_LANDING_Y: -upper * rise,
  COURT_MIN_X: 8,
  COURT_MAX_X: 40,
  COURT_MIN_Z: -57,
  COURT_MAX_Z: bottom,
  COURT_FLOOR_Y: floor,
  CRYPT_FRONT: -46.8,
});

// End openings fit entirely inside the galleries' transverse barrel section
// at the common joint. The facade alone closes the exposed spandrels there.
export const NECROPOLIS_CRYPT_BAYS = Object.freeze([
  [10.9,1.92,1.75],[17.1,2.65,2],[24,3.25,2.75],[30.9,2.65,2],[37.1,1.92,1.75],
].map(Object.freeze));
export const NECROPOLIS_CRYPT_FACE_Z = NECROPOLIS.CRYPT_FRONT + .60;

const n = NECROPOLIS;
const rect = (x0, x1, z0, z1) => Object.freeze({ x0, x1, z0, z1 });
export const NECROPOLIS_RECTS = Object.freeze({
  upper: rect(n.STAIR_X0, n.STAIR_X1, n.STAIR_LANDING_Z1, top),
  landing: rect(n.STAIR_X0, n.LOWER_X1, n.STAIR_LANDING_Z0, n.STAIR_LANDING_Z1),
  lower: rect(n.LOWER_X0, n.LOWER_X1, bottom, n.STAIR_LANDING_Z0),
  court: rect(n.COURT_MIN_X, n.COURT_MAX_X, n.COURT_MIN_Z, bottom),
});
export const NECROPOLIS_FIRES = Object.freeze([
  Object.freeze([20.05, -44.45]), Object.freeze([27.95, -44.45]),
]);

export function getNecropolisContour() {
  const { upper: a, landing: b, lower: c, court: d } = NECROPOLIS_RECTS;
  return [
    [a.x0, n.DECK_SOUTH_Z], [a.x0, b.z0], [c.x0, b.z0], [c.x0, d.z1],
    [d.x0, d.z1], [d.x0, d.z0], [d.x1, d.z0], [d.x1, d.z1],
    [c.x1, b.z1], [a.x1, b.z1], [a.x1, n.DECK_SOUTH_Z],
  ];
}

function contains(r, x, z, pad) {
  return x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
}
export function isPointInNecropolisCourt(x, z, pad = 0) {
  return contains(NECROPOLIS_RECTS.court, x, z, pad);
}
export function isPointInNecropolis(x, z, pad = 0) {
  return Object.values(NECROPOLIS_RECTS).some((r) => contains(r, x, z, pad));
}
export function getNecropolisFloorHeight(x, z) {
  const { upper: a, landing: b, lower: c, court: d } = NECROPOLIS_RECTS;
  if (contains(b, x, z, 0)) return n.STAIR_LANDING_Y;
  if (contains(d, x, z, 0)) return floor;
  for (const [r, y, steps] of [[a, 0, upper], [c, n.STAIR_LANDING_Y, lower]]) {
    if (!contains(r, x, z, 0)) continue;
    if (z >= r.z1 - 1e-7) return y;
    return y - Math.min(steps, Math.floor((r.z1 - z) / run) + 1) * rise;
  }
  return null;
}
export function isPointInNecropolisLanding(x, z, pad = 0) {
  return contains(NECROPOLIS_RECTS.landing, x, z, pad);
}
