// Hand-sized things the player walks right up to: the stag skull on the offering table and
// the hanging lanterns. Both are closed solids, so nothing vanishes with the point of view.
import { getForestSoilHeight } from '../forestState.js';
import { hanging } from './forestFlora.js';
import { ball, curve, egg, emitSculpt, len3, lerp, polygonise, rod, smax, smin, smooth } from './sculpt.js';

const PI = Math.PI, TAU = PI * 2;

/** Stag skull without the lower jaw, in skull lengths: +z muzzle, +y crown. Mirrored in x. */
function skullField(sx, y, z) {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, 0.205, -0.15, 0.150, 0.130, 0.190);                       // braincase
  d = smin(d, egg(x, y, z, 0, 0.235, 0.03, 0.158, 0.080, 0.150), 0.07);              // brow
  d = smin(d, rod(x * 1.12, y, z, 0, 0.165, 0.12, 0, 0.082, 0.50, 0.108, 0.050), 0.07);   // face
  d = smin(d, rod(x, y, z, 0.026, 0.238, 0.12, 0.018, 0.142, 0.505, 0.034, 0.014), 0.035); // nasal bones
  d = smin(d, rod(x, y, z, 0.036, 0.066, 0.44, 0.026, 0.044, 0.685, 0.024, 0.017), 0.030); // premaxilla
  d = smin(d, rod(x, y, z, 0.074, 0.060, 0.06, 0.050, 0.040, 0.42, 0.036, 0.022), 0.035);  // tooth row
  d = smin(d, rod(x, y, z, 0.110, 0.115, 0.17, 0.178, 0.130, 0.05, 0.026, 0.018), 0.030);  // cheek arch
  d = smin(d, rod(x, y, z, 0.178, 0.130, 0.05, 0.140, 0.150, -0.15, 0.017, 0.022), 0.022);
  // Orbit rim: a ring turned outwards and a little forward.
  {
    const cx = x - 0.137, cy = y - 0.192, cz = z - 0.050, ax = 0.86, ay = 0.16, az = 0.48, h = cx * ax + cy * ay + cz * az;
    const q = len3(cx - ax * h, cy - ay * h, cz - az * h) - 0.060;
    d = smin(d, len3(q, h) - 0.017, 0.022);
  }
  d = smin(d, rod(x, y, z, 0, 0.262, -0.315, 0.085, 0.215, -0.300, 0.024, 0.020), 0.040);  // nuchal crest
  d = smin(d, ball(x, y, z, 0.036, 0.105, -0.330, 0.034), 0.030);                            // condyles
  d = smin(d, rod(x, y, z, 0.078, 0.280, -0.05, 0.108, 0.385, -0.105, 0.044, 0.036), 0.045); // pedicle
  // Cavities.
  d = smax(d, -egg(x, y, z, 0.172, 0.196, 0.072, 0.075, 0.051, 0.054), 0.018);             // eye
  d = smax(d, -egg(x, y, z, 0, 0.122, 0.615, 0.030, 0.050, 0.170), 0.014);                 // nose
  d = smax(d, -egg(x, y, z, 0.096, 0.176, 0.165, 0.017, 0.016, 0.040), 0.014);             // tear pit
  d = smax(d, -egg(x, y, z, 0.186, 0.205, -0.085, 0.040, 0.056, 0.075), 0.026);            // temporal hollow
  d = smax(d, -egg(x, y, z, 0, 0.012, 0.22, 0.042, 0.046, 0.260), 0.020);                  // palate
  d = smax(d, -ball(x, y, z, 0, 0.145, -0.365, 0.036), 0.012);                               // foramen
  d = smax(d, -egg(x, y, z, 0, 0.000, -0.16, 0.105, 0.085, 0.120), 0.030);                 // underside
  // Teeth: six worn molars a side.
  for (let i = 0; i < 6; i++) d = smin(d, egg(x, y, z, 0.069 - i * 0.0045, 0.016 + i * 0.002, 0.100 + i * 0.047, 0.017, 0.024, 0.0205), 0.006);
  return d;
}

/**
 * Stag skull resting on its teeth. `yaw` is the muzzle heading, `pitch` tips the muzzle down,
 * `size` is the skull length in metres. The right antler is whole, the left one snapped short.
 */
export function stagSkull(b, { x, y, z, yaw, pitch = 0.06, roll = 0, size = 0.44 }) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const rot = ([px, py, pz]) => {
    const ax = px * cr - py * sr, ay = px * sr + py * cr, by = ay * cp - pz * sp, bz = ay * sp + pz * cp;
    return [cy * bz - sy * ax, by, sy * bz + cy * ax];
  };
  const put = (p) => { const r = rot(p); return [x + r[0] * size, y + r[1] * size, z + r[2] * size]; };
  const net = polygonise(skullField, [-0.24, -0.05, -0.42], [0.24, 0.44, 0.74], 0.0155);
  b.set({});
  emitSculpt(b, net, skullField, put, rot, (p, ao) => {
    const stain = smooth(0.95, 0.45, ao), low = smooth(0.09, 0.0, p[1]), pale = 0.90 - 0.34 * stain;
    return { tint: [pale, pale * (0.965 - 0.10 * stain), pale * (0.88 - 0.24 * stain)], uv: [Math.atan2(p[0], p[1] - 0.14) * 0.32 + 0.5, p[2] * 1.15], moss: 0.16 * low };
  }, { near: 0.03, far: 0.09 });

  const antler = (side, pts, radii, { snapped = false, knots = 3 } = {}) => {
    const path = curve(pts.map((p) => [p[0] * side, p[1], p[2]])), n = path.length - 1, rad = path.map((_, i) => { const u = i / n * (radii.length - 1), k = Math.min(radii.length - 2, u | 0); return lerp(radii[k], radii[k + 1], u - k) * size; });
    b.set({ tint: [1, 1, 1] });
    b.tube(path.map(put), rad, {
      sides: 8, u: 0.5, v: 0.5, capEnd: true, tint: (t) => { const k = snapped ? 0.56 : lerp(0.50, 1.02, smooth(0.45, 1, t)); return [k, k * lerp(0.86, 0.95, t), k * lerp(0.68, 0.84, t)]; },
      ao: (i, t) => 0.62 + 0.38 * t, wob: (i, a) => 1 + 0.10 * Math.sin(a * knots + i * 0.7) + 0.05 * Math.sin(a * 7 - i),
    });
    return path;
  };
  const burr = (side) => {
    const c = [0.110 * side, 0.392, -0.110], ring = [];
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = 0.047 + 0.006 * Math.sin(a * 6); ring.push(put([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.30 * side * -1, c[2] + Math.sin(a) * r])); }
    b.set({ tint: [0.62, 0.52, 0.40], ao: 0.8 }); b.tube(ring, ring.map((_, i) => (0.016 + 0.004 * (i % 2)) * size), { sides: 6, u: 2, v: 0.3 });
  };
  burr(1); burr(-1);
  // Whole antler: sweeping beam, brow, bez and trez tines, a three-pointed crown.
  antler(1, [[0.106, 0.375, -0.10], [0.150, 0.50, -0.17], [0.300, 0.74, -0.30], [0.470, 1.02, -0.36], [0.560, 1.34, -0.30], [0.560, 1.60, -0.16], [0.520, 1.80, -0.02]], [0.040, 0.036, 0.032, 0.029, 0.025, 0.019, 0.004]);
  antler(1, [[0.128, 0.44, -0.13], [0.150, 0.50, 0.02], [0.190, 0.60, 0.20], [0.200, 0.76, 0.32]], [0.026, 0.024, 0.017, 0.003]);
  antler(1, [[0.200, 0.58, -0.22], [0.270, 0.64, -0.06], [0.340, 0.78, 0.08], [0.350, 0.90, 0.13]], [0.022, 0.020, 0.013, 0.003]);
  antler(1, [[0.440, 0.96, -0.355], [0.530, 1.02, -0.20], [0.590, 1.16, -0.05], [0.590, 1.28, 0.00]], [0.022, 0.019, 0.013, 0.003]);
  antler(1, [[0.562, 1.44, -0.26], [0.650, 1.58, -0.30], [0.700, 1.76, -0.28]], [0.020, 0.014, 0.003]);
  antler(1, [[0.556, 1.56, -0.19], [0.470, 1.68, -0.28], [0.420, 1.80, -0.34]], [0.017, 0.012, 0.003]);
  // Broken antler: a stump that ends in raw splinters, and its brow tine.
  antler(-1, [[0.106, 0.375, -0.10], [0.150, 0.50, -0.17], [0.250, 0.66, -0.26], [0.315, 0.77, -0.31]], [0.040, 0.036, 0.033, 0.030], { snapped: true });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = 0.018, c = [0.310 + Math.cos(a) * r, 0.765 + Math.sin(a) * r * 0.6, -0.305 + Math.sin(a) * r], h = 0.04 + 0.035 * ((i * 7) % 5) / 4; antler(-1, [c, [c[0] + h * 0.45, c[1] + h, c[2] - h * 0.30]], [0.012, 0.002], { snapped: false }); }
  antler(-1, [[0.128, 0.44, -0.13], [0.155, 0.50, 0.01], [0.185, 0.57, 0.14], [0.190, 0.66, 0.21]], [0.026, 0.023, 0.016, 0.003]);
  b.set({});
  return { point: (p) => put(p) };
}

// ---------------------------------------------------------------- lanterns
/** Shepherd's crook with a chained, glazed hexagonal lantern. */
export function lanternPost(B, glows, lights, p, rng, candle) {
  const y = getForestSoilHeight(p.x, p.z) - 0.08, ax = Math.cos(p.yaw), az = Math.sin(p.yaw); let I = B.iron;
  const tilt = (rng() - 0.5) * 0.10, P = (r, h) => [p.x + ax * r + az * tilt * h, y + h, p.z + az * r - ax * tilt * h];
  B.stone.set({ tint: [0.7, 0.72, 0.72], moss: 0.75 });
  B.stone.lathe(p.x, y - 0.1, p.z, [[0.30, 0], [0.26, 0.20], [0.15, 0.27], [0.0001, 0.28]], 6, { rot: p.yaw });
  const iron = { tint: [0.34, 0.34, 0.36] };
  I.set(iron);
  // Post, crook and curled finial are one bar; the hook is its lowest point and carries the ring.
  const bar = curve([[0, 0], [0, 1.2], [0, 2.30], [0.05, 2.66], [0.24, 2.92], [0.48, 2.90], [0.60, 2.72], [0.62, 2.60], [0.68, 2.545], [0.745, 2.60], [0.735, 2.69]].map(([r, h]) => [r, h, 0]), 3).map(([r, h]) => P(r, h));
  I.tube(bar, bar.map((_, i) => lerp(0.040, 0.012, (i / (bar.length - 1)) ** 0.8)), { sides: 7, u: 1, v: 0.6, capEnd: true });
  I.tube(curve([[0.0, 2.02], [0.13, 2.16], [0.22, 2.44], [0.30, 2.70], [0.38, 2.90]].map(([r, h]) => [r, h, 0]), 3).map(([r, h]) => P(r, h)), Array(13).fill(0.012), { sides: 5, u: 1, v: 0.6 });
  for (const h of [0.55, 1.45, 2.05]) I.lathe(...P(0, h), [[0.030, -0.035], [0.056, -0.014], [0.056, 0.014], [0.030, 0.035]], 8);

  // Everything below hangs plumb from the bottom of the hook.
  // It is emitted into its own batches with the hook as pivot: the wind swings chain, cage, glass and flame as one.
  const [lx, hookY, lz] = P(0.68, 2.545 + 0.012), rx = -az, rz = ax;
  I = B.lamp.hang(lx, hookY, lz); const wax = B.lampWax.hang(lx, hookY, lz), g = B.pane.hang(lx, hookY, lz);
  const flames = { push: (f) => glows.push({ ...f, kind: f.kind + 0.25, a: hookY - f.y }) }, held = { ...B, wax };
  I.set(iron);
  const ring = (cy, r, h, edge, w) => { const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU, c = Math.cos(a) * r, s = Math.sin(a) * h; pts.push([lx + (edge ? ax : rx) * c, cy + s, lz + (edge ? az : rz) * c]); } I.tube(pts, pts.map(() => w), { sides: 5, u: 1, v: 0.2 }); };
  ring(hookY - 0.030, 0.024, 0.036, false, 0.0065); ring(hookY - 0.086, 0.017, 0.034, true, 0.0055); ring(hookY - 0.142, 0.026, 0.036, false, 0.0065);
  const top = hookY - 0.168, R = 0.142, H = 0.35, roof = top - 0.150, floor = roof - H, rot = p.yaw + 0.3, hex = (i, r) => [Math.cos(rot + i / 6 * TAU) * r, Math.sin(rot + i / 6 * TAU) * r];
  // Closed solids: every profile starts and ends on the axis.
  I.lathe(lx, top - 0.028, lz, [[0.0001, 0], [0.020, 0.004], [0.026, 0.016], [0.018, 0.028], [0.0001, 0.033]], 8);
  I.lathe(lx, roof + 0.058, lz, [[0.052, 0], [0.058, 0.010], [0.044, 0.034], [0.018, 0.064], [0.0001, 0.072]], 6, { rot });       // vent cap
  I.lathe(lx, roof + 0.058, lz, [[0.0001, 0], [0.052, 0]], 6, { rot });
  I.lathe(lx, roof + 0.026, lz, [[0.040, 0], [0.040, 0.034]], 6, { rot });
  I.lathe(lx, roof - 0.012, lz, [[R * 1.30, 0], [R * 1.32, 0.010], [R * 0.80, 0.036], [0.044, 0.066], [0.0001, 0.070]], 6, { rot });   // roof
  I.set({ tint: [0.26, 0.24, 0.24], ao: 0.6 });
  I.lathe(lx, roof - 0.012, lz, [[0.0001, 0.018], [R * 0.7, 0.012], [R * 1.30, 0]], 6, { rot });                                            // its sooty lining
  I.set(iron);
  I.lathe(lx, floor - 0.030, lz, [[R * 0.94, 0], [R * 1.16, 0.012], [R * 1.16, 0.026], [R * 1.02, 0.034]], 6, { rot });                    // tray
  I.lathe(lx, floor + 0.004, lz, [[R * 1.02, 0], [0.0001, 0.001]], 6, { rot });
  I.lathe(lx, floor - 0.078, lz, [[0.0001, 0], [0.013, 0.008], [0.013, 0.022], [0.034, 0.034], [R * 0.94, 0.048]], 6, { rot });              // drip boss
  for (let i = 0; i < 6; i++) {
    const [c, s] = hex(i, R), [c1, s1] = hex(i + 1, R), up = [[lx + c, floor, lz + s], [lx + c, roof - 0.004, lz + s]];
    I.tube(up, [0.0095, 0.0095], { sides: 5, u: 1, v: 0.4 });
    for (const h of [floor + 0.012, floor + H * 0.66, roof - 0.014]) I.tube([[lx + c, h, lz + s], [lx + c1, h, lz + s1]], [0.007, 0.007], { sides: 4, u: 1, v: 0.4 });
    // Scrolled drop under the eave.
    const [e, f] = hex(i, R * 1.26); I.lathe(lx + e, roof - 0.034, lz + f, [[0.0001, 0], [0.008, 0.008], [0.005, 0.024], [0.0001, 0.026]], 5);
  }
  const pane = (i, pts) => {
    const [a, b] = hex(i, R * 0.985), [c, d] = hex(i + 1, R * 0.985), q = (u, v) => [lx + lerp(a, c, u), lerp(floor + 0.008, roof - 0.010, v), lz + lerp(b, d, u)], n = [a + c, 0, b + d], o = g.n;
    for (const [u, v] of pts) g.v(...q(u, v), ...n, u, v);
    for (let k = 1; k < pts.length - 1; k++) g.t(o, o + k, o + k + 1);
  };
  g.set({ warm: p.lit ? 0.9 : 0 });
  const full = [[0, 0], [1, 0], [1, 1], [0, 1]], shards = [[[0, 0], [1, 0], [1, 0.34], [0.55, 0.22], [0.2, 0.52], [0, 0.44]], [[0, 1], [0, 0.62], [0.34, 0.8], [1, 0.71], [1, 1]]];
  for (let i = 0; i < 6; i++) { if (p.lit || i % 3) pane(i, full); else if (i === 0) for (const s of shards) pane(i, s); }
  if (p.lit) {
    candle(held, flames, lights, lx, floor + 0.006, lz, 0.135, { r: 0.034 });
    // Old wax slumped around the stub.
    wax.set({ tint: [1.5, 1.3, 0.96], warm: 0.42 }); wax.lathe(lx + 0.012, floor + 0.004, lz - 0.008, [[0.066, 0], [0.060, 0.010], [0.040, 0.018], [0.0001, 0.020]], 8, { sz: 0.8 }); wax.set({});
    flames.push({ x: lx, y: floor + 0.19, z: lz, size: 1.25, kind: 1, c: [0.42, 0.185, 0.055] });
    lights.addWarm(lx, floor + 0.12, lz, 11.5, 1.05);
    lights.lamps.push([lx, floor + 0.17, lz, rot]);
  } else {
    // Cold lantern: a burnt-down stub, and a moth-grey beard of lichen on the crook above it.
    candle(held, flames, lights, lx, floor + 0.006, lz, 0.035, { r: 0.036, lit: false });
    hanging(B.lichen, P(0.14, 2.80), P(0.50, 2.87), 0.46, [0.2, 0.02, 0.45, 0.99], { tint: [0.6, 0.7, 0.64], sway: 0.05 });
  }
}
