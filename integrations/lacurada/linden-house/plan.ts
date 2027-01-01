/** Metres, Babylon left-handed. Forest coordinates are world X/Z; the house has
 * its own survey grid. Meshes, floor profiles, contact and use share this plan. */
export const YAW = -0.65,
  C = Math.cos(YAW),
  S = Math.sin(YAW);
export const homeToWorld = (x: number, z: number) => ({ x: C * x + S * z, z: -S * x + C * z });
export const inHouse = (x: number, z: number) => ({ x: C * x - S * z, z: S * x + C * z });
export const spawn = { x: 0, z: -30.8, yaw: 0, pitch: -0.107 };
export const gateZ = -35.8,
  radius = 0.24,
  floor = 0.9,
  eye = 1.61;
export const shell = { left: -4.45, right: 3.45, end: 14.98, eave: 6.65, ceiling: 4.52 };
export const sill = { x: -0.91, z: 0.264, inset: 0.047, width: 1.82, spring: 3.07 };
export const steps = { front: -3.42, run: 0.38, count: 6, rise: 0.15 };
export const down = {
  left: 1.04,
  right: 3.27,
  start: 10.16,
  run: 0.265,
  count: 17,
  rise: 0.18,
  door: 15.71,
};
export const up = { x: -4.15, width: 1.46, start: 1.64, run: 0.285, count: 21 };
export const counter = { left: -1.32, right: 3.18, front: 5.08, back: 5.96 };
export const vault = { front: 13.94, spring: -0.02, rise: 0.61 };
export const footZ = down.start + down.run * down.count,
  bottom = floor - down.rise * down.count;
export const trailHalf = (z: number) => 1.67 + 0.13 * Math.sin(z * 0.31) + 0.07 * Math.sin(z * 0.83);
export const trailY = (z: number) => -0.07 + 0.065 * Math.cos(z * 0.19) + 0.022 * Math.sin(z * 0.73);
export function soil(x: number, z: number) {
  const a = Math.max(0, Math.abs(x) - trailHalf(z)),
    bank = Math.min(1, a / 2.6),
    wild = Math.min(1, a / 6);
  return (
    trailY(z) +
    bank * (0.36 + 0.22 * Math.sin(z * 0.49 + x * 0.72)) +
    wild * (0.61 + 0.44 * Math.sin(x * 0.47 - z * 0.22) + 0.23 * Math.sin(x + z * 0.51))
  );
}
export const stepCenter = (z: number) => Math.max(steps.front - 0.8, Math.min(-1.05, z)) * 0.64 + 0.672;
export const stepHalf = (z: number) => 1.53 + 0.67 * Math.min(1, Math.max(0, (-z - 1.06) / 2.36));
export const entryY = (z: number) =>
  z < steps.front ? 0 : Math.min(floor, (1 + Math.floor((z - steps.front) / steps.run)) * steps.rise);
export const stairY = (z: number) =>
  floor - Math.min(down.count, Math.max(0, 1 + Math.floor((z - down.start) / down.run))) * down.rise;
export type Walker = { x: number; z: number; yaw: number; pitch: number };
export type DoorState = { angle: number; open: boolean };
export function doorDistance(x: number, z: number, angle: number) {
  const dx = x - (sill.x + sill.inset * Math.sin(angle)),
    dz = z - (sill.z - sill.inset * Math.cos(angle)),
    co = Math.cos(angle),
    si = Math.sin(angle),
    along = Math.max(0, Math.min(sill.width, dx * co + dz * si));
  return Math.hypot(dx - along * co, dz - along * si);
}
const rect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) =>
  x >= x0 && x <= x1 && z >= z0 && z <= z1;
/** Rear counting/dispensing room and a box stair. The doorway in the crosswall
 * is NOT aligned with the stair. Enter the level landing through its west flank. */
export const service = { wall: 7.88, lo: -1.96, hi: -0.51, side: 1.04, opening: 8.28, endOpening: 9.8 };
export const furniture = [
  [counter.left, counter.right, counter.front, counter.back],
  [up.x - 0.14, up.x + up.width + 0.09, up.start - 0.1, 8.37],
  [2.86, 3.46, 0.8, 4.58], // selling-room bottles
  [-4.22, service.lo, service.wall - 0.1, service.wall + 0.1],
  [service.hi, 3.46, service.wall - 0.1, service.wall + 0.1],
  [0.12, 3.07, 7.05, 7.83], // gilt dispensing cabinet
  [service.side - 0.095, service.side + 0.095, service.wall, service.opening],
  [service.side - 0.095, service.side + 0.095, service.endOpening, down.door],
  [-4.24, -3.12, 10.32, 13.0], // distilling bench
  [-2.17, 0.79, 14.04, 14.91],
  [-3.93, -2.4, 14.13, 14.88], // herb cupboard
] as const;
// Test plant footprints including the caps/blades, not just cluster origins.
export function plantingClear(x: number, z: number, margin: number) {
  const h = inHouse(x, z);
  return (
    Math.abs(x) > trailHalf(z) + margin &&
    !(h.x > -8.6 - margin && h.x < 7.55 + margin && h.z > -2.62 - margin && h.z < down.door + margin) &&
    !(
      Math.abs(h.x - stepCenter(h.z)) < stepHalf(h.z) + margin + 0.32 &&
      h.z > steps.front - margin - 0.55 &&
      h.z < 0.7
    )
  );
}
export function support(wx: number, wz: number, angle: number): number | null {
  const { x, z } = inHouse(wx, wz),
    r = radius;
  if (z < -0.32) {
    const porch = rect(
      x,
      z,
      stepCenter(z) - stepHalf(z) + r,
      stepCenter(z) + stepHalf(z) - r,
      steps.front - 0.95,
      -0.32,
    );
    if (porch) return entryY(z);
    if (wz >= gateZ + 0.45 + r && wz <= -2.53 && Math.abs(wx) <= trailHalf(wz) - r) return trailY(wz);
    return null;
  }
  if (z < 0.32 && Math.abs(x) > 0.94 - r) return null;
  if (doorDistance(x, z, angle) < r + 0.07) return null;
  if (
    z >= 0.32 &&
    !rect(x, z, shell.left + 0.12 + r, shell.right - 0.12 - r, -1, shell.end - 0.13 - r) &&
    !rect(x, z, down.left + r, down.right - r, down.start + 0.01, down.door - r - 0.07)
  )
    return null;
  if (furniture.some(([a, b, c, d]) => rect(x, z, a - r, b + r, c - r, d + r))) return null;
  return x > down.left && z >= down.start ? stairY(z) : floor;
}
/** Swept in short increments even on a slow frame; slide along a blocked axis.
 * A high cheek wall cannot be stepped over from the stock room into the well. */
export function walk(p: Walker, dx: number, dz: number, angle: number) {
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.055));
  const tryMove = (x: number, z: number) => {
    const a = support(p.x, p.z, angle),
      b = support(x, z, angle);
    if (b === null || a === null || Math.abs(a - b) > 0.21) return false;
    p.x = x;
    p.z = z;
    return true;
  };
  for (let i = 0; i < count; i++) {
    const x = p.x + dx / count,
      z = p.z + dz / count;
    if (!tryMove(x, z)) {
      tryMove(x, p.z);
      tryMove(p.x, z);
    }
  }
}
export function swing(p: Walker, d: DoorState, dt: number) {
  const q = inHouse(p.x, p.z),
    target = d.open ? Math.PI * 0.51 : 0;
  const next =
    d.angle + Math.sign(target - d.angle) * Math.min(Math.abs(target - d.angle), Math.min(dt, 0.08) * 2.05);
  if (doorDistance(q.x, q.z, next) >= radius + 0.075) d.angle = next;
}
export type Action = 'open' | 'close' | 'cellar' | 'private' | null;
export function actionAt(p: Walker, d: DoorState): Action {
  const q = inHouse(p.x, p.z),
    yaw = p.yaw - YAW;
  function near(x: number, z: number, reach: number) {
    const dx = x - q.x,
      dz = z - q.z,
      l = Math.hypot(dx, dz);
    return l < reach && (l < 0.63 || (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / l > 0.16);
  }
  if (q.z > footZ - 0.26 && q.x > down.left + radius && near((down.left + down.right) / 2, down.door, 1.53))
    return 'cellar';
  if (q.z < up.start + 0.05 && near(up.x + up.width * 0.68, up.start, 1.35)) return 'private';
  if (q.z < 2.48 && near(sill.x + 1.48 * Math.cos(d.angle), sill.z + 1.48 * Math.sin(d.angle), 1.92))
    return d.open ? 'close' : 'open';
  return null;
}
export const PRESETS = [
  { id: 'hd', label: 'Чёткий HD', height: 0, levels: 255 },
  { id: 'psx', label: 'PSX 360p', height: 360, levels: 36 },
  { id: '1997', label: 'PS1 1997', height: 256, levels: 31 },
] as const;
export type Preset = (typeof PRESETS)[number]['id'];
