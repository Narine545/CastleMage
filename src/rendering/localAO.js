// Optional per-batch static AO. A provider describes only the actual surface
// domain of the batch, never the movement system's global X/Z floor fallback.
// Keep the factor achromatic so authored tint remains a separate concern.
export function makeLocalContactAO(sampleFloor, { radius = .85, strength = .44 } = {}) {
  if (!(radius > 0) || !(strength >= 0 && strength <= 1)) throw new RangeError('Invalid local AO profile');
  return (x, y, z, nx, ny) => {
    const floor = sampleFloor(x, y, z);
    const distance = y - floor;
    if (!Number.isFinite(floor) || distance < -.02 || distance >= radius || ny >= .85) return [1, 1, 1];
    const t = Math.max(0, distance / radius);
    const light = 1 - strength * (1 - t*t*(3-2*t));
    return [light, light, light];
  };
}
