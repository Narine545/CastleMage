export const GRAPHICS_PREFS_KEY = 'cm_graphics_options';
export const DEFAULT_GRAPHICS_PREFS = Object.freeze({ contactAO: true, cloudShadows: true, fps: false, resolution: 'auto' });

export function parseGraphicsPreferences(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return { ...DEFAULT_GRAPHICS_PREFS }; }
  const prefs = { ...DEFAULT_GRAPHICS_PREFS };
  for (const key of ['contactAO', 'cloudShadows', 'fps']) {
    if (typeof data?.[key] === 'boolean') prefs[key] = data[key];
  }
  if (data?.resolution === '1080p') prefs.resolution = '1080p';
  return prefs;
}

export const FULL_HD_SIZE = Object.freeze([1920, 1080]);
