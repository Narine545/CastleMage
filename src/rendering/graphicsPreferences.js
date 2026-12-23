export const GRAPHICS_PREFS_KEY = 'cm_graphics_options';
export const DEFAULT_GRAPHICS_PREFS = Object.freeze({ contactAO: true, cloudShadows: true, fps: false, resolution: 'auto', frameFit: 'fill', renderScale: '100', floorReflection: true, smoothSprites: false, forestAir: true });

export function parseGraphicsPreferences(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return { ...DEFAULT_GRAPHICS_PREFS }; }
  const prefs = { ...DEFAULT_GRAPHICS_PREFS };
  for (const key of ['contactAO', 'cloudShadows', 'fps', 'floorReflection', 'smoothSprites', 'forestAir']) {
    if (typeof data?.[key] === 'boolean') prefs[key] = data[key];
  }
  if (data?.resolution === '1080p') prefs.resolution = '1080p';
  if (data?.frameFit === 'fit') prefs.frameFit = 'fit';
  if (typeof data?.renderScale === 'string' && Object.hasOwn(RENDER_SCALES, data.renderScale)) prefs.renderScale = data.renderScale;
  return prefs;
}

export const FULL_HD_SIZE = Object.freeze([1920, 1080]);

export const RENDER_SCALES = Object.freeze({'100':1, '67':2/3, '50':.5});

export function sceneRenderRatio(outputHeight, presetHeight, renderScale) {
  const target = presetHeight > 0
    ? Math.min(presetHeight, outputHeight)
    : Math.min(outputHeight, 1080) * renderScale;
  return Math.min(1, Math.max(.18, target/outputHeight));
}
