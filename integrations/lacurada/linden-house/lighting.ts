import type { V } from './geometry';
/** Shoe datum is its bearing surface. Brackets end at the same datum; lights
 * are surveyed off the moving wick, not placed at a convenient static spot. */
export const hinges = [
  { x: -1.45, y: 4.23, z: 2.76, s: 1.0, area: 'sale' },
  { x: 1.85, y: 4.23, z: 5.16, s: 1.1, area: 'sale' },
  { x: -2.21, y: 4.23, z: 11.65, s: 1.18, area: 'service' },
  { x: 2.08, y: 4.23, z: 9.2, s: 0.97, area: 'service' },
  { x: 2.82, y: 0.12, z: 15.08, s: 0.9, area: 'well', wall: true },
  { x: 1.44, y: 3.6, z: -0.54, s: 1.09, area: 'porch', wall: true },
] as const;
export const pin = -0.117 * 1.25,
  wick = pin - 0.52 - 0.39 * 1.25 + 0.074,
  core = wick + 0.056 * 1.25;
export const draft = (i: number) => (i === 5 ? 0.084 : i === 4 ? 0.039 : 0.05);
export function source(i: number, t: number): V {
  const { x, y, z, s } = hinges[i],
    phase = x * 0.71 + z * 0.39,
    a = draft(i) * (Math.sin(t * 1.48 + phase) + 0.23 * Math.sin(t * 2.17 + phase * 0.63)),
    d = (core - pin) * s,
    u = -Math.sin(a) * d;
  return [x + 0.6 * u, y + s * pin + Math.cos(a) * d, z + 0.8 * u];
}
