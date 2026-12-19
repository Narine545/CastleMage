export const GRAPHICS_PREFS_KEY = 'cm_graphics_options';
export const DEFAULT_GRAPHICS_PREFS = Object.freeze({ contactAO: true, cloudShadows: true, fps: false });

export function parseGraphicsPreferences(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return { ...DEFAULT_GRAPHICS_PREFS }; }
  const prefs = { ...DEFAULT_GRAPHICS_PREFS };
  for (const key of Object.keys(prefs)) {
    if (typeof data?.[key] === 'boolean') prefs[key] = data[key];
  }
  return prefs;
}
